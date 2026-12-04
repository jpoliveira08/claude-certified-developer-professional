# Lab 08.2 - When is the AI code reviewer allowed to block merges?

~20 min, offline. Run: `node 08-agent-fleet-ops/labs/02-shadow-review.ts`

## Big picture

- Agents write code faster than people can review it, so review is the bottleneck.
- An AI reviewer runs in CI and posts comments on each pull request (PR).
- It started in **shadow mode**: comments are visible, nothing is blocked, and you log how it compares with humans.
- Management now wants it to **gate** merges (a PR cannot merge until its comments are dealt with).
- Risk: too many false alarms and developers ignore or bypass the gate.
- Question: does the data say the reviewer is ready to gate, and if not, why not?

## Words

| Term | Meaning |
| --- | --- |
| shadow mode | Check runs and reports but cannot block |
| gate / gating | Making the check required, so failure blocks the merge |
| flagged | Number of AI comments on a PR |
| true positive | AI comment pointing at a real issue |
| humanIssues | Real issues the human reviewer found |
| caught | Human-found issues the AI also flagged |
| precision | Sum(truePositives) / Sum(flagged); low means many false alarms |
| recall | Sum(caught) / Sum(humanIssues); low means the AI misses things |
| sample | How many PRs the numbers rest on |

## Data

- `week2`: 12 PRs, noisy. Totals: flagged 48, truePositives 32, humanIssues 24, caught 12.
- `week10`: 60 PRs, tuned. Totals: flagged 180, truePositives 174, humanIssues 120, caught 90.
- Fake but fixed data, so output is identical every run.
- Assumptions: true positives are known for sure; humans are the yardstick though they miss things.
- Thresholds (at least 50 PRs, precision >= 0.9) are this lab's choice. 0.9 means about 1 false alarm in 10.

## Worked example

10 PRs, 20 comments, 15 real. Humans found 10 issues, AI flagged 6 of them.

```text
precision = 15 / 20 = 0.75
recall    =  6 / 10 = 0.60
ready?    10 < 50 PRs AND 0.75 < 0.90 -> NO, two reasons
```

## TODOs

```text
PR log --TODO 1--> { precision, recall } --TODO 2--> { ready, why[] }
```

| TODO | Input -> output | Why |
| --- | --- | --- |
| 1 `metrics(prs)` | `PR[]` -> `{ precision, recall }`; sum the columns over all PRs, then divide | Describes reviewer quality; TODO 2 needs precision |
| 2 `readyToGate(prs)` | `PR[]` -> `{ ready, why }`; ready only if both conditions hold | Reasons tell management what to fix |

TODO 2 conditions:

- Fewer than 50 PRs: reason must mention "sample".
- Precision below 0.9: reason must mention "precision".
- Why precision? A miss is no worse than today, but a false alarm that blocks a merge is a new cost.

## Done when

- All 5 checks print PASS.
- A correct run prints roughly:

```text
week 2  { precision: 0.667, recall: 0.5 }   { ready: false, why: [ 'sample too small...', 'precision 0.67 < 0.90' ] }
week 10 { precision: 0.967, recall: 0.75 }  { ready: true,  why: [] }
```

- Before coding: zeros are returned and week 2 is "ready".
- Reflection questions answered (model answers in `labs/ANSWERS.md`).

## Stuck?

Open `08-agent-fleet-ops/README.md`, topic 2 "Verification and AI code review".

- TODO 1: `sum(prs, 'truePositives')` adds one column; you need two sums per ratio.
- TODO 2: use two separate `if` statements (not else-if) so both reasons can appear for week 2.
