# Topic 3 · Unattended and event-driven operation

Module: [08 Agent fleet operations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Unattended agent**: runs with nobody watching, toward a goal, on a schedule (nightly dependency updates), or on an event (CI fails, the agent investigates, then opens a fix PR).
- **Headless mode**: Claude Code run from a script or CI job, with no one at the keyboard.
- **Runner**: the script or CI job that starts the agent and watches it. **Runner controls** are the limits enforced there: scoped permissions, budget, turn (step) and time limits, checkpointing (saved progress to resume from), notification and escalation (handing a stuck or risky case to a human).
- Example: a limit of 10 steps and $1.00. A looping agent that costs $0.01 per step stops after 10 steps ($0.10) and pages a human. Without the limit, 4,000 steps would cost $40. (Assumes a flat $0.01 per step; real steps vary.)
- **Common confusion**: a prompt can be ignored, but a counter in the runner cannot. Escalation is not failure: a stuck agent that clearly asks a human is the intended outcome.

## How to spot it in a scenario
- "Runs at night", "in CI", "nobody approves each step": the run is unattended, so the stops must be built into the runner, not left to a human.
- "The prompt says never spend more than $1", but it overspent: a rule in the prompt is not enforced. The fix is a counter in the runner.
- "The agent has admin rights or write access to every branch" in an unattended job: permissions are too broad. Scope them to the job's own branch and tools.
- "The agent stopped at its limit and posted a question for the team": this is escalation working, not a failure.
- "Retries until the build is green", with no step, time or spend cap: a loop with no stop condition.

## How to solve it
1. Define "done" and the allowed actions: the goal, the tools it may use, the branch it may push to. Why: the runner needs a clear end condition, and scoped permissions limit the damage if the agent goes wrong.
2. Set hard limits in the runner: maximum steps, maximum spend, maximum time. Why: only a counter outside the agent can guarantee a stop; the prompt cannot.
3. Save checkpoints as the work goes. Why: after a stop, a human or a new run continues from saved progress instead of starting over.
4. Notify with what happened, and escalate to a human when a limit is hit or a risky action appears. Why: an unattended run is only safe if someone learns the outcome and can act on it.
5. Rule that picks the answer: the best option enforces limits and scoped permissions in the runner, with checkpoints, notification and escalation. Options that rely on the prompt alone, widen permissions, or turn off logs are wrong.

## Worked scenario
A nightly job runs Claude Code headless. It investigates failing tests on a branch and opens fix PRs. Last Tuesday its prompt said "stop after 10 steps", but it ran 400 steps overnight, cost $38, and left three half-finished branches. What should the team change?
- A. Repeat the rule in the prompt in capital letters. Wrong: the rule was already in the prompt and was ignored. Stronger wording is still only a request.
- B. Enforce a step and spend counter in the runner, give the job write access only to its own branch, save checkpoints, and notify on any limit hit with an escalation to a human. Correct: the runner stops the agent at step 10 and posts the branch, the checkpoint and the reason. Expected result: the run ends at 10 steps, spend stays under the budget, and a human gets the message and decides the next step.
- C. Give the job admin permissions so it is never blocked. Wrong: this removes the limits that stop bad actions. An unattended job needs the narrowest access that does its task.
- D. Turn off logging so the run is cheaper. Wrong: logs are how the team finds out what happened. The cost came from the number of steps, not from the logs.

## Wrong answers the exam uses
- "A stronger prompt with MUST and NEVER": a prompt is a request, and the agent may ignore it.
- "Maximum permissions so it never blocks": an unattended run should have the narrowest access, so no human is needed to unblock it.
- "Retry until it works": there is no stop condition, so the loop can spend money for hours.
- "Turn off logs and notifications": this hides the run from the people who must act on it.

## In the barbershop
- `runReminders` in [agent.ts](../../barbershop/agent.ts) sends reminders on the fake clock with nobody watching; `POST /api/clock/advance` in [server.ts](../../barbershop/server.ts) triggers it and returns how many were sent.
- `MAX_STEPS = 6` in [agent.ts](../../barbershop/agent.ts) is a counter in the code, not in the prompt: `agentLoop` stops after 6 model calls for one turn and throws `step_limit_exceeded`. (The turn is started by a customer message, not by an unattended schedule, but the control is the same kind.)
- `handoff_to_barber` in [agent.ts](../../barbershop/agent.ts) is the escalation: the agent stops replying and a human barber takes over the conversation.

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
