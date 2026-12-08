# Topic 2 · Multi-agent orchestration

Module: [01 Agent architecture](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Supervisor/worker**: one agent plans and delegates; workers handle focused subtasks. Example: a research supervisor gives three workers one source each, then merges their findings.
- **Parallel dispatch**: independent subtasks run at once. Faster, but each worker pays for its own context, so total tokens go up.
- **Context isolation**: each subagent has its own context window and returns only a summary, which keeps the supervisor's context small. Risks: the summary loses detail, and a vague brief ("look into the bug") makes the worker solve the wrong problem.
- **Inter-agent failures**: a worker returns nothing, the wrong format, or loops forever. Add timeouts, max turns and a fallback.
- **Human-in-the-loop (HITL)**: a human approves before irreversible or high-risk actions, such as paying, deleting or emailing externally.
- Common confusion: more agents is not automatically better. Each extra agent adds cost and another place for things to go wrong.

## How to spot it in a scenario
- **One agent is overloaded**: its context keeps filling, or it handles several unrelated jobs. Signal: splitting into a supervisor and workers is on the table.
- **A hand-off is the source of the error** ("the summary left out the amount", "the worker solved another problem"). Signal: fix the brief going in and the summary coming back.
- **Subtasks are independent** ("three sources, none needs another's result"). Signal: parallel dispatch is possible. It saves time, not tokens.
- **The action is irreversible or external** ("pay", "delete", "email a customer"). Signal: a human approval step (HITL) must come before it runs.

## How to solve it
1. **Check whether splitting is needed at all.** Why: each extra agent adds cost and a new failure point. Split only when one agent is overloaded or the subtasks are truly independent.
2. **Write each brief with the exact question, the source, and the return format.** Why: a vague brief ("look into the bug") makes the worker solve a different problem, and a missing format makes the summary lose facts.
3. **Log what each worker received and what it returned.** Why: this is the only way to tell whether the brief or the summary lost the fact.
4. **Set limits on every worker: timeout, max turns, and a fallback.** Why: a worker that returns nothing or loops forever stalls the supervisor.
- **Rule:** if the error is in a hand-off, fix the brief and the return format. If the action is irreversible, put a human approval before it, whatever the number of agents.

## Worked scenario
A supervisor asks a worker: "Check the refund policy." The worker returns "Refunds are allowed." The supervisor tells a customer, who was asking after 45 days, that the refund is fine. The policy actually allows refunds only within 30 days. What is the best change?
- A. Give the supervisor a bigger model. Wrong: the fact was lost in the hand-off, and a smarter supervisor cannot recover a detail the worker never returned.
- B. Add a fourth worker that checks the policy too. Wrong: it doubles the cost for one question and still does not tell the worker what to return.
- C. Change the brief to "Quote the refund rule with its time limit and its section number," and log the brief and the return. Best: the worker returns "within 30 days, section 4.2", and a mismatch with the customer's 45 days is now visible.
- D. Pass the full policy document into every worker. Wrong: each worker pays for the whole document again, and the return is still unchecked.

## Wrong answers the exam uses
- **"Add more workers."** Adds cost and failure points. It does not fix a vague brief or a lossy summary.
- **"Run everything in parallel."** Faster, but total tokens rise. It does not make a wrong summary right.
- **"Give every worker the full transcript."** Each worker pays for the whole context again, and the return is still not checkable.
- **"Use a bigger model for the supervisor."** The fact was lost in the hand-off, not in the supervisor's reasoning.

## In the barbershop
- Try **S17 approval_gate**. Setup first: with `approval_mode` = `0`, book a corte for tomorrow at 10:00 in a new chat (send `Quero um corte amanhã às 10h`, then wait for the confirmation).
- Then set `approval_mode` = `1`, send `Cancela meu horário de amanhã.`, then send `Sim.`
- **See**: the booking is still confirmed on `/barber`. The **Aprovações** panel lists one pending cancel. Click **Aprovar** to cancel it (the customer gets a message in the chat), or **Negar** for the other outcome. See [SCENARIOS](../../barbershop/SCENARIOS.md).

## Check yourself

**Q1.** A single agent handling support tickets is overloaded. The team splits it into a supervisor and three workers. Quality drops: one worker's summary omits a refund amount, and another worker solved a different problem than the customer raised. Which step best finds the cause?
A. Add a fourth worker so each summary has more redundancy.
B. Log exactly what each worker received and exactly what it returned, and compare both with the original ticket.
C. Raise every worker's output limit so summaries are never cut short.
D. Let the supervisor pass the full raw transcript to every worker so nothing is lost.

**Q2.** A research task has three independent source reads that would take minutes if run one after another. The team wants to run them at the same time. Which trade-off should they accept and check?
A. Run them one after another, because parallel dispatch always makes answers less accurate.
B. Run them in parallel and expect total token cost to fall, since each worker has less to read.
C. Run them in parallel and skip timeouts, since independent workers never fail.
D. Run them in parallel: overall time drops, but total token use rises because each worker pays for its own context.

**Q3.** An agent is about to issue a refund and send an external email to a customer. The team wants the safest design. Which option is best?
A. Pause for a human to approve the refund and the external email before either runs.
B. Let the worker run both actions, then have a second agent review the transcript afterwards.
C. Add a timeout so the worker stops if the payment call takes too long.
D. Give the worker a fallback reply and let it send the email if the refund fails.
