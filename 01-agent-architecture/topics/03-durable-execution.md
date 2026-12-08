# Topic 3 · Durable execution

Module: [01 Agent architecture](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Checkpoint**: save the message history after each completed step. **Resume**: load it and continue from the last checkpoint.
- Save only at a consistent point: after each `tool_use` (the model's request to run a tool) has its matching `tool_result` (your reply). A history ending in an unanswered `tool_use` is missing the `tool_result` the API requires.
- **Idempotent** means running an action twice has the same effect as running it once. You need it because a resumed agent may repeat its last tool call.
- Example: the email is sent, the crash hits before the checkpoint is saved, and on resume the customer gets two emails. Fix: a stable idempotency key (e.g. `refund-email + order A-1001`) that the receiving service checks. A key kept only in your own memory is lost in the crash.
- Memory: short-term means the messages in the context; long-term means data stored outside it (memory tool, files, DB) and loaded when needed.
- A session resumed on a newer model can behave differently, so re-run your evals instead of assuming equivalence.

## How to spot it in a scenario
- **The run crashed, restarted, or timed out** ("a deploy restarted it at step 6 of 8"). Signal: the question is how to resume, not how to answer.
- **A side effect**: an action that changes the outside world and cannot be undone by running it again ("sends an email", "charges a card", "issues a refund"). Signal: a repeat repeats the effect for the customer.
- **The saved history ends with a `tool_use` and no `tool_result`**. Signal: the save happened at an inconsistent point, and the resumed history is missing a `tool_result`.
- **The model was upgraded** and resumed sessions now behave differently. Signal: re-run your evals before trusting the resumed work.

## How to solve it
1. **List the tools that have side effects.** Why: only these make a repeat harmful. A read-only lookup can safely run twice.
2. **Checkpoint only at a consistent point, after each `tool_use` has its `tool_result`.** Why: a save in the middle gives an invalid history on resume.
3. **Give each side effect a stable idempotency key (an id sent with the request that stays the same on retries) that the receiving service checks.** Why: after a crash the agent may repeat the call, and the service rejects the repeat. A key kept only in the agent's memory is lost in the crash.
4. **Re-run evals after a model change.** Why: a resumed session can behave differently on a newer model.
- **Rule:** the fix is a consistent checkpoint plus a key that the external service checks. A longer timeout or a plain retry is not a fix.

## Worked scenario
A returns agent refunds a card, then emails a shipping label. A deploy restarts it at step 6 of 8, after the refund succeeded but before the checkpoint was saved. On resume, the refund must not happen twice. What change is best?
- A. Checkpoint before every tool call. Wrong: the crash can still land between the refund and the save. This narrows the gap but never closes it.
- B. Keep the list of finished `tool_use` ids in the agent's memory. Wrong: the list is lost in the crash, so it is empty on resume.
- C. Send the refund with a key built from the business (refund + order id) that the payment service checks. Best: the repeat returns "already processed", and the payment log shows one refund.
- D. Retry the refund with a longer timeout. Wrong: a retry repeats the side effect. Without a key, the second call charges the card again.

## Wrong answers the exam uses
- **"Checkpoint more often."** Shrinks the gap between effect and save; it never removes it.
- **"Keep the done-list in memory."** Memory is lost in the crash, so the list cannot prevent a repeat.
- **"Restart from scratch."** Repeats every side effect: duplicate emails, double charges.
- **"Retry the call."** A retry repeats the effect unless the action is idempotent.

## In the barbershop
- Try **S09 concurrent_messages**: click **Rajada (3 msgs)** on `/`. Then check in `/obs` that the three turns appear as three traces and ran one after another, with no two overlapping. See [SCENARIOS](../../barbershop/SCENARIOS.md).
- Try **S10 duplicate_message**: send `Quero um corte amanhã às 16h.`, wait for the reply, then send the same text again.
- **See**: `/barber` shows one booking at 16:00, and the second trace's `book` result says `already_booked`. See [SCENARIOS](../../barbershop/SCENARIOS.md).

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
