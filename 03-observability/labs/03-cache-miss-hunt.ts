/**
 * LAB 03.3 - Cost doubled overnight. Find the deploy that did it (offline).
 * Full instructions: 03-cache-miss-hunt.md
 * Run: node 03-observability/labs/03-cache-miss-hunt.ts
 */
import { check, finish } from '../../lib/sim.ts';

type Row = {
  i: number;
  prefixHash: string;
  input: number;
  cacheRead: number;
  cacheWrite: number;
};

const ROW_COUNT = 60;
const RELEASE_ROW = 30;
const BUCKET_SIZE = 10;

function buildHealthyRow(i: number): Row {
  const isFirstRow = i === 0;

  return {
    i,
    prefixHash: 'sys-v7',
    input: 200,
    cacheRead: isFirstRow ? 0 : 4000,
    cacheWrite: isFirstRow ? 4000 : 0,
  };
}

function buildBrokenRow(i: number): Row {
  return {
    i,
    prefixHash: `sys-v7+time-${i}`,
    input: 200,
    cacheRead: 0,
    cacheWrite: 4000,
  };
}

/** Generated data (don't edit): the release shipped at record 30. */
const rows: Row[] = Array.from({ length: ROW_COUNT }, (_, i) => {
  if (i < RELEASE_ROW) {
    return buildHealthyRow(i);
  }

  return buildBrokenRow(i);
});

function sumField(rowsToSum: Row[], field: 'cacheRead' | 'cacheWrite' | 'input'): number {
  return rowsToSum.reduce((sum, row) => sum + row[field], 0);
}

function hitRatio(rowsToMeasure: Row[]): number {
  /**
   * TODO 1: sum cacheRead, cacheWrite, input over the rows; return cacheRead / total (0 if total is 0).
   * Why: the dashboard metric for "how much of my prompt came cheaply from cache". Use SUMS, not averaged ratios.
   * 10 healthy rows -> 40000 / 42000 = 0.952.
   */
  const read = sumField(rowsToMeasure, 'cacheRead');
  const write = sumField(rowsToMeasure, 'cacheWrite');
  const input = sumField(rowsToMeasure, 'input');
  const total = read + write + input;

  if (total === 0) {
    return 0;
  }

  return read / total;
}

function firstPrefixChange(rowsToScan: Row[]): number {
  /**
   * TODO 3: index of the first row whose prefixHash differs from the previous row's (-1 if never).
   * Why: buckets say "somewhere in rows 30-39"; this gives the EXACT row to match to a deploy time.
   * ['a','a','b'] -> 2.
   */
  for (let i = 1; i < rowsToScan.length; i++) {
    if (rowsToScan[i]!.prefixHash !== rowsToScan[i - 1]!.prefixHash) {
      return i;
    }
  }

  return -1;
}

/**
 * TODO 2: bucket rows by 10, push each hitRatio into `buckets`, firstBadBucket = first ratio below 0.5 (or -1).
 * Why: one overall number (0.46) hides WHEN it broke; the trend shows the cliff. 0.5 = this lab's "clearly broken" line.
 * 0.86 0.95 0.95 0.00 ... -> index 3.
 */
const buckets: number[] = [];

for (let start = 0; start < rows.length; start += BUCKET_SIZE) {
  buckets.push(hitRatio(rows.slice(start, start + BUCKET_SIZE)));
}

const firstBadBucket = buckets.findIndex((ratio) => ratio < 0.5);

console.log('bucket ratios:', buckets.map((ratio) => ratio.toFixed(2)).join(' '));

check('overall ratio is about 0.46', Math.abs(hitRatio(rows) - 0.46) < 0.01, `(got ${hitRatio(rows).toFixed(3)})`);
check('first bucket (has the initial write) ~0.86', buckets[0] !== undefined && Math.abs(buckets[0] - 0.857) < 0.01);
check('healthy buckets ~0.95', buckets[1] !== undefined && Math.abs(buckets[1] - 0.952) < 0.01);
check('first bad bucket is #3 (records 30-39)', firstBadBucket === 3);
check('prefix changed at record 30', firstPrefixChange(rows) === 30);
finish();

/**
 * REFLECTION (fill in as bullets; a model answer is in labs/ANSWERS.md)
 *
 * 1. Look at the new prefixHash values. What was added to the system prompt, and where? Why does that break caching?
 */
/** A: A per-request timestamp at the start of the prompt. Caching needs an identical prefix, so a value that changes every request makes every prefix new */

/**
 * 2. Write the one-line fix. (Hint: static content first, dynamic content last.)
 */
/** A: Put the timestamp after the cache breakpoint (end of the prompt), or drop it. Static content first, dynamic content last */

/**
 * 3. Which dashboard metric would have caught this within minutes? What alert threshold would you set?
 */
/** A: Cache hit ratio. Normal is about 0.95, so alert when it falls below about 0.7 for a few minutes */

/**
 * 4. Request volume was flat. Why would an "alert on request count" never have fired?
 */
/** A: Request volume stayed flat. Only the cost per request changed, and a count alert cannot see that */
