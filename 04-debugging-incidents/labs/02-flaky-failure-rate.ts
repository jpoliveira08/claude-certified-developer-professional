// LAB 04·2 · "It failed once" proves nothing. Measure a failure RATE.   (~20 min, offline)
//
// ═══ 1. THE BIG PICTURE ═══════════════════════════════════════════════════════════════════════════════════════════
// - You changed a prompt (the NEW config). Two teammates tested it by hand:
//     Teammate 1 ran the NEW prompt 20 times, saw 1 failure and said: "it's broken, revert!"
//     Teammate 2 ran the OLD prompt 20 times, saw 0 failures and said: "the old one is perfect!"
// - Claude is NON-DETERMINISTIC: the same input can give different outputs on different runs. So a failure can be
//   bad luck, or a real problem, and ONE run (or 20) can't tell you which.
// - The fix: replay the same inputs many times, count failures, and compare failure RATES, including how uncertain
//   each rate is.
// - The one question this lab answers: "is the difference between old and new real, or just luck, and how many runs
//   did we need to know?"
//
// ═══ 2. WORDS USED IN THIS LAB ════════════════════════════════════════════════════════════════════════════════════
// - failure rate (rate): failures / runs. 5 failures in 500 runs -> 0.01 = 1%.
// - n                  : how many runs you did. Bigger n = more trustworthy rate.
// - seed               : a number that makes the fake random generator repeat the same sequence every time,
//                        so the lab prints the same numbers on every run. (Real runs have no seed.)
// - standard error (stderr): "how far off could my measured rate be, just by luck?" A small stderr = a precise rate.
//                        Formula: sqrt(rate x (1 - rate) / n). Example: rate 0.05, n = 20 -> 0.0487 (that is almost as
//                        big as the rate itself, so "5%" really means "somewhere between about 0% and 10%").
// - significant        : the difference between two rates is too big to blame on luck.
// - "3 combined standard errors": the cutoff the lab uses to call a difference "real". 3 is a common rule of thumb
//                        (a difference that large happens by luck well under 1% of the time). It is a convention, not a law.
// - replay             : run the same saved inputs through the system again and again.
// - regression         : a change that made things worse than before.
//
// ═══ 3. THE SIMULATION (and what this lab skips) ═══════════════════════════════════════════════════════════════════
// - `runOnce(config, rand)` fakes ONE agent run. It returns true when the run FAILED.
//     Hidden truth baked into the simulator: 'old' fails 1% of the time, 'new' fails 8% of the time.
//     In real life nobody tells you the true rate. Finding it out is exactly what you are practising.
// - The lab runs each config at n = 20 and n = 500, with fixed seeds (1 for old, 2 for new).
// - Fine print: with these seeds BOTH configs happen to show exactly 1 failure in 20 runs. So at n = 20 the two
//   look identical even though new really is 8x worse. That is the point: 20 runs hide the problem.
// - SIMPLIFICATIONS: every run is independent and uses the same kind of input. Real traffic has easy and hard
//   inputs mixed together, and some failures cluster (e.g. one customer sending the same bad input repeatedly).
//
// ═══ 4. WORKED EXAMPLE (round numbers; not the lab's data) ═══════════════════════════════════════════════════════
// Old config 2 failures in 100 runs, new config 6 failures in 100 runs.
//   old: rate 0.02, stderr = sqrt(0.02 x 0.98 / 100) = 0.014
//   new: rate 0.06, stderr = sqrt(0.06 x 0.94 / 100) = 0.0237
//   difference = 0.06 - 0.02 = 0.04
//   cutoff = 3 x sqrt(0.014² + 0.0237²) = 0.0827
//   0.04 is NOT bigger than 0.0827 -> not significant. We can't tell. Need more runs.
// Same rates but 1000 runs each (20 and 60 failures): cutoff shrinks to about 0.026, and 0.04 > 0.026 -> significant.
// Lesson: the rates did not change. More runs made the uncertainty smaller, so the same gap became provable.
//
// ═══ 5. YOUR 2 TODOs (they chain together) ════════════════════════════════════════════════════════════════════════
//   runOnce x n  --TODO 1-->  { rate, stderr } per config  --TODO 2-->  "is old vs new a real difference?" (true/false)
//
//   TODO 1  measure(config, n, seed)   input: config name, number of runs, seed   output: { rate, stderr }
//           WHAT: run `runOnce` n times, count the failures, then compute rate and stderr.
//           WHY: a single yes/no tells you nothing; a rate plus its uncertainty lets you compare configs fairly.
//           WHAT USES IT: TODO 2, and the printed table below.
//   TODO 2  significant(a, b)          input: two Measures   output: true / false
//           WHAT: true when |a.rate - b.rate| > 3 x sqrt(a.stderr² + b.stderr²). Squaring then adding is how
//                 two independent uncertainties combine into one.
//           WHY: this is the "luck or real?" test, the actual answer to the teammates' argument.
//           WHAT USES IT: the last two checks (n = 500 must say true, n = 20 must say false).
//
// ═══ 6. DONE WHEN ═════════════════════════════════════════════════════════════════════════════════════════════════
// - All 4 checks print PASS.
// - A correct run prints roughly (these exact numbers, because the seeds are fixed):
//     n=20  : old rate 0.05, new rate 0.05, significant: false
//     n=500 : old rate 0.01 (5 failures), new rate 0.092 (46 failures), significant: true
// - Before you implement it the starter prints rate 0 everywhere and 1 check FAILs ("n=500 ... clearly real").
//
// ═══ 7. STUCK? ════════════════════════════════════════════════════════════════════════════════════════════════════
// Open 04-debugging-incidents/README.md → topic 2 "Non-deterministic and multi-step failures".
// Hint ladder: TODO 1: a `for` loop with a `failures` counter; add 1 when `runOnce(config, rand)` is true.
//              TODO 1: rate = failures / n, then plug rate and n into the stderr formula with Math.sqrt.
//              TODO 2: compute the cutoff on its own line first, then compare the gap to it.
// Run: node 04-debugging-incidents/labs/02-flaky-failure-rate.ts
import { rng, check, finish } from '../../lib/sim.ts';

