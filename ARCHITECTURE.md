# Architecture

```mermaid
flowchart LR
  Platform["Meet / Teams / Zoom events"] --> Normalizer["Event normalizer"]
  Metadata["Candidate, calendar, interviewers"] --> Context["Meeting context"]
  Normalizer --> Signals["Signal extractors"]
  Context --> Signals
  Signals --> Fusion["Evidence fusion engine"]
  Fusion --> Decision["Candidate decision"]
  Decision --> UI["Real-time UI and audit trail"]
  Fusion --> Audit["Evidence log"]
```

## Core Idea

The system treats candidate identity as a continuously updated belief, not a one-time rule. Every participant starts with a neutral prior. Incoming metadata and meeting events add weighted evidence.

Positive evidence examples:

- Display name resembles the scheduled candidate.
- Email or invite identity matches the candidate.
- Participant speaks after candidate-directed questions.
- Transcript contains first-person candidate introduction.
- Participant joins near the candidate slot and uses webcam.

Negative evidence examples:

- Participant matches an interviewer name or email.
- Participant behaves like an observer.
- Participant is screen sharing as a host.
- Transcript contains interviewer behavior such as asking questions or introducing the panel.

## Confidence

Each participant receives a score from accumulated evidence. Scores are converted into probabilities using softmax. The selected participant must pass both:

- Minimum confidence threshold.
- Minimum margin over the second-ranked participant.

If those are not met, the prototype reports `Need more evidence` instead of making an unsafe claim.

## Why This Is Practical

This approach is robust because no single signal is trusted completely. Candidate name can be wrong, display name can change, transcript can be noisy, and observers can join silently. Combining many weak signals lets the system improve as more data arrives while still explaining every decision.

## Production Shape

The prototype's `CandidateIdentifier` class is intentionally separate from the UI. A production service could keep the same boundary:

- Platform adapters emit normalized events.
- Signal extractors generate evidence.
- The fusion engine keeps participant beliefs.
- Downstream fraud detectors subscribe to the current candidate participant ID plus confidence.
