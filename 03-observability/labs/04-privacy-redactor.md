# Lab 03.4 - Debuggable logs for a customer with zero data retention

About 20 min, offline.

## Big picture

- A hospital customer's contract: NEVER store what staff typed or what Claude answered (zero data retention, ZDR).
- Ops still must debug incidents ("it was slow", "it called the wrong tool").
- Today the logger dumps the whole request, including patient names and IDs. That breaks the contract.
- Fix: log METADATA and leave text out, unless "content capture" is deliberately on (allowed for non-ZDR customers).
- Question answered: what can you keep so ops can debug without keeping anything the customer typed?

## Words used

| Term | Meaning |
| --- | --- |
| ZDR | customer prompts and replies must not be stored |
| metadata | data ABOUT the call (ids, sizes, timings, tool names) |
| content | the text itself: system prompt, messages, reply, tool arguments |
| hash (sha256) | one-way fingerprint; same text -> same hash, text cannot be recovered. We keep 16 hex chars (`sha16`) |
| captureContent | false (default) = metadata only; true = also store content |
| PII | personally identifiable information (names, SSN) |
| tool call | model asks your code to run a tool (`book_slot`). NAME is safe; ARGUMENTS are private |

## The data

- `event` is one raw request/response: ids, system prompt, user message with name and SSN, reply, one tool call, usage, latency.
- Everything private is on the `secrets` list; checks fail if any leaks.
- Only the log OBJECT is built in memory. A real system must also stop error handlers, debug prints, third-party loggers and crash dumps from writing raw text.

## Worked example

Raw: tenant `clinic-a`, message `Pat Lee needs a slot`, reply `Booked.`, tool `book_slot({patient:'Pat Lee'})`.

```ts
{ tenant: 'clinic-a', toolNames: ['book_slot'], promptChars: /* number */, replyChars: 7, promptHash: /* 16 hex */ }
```

- Length and tool are known, not who the patient was; identical prompts give identical hashes.
- With `captureContent = true` the object ALSO has `system`, `messages`, `reply`, `toolCalls`.

## TODO

| TODO | Input -> output | Why |
| --- | --- | --- |
| `toLog(event, captureContent = false)` | `RawEvent` -> plain object safe to store | single gate every log line passes through |

- Always keep: requestId, tenant, model, usage, latencyMs, toolNames, promptChars, replyChars, promptHash.
- Add ONLY if captureContent: system, messages, reply, toolCalls.

## Done when

- All 7 checks print PASS.
- `JSON.stringify(toLog(event))` has no name, SSN or reply; has `req_123`, `book_slot`, usage 410/25, latency 1340. promptChars 103, replyChars 44.

## Stuck?

- `03-observability/README.md`, topic 6 "Privacy and ZDR".
- Hints: compute `promptText` first; build a `base` object of always-kept fields; return base plus content fields only when `captureContent`.
- Run: `node 03-observability/labs/04-privacy-redactor.ts`
