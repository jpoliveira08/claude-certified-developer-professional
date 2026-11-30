// LAB 02·6 · Roll out a prompt change without betting the company.   (~20 min, offline)
//
// SCENARIO: Prompt v12 (new) goes live. Last time a bad prompt went to 100% of traffic and 15% of users got errors for
// an hour. Now you'll roll out in stages (5% → 25% → 100%) and automatically roll back if the canary looks bad.
//
// TASK: write `decide(canary, baseline)` that returns 'promote' | 'hold' | 'rollback':
//   - 'hold'     if the canary has fewer than 50 requests (too little data to judge),
//   - 'rollback' if canary error rate is MORE than 5 percentage points above the baseline's,
//   - 'promote'  if canary error rate is at most 2 percentage points above the baseline's,
//   - otherwise 'hold' (collect more data).
// Then run the staged simulation and compare the damage with a big-bang release.
//
// DONE WHEN: all checks pass.
// STUCK? 02-production-integration/README.md → topic 4 "Change management".
// Run: node 02-production-integration/labs/06-canary-rollout.ts
import { rng, check, finish } from '../../lib/sim.ts';

type Stats = { requests: number; errors: number };
type Decision = 'promote' | 'hold' | 'rollback';

const rate = (s: Stats) => (s.requests === 0 ? 0 : s.errors / s.requests);

function decide(canary: Stats, baseline: Stats): Decision {
  // TODO: implement the 4 rules above, in this order. Use rate(canary) and rate(baseline); "5 points" = 0.05.
  return 'hold';
}

// ---- unit checks (don't edit) ----
const base: Stats = { requests: 1900, errors: 19 }; // 1% error rate
check('clearly bad canary -> rollback', decide({ requests: 100, errors: 15 }, base) === 'rollback');
check('healthy canary -> promote', decide({ requests: 100, errors: 1 }, base) === 'promote');
check('tiny sample -> hold', decide({ requests: 10, errors: 3 }, base) === 'hold');
check('4% vs 1% baseline -> hold', decide({ requests: 500, errors: 20 }, base) === 'hold');

// ---- staged simulation (don't edit) ----
// Each stage sees 2000 requests in total; `pct`% of them hit the new prompt.
function rollout(newPromptErrorRate: number) {
  const rand = rng(11);
  let usersHurt = 0;
  for (const pct of [5, 25, 100]) {
    const canaryN = Math.round((2000 * pct) / 100);
    const baseN = 2000 - canaryN;
    const errs = (n: number, p: number) => Array.from({ length: n }, () => rand() < p).filter(Boolean).length;
    const canary = { requests: canaryN, errors: errs(canaryN, newPromptErrorRate) };
    const baseline = { requests: baseN, errors: errs(baseN, 0.01) };
    usersHurt += canary.errors;
    const d = decide(canary, baseline);
    console.log(`  stage ${pct}%: canary ${(rate(canary) * 100).toFixed(1)}% vs baseline ${(rate(baseline) * 100).toFixed(1)}% -> ${d}`);
    if (d === 'rollback') return { outcome: 'rolled back at ' + pct + '%', usersHurt };
    if (d === 'hold' && pct < 100) continue; // collect more at the next stage (simplification)
  }
  return { outcome: 'fully promoted', usersHurt };
}

console.log('Bad prompt (15% errors):');
const bad = rollout(0.15);
console.log('Good prompt (1% errors):');
const good = rollout(0.01);
const bigBang = 2000 * 0.15;
console.log({ bad, good, bigBangUsersHurtInOneWindow: bigBang });

check('bad prompt is rolled back early', bad.outcome.startsWith('rolled back at 5%'));
check('bad prompt hurts far fewer users than big-bang', bad.usersHurt < bigBang / 5);
check('good prompt reaches 100%', good.outcome === 'fully promoted');
finish();

// Questions (answer in comments):
// 1. Why require a minimum sample size before judging? What goes wrong with 3 requests?
// 2. This lab gates on ERROR RATE. What other signals would you gate on for an LLM change? (cost, latency, quality evals…)
// 3. What must exist BEFORE rollout so rollback is instant? (Hint: prompt versioning.)
