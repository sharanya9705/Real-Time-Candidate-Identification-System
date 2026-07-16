export const baseContext = {
  candidate: {
    name: "Maya Rao",
    email: "maya.rao@example.com"
  },
  interviewers: [
    { name: "Priya Shah", email: "priya@sherlock.sh" },
    { name: "Daniel Kim", email: "daniel@sherlock.sh" }
  ],
  scheduledCandidateJoinMinute: 2,
  threshold: 0.56,
  marginThreshold: 0.12,
  minSelectionScore: 0.75
};

export const scenarios = [
  {
    id: "wrong-display-name",
    name: "Wrong display name",
    truth: "p2",
    description: "Candidate joins as a device name while interviewers and observers are present.",
    context: baseContext,
    events: [
      join("p1", "Priya Shah", "priya@sherlock.sh", 0),
      join("p2", "MacBook Pro", null, 2),
      join("p3", "Daniel Kim", "daniel@sherlock.sh", 3),
      join("p4", "Amit Observer", "amit@sherlock.sh", 4),
      webcam("p2", true),
      transcript("p1", "Hi Maya, tell us about yourself and the projects you have worked on."),
      speaking("p2", 31),
      transcript("p2", "Thanks for having me. I'm Maya and my previous role involved building fraud detection dashboards."),
      screenShare("p1", "host", "Host shares the interview rubric."),
      transcript("p2", "I built a real-time pipeline that combined audio events, transcript cues, and calendar metadata.")
    ]
  },
  {
    id: "ambiguous-start",
    name: "Ambiguous start",
    truth: "p6",
    description: "Two unknown participants join early; the system should wait for stronger evidence.",
    context: baseContext,
    events: [
      join("p5", "Priya", "priya@sherlock.sh", 0),
      join("p6", "M Rao", null, 2),
      join("p7", "Mira Rao", null, 2),
      webcam("p6", true),
      webcam("p7", true),
      speaking("p7", 8),
      transcript("p5", "Maya, once you are ready, walk us through your most relevant project."),
      speaking("p6", 28),
      transcript("p6", "Sure, I am Maya. My project used several weak signals instead of one fragile rule."),
      transcript("p7", "I am just shadowing today's interview and will stay muted.")
    ]
  },
  {
    id: "name-change",
    name: "Name change",
    truth: "p9",
    description: "Candidate starts with a nickname and later updates the meeting display name.",
    context: baseContext,
    events: [
      join("p8", "Daniel Kim", "daniel@sherlock.sh", 0),
      join("p9", "maya-r", null, 1),
      join("p10", "Priya Shah", "priya@sherlock.sh", 2),
      webcam("p9", true),
      transcript("p10", "We are joined by Maya Rao for the Sherlock internship interview."),
      displayName("p9", "Maya Rao"),
      speaking("p9", 25),
      transcript("p9", "My internship project focused on reliable identity resolution under uncertainty.")
    ]
  },
  {
    id: "silent-observer",
    name: "Silent observer",
    truth: "p12",
    description: "A silent observer joins while the real candidate has weak metadata but strong behavior.",
    context: baseContext,
    events: [
      join("p11", "Priya Shah", "priya@sherlock.sh", 0),
      join("p12", "Maya", null, 2),
      join("p13", "Maya Rao Notes", "notes@sherlock.sh", 3),
      webcam("p13", false),
      webcam("p12", true),
      transcript("p11", "Tell us about the architecture you would build for real-time candidate detection."),
      speaking("p12", 35),
      transcript("p12", "My approach would score participant identity continuously and explain every signal.")
    ]
  }
];

function join(id, displayName, email, joinedAt) {
  return { type: "join", participant: { id, displayName, email, joinedAt } };
}

function webcam(participantId, on) {
  return { type: "webcam", participantId, on };
}

function transcript(participantId, text) {
  return { type: "transcript", participantId, text };
}

function speaking(participantId, seconds) {
  return { type: "speaking", participantId, seconds };
}

function displayName(participantId, displayName) {
  return { type: "display_name_change", participantId, displayName };
}

function screenShare(participantId, roleHint, note) {
  return { type: "screen_share", participantId, roleHint, note };
}
