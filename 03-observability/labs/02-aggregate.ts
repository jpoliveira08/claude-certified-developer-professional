// LAB 03·2 · SLIs and failure cohorts (~30 min, offline)
//
// GOAL: turn the raw call log into 5 dashboard numbers, then group the failures
//       to see if one systemic cause explains them. Averages hide problems; this lab shows how.
//
// RUN:  node 03-observability/labs/02-aggregate.ts              (sample-calls.jsonl, 10 hand-made lines)
//       node 03-observability/labs/02-aggregate.ts calls.jsonl  (your log from lab 1; costs are 0 while lib/prices.ts is zeros)
//
// EXPECTED on the sample file:
//   success 50% | p50 1200, p95 10200 | cache 0.46 (sonnet), 0 (haiku)
//   globex costs far more than acme | top failure cohort: 'claude-sonnet-5-5 | max_tokens' x3
//
// WORDS USED IN THIS LAB
// - SLI (service level indicator): a measured number about your service, e.g. "% of calls that succeeded".
// - SLO (service level objective): the TARGET for an SLI, e.g. "99% succeed over 30 days". This lab only measures SLIs.
// - percentile (p50, p95): sort the values, pick the one at that position.
//     p50 (median) = half of the calls were faster. p95 = 95% were faster. p95 shows the slow tail an average hides.
// - nearest-rank: the simple percentile method used here: index = ceil(p/100 x count) - 1 in the sorted list.
// - cache hit ratio: read / (read + write + plain input) tokens. Close to 1 = cache works; close to 0 = it does not.
// - cohort: a group of records sharing a property (same model, same error...). Cohort analysis = count failures per group.
// - systemic problem: one repeatable cause (e.g. a limit set too low), as opposed to random bad luck.
// - stop_reason 'max_tokens': answer CUT OFF at your output limit. 'refusal': model declined.
//     Both come back as HTTP 200, but the user got no usable answer.
//
// DATA: each line is a CallRecord (see 01-instrument.ts). The sample has 3 chat successes, 3 'report' calls that
//   hit max_tokens, 2 haiku 'classify' successes, 1 chat 429 error, 1 chat 'refusal'. Ten lines is too few for real
//   percentiles; it only keeps the arithmetic checkable by hand.
//
// STUCK? 03-observability/README.md topics 3 and 7.
//   Hints: TODO 1: handle empty array, then compute index, then clamp at 0 with Math.max.
//          TODO 4: build { read, write, input } sums per model first, then divide.
//          TODO 6: write the success rule once as ok(r) and use !ok(r) here.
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
  // TODO 1: nearest-rank percentile. `sorted` is ascending, p is 0..100; return 0 for an empty array.
  //   index = ceil((p / 100) x count) - 1, never below 0. Return sorted[index].
  //   Example: [10, 20, 30, 40], p = 50 -> ceil(0.5 x 4) - 1 = 1 -> 20.
  if (sorted.length === 0) {
    return 0;
  }

  const index = Math.max(0, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[index]!;
}

// SLI 1: success rate.
// TODO 2: success = errorStatus === null AND stopReason is 'end_turn' or 'tool_use'. Print successes / total as a %.
//   Sample: 3 chat + 2 classify = 5 of 10 -> 50%.
//   Comment (answer in a comment line): should 'max_tokens' count as success?
const ok = (r: CallRecord) => r.errorStatus === null && (r.stopReason === 'end_turn' || r.stopReason === 'tool_use');
const successRate = records.filter(ok).length / records.length;
console.log(`success rate: ${(successRate * 100).toFixed(0)}%`);   // 50%

// SLI 2: latency.
// TODO 3: const latencies = records.map((r) => r.latencyMs).sort((a, b) => a - b)
//   (the `(a, b) => a - b` matters: plain .sort() compares as text, so 10 comes before 9)
//   Print percentile(latencies, 50) and percentile(latencies, 95). Sample: 1200 and 10200.
//   Comment (answer in a comment line): what does the gap between p50 and p95 tell you?
const latencies = records.map((r) => r.latencyMs).sort((a, b) => a - b);
console.log('latency p50:', percentile(latencies, 50), 'p95:', percentile(latencies, 95));   // 1200, 10200

