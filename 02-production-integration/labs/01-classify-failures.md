# Lab 02.1: Classify failures before retrying

Offline, no API key, about 20 min.

## Big picture

- Your app calls Claude all day. Calls fail in different ways, and each way needs a different reaction.
- Two families of "wrong":
  - The HTTP request fails: you get a status code (429, 400, ...) and no answer.
  - The request works (200 OK) but the model stopped for a special reason: `stop_reason`.
- A single rule "not a clean success, so retry" is wrong:
  - A 400 stays a 400, and a refusal comes back as the same refusal at double the cost.
  - `tool_use` is not a failure: it means "run the tool I asked for, then continue".
- Question answered: "for this outcome, do I accept, retry, fix something, or give up?"

## Key terms

| Term | Meaning |
| --- | --- |
| 429 | Rate limit hit. Temporary: waiting fixes it. |
| 529 | Anthropic "overloaded". It is >= 500, so a temporary server problem. |
| 400 / 401 / 403 | Bad request / credentials / not allowed. Same input gives same error. |
| `end_turn`, `stop_sequence` | Normal finish. |
| `tool_use` | Run the tool, send the result back, continue the loop. |
| `pause_turn` | A server-side tool paused a long turn; send the reply back to continue. |
| `max_tokens` | Answer truncated at the output limit you set. |
| `refusal` | The model declined (safety-related). |
| `model_context_window_exceeded` | Context window is full. |
| exponential backoff | Wait longer after each failure (doubling). |
| jitter | Random extra wait so clients do not all retry at the same instant. |
| ceiling | Largest wait for an attempt: `min(capMs, baseMs * 2^attempt)`. |

## Data and simulation notes

- No simulator and no API call. The `cases` table at the bottom lists (Outcome, expected Action).
- `decide()` is pure. `backoffMs()` uses `Math.random()`, so its printed numbers change every run (the check only requires 0..30,000).
- Simplified: anything not 429 and not >= 500 is `fail_fast`. Real code would also honor `retry-after` and stop after N attempts.
- `baseMs = 500` and `capMs = 30,000` are lab picks.

## Worked example

```
{ kind: 'http_error', status: 429 }          -> 'retry_backoff'
{ kind: 'http_error', status: 400 }          -> 'fail_fast'
{ kind: 'message', stopReason: 'refusal' }   -> 'safety_path'
{ kind: 'message', stopReason: 'tool_use' }  -> 'run_tools'
```

Ceilings with `baseMs = 500`, `capMs = 30,000`: attempt 0 -> 500, 1 -> 1,000, 2 -> 2,000, 3 -> 4,000, 6 -> 30,000 (capped from 32,000).

## TODOs

| TODO | Input -> output | Why |
| --- | --- | --- |
| 1 `decide(outcome)` | Outcome -> one of 8 Actions | Different failures need different cures. |
| 2 `backoffMs(attempt)` | attempt number -> ms to wait | Doubling protects the server; jitter prevents a thundering herd. |

Chain: outcome -> `decide()` -> (if `retry_backoff`) -> `backoffMs(attempt)` -> sleep.

## Done when

- 11 `PASS` lines for `decide()`, then 3 for `backoffMs(0)`, `(3)`, `(10)`.
- backoffMs values vary: roughly 0..500, 0..4000, 0..30000.
- Before implementing, the script crashes with "not implemented".
- Reflection questions answered.

## Stuck?

- README topic 1 "Reliability: classify the failure before reacting".
- Hints: write the `http_error` branch first, then a `switch` on `stopReason`. For backoff compute `ceiling` first, then multiply by `Math.random()`.
- Docs: [stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons), [HTTP errors](https://platform.claude.com/docs/en/api/errors), [backoff + jitter](https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/)

Run:

```
node 02-production-integration/labs/01-classify-failures.ts
```
