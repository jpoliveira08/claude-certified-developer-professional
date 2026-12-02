// LAB 02·6 · Roll out a prompt change without betting the company.   (~20 min, offline)
//
// ═══ 1. THE BIG PICTURE ════════════════════════════════════════════════════════════════════════════════════════════
// - You ship prompts like code. Prompt v12 (new) is about to replace v11 (old) for your users.
// - Last time a bad prompt went to 100% of traffic: 15% of requests failed for an hour. That is the "big-bang" risk.
// - A canary is a small slice of traffic (5%) that gets the new version first. Its error rate is compared with the baseline
//   (the old version still serving everyone else).
// - Rollout plan: 5% -> 25% -> 100%. At each stage decide() returns promote (go to the next stage), hold (wait for more data)
//   or rollback (send everyone back to v11).
// - The question this lab answers: "how do I stop a bad prompt early, before it hurts most users?"
//
// ═══ 2. WORDS USED IN THIS LAB ═════════════════════════════════════════════════════════════════════════════════════
// - prompt version   : a numbered copy of the prompt text (v11 = old, v12 = new). Versions let you switch back instantly.
// - canary           : the small group that gets the new version first. Named after the canaries in coal mines.
// - baseline         : the group still on the old version. It is the reference: "is the canary worse than normal?"
// - error rate       : errors / requests. 15 errors out of 100 requests = 0.15 = 15%.
// - percentage points: the gap between two percentages. 6% - 1% = 5 points, which is 0.05 as a fraction.
// - promote          : the canary looks fine, so send it more traffic (next stage).
// - hold             : not enough evidence either way. Wait and collect more requests.
// - rollback         : the canary is clearly worse. Send all traffic back to the old version now.
// - minimum sample   : the fewest requests before you trust a rate (here 50). Below it, one unlucky error swings the rate wildly.
// - big-bang release : sending the new version to 100% at once. This is what we are trying to avoid.
//
// ═══ 3. THE DATA / THE SIMULATION ══════════════════════════════════════════════════════════════════════════════════
// - decide(canary, baseline) receives two Stats objects, { requests, errors }. It reads no files.
// - The 4 unit checks hand-pick cases. The staged simulation is fake: each request errors at random with a fixed probability:
//     bad prompt  = 15% error rate (the nightmare case)
//     good prompt = 1% error rate (same as the baseline)
// - Each stage sees 2000 requests in total. At 5%, 100 go to the canary and 1900 to the baseline. rng(11) is a fixed random
//   seed, so every run gives the same numbers.
// - Simplifications: real traffic is not uniformly random, and the lab checks one signal only (error rate). Real systems also
//   watch latency, cost and quality scores.
// - In the simulation a "hold" just moves on to the next stage with more data. A real team would wait longer.
//
// ═══ 4. WORKED EXAMPLE ═════════════════════════════════════════════════════════════════════════════════════════════
// Canary 100 requests, 15 errors -> 15%.   Baseline 1900 requests, 19 errors -> 1%.
// - Enough data? 100 >= 50, yes.
// - Gap = 15% - 1% = 14 points. More than 5 points? YES -> 'rollback'.
// Canary 100 requests, 1 error -> 1%.      Baseline 1%.
// - Enough data? yes. Gap = 0 points. More than 5? no. At most 2 points? yes -> 'promote'.
// Canary 10 requests, 3 errors -> 30%.     Too few requests (10 < 50) -> 'hold', even though 30% looks awful.
// Why a minimum sample: with 10 requests, one unlucky error moves the rate by 10 points.
//
// ═══ 5. YOUR TODO ══════════════════════════════════════════════════════════════════════════════════════════════════
//   (canary, baseline) --TODO decide()--> 'promote' | 'hold' | 'rollback'
//
//   TODO  decide(canary, baseline)   Check these 4 rules IN THIS ORDER. The first rule that matches wins:
//                                      1. canary.requests < 50                  -> 'hold'      (too little data to judge)
//                                      2. canary rate - baseline rate > 0.05    -> 'rollback'  (more than 5 points worse)
//                                      3. canary rate - baseline rate <= 0.02   -> 'promote'   (at most 2 points worse)
//                                      4. otherwise                             -> 'hold'      (collect more data)
//                          input : canary Stats, baseline Stats     output: one Decision string
//                          WHY: each stage needs one clear next step. The order matters: rule 1 stops a tiny sample from
//                               triggering a rollback, and rule 2 must be checked before rule 3.
//                          USED BY: rollout() below. It stops on 'rollback' and otherwise moves to the next stage.
//
// ═══ 6. DONE WHEN ══════════════════════════════════════════════════════════════════════════════════════════════════
// - All 4 unit checks and all 3 simulation checks print PASS.
// - Before you implement it, decide() returns 'hold' for everything, so most checks FAIL.
// - A correct run prints one line per stage. The numbers are fixed by the seed, so yours should match these:
//     Bad prompt (15% errors):
//       stage 5%: canary 16.0% vs baseline 1.4% -> rollback
//     Good prompt (1% errors):
//       stage 5%: canary 1.0% vs baseline 1.4% -> promote
//       stage 25%: canary 0.6% vs baseline 0.9% -> promote
//       stage 100%: canary 0.9% vs baseline 0.0% -> promote
//   then the summary: bad = rolled back at 5% (16 users hurt), good = fully promoted (23 users hurt), big-bang = 300.
// - You answered the REFLECTION questions at the bottom.
//
// ═══ 7. STUCK? ═════════════════════════════════════════════════════════════════════════════════════════════════════
// Open 02-production-integration/README.md -> topic 4 "Change management: models and prompts".
// Hint ladder: TODO: write the four `if` rules in order, each returning its Decision.
//              Compute `rate(canary) - rate(baseline)` once and reuse it in rules 2 and 3.
// Run: node 02-production-integration/labs/06-canary-rollout.ts
import { rng, check, finish } from '../../lib/sim.ts';

type Stats = { requests: number; errors: number };
type Decision = 'promote' | 'hold' | 'rollback';

const rate = (s: Stats) => (s.requests === 0 ? 0 : s.errors / s.requests);

function decide(canary: Stats, baseline: Stats): Decision {
  // TODO: return the first matching rule from section 5 of the header. Compare rate(canary) with rate(baseline).
  // "5 points" is 0.05 as a fraction (5 / 100). Rule 1 comes first so a tiny sample can never trigger a rollback.
  if (canary.requests < 50) return 'hold';
  const diff = rate(canary) - rate(baseline);
  if (diff > 0.05) return 'rollback';
  if (diff <= 0.02) return 'promote';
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

// ═══ REFLECTION (fill in as bullets; a model answer is in labs/ANSWERS.md) ═══
// 1. Why require a minimum sample size before judging? What goes wrong with 3 requests?
//    Good answer contains: one unlucky error in 3 requests is a 33% rate, so the rule would roll back good prompts by chance.
// A: With 3 requests, one error is 33%. That is noise, so you would roll back healthy changes or promote broken ones

// 2. This lab gates on ERROR RATE only. What other signals would you gate on for an LLM change?
//    Good answer contains: at least two of latency, cost per request, and an eval/quality score on sampled outputs.
// A: Also gate on latency, cost per request, refusal rate, and eval scores on sampled traffic

// 3. What must exist BEFORE rollout so rollback is instant?
//    Good answer contains: prompt versioning (v11 kept deployable), so rollback is a config switch, not a redeploy.
// A: Keep versioned prompts (each with an id) and config switch. Rollback then means ponting back to the previous id with no redeploys.
