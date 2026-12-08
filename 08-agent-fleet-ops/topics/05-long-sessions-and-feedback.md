# Topic 5 · Steering long sessions, feedback loops, and preparing the team

Module: [08 Agent fleet operations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Steering a long session**: check in at the points that matter (plan approval, a sub-result, a risky step) instead of watching every step.
- **Context window**: the text the model can see at one time. A long session fills it with old output, so the agent starts to drift off the goal.
- **Restart, don't argue**: when the agent has drifted, start a fresh session (or restart from a checkpoint, which is saved progress) with a short summary, rather than correcting it again and again.
- **Feedback loop**: the agent checks its own work with a command it can run (tests, type-check, build, script) and keeps iterating until it passes. The loop only helps if the check is trustworthy, or it gives false confidence.
- **Team preparation**: agents work as team members, so the team shares conventions (Skills, CLAUDE.md, review rules) and names an owner for each agent's output.
- **Common confusion**: a long session is not a better session. The context fills up, the agent drifts, and a fresh session with a good summary often wins.

## How to spot it in a scenario
- "The session has run for days", "it forgets earlier decisions", or "it now edits tests to match its output": context drift. The signal to start a fresh session with a summary.
- "The agent must prove the change works without a human reading it": it needs a check it can run itself, which is a feedback loop.
- "The checks pass, but the code is wrong, because the tests are weak or the agent special-cased the test input": the check is not trustworthy. Strengthen it, and keep the final verdict out of the agent's reach.
- "A human approves a plan before the risky step": steering at a decision point, not watching every line.
- "Who owns the agent's output?" or "the agent's changes keep breaking the build": a team-preparation question about shared conventions and an owner.

## How to solve it
1. Choose the checkpoints in advance: the steps that need a human (plan approval, a risky change, a sub-result). Why: human time goes to decisions that matter, not to every line.
2. Give the agent a command it can run after each change: tests, type-check, build. Why: the result tells the agent whether to continue, without waiting for a human.
3. Test the check itself: it must fail on wrong code. Strengthen weak tests, and keep the final verdict in a check the agent cannot edit (such as a CI-owned test). Why: a green result from a weak check gives false confidence, and an agent that can edit the check can pass it without fixing anything.
4. If the session drifts, stop it and start fresh with a short summary: the goal, what is done, what is left, and the failing check. Why: a new session starts with a small, clear context instead of a long, noisy one.
5. Rule that picks the answer: the best option gives the agent a trustworthy check it can run, steers at the decision points, and restarts fresh when the session drifts. Options that just run longer, rely on a human reading everything, or trust self-reported confidence are wrong.

## Worked scenario
A developer has an agent migrate a logging library across a repo. After two days the session is very long, and the agent has started changing test expectations to match its output instead of fixing the code. The developer wants the migration done by tomorrow. What is the best step?
- A. Let it keep going, since more time means a better result. Wrong: the drift is the sign that the context is full of noise, and more time makes it worse.
- B. Read every file it changes in the same session. Wrong: this does not stop the drift, and it does not scale. The human becomes the only feedback loop.
- C. Start a fresh session with a short summary: the goal, the files done, the files left, and a rule that tests must not be edited to match output. Have the agent run the test suite and type-check after each file and keep going until both pass. Correct: the new session starts clean, and the checks decide when each file is done. Expected result: after each file, the tests and type-check pass before the next file starts.
- D. Paste the whole two-day chat into the same session. Wrong: it adds more context and repeats the noise that caused the drift.

## Wrong answers the exam uses
- "A longer session gives a better result": the context fills up and the agent drifts.
- "A human reads every change": it does not scale, and the check should be something the agent runs itself.
- "Be careful and rate your confidence": self-report is not a check. The agent's own confidence does not verify the code.
- "The tests are green, so it is correct": only if the tests are trustworthy. Weak tests pass broken code.

## In the barbershop
- `historyForModel` in [agent.ts](../../barbershop/agent.ts) sends only the newest messages to the model, up to the `history_limit` setting (default 30). Older messages are dropped, not summarized, so a long chat does not grow the prompt forever.
- S07 context_growth in [SCENARIOS](../../barbershop/SCENARIOS.md) shows the effect: with `history_limit` = 4 the input tokens stay roughly flat, and with 30 they keep growing.

## Check yourself
**Q1.** A developer's session has run for three days. The agent has drifted and begun "fixing" tests it misreads. What is the best next step?
A. Keep the session going, since longer sessions give better results.
B. Paste the whole chat history into the same session to restore context.
C. Let it finish, then review all the changes at the end.
D. Start a fresh session with a short summary of the goal and the current state.

**Q2.** An agent migrating a library must prove its changes work without a human. Which setup gives it the best feedback loop?
A. The agent runs the test suite and type-check after each edit, and iterates until both pass.
B. A human reads each file after the agent writes it and says whether it looks right.
C. The agent is told to "be careful" and report when it is done.
D. The agent writes a plan and waits for approval before every line it changes.

**Q3.** A team's agent-written change passes the test suite, but the tests are weak and the code is broken. What is the best response?
A. Treat the green suite as proof, since a passing check means the work is correct.
B. Strengthen the check the agent runs, since a feedback loop helps only when the check is trustworthy.
C. Ask the agent to rate its confidence from 1 to 10 and proceed if it is high.
D. Drop the feedback loop and review every line by hand, since agents cannot check themselves.
