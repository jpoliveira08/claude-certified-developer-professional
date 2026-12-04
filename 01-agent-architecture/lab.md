# Lab 01 · Make an agent survive a crash

Checkpoint, resume, and never repeat a real-world action. (~60 min, needs an API key)

## Big picture

- A support agent must email a customer ("your refund was approved"), then confirm to you.
- Runs can take minutes or hours (this one has up to 5 turns) and sometimes crash (network, deploy, timeout).
- "Start over" loses progress and may repeat actions. Worst case: the customer gets the same email twice.
- You need two things:
  1. **Checkpoint**: save the conversation after each finished step.
  2. **Idempotency**: a tool with a real-world effect never runs twice.
- Question: what must be saved, WHEN is it safe to save, and how do you avoid repeating an action after a restart?

## Key terms

| Term | Meaning |
| --- | --- |
| checkpoint | Saved snapshot of the agent state (`checkpoint.json`). |
| resume | On startup, load the snapshot and continue. |
| side effect | Action that changes the outside world (send email, charge card). |
| idempotent | Doing it twice equals doing it once. "Send email" is not. |
| tool_use id | Unique `block.id` on each tool request; the key for "already done?". |
| doneToolCalls | Map `{ tool_use id -> result }` saved in the checkpoint. |
| consistent | Every tool_use is followed by its tool_result. The API rejects otherwise. |
| messages | The whole conversation. The API is stateless, so this is what you save and resend. |

## Simulation

- REAL: the calls to Claude and the checkpoint file.
- FAKE: `sendEmail()` only prints `>>> EMAIL SENT ...` and returns `'sent'`.
- FAKE: the crash. After turn 0 the script calls `process.exit(1)` (skipped with `NO_CRASH=1`).
- SIMPLIFIED: a real service would also store "already sent" on its side (see TODO 3).

## Worked example (ids and wording will differ)

```text
Run 1 (no checkpoint):
  1 message: [user "Email ana@example.com ..."]
  turn 0: Claude asks send_email (id toolu_X) -> sendEmail prints ">>> EMAIL SENT"
          doneToolCalls = { toolu_X: 'sent' }, messages = 3 long
          save(cp) writes the file, then the script "crashes".
Run 2 (checkpoint exists):
  load() returns 3 messages -> "Starting with 3 messages"
  turn 1: Claude writes the confirmation -> "DONE: ..."
  ">>> EMAIL SENT" appears ONCE across both runs.
```

## TODOs

`save()` writes state -> `load()` reads it -> skip tools already done -> explain WHEN to save.

| TODO | Input -> output | Why |
| --- | --- | --- |
| 1 `save()` | `cp` -> JSON in the checkpoint file | Without a file, a restart has nothing to resume. |
| 2 `load()` | file -> `cp`, or `null` on first run | `null` = fresh start, object = resume. |
| 3 idempotency | `block.id` -> reuse `cp.doneToolCalls[id]` or run the tool and store the result | After a resume Claude may ask again; this stops the second email. |
| 4 comment | Explain why `save()` sits AFTER the tool_result is appended | Saving mid-round stores a tool_use with no tool_result = invalid history. |

Limit of TODO 3: the map is only saved at the END of the round. A crash between `sendEmail` and `save()` loses it, and on resume the model asks with a NEW id, so the email goes out twice. Real fix: a stable idempotency key the email SERVICE checks (e.g. `refund-approved:ana@example.com:order-123`).

## Done when

- Run 1 prints `Starting with 1 messages`, `>>> EMAIL SENT to ana@example.com: ...`, then `!!! simulated crash...`. `checkpoint.json` exists.
- Run 2 prints `Starting with N messages` (N > 1, typically 3), `DONE: ...`, and no second `>>> EMAIL SENT`.
- To start over, delete `checkpoint.json` first.

## Stuck?

- Open `01-agent-architecture/README.md`, topic 3 "Durable execution".
- TODO 1/2: the fs calls are `writeFileSync`, `existsSync`, `readFileSync`.
- TODO 3: key on `block.id`; check `cp.doneToolCalls[block.id]` BEFORE calling `sendEmail`.
- TODO 4: what would the API say about a tool_use with no tool_result?
- Docs: https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls

Run it TWICE:

```bash
node --env-file=.env 01-agent-architecture/lab.ts
```
