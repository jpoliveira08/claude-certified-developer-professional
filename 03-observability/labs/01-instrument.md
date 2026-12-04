# Lab 03.1 - Instrument an API call

One JSON line per call, failures included. About 30 min, needs an API key.

## Big picture

- Your company calls Claude from several features (chat, reports, classifiers) for several customers.
- Nobody can answer: how many tokens, how slow, did the cache work, what did it cost?
- Observability = answering such questions from data your system writes while it runs.
- Simplest step: wrap every API call in a function that writes ONE record (one JSON line) per call.
- Two rules for the record:
  1. Record FAILED calls too. A dashboard built only from successes looks healthy during an outage.
  2. Never record the prompt or reply text. Numbers and labels only (see lab 4).
- Question answered: what is the minimum data to log per call so labs 2, 3, 5 can find problems?

## Words used

| Term | Meaning |
| --- | --- |
| wrapper | `tracedCall` calls the real API and does extra work (logging) around it |
| structured log | fixed machine-readable format (JSON) instead of free text |
| JSONL | one JSON object per line; easy to append and read line by line |
| tenant | one of your customers (`acme`, `globex`) |
| feature | the product part that made the call (`chat`, `report`) |
| token | chunk of text (~3/4 of a word); cost and size are counted in tokens |
| stop_reason | `end_turn` finished, `tool_use` wants a tool, `max_tokens` cut off, `refusal` declined |
| HTTP status | 429 rate limited, 400/404 bad request, 500+ server problem |
| cache tokens | `cacheWrite` = stored into cache, `cacheRead` = reused (cheaper). See `06-cost-latency/README.md` |
| latencyMs | call duration in milliseconds |

## The data

- Input: the API response `res` (`res.usage`, `res.stop_reason`) plus `meta` (tenant, feature).
- Output: one line appended to `calls.jsonl` next to the lab. Each line is a `CallRecord`.
- Lab 2 reads the same format from `sample-calls.jsonl` (10 hand-made lines, no API key needed).
- `costUsd` comes from `lib/prices.ts`. Prices are 0 until you fill them in, so logged cost is 0. Expected.
- Real systems send these events to a log/metrics service or OpenTelemetry spans; the fields are the same.

## Worked example (made-up numbers)

Success in 1200 ms, usage: input 200, output 300, cache_read 4000, cache_creation null.

```ts
cacheWriteTokens = null ?? 0 // 0
record = { ts, model, tenant: 'acme', feature: 'chat', latencyMs: 1200, stopReason: 'end_turn',
           errorStatus: null, inputTokens: 200, outputTokens: 300,
           cacheWriteTokens: 0, cacheReadTokens: 4000, costUsd: /* computed */ }
```

Failure with HTTP 429 after 150 ms: no response, so
`{ ..., latencyMs: 150, stopReason: null, errorStatus: 429, tokens: 0, costUsd: 0 }`.

## Your TODOs

```text
response arrives --TODO 1--> SUCCESS record appended
call throws      --TODO 2--> FAILURE record appended, error rethrown
```

| TODO | Input -> output | Why |
| --- | --- | --- |
| 1 success path | `res` -> `CallRecord` appended to `calls.jsonl` | raw material for every metric (success rate, latency, cost, cache ratio) |
| 2 failure path | thrown `err` -> record with `errorStatus` = HTTP status, `stopReason` null, tokens and cost 0, then `throw err` | without it a rate-limit outage leaves no trace and dashboards stay green |

## Done when

- After one run `calls.jsonl` has 2 lines (acme + globex), each with all 12 fields, no prompt text.
- With a bad model name (temporarily `'nope'` in main) a line appears with errorStatus 400 or 404 and stopReason null.
- The lab calls the real API: no PASS/FAIL checks; latency and tokens vary.

## Stuck?

- Open `03-observability/README.md`, topics 1 and 2.
- Hints: copy the field table into an object literal typed `CallRecord`; pull the four token numbers into variables (needed twice); in the catch block build the same object with failure values.
- Run: `node --env-file=.env 03-observability/labs/01-instrument.ts`
