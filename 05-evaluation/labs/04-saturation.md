# Lab 05·4: An eval suite that always passes

~15 min, offline.

## Big picture

- A 40-case eval suite runs on every release. Scores look great, leadership says "quality is solved", users still complain.
- A test every version passes cannot tell good from bad, like an exam where everyone gets 100%.
- Such a suite is **saturated**. You check how many of the 40 cases still give signal.
- Question: **how much of this suite can detect a change, and what do we do with the rest?**

## Key terms

| Term | Meaning |
| --- | --- |
| eval suite / item | The set of test cases / one case. |
| release | One tested version of your prompt or model (6 here). |
| history | For one item, 6 booleans: did it pass in release 0..5? |
| never-failed | Passed in all 6 releases. Cannot detect a regression. |
| always-failed | Failed in all 6. Wrong expected answer, or truly unsolved. |
| informative | Passed in some, failed in others. The only items that react to change. |
| contamination | Test cases leaking into the prompt (e.g. few-shot), so the model has seen the exam. |

## Data

- `items`: 40 generated items with `id` and `history` (fixed, not random).
  - ids 0-33 always pass (34 items)
  - ids 34-37 flip, e.g. id 34 is pass pass FAIL pass pass FAIL (4 items)
  - ids 38-39 always fail (2 items)
- Per-release score is really 90-92.5%, not 95-100%; the point is the same.
- Releases are assumed to be run once and comparable (no noise).

## Worked example

| Item | History | Result |
| --- | --- | --- |
| X | P P P P | `every` true: never-failed |
| Y | F F F F | no true: always-failed |
| Z | P F P P | some true and some false: informative |

34 never-failed of 40 = 85% saturation. With the 2 always-failed, 36 of 40 never change; only 4 (10%) carry signal.

## Your TODOs

```
items -> TODO 1 never-failed    items -> TODO 2 always-failed    items -> TODO 3 informative
```

| TODO | Keep items whose history is | Why |
| --- | --- | --- |
| 1 `neverFailed` | every entry true | Saturated dead weight. |
| 2 `alwaysFailed` | every entry false | Likely bad label or real gap; also no change signal. |
| 3 `informative` | at least one true and one false | What the score really measures. |

## Done when

- All 3 checks print PASS.
- Roughly: `{ total: 40, neverFailed: 34, alwaysFailed: 2, informative: 4, saturation: '85%' }`
- You answered the reflection questions.

## Stuck?

- Open `05-evaluation/README.md`, topic 2 "Keeping a suite valid over time".
- TODO 1: `history.every(...)`. TODO 2: same, negated. TODO 3: two `.some` joined with `&&`.

Run:

```bash
node 05-evaluation/labs/04-saturation.ts
```
