import assert from "node:assert/strict";
import { CandidateIdentifier } from "../src/candidateIdentifier.js";
import { scenarios } from "../src/scenarios.js";

for (const scenario of scenarios) {
  const engine = new CandidateIdentifier(scenario.context);
  let snapshot = engine.snapshot();
  for (const event of scenario.events) {
    snapshot = engine.ingest(event);
  }
  assert.equal(snapshot.selected?.id, scenario.truth, `${scenario.name} should identify ${scenario.truth}`);
  assert.ok(snapshot.selected.probability >= scenario.context.threshold, `${scenario.name} should pass confidence threshold`);
  assert.ok(snapshot.selected.evidence.length >= 2, `${scenario.name} should explain the decision`);
}

{
  const scenario = scenarios.find((item) => item.id === "ambiguous-start");
  const engine = new CandidateIdentifier(scenario.context);
  let snapshot = engine.snapshot();
  for (const event of scenario.events.slice(0, 5)) {
    snapshot = engine.ingest(event);
  }
  assert.equal(snapshot.selected, null, "ambiguous start should not select too early");
}

{
  const scenario = scenarios.find((item) => item.id === "wrong-display-name");
  const engine = new CandidateIdentifier(scenario.context);
  let snapshot = engine.snapshot();
  for (const event of scenario.events) {
    snapshot = engine.ingest(event);
  }
  const interviewer = snapshot.participants.find((participant) => participant.id === "p1");
  assert.ok(interviewer.evidence.some((item) => item.signal === "known-interviewer"), "interviewer signal should be present");
  assert.ok(interviewer.probability < snapshot.selected.probability, "interviewer should rank below candidate");
}

console.log("All candidate identifier tests passed.");
