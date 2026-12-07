# Topic 1 · Workflow vs agent: which to build

Module: [01 Agent architecture](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Workflow**: your code fixes the steps in order (classify, retrieve, draft, check). Cheap, predictable, easy to test.
- **Agent**: the model picks the next step in a loop until it decides it is done. Flexible, but costlier and less predictable.
- Start simple: single call, then workflow, then agent. Move up only when log data show the simpler option fails.
- Decide per kind of task. A cheap **classifier** (a small step that labels each incoming task) routes it; a wrong label sends a hard task down the rigid path.
- Example: a "where is my order?" ticket costs about $0.01 as a workflow; a multi-issue ticket costs about $0.04 as an agent.
- Common confusion: "agent" does not mean "better". It means model-driven control flow, which costs more. A hybrid (workflow for the common 95%, agent for the unusual 5%) is normal.

## In the barbershop
- Try **S16 workflow_vs_agent**: set `mode=workflow`, run the evals in both modes, and compare the cost per turn in `/obs`. See [SCENARIOS](../../barbershop/SCENARIOS.md).

## Check yourself

**Q1.** A team's logs show that 90% of refund requests follow the same path: look up the order, check policy, send the reply. Their agent handles these at about $0.04 each, while a fixed workflow would give the same result for about $0.01. Which design is best?
A. Keep every request on the agent, since agents are always more accurate than workflows.
B. Give the agent more tools so it can finish each case in fewer turns.
C. Use a classifier to send common refunds to a fixed workflow and only unusual ones to the agent.
D. Run three agents in parallel on every refund to speed up the reply.

**Q2.** A new team wants a ticket assistant and plans to start with a free-running agent. Which approach follows the advice on how to begin?
A. Begin with a single model call, and move to a workflow, then an agent, only when logged cost and quality data show the simpler option fails.
B. Begin with a fully autonomous agent, because the model adapts better than fixed code.
C. Build a separate agent for each ticket type up front, so no data is needed later.
D. Begin with a multi-agent system, since it is the most capable design.

**Q3.** A classifier labels each incoming task as "simple" or "hard". Several hard tasks are sent down the rigid workflow and fail. Which fix is best?
A. Remove the classifier and send every task to the workflow to keep costs predictable.
B. Remove the classifier and send every task to the agent, since the agent will sort them out.
C. Raise the workflow's temperature so it can improvise on hard tasks.
D. Check the classifier's labels against logged outcomes, and route tasks that look hard to the agent.
