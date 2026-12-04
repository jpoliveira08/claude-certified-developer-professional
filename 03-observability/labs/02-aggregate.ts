/**
 * LAB 03.2 - SLIs and failure cohorts (offline).
 * Full instructions: 02-aggregate.md
 * Run: node 03-observability/labs/02-aggregate.ts [calls.jsonl]
 */
import fs from 'node:fs';
import type { CallRecord } from './01-instrument.ts';

type TokenSums = { read: number; write: number; input: number };

const fileName = process.argv[2] ?? 'sample-calls.jsonl';
const filePath = new URL(fileName, import.meta.url);

function loadRecords(): CallRecord[] {
  return fs
    .readFileSync(filePath, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

const records = loadRecords();

console.log(`${records.length} records from ${fileName}\n`);

function percentile(sorted: number[], p: number): number {
  /**
   * TODO 1: nearest-rank percentile (sorted ascending, p in 0..100, 0 if empty).
   * index = ceil((p / 100) x count) - 1, never below 0. [10,20,30,40], p=50 -> 20.
   */
  if (sorted.length === 0) {
    return 0;
  }

  const index = Math.max(0, Math.ceil((p / 100) * sorted.length) - 1);

  return sorted[index]!;
}

function isSuccess(record: CallRecord): boolean {
  const finishedUsefully = record.stopReason === 'end_turn' || record.stopReason === 'tool_use';

  return record.errorStatus === null && finishedUsefully;
}

function sumTokensByModel(allRecords: CallRecord[]): Map<string, TokenSums> {
  const sumsByModel = new Map<string, TokenSums>();

  for (const record of allRecords) {
    const sums = sumsByModel.get(record.model) ?? { read: 0, write: 0, input: 0 };

    sums.read += record.cacheReadTokens;
    sums.write += record.cacheWriteTokens;
    sums.input += record.inputTokens;
    sumsByModel.set(record.model, sums);
  }

  return sumsByModel;
}

function sumCostByTenant(allRecords: CallRecord[]): Map<string, number> {
  const costByTenant = new Map<string, number>();

  for (const record of allRecords) {
    const previousCost = costByTenant.get(record.tenant) ?? 0;

    costByTenant.set(record.tenant, previousCost + record.costUsd);
  }

  return costByTenant;
}

function countFailureCohorts(allRecords: CallRecord[]): Map<string, number> {
  const failureCounts = new Map<string, number>();
  const failedRecords = allRecords.filter((record) => !isSuccess(record));

  for (const record of failedRecords) {
    const cohortKey = `${record.model} | ${record.errorStatus ?? record.stopReason}`;

    failureCounts.set(cohortKey, (failureCounts.get(cohortKey) ?? 0) + 1);
  }

  return failureCounts;
}

function sortByValueDescending<Key>(counts: Map<Key, number>): [Key, number][] {
  return [...counts].sort((a, b) => b[1] - a[1]);
}

/**
 * SLI 1: success rate.
 * TODO 2: success = errorStatus null AND stopReason end_turn/tool_use; print successes / total as %.
 * Sample: 5 of 10 -> 50%.
 * Comment: should 'max_tokens' count as success?
 */
const successRate = records.filter(isSuccess).length / records.length;

console.log(`success rate: ${(successRate * 100).toFixed(0)}%`);

/**
 * SLI 2: latency.
 * TODO 3: sort latencies numerically ((a, b) => a - b), print p50 and p95. Sample: 1200, 10200.
 * Comment: what does the gap between p50 and p95 tell you?
 */
const latencies = records
  .map((record) => record.latencyMs)
  .sort((a, b) => a - b);

console.log('latency p50:', percentile(latencies, 50), 'p95:', percentile(latencies, 95));

/**
 * SLI 3: cache hit ratio, per model.
 * TODO 4: read / (read + write + input) using SUMS per model. Sample: sonnet 0.46, haiku 0.
 */
for (const [model, sums] of sumTokensByModel(records)) {
  const total = sums.read + sums.write + sums.input;
  const ratio = total === 0 ? 0 : (sums.read / total).toFixed(2);

  console.log(`cache ratio ${model}:`, ratio);
}

/**
 * Cost by tenant.
 * TODO 5: sum costUsd per tenant, highest first. Sample: globex ~0.253, acme ~0.027.
 */
console.log('cost by tenant:', sortByValueDescending(sumCostByTenant(records)));

/**
 * Failure cohorts.
 * TODO 6: non-success records grouped by `${model} | ${errorStatus ?? stopReason}`, counts descending.
 * Sample top row: 'claude-sonnet-5-5 | max_tokens' : 3.
 * Comment: which cohort is the systemic problem, and what would you do about it?
 */
console.log('failure cohorts:', sortByValueDescending(countFailureCohorts(records)));

/**
 * REFLECTION (fill in as bullets; a model answer is in labs/ANSWERS.md)
 *
 * 1. Why is p95 more useful than the average for latency?
 */
/**
 * A: The average mixes every call together, so a few very slow calls get diluted by many fast ones and barely move it.
 *    p95 is the time that 95 out of 100 calls finished within, so it shows how long the slowest 1 in 20 users waits.
 *    On the sample (10 calls, sorted): p50 = 5th call = 1.2 s; p95 = 10th call = the slowest, 10.2 s.
 *    An average would hide that tail, and the tail is what frustrated users feel.
 */

/**
 * 2. Why does 'max_tokens' count as a failure for the success SLI even though the HTTP call returned 200?
 */
/** A: The HTTP call returned 200, but the answer was cut off, so the user did not get a usable answer. SLIs measure the user's outcome, not the HTTP status. */

/**
 * 3. Which cohort is systemic, what do the 3 calls have in common, and what do you change? (Find the failure group that comes from repeatable cause)
 */
/** A: [ 'claude-sonnet-5-5 | max_tokens', 3 ], We could either, raise max_tokens or either make the report output shorter. */

/**
 * 4. Why sum tokens across records for the cache ratio instead of averaging each call's ratio?
 */
/** A: cache ratio: - the share of input tokens that were read from the cache. Summing weights each call by its size, so the ratio reflects the token you actually paid for, not the number of calls. */