// SLI 3: cache hit ratio, per model.
// TODO 4: per model: cacheReadTokens / (cacheReadTokens + cacheWriteTokens + inputTokens), using SUMS over that
//   model's records (not an average of per-call ratios, or tiny calls count as much as huge ones).
//   Sample: sonnet 16000 / (16000 + 0 + 18950) = 0.46; haiku never reads the cache -> 0. Lab 3 hunts a drop in this.
const sums = new Map<string, { read: number; write: number; input: number }>();
for (const r of records) {
  const s = sums.get(r.model) ?? { read: 0, write: 0, input: 0 };
  s.read += r.cacheReadTokens; s.write += r.cacheWriteTokens; s.input += r.inputTokens;
  sums.set(r.model, s);
}
for (const [model, s] of sums) {
  const total = s.read + s.write + s.input;
  console.log(`cache ratio ${model}:`, total === 0 ? 0 : (s.read / total).toFixed(2));   // sonnet 0.46, haiku 0
}

// Cost by tenant.
// TODO 5: sum r.costUsd per r.tenant, print sorted by total, highest first.
//   Sample: total $0.28; globex has the three expensive 'report' calls, so it is the top row.
const costByTenant = new Map<string, number>();
for (const r of records) costByTenant.set(r.tenant, (costByTenant.get(r.tenant) ?? 0) + r.costUsd);
console.log('cost by tenant:', [...costByTenant].sort((a, b) => b[1] - a[1]));   // globex ≈ 0.253, acme ≈ 0.027

// Failure cohorts.
// TODO 6: keep only NON-success records (same rule as TODO 2), group by `${r.model} | ${r.errorStatus ?? r.stopReason}`,
//   print counts sorted highest first. (`a ?? b` = use a unless it is null: API errors have a status, cut-offs a stopReason.)
//   Sample: 'claude-sonnet-5-5 | max_tokens' has count 3 and tops the list.
//   Comment (answer in a comment line): which cohort is the systemic problem, and what would you do about it?
const failures = new Map<string, number>();
for (const r of records.filter((r) => !ok(r))) {
  const key = `${r.model} | ${r.errorStatus ?? r.stopReason}`;
  failures.set(key, (failures.get(key) ?? 0) + 1);
}
console.log('failure cohorts:', [...failures].sort((a, b) => b[1] - a[1]));
// top row: 'claude-sonnet-5-5 | max_tokens' : 3

// ═══ REFLECTION (fill in as bullets; a model answer is in labs/ANSWERS.md) ═══
// 1. Why is p95 more useful than the average for latency?
// A: The average mixes every call together, so a few very slow calls get diluted by many fast ones and barely move it.
//    p95 is the time that 95 out of 100 calls finished within, so it shows how long the slowest 1 in 20 users waits.
//    On the sample (10 calls, sorted): p50 = 5th call = 1.2 s; p95 = 10th call = the slowest, 10.2 s.
//    An average would hide that tail, and the tail is what frustrated users feel.

// 2. Why does 'max_tokens' count as a failure for the success SLI even though the HTTP call returned 200?
// A: The HTTP call returned 200, but the answer was cut off, so the user did not get a usable answer. SLIs measure the user's outcome, not the HTTP status.

// 3. Which cohort is systemic, what do the 3 calls have in common, and what do you change? (Find the failure group that comes from repeatable cause)
// A: [ 'claude-sonnet-5-5 | max_tokens', 3 ], We could either, raise max_tokens or either make the report output shorter.

// 4. Why sum tokens across records for the cache ratio instead of averaging each call's ratio?
// A: cache ratio: - the share of input tokens that were read from the cache. Summing weights each call by its size, so the ratio reflects the token you actually paid for, not the number of calls.
