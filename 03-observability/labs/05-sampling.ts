// LAB 03·5 · You can't store every trace. Which ones do you keep?   (~15 min, offline)
//
// ═══ 1. THE BIG PICTURE ═══════════════════════════════════════════════════════════════════════════════════════════
// - Your agent produces 10,000 traces per hour (a trace = the full story of one request). Storing and reading all of
//   them costs too much. You must KEEP only some. This is called sampling.
// - Simple idea: keep a random 1%. Problem: only ~1% of requests fail, and a random 1% sample keeps just 1% of those
//   failures too. Out of 100 failing traces you would keep about 1. You throw away exactly what you need to investigate.
// - Better idea: sample by VALUE. Keep every error, keep every slow trace, keep only a small slice of the healthy ones.
// - But there is a trap: the kept set is no longer a fair picture of reality, so statistics computed from it are wrong.
// - The question this lab answers: how do you keep the interesting traces AND avoid fooling yourself with the numbers?
//
// ═══ 2. WORDS USED IN THIS LAB ════════════════════════════════════════════════════════════════════════════════════
// - trace           : the record of one request (here just: id, did it error, how long it took).
// - sampling        : deciding which traces to store. "Keep" = store it; otherwise it is dropped.
// - uniform sample  : every trace has the same chance of being kept (e.g. 1% each).
// - slow trace      : here, latencyMs > 8000 (8 seconds). 8000 is this lab's pick; real systems set it from their latency SLO.
// - bias            : the kept set differs from the real traffic in a systematic way (here: too many failures).
// - representative  : the kept set mirrors reality, so rates computed from it are right. Ours is NOT, on purpose.
// - weighting       : counting a kept trace as several. If you kept 2% of healthy traces, each kept healthy trace stands for
//                     1 / 0.02 = 50 real ones.
// - metric          : a counter updated for EVERY request (cheap: just a number), as opposed to a stored trace (expensive).
// - rand / r        : a function returning a random number between 0 and 1. `r() < 0.02` is true about 2% of the time.
//
// ═══ 3. THE DATA (generated with a seed, so it prints the same every run) ═════════════════════════════════════════
// - 10,000 fake traces. Each has: error (true for about 1% of traces), latencyMs (about 2% are slow: 8000-12000 ms,
//   the rest are 500-3500 ms).
// - `keepRand = rng(99)` is the random source for your 2% coin flips. Don't change the seeds.
// - ASSUMPTION: error and slowness are independent here, and "slow" is a simple cutoff. Real traces also carry tenant,
//   tool names, prompt version etc., and you would sample on those too.
//
// ═══ 4. WORKED EXAMPLE (round numbers; your run prints slightly different ones) ═══════════════════════════════════
// 10,000 traces: 100 errors (1%), 200 slow, 9,700 healthy.
//   Keep: 100 errors + 200 slow + 2% of 9,700 (= 194 healthy) = about 494 traces. That is under 5% of the total: good.
//   Error rate of the KEPT set: 100 / 494 = about 20%.   Real error rate: 100 / 10,000 = 1%.   Looks 20x worse than reality!
//   Fix by weighting: errors and slow count 1 each, healthy count 50 each:
//     100 / (100 + 200 + 194 x 50) = 100 / 10,000 = 1%   (matches reality)
//
// ═══ 5. YOUR TODO (one small function; then read the printed numbers) ════════════════════════════════════════════
//   TODO 1  shouldKeep(trace, r)   Return true if the trace has an error. Return true if it is slow (latencyMs > 8000).
//                                  Otherwise return true only about 2% of the time (r() < 0.02).
//                                  WHY: errors and slow traces are the ones you debug; healthy ones only need a small
//                                  sample for comparison. Order matters: check error/slow FIRST so they are never dropped.
//   Then run it and compare "true error rate" with "kept error rate" in the output. The gap is the trap (reflection Q1).
//
// ═══ 6. DONE WHEN ═════════════════════════════════════════════════════════════════════════════════════════════════
// - All 4 checks print PASS.
// - A correct run prints about:  total 10000, kept 476;  true error rate 1.05%;  kept error rate 22.06%.
//   (kept 476 = all 105 errors + the slow ones + about 200 healthy traces)
//
// ═══ 7. STUCK? ═══════════════════════════════════════════════════════════════════════════════════════════════════
// Open 03-observability/README.md → topic 7 "Trace analysis at scale".
// Hint ladder: 1) `if (t.error || t.latencyMs > 8000) return true;`  2) then `return r() < 0.02;`
// Run: node 03-observability/labs/05-sampling.ts
import { rng, check, finish } from '../../lib/sim.ts';

type Trace = { id: number; error: boolean; latencyMs: number };

const rand = rng(5);
const traces: Trace[] = Array.from({ length: 10_000 }, (_, id) => ({
  id,
  error: rand() < 0.01,
  latencyMs: rand() < 0.02 ? 8000 + rand() * 4000 : 500 + rand() * 3000,
}));

function shouldKeep(t: Trace, r: () => number): boolean {
  // TODO 1: return true for errors, true for slow traces (> 8000 ms), otherwise true only 2% of the time (r() < 0.02).
  //   WHY: keep what you will investigate (failures and slow ones) and only a thin slice of normal ones as a baseline.
  //   Plain words: "if it is an error or slow, keep it; else flip a 2% coin".
  //   Use the `r` parameter for the coin (not Math.random) so the output stays repeatable.
  //   Example: an error trace -> true. A 600 ms healthy trace -> true only if r() returned less than 0.02.
  if (t.error || t.latencyMs > 8000) return true;
  return r() < 0.02;
}

const keepRand = rng(99);
const kept = traces.filter((t) => shouldKeep(t, keepRand));

const errors = traces.filter((t) => t.error);
const slow = traces.filter((t) => t.latencyMs > 8000);
const keptErrors = kept.filter((t) => t.error);
const keptSlow = kept.filter((t) => t.latencyMs > 8000);
const rate = (n: number, d: number) => ((100 * n) / d).toFixed(2) + '%';

console.log({ total: traces.length, kept: kept.length });
console.log('true error rate: ', rate(errors.length, traces.length));
console.log('kept error rate: ', rate(keptErrors.length, kept.length));

check('kept 100% of error traces', keptErrors.length === errors.length);
check('kept 100% of slow traces', keptSlow.length === slow.length);
check('kept well under 10% of all traces', kept.length > 0 && kept.length < 1000, `(kept ${kept.length})`);
check('kept set is NOT representative (error rate inflated)', keptErrors.length / kept.length > 5 * (errors.length / traces.length));
finish();

// ═══ REFLECTION (fill in as bullets; a model answer is in labs/ANSWERS.md) ═══
// 1. You'd like to report "overall error rate" from the kept traces. Why would that number be wrong? How would you fix it?
// A: Errors are kept at 100% but healthy traces only at 2%, so errors look about 20 times more common (22% vs 1%). Fix it by weighting each kept helathy trace by 50, or by computing rates from request-level metrics that count every request.

// 2. Which kind of question is this sample GOOD for? ("why do errors happen?"  vs  "how often do they happen?")
// A: "why": you have failures to inspect, "not how often", use metrics for those

// 3. What other keep-rules would you add for an agent system? (a tenant under investigation, a new prompt version,
//    traces with refusals, very long tool chains...)
// A: Keep traces with refusals, traces from a prompt version under canary, traces fro a tentant under investigation, and unusually long tool chains. Each rule needs a reason: something rare or recently changed that you want to watch.
