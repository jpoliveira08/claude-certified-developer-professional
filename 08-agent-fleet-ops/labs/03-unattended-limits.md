# Lab 08.3 - An agent that runs at 3 a.m. with nobody watching

~25 min, offline. Run: `node 08-agent-fleet-ops/labs/03-unattended-limits.ts`

## Big picture

- When the build on `main` fails, a CI event starts a job on a CI runner.
- The job runs a coding agent in **headless** mode (`claude -p "investigate the failing test and open a fix PR"`): no human, no permission prompts.
- One night an agent re-ran the same failing test 4,000 times. At the lab's fake $0.01 per step that is $40 for nothing.
- Fix: a **runner** (your code, outside the agent) counts steps and dollars, reports progress, and **escalates** to a human when a limit is hit.
- Question: how do you let an agent work alone, safely?

## Words

| Term | Meaning |
| --- | --- |
| unattended | Running with no human watching |
| headless mode | Non-interactive Claude Code from a script or CI |
| step | One unit of agent work (a model call plus its tool) |
| limits | `maxSteps` 10 and `maxCostUsd` 1.00 in this lab |
| notify | Function that tells a human or log (here: collects strings) |
| escalate | Hand the problem to a human |
| runner | The wrapper loop `runUnattended` that supervises the agent |
| overshoot | Spending past the limit because cost is known only after a step |
| scoped permissions | Least privilege: only the tools and folders the job needs |
| checkpoint | Saved progress so work can be continued |

## Simulation

- An agent is a function `agent(step) -> { done, costUsd, summary }`.
- Three fake agents (do not edit):
  - `finishesIn3`: $0.10 per step, done on step 3 (healthy).
  - `loopsForever`: $0.01 per step, never done.
  - `expensive`: $0.60 per step, never done.
- Skipped: hanging steps (reflection Q3), real notifications, permissions and checkpoints.

## Worked example

Limits: maxSteps 3, maxCostUsd $0.50. Agent costs $0.30 per step, never finishes.

```text
step 1: 1 > 3? no. $0.00 >= $0.50? no. run, spent $0.30, notify "step 1: ..."
step 2: 2 > 3? no. $0.30 >= $0.50? no. run, spent $0.60, notify "step 2: ..."
step 3: 3 > 3? no. $0.60 >= $0.50? YES -> notify "ESCALATE: budget exhausted ($0.60)", stop
```

Report: escalated, 2 steps, $0.60. It overshot by $0.10 because the check runs before a step.

## TODO

`runUnattended(agent, limits, notify)` returns a `Report`. For each step 1, 2, 3, ... in this order:

1. Before running:
   - `step > limits.maxSteps` -> notify `ESCALATE: step limit reached after N steps`, stop.
   - `costUsd >= limits.maxCostUsd` -> notify `ESCALATE: budget exhausted ($X)`, stop.
   - N is steps executed; X is total cost with 2 decimals.
2. Run: call `agent(step)`, count it, add its cost, notify `step N: <summary>`.
3. If done: notify `DONE: <summary>`, stop.

Report: `{ status: 'done' | 'escalated', steps: steps executed, costUsd: total spent }`.

Why: limits stop loops and runaway spend, notify makes the night visible, ESCALATE tells a human to take over.

## Done when

- All 6 checks print PASS.
- A correct run prints roughly:

```text
a: { status: 'done',      steps: 3,  costUsd: 0.3 }
b: { status: 'escalated', steps: 10, costUsd: 0.1 }
c: { status: 'escalated', steps: 2,  costUsd: 1.2 }
b notifications: [ 'step 10: re-running the same failing test', 'ESCALATE: step limit reached after 10 steps' ]
```

- Float noise such as 0.30000000000000004 is fine.
- Before coding: every agent returns 'done' with 0 steps and 5 checks fail.
- Reflection questions answered (model answers in `labs/ANSWERS.md`).

## Stuck?

Open `08-agent-fleet-ops/README.md`, topic 3 "Unattended and event-driven operation".

1. Use the suggested shape in the TODO comment and fill the notify texts.
2. Limit checks come before `agent(step)`; the done check comes after.
3. Report `steps` (executed), not `step` (loop counter); they differ when you escalate.
