// LAB 03·2 · SLIs and failure cohorts: turn the raw call log into dashboard numbers.   (~30 min, offline)
//
// ═══ 1. THE BIG PICTURE ═══════════════════════════════════════════════════════════════════════════════════════════
// - Lab 1 made your app write one record per API call. A file of 10,000 lines is useless to read by eye.
// - A dashboard shows a few summary numbers instead. This lab computes them yourself:
//     success rate, p50 and p95 latency, cache hit ratio, cost per customer.
// - Then you look at ONLY the failures and group them, to see whether one cause explains most of them.
// - Why it matters: averages hide problems. A single feature with long, cut-off answers can ruin the experience for
//   some users while the "average" looks fine.
// - The question this lab answers: what is going wrong in this log, and is it one systemic cause or random noise?
//
// ═══ 2. WORDS USED IN THIS LAB ════════════════════════════════════════════════════════════════════════════════════
// - SLI (service level indicator): a measured number about your service, e.g. "% of calls that succeeded".
// - SLO (service level objective)  : the TARGET for an SLI, e.g. "99% succeed over 30 days". This lab only measures SLIs.
// - percentile (p50, p95): sort all values, then pick the one at that position.
//                          p50 (the median) = half of the calls were faster. p95 = 95% of calls were faster.
//                          p95 shows the slow tail that an average hides.
// - nearest-rank : the simple percentile method used here: index = ceil(p/100 x count) - 1 in the sorted list.
// - cache hit ratio : share of input tokens that came cheaply from the prompt cache.
//                     read / (read + write + plain input). Close to 1 = cache works; close to 0 = it does not.
// - cohort : a group of records that share a property (same model, same error, ...). Cohort analysis = count failures
//            per group and see which group is big.
// - systemic problem : a problem with one repeatable cause (e.g. a limit set too low), as opposed to random bad luck.
// - stop_reason 'max_tokens' : the answer was CUT OFF because it hit your output limit. 'refusal' = model declined.
//                              Both arrive with HTTP 200 ("OK") but the user did not get a usable answer.
//
// ═══ 3. THE DATA (sample-calls.jsonl, 10 lines, made by hand) ═════════════════════════════════════════════════════
// - Each line is one API call, with exactly the fields of the CallRecord type from 01-instrument.ts:
//     ts                : when it happened (ISO timestamp)
//     model             : which Claude model ('claude-sonnet-5-5' = big, 'claude-haiku-5-5' = small and cheap)
//     tenant            : customer ('acme' or 'globex')
//     feature           : part of the product ('chat', 'report', 'classify')
//     latencyMs         : total time in milliseconds
//     stopReason        : 'end_turn', 'max_tokens', 'refusal', or null when the call threw an error
//     errorStatus       : HTTP status if the call failed (429 here), else null
//     inputTokens       : normal (uncached) input tokens
//     outputTokens      : tokens the model wrote
//     cacheWriteTokens  : input tokens stored into the cache on this call
//     cacheReadTokens   : input tokens served from the cache
//     costUsd           : dollars for this call (already filled in this file; no prices.ts needed)
// - The 10 lines are, in order: 3 chat successes, 3 'report' calls that stopped with max_tokens,
//   2 haiku 'classify' successes, 1 chat call that failed with 429, 1 chat call that ended in 'refusal'.
// - ASSUMPTION: 10 lines is far too few for real percentiles; it only keeps the arithmetic checkable by hand.
// - You can also run it on your real log from lab 1: `node 03-observability/labs/02-aggregate.ts calls.jsonl`.
//   (Heads up: while lib/prices.ts is all zeros, your real costs will be 0.)
//
// ═══ 4. WORKED EXAMPLE (round numbers) ════════════════════════════════════════════════════════════════════════════
// Four latencies, sorted: [10, 20, 30, 40].
//   p50: index = ceil(0.50 x 4) - 1 = 2 - 1 = 1  -> 20
//   p95: index = ceil(0.95 x 4) - 1 = 4 - 1 = 3  -> 40
// Cache ratio: read 300, write 0, input 100  -> 300 / (300 + 0 + 100) = 0.75
// Success rate: 3 of 4 calls ended with 'end_turn' and no error  -> 75%
//
// ═══ 5. YOUR 6 TODOs (TODO 1 is a helper; TODOs 3 and 6 reuse TODO 2's success rule) ══════════════════════════════
//   TODO 1  percentile()      helper: pick the p-th percentile from a sorted list.      -> used by TODO 3
//   TODO 2  success rate      what share of calls actually gave the user a usable answer. -> SLI 1; rule reused by TODO 6
//   TODO 3  latency p50/p95   sort the latencies, call percentile(). Gap p50 vs p95 = slow tail. -> SLI 2
//   TODO 4  cache hit ratio   per model, from SUMMED tokens (not an average of per-call ratios). -> SLI 3, feeds lab 3
//   TODO 5  cost by tenant    who costs the most.
//   TODO 6  failure cohorts   keep only the calls TODO 2 calls failures, group, count. -> tells you what to fix
//
// ═══ 6. DONE WHEN ═════════════════════════════════════════════════════════════════════════════════════════════════
// - There are no PASS/FAIL checks here; you compare your printed numbers with the "Done when" lines in the TODOs.
// - On the sample file a correct run shows: success 50%, p50 1200, p95 10200,
//   cache ratio 0.46 (sonnet) and 0 (haiku), globex far more expensive than acme,
//   and a cohort table whose top row is 'claude-sonnet-5-5 | max_tokens' with count 3.
//
// ═══ 7. STUCK? ═══════════════════════════════════════════════════════════════════════════════════════════════════
// Open 03-observability/README.md → topics 3 and 7.
// Hint ladder: TODO 1: handle the empty array first, then compute the index, then clamp it at 0 with Math.max.
//              TODO 4: first build `{ read, write, input }` sums per model (a plain object keyed by model), then divide.
//              TODO 6: write the success rule once as a small function `ok(r)` and use `!ok(r)` here.
// Run: node 03-observability/labs/02-aggregate.ts            (uses sample-calls.jsonl)
//      node 03-observability/labs/02-aggregate.ts calls.jsonl (uses your real log from 01-instrument.ts)
import fs from 'node:fs';
import type { CallRecord } from './01-instrument.ts';

