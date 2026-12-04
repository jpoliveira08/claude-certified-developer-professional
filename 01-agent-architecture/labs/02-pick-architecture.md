# Lab 01·2 · Workflow or agent? Let the data decide

(~15 min, offline, optional extra)

## Big picture

- A support bot answers every ticket with an AI AGENT; finance says it costs too much.
- AGENT = the model decides each step. Flexible, about $0.04 per ticket.
- WORKFLOW = your code runs fixed steps (look up order, apply policy, reply). Rigid, about $0.01 per ticket.
- A workflow can FAIL on tickets that don't fit its steps.
- Question: for which KINDS of ticket is the workflow good enough, and how much does that save? Answer with log numbers, not gut feeling.

## Key terms

| Term | Meaning |
| --- | --- |
| task type | Kind of ticket: `refund`, `status`, `weird`. |
| run | One handled ticket (type, success, cost in dollars). |
| share | Fraction of all tickets of this type (0.70 = 70%). |
| success rate | Fraction of runs that solved the ticket. |
| hybrid | Workflow where it is good enough, agent for the rest. |
| "5 points" | 5 percentage points (0.96 vs 0.91). A tolerance the lab picks. |

## Data

- `agentRuns`: 200 seeded fake agent runs. Same output every time.
- `workflow`: per-type success rate and cost measured separately. `weird` is only 55%.
- We decide PER TYPE, not per ticket. In production a classifier would label each ticket's type; this lab skips it and assumes types are known.

## Worked example

100 tickets: 70 refund, 25 status, 5 weird.

```text
All-agent: 100 x $0.04                          = $4.00
Hybrid   : 70 x $0.01 + 25 x $0.01 + 5 x $0.04  = $1.15   (about 70% saved)
```

Weird stays on the agent: the workflow would fail about 45% of them (55% vs the agent's 90%).

## TODOs

`logs --1--> row per type --2--> choice per type --3--> total cost per design`

| TODO | Input -> output | Why |
| --- | --- | --- |
| 1 `summarize()` | 200 runs -> `share`, `successRate`, `avgCost` per type | Per-type numbers can be compared; raw rows can't. |
| 2 `choose()` | one type -> `'workflow'` or `'agent'` | Cheap alone is not enough; reliable alone gives no savings. |
| 3 the loop | per type, add to two totals | Weighting by share makes common types count more. |

- TODO 2: `'workflow'` only if `cheaper` (workflow cost < agent avgCost) AND `reliable` (workflow successRate >= agent successRate - 0.05).
- TODO 3: `allAgent += share x agent avgCost`; `hybrid += share x (workflow cost if picked, else agent avgCost)`.

## Done when

- All checks print PASS.
- Roughly: `refund: workflow`, `status: workflow`, `weird: agent`, `allAgentPerRequest ~ 0.04`, `hybridPerRequest ~ 0.011`.
- You filled in the reflection at the bottom of the `.ts`.

## Stuck?

- Open `01-agent-architecture/README.md`, topic 1 "Workflow vs agent".
- TODO 1: group by `run.type`, then compute three numbers per group.
- TODO 2: compute `cheaper` and `reliable` as booleans, combine with `&&`.
- TODO 3: copy the two formulas almost word for word.

```bash
node 01-agent-architecture/labs/02-pick-architecture.ts
```
