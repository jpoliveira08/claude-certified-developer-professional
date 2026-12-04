# Lab 04.3: Find the change, mitigate, make sure it can't repeat silently (~25 min, offline)

Run: `node 04-debugging-incidents/labs/03-incident-timeline.ts`

## Big picture

- 13:10: the assistant's error rate jumps from about 1% to about 8%.
- Incident loop: TRIAGE -> MITIGATE -> COMMUNICATE -> POSTMORTEM -> CLOSE THE LOOP.
- This lab computes: when it started (TODO 1), the prime suspect (TODO 2), the alert threshold that would have caught it (TODO 3).
- Mitigate FIRST: you don't need the root cause to roll back the suspect.
- Question answered: what changed, what do we do now, how do we notice sooner?

## Words used

| Term | Meaning |
| --- | --- |
| error rate | Fraction of failed requests in a window (0.08 = 8%) |
| series | Error rate every 5 minutes: `{ at, rate }` points |
| `at` | Minutes since midnight (13:10 = 790) |
| blip | One abnormal point that goes away |
| baseline | Normal behaviour: the points before 13:00 |
| sd | Standard deviation, how much the baseline wobbles |
| mean + 3 sd | Standard alert line |
| change log | What was deployed and when |
| model alias | Name like "latest" that can move to a new model version silently |
| pin | Fix an exact model version; the mitigation here |
| postmortem | Blameless write-up: timeline, cause, changes |
| regression eval | Saved test that fails if this problem returns |

## The simulation

- `changes`: 09:10 prompt v12, 11:40 SDK upgrade, 13:05 model alias moved, 14:20 dashboard color.
- `series`: 25 points, 12:00 to 14:00, seeded wobble. 12:00-13:05 about 1%, 13:10-14:00 about 8%.
- `baseline`: the 12 points before 13:00.
- Simplified: the jump starts one step after the change; real effects are gradual or partial. "Most recent change" is a first guess, confirm by replaying old vs new (Lab 2). Real alerts also need minimum traffic.

## Worked example (not the lab's data)

- TODO 1: rates `[0.01, 0.09, 0.01, 0.09, 0.09]`, threshold 0.02. Index 1 is a blip. Index 3 and 4 are both above, so the start is index 3's time.
- TODO 2: changes 09:10, 11:40, 13:05, 14:20, start 13:10. Keep those at or before 13:10, the latest is 13:05.
- TODO 3: baseline `[0.01, 0.01, 0.012, 0.008]`: mean 0.01, variance 0.000002, sd 0.0014, threshold 0.01 + 3 * 0.0014 = 0.0142.

## Your TODOs

Chain: baseline -> TODO 3 -> threshold -> TODO 1 -> start -> TODO 2 -> suspect -> mitigation.

| TODO | Input -> output | Why |
| --- | --- | --- |
| 3 `alertThreshold(baseline)` | normal rates -> number | Threshold learned from your own data |
| 1 `incidentStart(series, threshold)` | series + threshold -> start minute or -1 | Exact start to compare with the change log |
| 2 `suspectChange(changes, startMinute)` | change log + start -> change or undefined | "What changed?"; mitigation text depends on it |

## Done when

- All 3 checks print PASS.
- A correct run prints roughly:

```
{ threshold: '0.0123', start: '13:10', suspect: { at: 785, what: 'model alias moved to a new model version' } }
Mitigation: Pin the previous model version (roll back the alias), then investigate with evals.
```

- The starter: threshold 1, start -1, suspect undefined, 3 FAILs.
- You wrote the postmortem lines at the bottom of the `.ts`.

## Stuck?

Open `04-debugging-incidents/README.md`, topic 3 "Incident response loop".

1. Do TODO 3 first, then 1, then 2.
2. TODO 3: mean, then sd (square distances, average, `Math.sqrt`), return mean + 3 * sd.
3. TODO 1: loop to `length - 1`; `?.` is safe past the end.
4. TODO 2: `.filter()` to at or before start, `.sort()` newest first, take `[0]`.
