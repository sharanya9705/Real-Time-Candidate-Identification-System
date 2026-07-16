export class CandidateIdentifier {
  constructor(context) {
    this.context = context;
    this.participants = new Map();
    this.clock = 0;
    this.threshold = context.threshold ?? 0.56;
    this.marginThreshold = context.marginThreshold ?? 0.12;
    this.minSelectionScore = context.minSelectionScore ?? 0.75;
  }

  reset() {
    this.participants.clear();
    this.clock = 0;
  }

  ingest(event) {
    this.clock += 1;
    if (event.type === "join") {
      this.ensureParticipant(event.participant);
      this.applyJoinSignals(event.participant);
      return this.snapshot();
    }

    const participant = this.ensureParticipant({ id: event.participantId });

    if (event.type === "leave") {
      participant.present = false;
      this.addEvidence(participant.id, "left-meeting", -0.4, "Participant left the meeting.", event);
    }

    if (event.type === "display_name_change") {
      participant.displayName = event.displayName;
      this.addNameEvidence(participant, event);
    }

    if (event.type === "webcam") {
      participant.webcam = event.on;
      this.addEvidence(
        participant.id,
        event.on ? "webcam-on" : "webcam-off",
        event.on ? 0.25 : -0.28,
        event.on ? "Candidate is likely to keep webcam available in an interview." : "Webcam is off, a weak observer-like signal.",
        event
      );
    }

    if (event.type === "screen_share") {
      participant.screenShareCount += 1;
      this.addEvidence(participant.id, "screen-share", event.roleHint === "host" ? -0.45 : 0.12, event.note, event);
    }

    if (event.type === "speaking") {
      participant.speakingSeconds += event.seconds;
      const weight = event.seconds >= 25 ? 0.34 : 0.14;
      this.addEvidence(participant.id, "speaking-activity", weight, `Spoke for ${event.seconds}s during candidate-relevant discussion.`, event);
    }

    if (event.type === "transcript") {
      participant.transcripts.push(event.text);
      this.addTranscriptEvidence(participant, event);
    }

    return this.snapshot();
  }

  ensureParticipant(input) {
    if (!this.participants.has(input.id)) {
      this.participants.set(input.id, {
        id: input.id,
        displayName: input.displayName ?? "Unknown participant",
        email: input.email ?? null,
        joinedAt: input.joinedAt ?? this.clock,
        present: true,
        webcam: false,
        screenShareCount: 0,
        speakingSeconds: 0,
        transcripts: [],
        evidence: []
      });
    } else {
      const existing = this.participants.get(input.id);
      Object.assign(existing, removeUndefined(input));
    }
    return this.participants.get(input.id);
  }

  applyJoinSignals(participant) {
    this.addNameEvidence(participant, { type: "join" });

    if (participant.email && normalize(participant.email) === normalize(this.context.candidate.email)) {
      this.addEvidence(participant.id, "email-match", 2.4, "Participant email exactly matches the scheduled candidate email.", { type: "join" });
    } else if (participant.email && sameEmailHandle(participant.email, this.context.candidate.email)) {
      this.addEvidence(participant.id, "email-handle", 0.95, "Email handle resembles the scheduled candidate.", { type: "join" });
    }

    if (this.isKnownInterviewer(participant)) {
      this.addEvidence(participant.id, "known-interviewer", -2.2, "Participant matches a known interviewer.", { type: "join" });
    }

    if (looksLikeObserver(participant.displayName)) {
      this.addEvidence(participant.id, "observer-role", -0.85, "Display name suggests an observer, notes account, or silent support role.", { type: "join" });
    }

    const delta = Math.abs((participant.joinedAt ?? 0) - (this.context.scheduledCandidateJoinMinute ?? 0));
    if (delta <= 4) {
      this.addEvidence(participant.id, "join-time", 0.28, "Joined close to the expected candidate arrival time.", { type: "join" });
    }
  }

  addNameEvidence(participant, event) {
    const similarity = tokenSimilarity(participant.displayName, this.context.candidate.name);
    if (similarity >= 0.85) {
      this.addEvidence(participant.id, "name-strong", 1.15, "Display name strongly matches the candidate name.", event);
    } else if (similarity >= 0.45) {
      this.addEvidence(participant.id, "name-partial", 0.48, "Display name partially resembles the candidate name.", event);
    } else if (looksLikeDeviceName(participant.displayName)) {
      this.addEvidence(participant.id, "device-name", -0.04, "Display name looks like a device name, so it is treated as weak evidence only.", event);
    }
  }

  addTranscriptEvidence(participant, event) {
    const text = normalize(event.text);
    const candidateFirst = normalize(this.context.candidate.name.split(" ")[0]);

    if (text.includes(`i am ${candidateFirst}`) || text.includes(`i'm ${candidateFirst}`) || text.includes("thanks for having me")) {
      this.addEvidence(participant.id, "self-introduction", 1.45, "Transcript contains a first-person candidate-style introduction.", event);
    }

    if (text.includes("my previous role") || text.includes("my internship") || text.includes("i built") || text.includes("my project") || text.includes("my approach")) {
      this.addEvidence(participant.id, "candidate-answer", 0.72, "Participant is giving first-person experience answers.", event);
    }

    if (text.includes("tell us about") || text.includes("walk us through") || text.includes("we are joined") || text.includes("i will be interviewing")) {
      this.addEvidence(participant.id, "interviewer-question", -0.88, "Transcript looks like interviewer behavior.", event);
    }
  }

  addEvidence(participantId, signal, weight, explanation, event) {
    const participant = this.ensureParticipant({ id: participantId });
    const duplicate = participant.evidence.find((item) => item.signal === signal && item.eventText === event.text && item.eventClock === this.clock);
    if (duplicate) return;
    participant.evidence.push({
      signal,
      weight,
      explanation,
      eventClock: this.clock,
      eventText: event.text ?? event.note ?? ""
    });
  }

  isKnownInterviewer(participant) {
    const haystack = normalize(`${participant.displayName} ${participant.email ?? ""}`);
    return this.context.interviewers.some((person) => {
      return normalize(person.name).split(" ").some((token) => token.length > 2 && haystack.includes(token)) ||
        (person.email && haystack.includes(normalize(person.email)));
    });
  }

  snapshot() {
    const participants = Array.from(this.participants.values()).map((participant) => {
      const score = participant.evidence.reduce((sum, item) => sum + item.weight, 0);
      return { ...participant, score };
    });

    const probabilities = softmax(participants.map((participant) => participant.score));
    participants.forEach((participant, index) => {
      participant.probability = probabilities[index] ?? 0;
    });

    participants.sort((a, b) => b.probability - a.probability);

    const top = participants[0] ?? null;
    const second = participants[1] ?? null;
    const margin = top && second ? top.probability - second.probability : top ? top.probability : 0;
    const selected = top && top.score >= this.minSelectionScore && top.probability >= this.threshold && margin >= this.marginThreshold ? top : null;

    return {
      clock: this.clock,
      participants,
      selected,
      margin,
      status: selected ? "identified" : "uncertain",
      reason: selected
        ? `Selected because confidence is ${asPercent(selected.probability)} with a ${asPercent(margin)} margin over the next participant.`
        : "Need more evidence before routing fraud detectors to a participant."
    };
  }
}