type Config = 'old' | 'new';
type Measure = { rate: number; stderr: number };

function runOnce(config: Config, rand: () => number): boolean {
  // returns true when the run FAILED (don't edit)
  return rand() < (config === 'old' ? 0.01 : 0.08);
}

function measure(config: Config, n: number, seed: number): Measure {
  const rand = rng(seed);
  // TODO 1: run `runOnce(config, rand)` n times, count failures, return { rate, stderr } (formulas below).
  //   WHAT: count how many of the n runs failed, then turn the count into a rate and an uncertainty.
  //   WHY: the rate is the number you compare between configs; the stderr says how much to trust it.
  //   rate   = failures / n                      e.g. 46 failures in 500 runs -> 0.092
  //   stderr = Math.sqrt(rate * (1 - rate) / n)  e.g. rate 0.092, n = 500 -> about 0.013
  //   Use the `rand` created above (don't make a new one) so the seed makes the results repeatable.
  return { rate: 0, stderr: 0 };
}

function significant(a: Measure, b: Measure): boolean {
  // TODO 2: |a.rate - b.rate| > 3 * Math.sqrt(a.stderr ** 2 + b.stderr ** 2)
  //   WHAT: is the gap between the two rates bigger than 3 combined standard errors?
  //   WHY: if yes, luck alone is a very unlikely explanation, so the difference is real.
  //   Example: old 0.01 (stderr 0.0044) vs new 0.092 (stderr 0.013): gap 0.082 > cutoff 0.041 -> true.
  //   Example: both 0.05 at n = 20 (stderr 0.049 each): gap 0 > cutoff 0.207? No -> false.
  //   Hint: Math.abs makes the order of a and b not matter.
  return false;
}

for (const n of [20, 500]) {
  const oldM = measure('old', n, 1);
  const newM = measure('new', n, 2);
  console.log(`n=${n}`, { old: oldM, new: newM, significant: significant(oldM, newM) });
}

const o500 = measure('old', 500, 1);
const n500 = measure('new', 500, 2);
const o20 = measure('old', 20, 1);
const n20 = measure('new', 20, 2);
check('rate is failures / n (old config, n=500 is near 1%)', o500.rate >= 0 && o500.rate < 0.03, `(${o500.rate})`);
check('stderr shrinks with more runs', n500.stderr < n20.stderr || n20.stderr === 0);
check('with n=500 the regression is clearly real', significant(o500, n500));
check('with n=20 you cannot tell (not significant)', !significant(o20, n20));
finish();

// ═══ REFLECTION (answer in comments, as bullets; model answers are in labs/ANSWERS.md) ═══
// 1. Roughly how many runs did you need before the answer was trustworthy? What sets that number?
//    A good answer contains: a rough number (hundreds, not 20), and the two things that set it: how SMALL the
//    gap is and how RARE the failures are (smaller gap or rarer failures -> more runs).
// 2. In production you can't "run 500 times". What do you use instead? (traffic split, canary, replaying saved inputs)
//    A good answer contains: at least two methods, and for each, where the many runs come from
//    (live traffic you already have, or saved real inputs replayed offline).
// 3. Which two things must you hold constant when comparing configs? (same inputs, same model version…)
//    A good answer contains: "only ONE thing may differ" and why (otherwise you can't say what caused the change).
