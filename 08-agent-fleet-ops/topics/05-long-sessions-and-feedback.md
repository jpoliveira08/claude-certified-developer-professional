# Topic 5 · Steering long sessions, feedback loops, and preparing the team

Module: [08 Agent fleet operations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Steering a long session**: check in at the points that matter (plan approval, a sub-result, a risky step) instead of watching every step.
- **Interrupt and restart**: when the agent drifts, restart from a checkpoint (saved progress) rather than arguing with a session that has gone off track.
- **Feedback loop**: the agent checks its own work with a command it can run (tests, type-check, build, script). A loop that checks itself converges; the check must be trustworthy, or it gives false confidence.
- **Team preparation**: agents work as team members, so the team shares conventions (Skills, CLAUDE.md, review rules) and names an owner for each agent's output.
- **Common confusion**: a long session is not a better session. Context fills up and the agent drifts, so a fresh session with a good summary often wins.

## In the barbershop
- `historyForModel` in [agent.ts](../../barbershop/agent.ts) sends only the last `MAX_HISTORY` (30) messages to the model, so a long chat does not grow the prompt forever.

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
