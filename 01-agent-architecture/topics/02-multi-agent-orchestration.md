# Topic 2 · Multi-agent orchestration

Module: [01 Agent architecture](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Supervisor/worker**: one agent plans and delegates; workers handle focused subtasks. Example: a research supervisor gives three workers one source each, then merges their findings.
- **Parallel dispatch**: independent subtasks run at once. Faster, but each worker pays for its own context, so total tokens go up.
- **Context isolation**: each subagent has its own context window and returns only a summary, which keeps the supervisor's context small. Risks: the summary loses detail, and a vague brief ("look into the bug") makes the worker solve the wrong problem.
- **Inter-agent failures**: a worker returns nothing, the wrong format, or loops forever. Add timeouts, max turns and a fallback.
- **Human-in-the-loop (HITL)**: a human approves before irreversible or high-risk actions, such as paying, deleting or emailing externally.
- Common confusion: more agents is not automatically better. Each extra agent adds cost and another place for things to go wrong.

## In the barbershop
- Try **S17 approval_gate**: set `approval_mode=1`, ask to cancel tomorrow's booking, then approve or deny it in the `/barber` Approvals panel. See [SCENARIOS](../../barbershop/SCENARIOS.md).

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
