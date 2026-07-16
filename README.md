# Sherlock Candidate Identification Prototype

This is a working prototype for the Sherlock internship challenge: identify the interview candidate in a live meeting using multiple weak real-time signals, update confidence continuously, and explain why the system selected a participant.

The demo is intentionally self-contained. It does not need cloud APIs, model keys, or a backend, which makes it reliable for review and easy to run locally.

## Run The Demo

Open `index.html` in a browser.

Optional local server:

```bash
python -m http.server 4173
```

Then open `http://localhost:4173`.

## Run Tests

```bash
node tests/candidateIdentifier.test.mjs
```

## What It Demonstrates

- Real-time confidence updates as meeting events arrive.
- Candidate selection from participant metadata, audio activity, transcript cues, and meeting behavior.
- Handling of wrong display names, missing emails, observers, interviewer confusion, display-name changes, and ambiguous starts.
- Explainability: every participant score is backed by evidence with positive and negative signals.
- Graceful uncertainty: the UI shows `Need more evidence` until the confidence margin is strong enough.

## Assumptions

- Sherlock receives separate participant streams and speaker-attributed transcript segments.
- External metadata is available: candidate name/email, schedule, calendar invite, and interviewer names.
- The prototype uses simulated events to stand in for Google Meet, Teams, or Zoom SDK events.
- In production, each signal could be powered by API events, speech models, face verification, voice matching, behavioral models, and LLM-based transcript analysis.

## Repository Structure

```text
index.html
src/
  app.js
  candidateIdentifier.js
  scenarios.js
styles.css
tests/
  candidateIdentifier.test.mjs
ARCHITECTURE.md
EVALUATION.md
```

## Demo Script

1. Start with the `Wrong display name` scenario.
2. Click `Play` and watch confidence begin low because several participants are plausible.
3. Notice how the system avoids blindly trusting display name.
4. Continue until transcript and behavior signals identify the candidate.
5. Switch to `Ambiguous start` and show that the system withholds a hard answer until the margin improves.
6. Open the explanation panel for the selected participant and discuss how each signal contributed.

## Production Extensions

- Add face and voice enrollment from the application flow.
- Add LLM extraction for candidate-specific transcript evidence.
- Add online calibration from labeled interview outcomes.
- Add platform adapters for Meet, Teams, and Zoom.
- Persist evidence with event timestamps for auditability and support review.
