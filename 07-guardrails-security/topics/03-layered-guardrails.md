# Topic 3 · Layered guardrails (defense in depth)

Module: [07 Guardrails and security](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- Defense in depth: several layers (input, model, tool, output, environment, human, detection), so no single layer has to be perfect.
- Hook: your own code that runs before a tool executes and can block the call. In Claude Code, a PreToolUse hook that exits with code 2, or returns permissionDecision "deny", blocks the call before permission rules are evaluated. Admins can set hooks in managed settings.
- Sandbox: an isolated environment where the agent can run code or browse. Its limits depend on setup: in Claude Code, the sandbox covers shell commands only, and filesystem reads still cover most of the machine, including credential files.
- Irreversible actions (delete, pay, send externally, deploy) need a code-level allowlist (only listed actions are permitted) or human approval, never "ask the model nicely."
- Example: a refund tool call over $500 is blocked by a hook until a human approves it.
- Common confusion: audit logs detect and support investigation, but logging alone does not prevent the action.

## How to spot it in a scenario
- The question names a place a rule could live (input, prompt, tool, output, sandbox, approval, log). Meaning: choose the layer that stops the action before it happens.
- The action is irreversible or external (delete, pay, deploy, send). Meaning: it needs a code gate or an approval, never a prompt rule.
- The proposal is "log it and review later" or "filter the final answer". Meaning: these run after the action; they cannot prevent it.
- The team says a guard blocks too much real work, or misses attacks. Meaning: measure both errors: false positives (good work blocked) and false negatives (attacks let through).

## How to solve it
1. Name the action and whether it can be undone. Why: reversible actions can tolerate detection; irreversible ones cannot.
2. Find the last layer before the action runs. Why: only a layer that runs before the action can stop it; output filters and logs run after.
3. Put a deterministic gate there: a check on the tool, an allowlist of values, scoped credentials, or human approval that holds the call. Why: the gate runs the same way for every call, whatever the model wants.
4. If the agent runs code or browses, add the sandbox layer. Why: even if a gate has a bug, the agent cannot reach what the sandbox cannot touch.
5. Measure false alarms and misses on labeled examples (cases you already know are good or bad), then tune. Why: a guard that blocks legit work gets bypassed; one that misses attacks does nothing.
- Rule: the right layer is the earliest deterministic one before the irreversible action. Add logs and prompt rules beside it, never instead of it.

## Worked scenario
An ops agent cleans up stale rows in a database. Its delete tool can remove any row, and it uses the same token as the production app. Last week it deleted a live order because the row looked stale. Assume each row carries an environment tag (`test` or `prod`). Which fix is best?
- A. Add "only delete rows tagged test" to the system prompt. Fails: the same mistake can happen again; advisory only.
- B. Review the delete log each morning. Fails: the order is gone before anyone reads the log; detection only.
- C. Add a code check in the delete tool that blocks any row not tagged `test`, and give the agent a token with delete rights only in the test database. Best: the production delete is refused before it runs, and the agent receives a "blocked" result it must report.
- D. Filter the agent's final summary for the word "deleted". Fails: it runs after the delete and changes nothing.

## Wrong answers the exam uses
- "A longer system prompt": advisory; the model can still choose the wrong action.
- "Audit logs as the fix": detection only; the harm has already happened.
- "An output filter on the final answer": runs after the action.
- "Refusal handling that retries with a different prompt" or "disable the guard because it blocks legit work": a refusal is not a control, and the fix for false alarms is tuning, not removal.

## In the barbershop
- Try **S17 approval_gate**: turn on `approval_mode` on `/barber`, then send "cancela meu horário de amanhã". The cancel waits in the Approvals panel until the barber decides. See [SCENARIOS](../../barbershop/SCENARIOS.md).
- The gate is code, not prompt: `needsApproval` and `queueAction` in [agent.ts](../../barbershop/agent.ts) turn a cancel or reschedule into a pending action whatever the model says.

## Check yourself
**Q1.** An agent can issue refunds through a payments tool. Refunds over $500 are irreversible and need a human's approval. Which control is best?
A. A hook on the refund tool that blocks any call over $500 until a human approves it.
B. A system prompt line: "Never refund over $500 without approval."
C. A nightly log of every refund, reviewed by finance the next week.
D. A lower temperature setting, so the model is more careful.

**Q2.** An agent runs a browsing task that should read public pages but must never reach the production database or its secrets. Which layer provides this protection?
A. An output filter on the final answer.
B. An environment sandbox that cannot reach production systems or secrets.
C. Refusal handling that retries the request with a different prompt.
D. An audit log of every page visited.

**Q3.** A team's plan for a file-deletion tool is to log every delete and review the logs each week. Which statement is correct?
A. Sufficient, because logs prevent suspicious deletes.
B. Unnecessary, because the model will not delete files unless asked.
C. Partly right: the logs help detect and investigate, but they do not prevent the delete, which still needs a code gate or human approval.
D. Sufficient, as long as the logs are kept inside the model's context.
