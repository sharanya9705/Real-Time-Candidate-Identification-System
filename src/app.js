import { CandidateIdentifier, asPercent, summarizeEvent } from "./candidateIdentifier.js";
import { scenarios } from "./scenarios.js";

const scenarioSelect = document.querySelector("#scenarioSelect");
const playButton = document.querySelector("#playButton");
const stepButton = document.querySelector("#stepButton");
const resetButton = document.querySelector("#resetButton");
const decisionName = document.querySelector("#decisionName");
const decisionReason = document.querySelector("#decisionReason");
const confidenceValue = document.querySelector("#confidenceValue");
const confidenceMeter = document.querySelector("#confidenceMeter");
const participantList = document.querySelector("#participantList");
const evidenceList = document.querySelector("#evidenceList");
const eventStream = document.querySelector("#eventStream");
const eventClock = document.querySelector("#eventClock");
const selectedParticipant = document.querySelector("#selectedParticipant");
const scenarioTruth = document.querySelector("#scenarioTruth");

let scenario = scenarios[0];
let engine = new CandidateIdentifier(scenario.context);
let snapshot = engine.snapshot();
let eventIndex = 0;
let selectedId = null;
let userFocusedParticipant = false;
let timer = null;

for (const item of scenarios) {
  const option = document.createElement("option");
  option.value = item.id;
  option.textContent = item.name;
  scenarioSelect.append(option);
}

scenarioSelect.addEventListener("change", () => {
  scenario = scenarios.find((item) => item.id === scenarioSelect.value);
  reset();
});

playButton.addEventListener("click", () => {
  if (timer) {
    stop();
    return;
  }
  playButton.textContent = "Pause";
  timer = setInterval(() => {
    if (!step()) stop();
  }, 1050);
});

stepButton.addEventListener("click", () => step());
resetButton.addEventListener("click", reset);

reset();

function reset() {
  stop();
  engine = new CandidateIdentifier(scenario.context);
  snapshot = engine.snapshot();
  eventIndex = 0;
  selectedId = null;
  userFocusedParticipant = false;
  eventStream.innerHTML = "";
  scenarioTruth.textContent = `Ground truth: ${scenario.truth}`;
  render();
}

function stop() {
  if (timer) clearInterval(timer);
  timer = null;
  playButton.textContent = "Play";
}

function step() {
  const event = scenario.events[eventIndex];
  if (!event) return false;
  snapshot = engine.ingest(event);
  eventIndex += 1;
  appendEvent(event);
  if (!userFocusedParticipant) selectedId = snapshot.selected?.id ?? snapshot.participants[0]?.id ?? null;
  render();
  return eventIndex < scenario.events.length;
}

function appendEvent(event) {
  const li = document.createElement("li");
  li.innerHTML = `<strong>${eventIndex + 1}.</strong> ${escapeHtml(summarizeEvent(event))}`;
  eventStream.prepend(li);
}

function render() {
  eventClock.textContent = `${eventIndex} / ${scenario.events.length} events`;
  const top = snapshot.participants[0];
  const selection = snapshot.selected;
  const display = selection ?? top;

  decisionName.textContent = selection ? selection.displayName : "Need more evidence";
  decisionReason.textContent = selection ? snapshot.reason : `${scenario.description} ${snapshot.reason}`;
  const confidence = selection ? selection.probability : top?.probability ?? 0;
  confidenceValue.textContent = asPercent(confidence);
  confidenceMeter.style.width = asPercent(confidence);

  renderParticipants();
  renderEvidence(display);
}

function renderParticipants() {
  participantList.innerHTML = "";
  for (const participant of snapshot.participants) {
    const article = document.createElement("article");
    const isSelected = participant.id === (selectedId ?? snapshot.selected?.id ?? snapshot.participants[0]?.id);
    article.className = `participant ${isSelected ? "selected" : ""}`;
    article.addEventListener("click", () => {
      selectedId = participant.id;
      userFocusedParticipant = true;
      renderEvidence(participant);
      renderParticipants();
    });

    const topSignals = participant.evidence.slice(-3).reverse();
    article.innerHTML = `
      <div class="participant-top">
        <div>
          <strong>${escapeHtml(participant.displayName)}</strong>
          <small>${escapeHtml(participant.email ?? participant.id)}</small>
        </div>
        <div class="score">${asPercent(participant.probability)}</div>
      </div>
      <div class="bar"><span style="width:${asPercent(participant.probability)}"></span></div>
      <div class="tags">
        ${topSignals.map((signal) => `<span class="tag ${signal.weight >= 0 ? "positive" : "negative"}">${escapeHtml(signal.signal)}</span>`).join("")}
      </div>
    `;
    participantList.append(article);
  }
}

function renderEvidence(participant) {
  const target = selectedId
    ? snapshot.participants.find((item) => item.id === selectedId) ?? participant
    : participant;

  selectedParticipant.textContent = target ? target.displayName : "No selection";
  evidenceList.innerHTML = "";

  if (!target) {
    evidenceList.innerHTML = `<p>No participant evidence yet.</p>`;
    return;
  }

  const evidence = [...target.evidence].sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight));
  if (!evidence.length) {
    evidenceList.innerHTML = `<p>No evidence for this participant yet.</p>`;
    return;
  }

  for (const item of evidence) {
    const row = document.createElement("div");
    row.className = "evidence-item";
    const sign = item.weight >= 0 ? "+" : "";
    row.innerHTML = `
      <div class="weight ${item.weight >= 0 ? "positive" : "negative"}">${sign}${item.weight.toFixed(2)}</div>
      <div>
        <p>${escapeHtml(item.explanation)}</p>
        <small>${escapeHtml(item.signal)} · event ${item.eventClock}</small>
      </div>
    `;
    evidenceList.append(row);
  }
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