export function summarizeEvent(event) {
  if (event.type === "join") return `${event.participant.displayName} joined`;
  if (event.type === "display_name_change") return `${event.participantId} changed display name to ${event.displayName}`;
  if (event.type === "webcam") return `${event.participantId} turned webcam ${event.on ? "on" : "off"}`;
  if (event.type === "screen_share") return `${event.participantId} started screen sharing`;
  if (event.type === "speaking") return `${event.participantId} spoke for ${event.seconds}s`;
  if (event.type === "transcript") return `${event.participantId}: "${event.text}"`;
  return `${event.type} event`;
}

export function asPercent(value) {
  return `${Math.round(value * 100)}%`;
}

function removeUndefined(input) {
  return Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined));
}

function normalize(value) {
  return String(value ?? "").toLowerCase().replace(/[^a-z0-9@. ]+/g, " ").replace(/\s+/g, " ").trim();
}

function sameEmailHandle(left, right) {
  return normalize(left).split("@")[0] === normalize(right).split("@")[0];
}

function tokenSimilarity(left, right) {
  const leftTokens = new Set(normalize(left).split(" ").filter(Boolean));
  const rightTokens = new Set(normalize(right).split(" ").filter(Boolean));
  if (!leftTokens.size || !rightTokens.size) return 0;
  const overlap = [...rightTokens].filter((token) => leftTokens.has(token)).length;
  return overlap / rightTokens.size;
}

function looksLikeDeviceName(value) {
  const normalized = normalize(value);
  return ["macbook", "iphone", "android", "galaxy", "desktop", "laptop", "ipad"].some((token) => normalized.includes(token));
}

function looksLikeObserver(value) {
  const normalized = normalize(value);
  return ["observer", "shadow", "notes", "notetaker", "recruiter"].some((token) => normalized.includes(token));
}

function softmax(scores) {
  if (!scores.length) return [];
  const max = Math.max(...scores);
  const exps = scores.map((score) => Math.exp(score - max));
  const total = exps.reduce((sum, value) => sum + value, 0);
  return exps.map((value) => value / total);
}
