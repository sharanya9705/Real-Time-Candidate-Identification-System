# Evaluation

## Tested Scenarios

| Scenario | What it tests | Expected behavior |
| --- | --- | --- |
| Wrong display name | Candidate joins as a device name and later speaks | Avoids trusting display name; selects candidate after transcript and behavior evidence |
| Ambiguous start | Two non-interviewer participants look plausible early | Shows uncertainty until one participant accumulates stronger evidence |
| Name change | Candidate changes from nickname to real name | Confidence improves after display-name update |
| Silent observer | Observer joins silently with webcam off | Observer receives low score due to weak behavior and lack of candidate cues |

## Accuracy Approach

For the challenge prototype, evaluation is scenario-based rather than dataset-based. Each scenario has a known ground truth participant. Unit tests assert that:

- The right participant is selected by the end of the scenario.
- Confidence remains below the decision threshold when evidence is intentionally ambiguous.
- Interviewer-like transcript behavior reduces candidate probability.
- Explanations contain the signals responsible for the final decision.

## Limitations

- The prototype uses deterministic scoring rather than a trained model.
- Transcript cues are keyword based; production should use an LLM or classifier.
- Audio/video streams are simulated as events.
- Confidence is calibrated for demonstration, not from a labeled production dataset.

## Next Improvements

- Collect labeled historical meetings and calibrate weights with logistic regression or gradient boosting.
- Add face and voice verification against candidate consented enrollment data.
- Use LLM extraction for transcript intent, role inference, and candidate self-identification.
- Track model confidence drift across interview stages.
- Add human review workflow for low-confidence meetings.
