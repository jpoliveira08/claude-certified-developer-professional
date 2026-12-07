# Topic 3 · Unattended and event-driven operation

Module: [08 Agent fleet operations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Unattended agent**: runs toward a goal, on a schedule (nightly dependency updates), or on an event (CI fails, agent investigates, opens a fix PR), with nobody watching.
- **Headless mode** (`claude -p "prompt"`): Claude Code run from a script or CI. It takes a prompt, runs, prints a result, and never waits for a human.
- **Runner controls**: scoped permissions, budget, turn (step) and time limits, checkpointing (saved progress to resume from), notification, and escalation (handing a stuck or risky case to a human).
- Example: with a limit of 10 steps and $1.00, a looping agent at $0.01 per step stops after 10 steps ($0.10) and pages a human. Without the limit, 4,000 steps would cost $40.
- **Common confusion**: limits live in the runner, not in the prompt, because a prompt can be ignored and a counter cannot. Escalation is not failure; a stuck agent that clearly asks a human is the intended outcome.

## In the barbershop
- `runReminders` in [agent.ts](../../barbershop/agent.ts) sends reminders on the fake clock with nobody watching; `POST /api/clock/advance` in [server.ts](../../barbershop/server.ts) triggers it.
- `handoff_to_barber` in [agent.ts](../../barbershop/agent.ts) is the escalation: the agent stops and hands the case to a human.

## Check yourself
**Q1.** A nightly CI agent fixes failing tests and opens PRs. Its prompt says "never spend more than $1 or take more than 10 steps." Last night it looped for hours. What is the right control?
A. Make the prompt rule stronger, with words like "MUST" and "NEVER".
B. Give the agent maximum permissions so it finishes in one step.
C. Enforce a step and budget counter in the runner around the agent, so it stops at the limit and pages a human.
D. Turn off logging so the loop does not fill the logs.

**Q2.** An agent hits its 10-step limit on a cache bug and posts to the team channel: "Stopped at step 10; I need a decision on the cache key." Someone calls this a failed run. What is the best response?
A. Raise the budget so the next run finishes without stopping.
B. Give the agent broader permissions so it can finish the fix alone.
C. Turn off notifications so the team stops seeing these messages.
D. The design is working: a stuck agent that escalates clearly to a human is the intended outcome.

**Q3.** An agent will run unattended in CI, investigating failed builds and opening fix PRs at night. Which setup is most important before it starts?
A. Scoped permissions, budget and turn limits, checkpointing, notification, and escalation to a human.
B. Maximum permissions, so it never blocks on a denied action.
C. Logging turned off, so the run is faster.
D. No limits, since the prompt already says when to stop.
