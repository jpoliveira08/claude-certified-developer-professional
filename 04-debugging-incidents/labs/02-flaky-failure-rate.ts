/**
 * LAB 04.2: "It failed once" proves nothing. Measure a failure RATE.
 * Details, worked example and hints: 02-flaky-failure-rate.md
 * Run: node 04-debugging-incidents/labs/02-flaky-failure-rate.ts
 */
import { rng, check, finish } from '../../lib/sim.ts';

type Config = 'old' | 'new';

type Measure = {
  rate: number;
  stderr: number;
};

const FAILURE_PROBABILITY: Record<Config, number> = {
  old: 0.01,
  new: 0.08,
};

/** returns true when the run FAILED (don't edit) */
function runOnce(config: Config, rand: () => number): boolean {
  return rand() < FAILURE_PROBABILITY[config];
}

function measure(config: Config, n: number, seed: number): Measure {
  const rand = rng(seed);

  /**
   * TODO 1: run `runOnce(config, rand)` n times and count failures (reuse `rand`, don't create a new one).
   * rate = failures / n; stderr = Math.sqrt(rate * (1 - rate) / n).
   * Why: the rate is what you compare; stderr says how much to trust it.
   * Example: 46 failures in 500 runs -> rate 0.092, stderr about 0.013.
   */
  let failures = 0;
  for (let i = 0; i < n; i++) if (runOnce(config, rand)) failures++; // runOnce returns true when the run FAILED
  const rate = failures / n;
  return { rate, stderr: Math.sqrt((rate * (1 - rate)) / n) };
}

function significant(a: Measure, b: Measure): boolean {
  /**
   * TODO 2: |a.rate - b.rate| > 3 * Math.sqrt(a.stderr ** 2 + b.stderr ** 2)
   * Why: if the gap beats 3 combined standard errors, luck is a very unlikely explanation.
   * Example: 0.01 vs 0.092 (n = 500): gap 0.082 > cutoff 0.041 -> true.
   * Example: both 0.05 at n = 20: gap 0 > cutoff 0.207? No -> false.
   */

  return Math.abs(a.rate - b.rate) > 3 * Math.sqrt(a.stderr ** 2 + b.stderr ** 2);
}

for (const n of [20, 500]) {
  const oldMeasure = measure('old', n, 1);
  const newMeasure = measure('new', n, 2);

  console.log(`n=${n}`, {
    old: oldMeasure,
    new: newMeasure,
    significant: significant(oldMeasure, newMeasure),
  });
}

const oldAt500 = measure('old', 500, 1);
const newAt500 = measure('new', 500, 2);
const oldAt20 = measure('old', 20, 1);
const newAt20 = measure('new', 20, 2);

check('rate is failures / n (old config, n=500 is near 1%)', oldAt500.rate >= 0 && oldAt500.rate < 0.03, `(${oldAt500.rate})`);
check('stderr shrinks with more runs', newAt500.stderr < newAt20.stderr || newAt20.stderr === 0);
check('with n=500 the regression is clearly real', significant(oldAt500, newAt500));
check('with n=20 you cannot tell (not significant)', !significant(oldAt20, newAt20));
finish();

/**
 * REFLECTION (answer in comments, as bullets; model answers are in labs/ANSWERS.md)
 *
 * 1. Roughly how many runs did you need before the answer was trustworthy? What sets that number?
 * Hundreds. With the true rates (1% vs 8%), the cutoff formula needs about 150 runs per config; the lab uses 500 to be safe. The number is set based on the size of the gap and how rare the failures are
 */

/**
 * 2. In production you can't "run 500 times". What do you use instead? (traffic split, canary, replaying saved inputs)
 * Traffic plit: Send a share of live traffic to each version and compare failures rates
 * Canary: send a small share (5%) to the new version first and watch its rate before widening
 * Replay saved inputs
 */

/**
 * 3. Which two things must you hold constant when comparing configs? (same inputs, same model version...)
 * The same inputs and the same model version, and everything else
 * Only ONE thing may differ, otherwise you can't say what caused the change
 */
