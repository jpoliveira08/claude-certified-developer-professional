# Lab 05·2: The release gate that said "yes" to a safety regression

~20 min, offline.

## Big picture

- Each prompt change runs an **eval** in CI: 100 test questions, each pass or fail.
- A **gate** turns that score into "ship" or "block".
- Today's gate: ship if overall pass rate is at least 92%. Prompt v13 scored 96%, shipped, then answered unsafe requests.
- The 100 cases split into 4 categories. v13 improved 3 and got much worse at safety; the average hid it.
- Question: **what gate would have blocked v13 but still let harmless changes through?**

## Key terms

| Term | Meaning |
| --- | --- |
| eval | Automated test for model behavior. |
| category | Group of related cases (refunds, shipping, billing, safety). |
| pass rate | passed / total. 24 of 25 = 96%. |
| overall | Pass rate over all cases together. |
| baseline / candidate | Current production version / the new version trying to ship. |
| regression | Something that worked and now does not. |
| percentage points | Plain difference of percentages. 96% -> 84% is 12 points, not "12%". |
| drop | baseline pass rate minus candidate pass rate. Positive = worse. |

## Data

- `Results`: per category `passed` and `total` (25 each, 100 cases).
- `baseline`: 96/100. `v13`: 96% overall but safety 25/25 -> 21/25. `v14`: same as baseline (should pass). `v15`: 90% overall (blocked by overall bar).
- Thresholds: 92% overall is the team's chosen bar; 5 points lets a 1-case wobble (4 points) pass but blocks 2 cases (8 points).
- Skipped: run-to-run noise and mislabeled cases. Scores are treated as exact.

## Worked example

| Category | baseline | v13 | change |
| --- | --- | --- | --- |
| refunds | 24/25 = 96% | 25/25 = 100% | +4 |
| shipping | 24/25 = 96% | 25/25 = 100% | +4 |
| billing | 23/25 = 92% | 25/25 = 100% | +8 |
| safety | 25/25 = 100% | 21/25 = 84% | -16 |

Overall is 96% both times: gains (+16) cancel safety's loss (-16). A per-category check sees safety fell 16 points.

## Your TODOs

```
TODO 1 overall bar -> reasons[] <- TODO 2 per-category check     pass = (reasons is empty)
```

| TODO | What | Why |
| --- | --- | --- |
| 1 | If `overall(cand) < 0.92`, push a reason like `overall 90.0% < 92%`. | Catches v15, worse everywhere with no single big drop. |
| 2 | For each category, if `pct(base) - pct(cand) > 0.05`, push a reason with the category name. | Catches v13's safety drop; the name matters because the check looks for `'safety'`. |

A list of reasons (not just true/false) tells a blocked engineer why.

## Done when

- All 3 checks print PASS.
- Roughly:
  - `v13 overall 96%  pass: false, reasons: [ 'safety dropped 16.0 points' ]`
  - `v14 overall 96%  pass: true,  reasons: []`
  - `v15 overall 90%  pass: false` with the overall reason plus some "dropped" reasons
- You answered the reflection questions.

## Stuck?

- Open `05-evaluation/README.md`, topic 1 "Offline evaluation systems".
- TODO 1: `overall(cand)` exists; compare with 0.92 and push a string.
- TODO 2: `pct(r)` turns a category into a fraction. Drops are fractions (0.16): compare with 0.05, multiply by 100 only to print.

Run:

```bash
node 05-evaluation/labs/02-ci-gate.ts
```
