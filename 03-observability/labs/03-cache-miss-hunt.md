# Lab 03.3 - Cost doubled overnight. Find the deploy that did it

About 20 min, offline.

## Big picture

- Monthly Claude bill doubled, request count is flat: each request got more expensive.
- Suspect: prompt caching stopped working after a release. Caching only pays if the start of the prompt is byte-for-byte identical between requests.
- You have 60 consecutive call records with a hash of the prompt start and token counts.
- Question answered: WHEN did caching break, and WHAT change in the prompt start broke it?

## Words used

| Term | Meaning |
| --- | --- |
| prompt caching | Claude reuses the processed BEGINNING of a prompt at lower price if the next request starts identically (`06-cost-latency/README.md`) |
| prefix | that beginning: system prompt plus tool definitions |
| prefixHash | short fingerprint of the prefix; any change gives a different hash |
| cacheWrite | tokens stored into the cache (costs a bit MORE than normal input) |
| cacheRead | tokens served from the cache (far LESS). This is the saving |
| input | normal uncached input tokens (200 per row here) |
| hit ratio | `cacheRead / (cacheRead + cacheWrite + input)` |
| bucket | slice of 10 consecutive records, to see the trend |

## The data (generated, do not edit)

- 60 rows in time order (`i` = position). The release shipped at row 30.
- Rows 0-29: prefixHash `sys-v7`. Row 0 writes 4000 tokens; rows 1-29 read 4000. Each has 200 input tokens.
- Rows 30-59: prefixHash `sys-v7+time-30`, `-31`, ... different every row; each writes 4000 and reads 0.
- Simplified: real logs are noisier (0.9 vs 0.6, not 0.95 vs 0) and rarely give a prefixHash for free.

## Worked example

- Healthy bucket: 10 rows of read 4000, write 0, input 200 -> `40000 / (40000 + 0 + 2000) = 0.952`.
- Broken bucket: read 0, write 4000, input 200 -> `0 / 42000 = 0`.
- Buckets `0.86 0.95 0.95 0 0 0`: the cliff says something happened at rows 30-39.

## TODOs

| TODO | Input -> output | Why |
| --- | --- | --- |
| 1 `hitRatio(rows)` | rows -> read / total from SUMS (0 if total 0) | the metric a dashboard would chart; used by TODO 2 |
| 2 buckets | 60 rows -> 6 ratios; index of first below 0.5 | one overall number (0.46) hides WHEN it broke |
| 3 `firstPrefixChange(rows)` | rows -> first index whose prefixHash differs from the previous (-1 if none) | exact row to match to a deploy time |

## Done when

- All 5 checks print PASS.
- Output: `bucket ratios: 0.86 0.95 0.95 0.00 0.00 0.00`, overall 0.460, first bad bucket #3, prefix change at row 30.
- Reflection questions answered.

## Stuck?

- `06-cost-latency/README.md`, topic 2 "Prompt caching".
- Hints: TODO 1 use reduce per field and guard total 0; TODO 2 loop `b += 10` with `slice(b, b + 10)` then `findIndex`; TODO 3 loop from 1 comparing with `i - 1`.
- Run: `node 03-observability/labs/03-cache-miss-hunt.ts`
