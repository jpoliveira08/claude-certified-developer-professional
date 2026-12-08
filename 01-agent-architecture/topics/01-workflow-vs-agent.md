# Topic 1 · Workflow vs agent: which to build

Module: [01 Agent architecture](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Workflow**: your code fixes the steps in order (classify, retrieve, draft, check). Cheap, predictable, easy to test.
- **Agent**: the model picks the next step in a loop until it decides it is done. Flexible, but costlier and less predictable.
- Start simple: single call, then workflow, then agent. Move up only when log data show the simpler option fails.
- Decide per kind of task. A cheap **classifier** (a small step that labels each incoming task) routes it; a wrong label sends a hard task down the rigid path.
- Example (illustrative numbers): a "where is my order?" ticket costs about $0.01 as a workflow; a multi-issue ticket costs about $0.04 as an agent.
- Common confusion: "agent" does not mean "better". It means model-driven control flow, which costs more. A hybrid (workflow for the common 95%, agent for the unusual 5%) is normal.

## How to spot it in a scenario
- **Most cases follow one fixed path** ("90% of refunds", "the same three steps each time"). Signal: a workflow may be enough for those cases.
- **Cost or quality numbers per task type** ("the agent costs 4x, same result"). Signal: the agent pays for flexibility that is not used.
- **Some cases have no fixed path** ("multi-issue, unpredictable"). Signal: keep an agent path for them; this is the hybrid answer.
- **A classifier (router) sends tasks to a path, and some hard tasks fail**. Signal: the fix is in the routing and its check, not in a bigger model.
- **The team picks a design before collecting any data**. Signal: the right answer starts with the simplest option and measures.

## How to solve it
1. **Group the tasks by type and count each type's share of traffic.** Why: the decision is made per type; one average hides a 90% path inside a mixed bag.
2. **For each type, compare cost and success: the simplest option against the agent.** Why: if the simple option gives the same success for less money, the agent is not needed for that type.
3. **Check whether the simple option fails on the unusual cases.** Why: if it does, those cases keep the agent, which gives you the hybrid.
4. **Check the router's labels against the logged outcomes.** Why: a wrong label sends a hard task down the rigid path, and only outcomes show it.
- **Rule:** move a task type to a workflow when its logs show one path and equal quality at lower cost. Keep the agent only for types where the fixed path fails.

## Worked scenario
A subscription-box company's support bot handles 2,000 tickets a month. In the logs, 1,700 are "where is my order?" tickets with the same two steps (look up tracking, reply), and 300 are multi-issue tickets with no fixed path. Assumed numbers: the agent costs $0.04 per ticket, a workflow costs $0.01 for the simple ones, and both resolve the simple tickets equally well. What should the team build?
- A. Keep the agent for all 2,000 tickets. Wrong: $80 a month, and 1,700 tickets pay 4x for no gain in quality.
- B. Replace everything with one fixed workflow. Wrong: the 300 multi-issue tickets have no fixed path, so they fail.
- C. Route with a classifier: "where is my order?" goes to the workflow, the rest to the agent, and check the labels against outcomes. Best: 1,700 × $0.01 + 300 × $0.04 = $29 a month, down from $80, with the same resolution.
- D. Run three agents in parallel on every ticket. Wrong: about three times the cost; the problem was the cost of one path, and more agents raise it.

## Wrong answers the exam uses
- **"The agent is more accurate, so keep it."** An agent is not better by default. With equal quality it only costs more.
- **"Send everything to the workflow to save money."** It saves on the common tickets but has no branch for the unusual ones, so those fail.
- **"Add more agents to speed it up."** More cost and more failure points. It does not decide which path a task should take.
- **"Trust the classifier."** A wrong label sends a hard task down the rigid path. The fix is to check its labels against outcomes.

## In the barbershop
- Try **S16 workflow_vs_agent**: set `mode` = `workflow`, send `Quero um corte amanhã às 10h.`, then set `mode` = `agent` and send the same message in a new chat.
- **See**: the workflow trace has one extraction call, then code runs the availability and booking steps, and one model call writes the reply. The agent trace has several model calls and `tool_call` spans. Compare total cost on `/obs`. See [SCENARIOS](../../barbershop/SCENARIOS.md).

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
