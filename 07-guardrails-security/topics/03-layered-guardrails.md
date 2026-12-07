# Topic 3 · Layered guardrails (defense in depth)

Module: [07 Guardrails and security](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- Defense in depth: several layers (input, model, tool, output, environment, human, detection), so no single layer has to be perfect.
- Hook: your own code that runs before a tool executes and can block the call.
- Sandbox: an environment where the agent can run code or browse, but cannot reach production systems or secrets.
- Irreversible actions (delete, pay, send externally, deploy) need a code-level allowlist (only listed actions are permitted) or human approval, never "ask the model nicely."
- Example: a refund tool call over $500 is blocked by a hook until a human approves it.
- Common confusion: audit logs detect and support investigation, but logging alone does not prevent the action.

## In the barbershop
- Try **S17 approval_gate**: turn on `approval_mode` on `/barber`, then send "cancela meu horário de amanhã". The cancel waits in the Approvals panel until the barber decides. See [SCENARIOS](../../barbershop/SCENARIOS.md).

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
