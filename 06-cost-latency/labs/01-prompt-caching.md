# Lab 06.1: Prompt caching, see it work, then break it

~30 min. Needs an API key and `lib/prices.ts` filled in.

## Big picture

- Your app sends the SAME long system prompt at the start of every request, and the API remembers nothing between calls.
- **Prompt caching** keeps the processed start of your prompt for a few minutes and re-uses it at a much lower price.
- You switch it on with a `cache_control` marker on a prompt block.
- It only works if the start of the prompt is IDENTICAL each time.
- Question: how do you see caching in the response, how do you break it, and how much does it save over 1,000 requests?

## Key terms

| Term | Meaning |
| --- | --- |
| prefix | The START of the prompt (tools, then system, then messages). Caching matches prefixes only. |
| cache write | First call stores the prefix. Costs 1.25x normal input. |
| cache read (hit) | Later call re-uses it. Costs 0.1x normal input. |
| cache breakpoint | The `cache_control` marker: "cache everything from the top up to here". |
| TTL | Entry lives 5 minutes; each read refreshes it. |
| minimum size | Prompts under 512 tokens (for these models) are silently not cached. |

Usage fields printed by `call`:

- `input`: tokens NOT read from or written to the cache.
- `cacheWrite`: tokens written (API: `cache_creation_input_tokens`).
- `cacheRead`: tokens read (API: `cache_read_input_tokens`).
- `output`: tokens generated.
- Total prompt = input + cacheWrite + cacheRead. A field can be `null`: treat it as 0 (`?? 0`).

## Data and simulation notes

- `LONG_POLICY` is 400 lines like `Rule 7: always answer politely and concisely.` (a few thousand tokens, above the 512 minimum).
- The lab calls the REAL API with the cheap model, so it costs well under a cent.
- `lib/prices.ts` ships with zeros on purpose. Copy USD per million tokens from
  <https://platform.claude.com/docs/en/about-claude/pricing>:

| Field | Pricing page column | haiku-5-5 example |
| --- | --- | --- |
| `in` | Base input tokens | 0.10 |
| `out` | Output tokens | 0.50 |
| `cacheWrite` | 5m cache writes | 0.125 (1.25 x in) |
| `cacheRead` | Cache hits and refreshes | 0.01 (0.1 x in) |

- Skipped: the 1-hour cache (writes at 2x).
- Skipped: TODO 3 assumes all 1,000 requests land inside the 5-minute window.

## Worked example

Haiku prices. Prompt = 4,000 static + 10 question tokens, reply = 50 tokens.
`cost = tokens x price / 1,000,000`, summed per token kind.

| Case | Math | Cost |
| --- | --- | --- |
| No caching, 1 request | 4,010 x 0.10 + 50 x 0.50 = 426 | $0.000426 (x1000 = $0.426) |
| Cache write | 10 x 0.10 + 4,000 x 0.125 + 25 = 526 | $0.000526 |
| Cache read | 10 x 0.10 + 4,000 x 0.01 + 25 = 66 | $0.000066 |
| 1 write + 999 reads | 0.000526 + 999 x 0.000066 | $0.06646 (about 84% cheaper) |
| Broken (1,000 writes) | 1,000 x 0.000526 | $0.526 (worse than no caching) |

## Your TODOs

| TODO | Input -> output | Why |
| --- | --- | --- |
| 1 `cached` | plain system block -> same block with `cache_control` | Without the marker call 2 re-pays full price. Feeds `u1` (write) and `u2` (read). |
| 2 `broken` | same block with `Date.now()` glued to the FRONT, called twice | Prefix differs every call: writes only, no reads. |
| 3 cost math | `u1`, `u2` -> cost with vs without caching, % saved | The number you show finance. |

Chain: TODO 1 -> `u1`, `u2` -> TODO 3. TODO 2 is a side experiment.

## Done when

No automatic checks. Check the printed usage yourself:

- Call 1: `cacheWrite` big, `cacheRead` 0 or null.
- Call 2: `cacheWrite` 0 or null, `cacheRead` about call 1's `cacheWrite`.
- Broken: both calls show `cacheWrite > 0` and no reads.
- TODO 3: "with caching" is much lower than "without" (about 84% in the example).
- If `cacheWrite` stays 0 on call 1, increase `REPEAT`.
- Reflection answers written.

## Stuck?

- Open `06-cost-latency/README.md`, topic 2 "Prompt caching" (and topic 1 for the cost formula).
- TODO 1: the marker goes INSIDE the block object, next to `text`.
- TODO 2: template string `` `Current time: ${Date.now()}\n` + LONG_POLICY ``.
- TODO 3: write `withoutCaching` and `withCaching` helpers, each a `costUsd(...)` call, then print both x 1000.
- Concept doc: <https://platform.claude.com/docs/en/build-with-claude/prompt-caching>

```bash
node --env-file=.env 06-cost-latency/labs/01-prompt-caching.ts
```