const file = process.argv[2] ?? 'sample-calls.jsonl';
const path = new URL(file, import.meta.url);
const records: CallRecord[] = fs
  .readFileSync(path, 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l));

console.log(`${records.length} records from ${file}\n`);

function percentile(sorted: number[], p: number): number {
  // TODO 1: nearest-rank percentile helper. `sorted` is ascending, p is 0..100; return 0 for an empty array.
  //   WHY: TODO 3 needs "the value that 95% of calls beat"; this is the function that finds it.
  //   Formula in plain words: index = ceil((p / 100) x how many values) - 1, but never below 0. Return sorted[index].
  //   Example: sorted [10, 20, 30, 40], p = 50 -> ceil(0.5 x 4) - 1 = 1 -> 20.
  //   Done when (sample file): p50 = 1200 and p95 = 10200.
  return 0;
}

// SLI 1: success rate.
// TODO 2: a record is a success when errorStatus === null AND stopReason is 'end_turn' or 'tool_use'.
//   WHY: an SLI should measure what the USER got. A cut-off ('max_tokens') or refused answer is HTTP 200 but still a failed task.
//   Formula: (number of success records) / records.length, printed as a percentage.
//   Example: in the 10-line sample, 3 chat + 2 classify = 5 successes -> 5 / 10 = 50%.
//   Done when (sample file): 50%.
//   Comment (answer in a comment line): should 'max_tokens' count as success? (did the user get the full answer?)

// SLI 2: latency.
// TODO 3: const latencies = records.map((r) => r.latencyMs).sort((a, b) => a - b)
//   (the `(a, b) => a - b` matters: plain .sort() compares numbers as text, so 10 would come before 9)
//   WHY: percentiles need a sorted list. Then print percentile(latencies, 50) and percentile(latencies, 95).
//   Example: the sample sorted is 150, 280, 300, 1100, 1200, 1250, 1300, 9800, 9900, 10200 -> p50 1200, p95 10200.
//   Comment (answer in a comment line): what does the gap between p50 and p95 tell you?

// SLI 3: cache hit ratio, per model.
// TODO 4: for each model: cacheReadTokens / (cacheReadTokens + cacheWriteTokens + inputTokens), using the SUMS
//   over that model's records. Group with a Map or a plain object keyed by r.model.
//   WHY: a low ratio means you pay full price for tokens that could have been cheap reads. Lab 3 hunts such a drop.
//   Use SUMS, not an average of per-call ratios: otherwise a tiny call counts as much as a huge one.
//   Example: sonnet read sum 16000, write 0, input sum 18950 -> 16000 / 34950 = 0.46. Haiku never reads the cache -> 0.
//   Done when (sample file): about 0.46 for claude-sonnet-5-5 and 0 for claude-haiku-5-5.

// Cost by tenant.
// TODO 5: sum r.costUsd per r.tenant and print tenants sorted by total, highest first.
//   WHY: shows who (or what) is driving the bill. One customer or feature is often most of it.
//   Example: sample total is $0.28; globex has the three expensive 'report' calls, so it is the top row.

// Failure cohorts.
// TODO 6: take only the NON-success records (same rule as TODO 2), group by `${r.model} | ${r.errorStatus ?? r.stopReason}`,
//   count each group and print them sorted by count, highest first.
//   WHY: one failure is an anecdote; a group of 3 with the same cause is a lead. The key mixes model with error/stop reason.
//   (`a ?? b` means "use a, unless it is null, then use b": an API error has a status, a cut-off has a stopReason.)
//   Example key: 'claude-sonnet-5-5 | max_tokens'. Done when (sample file): that group has count 3 and tops the list.
//   Comment (answer in a comment line): which cohort in the sample file is the systemic problem, and what would you do about it?
// ═══ REFLECTION (fill in as bullets; a model answer is in labs/ANSWERS.md) ═══
// 1. Why is p95 more useful than the average for latency?
//    Good answer contains: a few very slow calls barely move the average but are what unhappy users feel.
//
// 2. Why does 'max_tokens' count as a failure for the success SLI even though the HTTP call returned 200?
//    Good answer contains: SLIs measure the user's outcome; a cut-off answer is not a usable answer.
//
// 3. Which cohort is systemic, what do the 3 calls have in common, and what do you change?
//    Good answer contains: sonnet + max_tokens, all feature 'report', output at 4096; raise the limit or shorten output; alert on it.
//
// 4. Why sum tokens across records for the cache ratio instead of averaging each call's ratio?
//    Good answer contains: big calls should weigh more than small ones; averaging ratios gives a misleading number.
