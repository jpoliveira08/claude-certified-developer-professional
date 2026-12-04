/**
 * LAB 03.5 - You can't store every trace. Which ones do you keep? (offline)
 * Full instructions: 05-sampling.md
 * Run: node 03-observability/labs/05-sampling.ts
 */
import { rng, check, finish } from '../../lib/sim.ts';

type Trace = { id: number; error: boolean; latencyMs: number };

const SLOW_THRESHOLD_MS = 8000;

const rand = rng(5);
const traces: Trace[] = Array.from({ length: 10_000 }, (_, id) => ({
  id,
  error: rand() < 0.01,
  latencyMs: rand() < 0.02 ? 8000 + rand() * 4000 : 500 + rand() * 3000,
}));

function isSlow(trace: Trace): boolean {
  return trace.latencyMs > SLOW_THRESHOLD_MS;
}

function shouldKeep(trace: Trace, random: () => number): boolean {
  /**
   * TODO 1: true for errors, true for slow traces (> 8000 ms), otherwise true 2% of the time (random() < 0.02).
   * Why: keep what you will investigate plus a thin baseline. Use `random`, not Math.random, so output is repeatable.
   */
  if (trace.error || isSlow(trace)) {
    return true;
  }

  return random() < 0.02;
}

function formatPercent(count: number, total: number): string {
  return ((100 * count) / total).toFixed(2) + '%';
}

const keepRand = rng(99);
const kept = traces.filter((trace) => shouldKeep(trace, keepRand));

const errors = traces.filter((trace) => trace.error);
const slow = traces.filter(isSlow);
const keptErrors = kept.filter((trace) => trace.error);
const keptSlow = kept.filter(isSlow);

console.log({ total: traces.length, kept: kept.length });
console.log('true error rate: ', formatPercent(errors.length, traces.length));
console.log('kept error rate: ', formatPercent(keptErrors.length, kept.length));

check('kept 100% of error traces', keptErrors.length === errors.length);
check('kept 100% of slow traces', keptSlow.length === slow.length);
check('kept well under 10% of all traces', kept.length > 0 && kept.length < 1000, `(kept ${kept.length})`);
check(
  'kept set is NOT representative (error rate inflated)',
  keptErrors.length / kept.length > 5 * (errors.length / traces.length),
);
finish();

/**
 * REFLECTION (fill in as bullets; a model answer is in labs/ANSWERS.md)
 *
 * 1. You'd like to report "overall error rate" from the kept traces. Why would that number be wrong? How would you fix it?
 */
/** A: Errors are kept at 100% but healthy traces only at 2%, so errors look about 20 times more common (22% vs 1%). Fix it by weighting each kept helathy trace by 50, or by computing rates from request-level metrics that count every request. */

/**
 * 2. Which kind of question is this sample GOOD for? ("why do errors happen?"  vs  "how often do they happen?")
 */
/** A: "why": you have failures to inspect, "not how often", use metrics for those */

/**
 * 3. What other keep-rules would you add for an agent system? (a tenant under investigation, a new prompt version,
 *    traces with refusals, very long tool chains...)
 */
/** A: Keep traces with refusals, traces from a prompt version under canary, traces fro a tentant under investigation, and unusually long tool chains. Each rule needs a reason: something rare or recently changed that you want to watch. */
