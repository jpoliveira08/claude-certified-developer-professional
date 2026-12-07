# Topic 3 · Durable execution

Module: [01 Agent architecture](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Checkpoint**: save the message history after each completed step. **Resume**: load it and continue from the last checkpoint.
- Save only at a consistent point, after each `tool_use` has its matching `tool_result`. A history ending in an unanswered `tool_use` is invalid, and the API rejects it.
- **Idempotent** means running an action twice has the same effect as running it once. You need it because a resumed agent may repeat its last tool call.
- Example: the email is sent, the crash hits before the checkpoint is saved, and on resume the customer gets two emails. Fix: a stable idempotency key (e.g. `refund-email + order A-1001`) that the receiving service checks. A key kept only in your own memory is lost in the crash.
- Memory: short-term means the messages in the context; long-term means data stored outside it (memory tool, files, DB) and loaded when needed.
- A session resumed on a newer model can behave differently, so re-run your evals instead of assuming equivalence.

## In the barbershop
- Try **S09 concurrent_messages**: press "rajada (3 msgs)" in the customer chat, then check in `/obs` that the turns ran one after another. See [SCENARIOS](../../barbershop/SCENARIOS.md).
- Try **S10 duplicate_message**: send the same booking text twice and check that only one booking exists. See [SCENARIOS](../../barbershop/SCENARIOS.md).

## Check yourself

**Q1.** A data-export agent runs for two hours. After a crash, the saved history ends with a `tool_use` block that has no `tool_result`, and the API rejects it on resume. What should the team change?
A. Save a checkpoint before every tool call, so the `tool_use` is always the last saved item.
B. Delete the trailing `tool_use` block by hand and resend the history.
C. Lower the agent's max turns so it never reaches a tool call.
D. Save the checkpoint only after each `tool_use` has its matching `tool_result`.

**Q2.** A payment agent emails a receipt, then crashes before its checkpoint is saved. On resume it sends the receipt again. The fix must hold even if the crash happens again. Which option is best?
A. Keep the idempotency key in the agent's in-memory map and check it before each send.
B. Increase the timeout so the crash is less likely to fall between the send and the checkpoint.
C. Give each email a stable business key (such as receipt + order ID) that the email service checks, and have it reject repeats.
D. Run two copies of the agent so one always finishes first.

**Q3.** A team upgrades the model behind an agent that runs for days on support cases. Saved sessions resumed on the new model now behave differently. Which action is best?
A. Assume equivalence, since the saved messages are the same text.
B. Re-run your evals against the new model before relying on resumed sessions.
C. Keep only long-term memory and discard the message history to avoid the change.
D. Move all saved sessions back to the old model permanently and never upgrade.
