/**
 * LAB 02.6: Roll out a prompt change without betting the company.
 * Instructions, terms and worked example: 06-canary-rollout.md
 * Run: node 02-production-integration/labs/06-canary-rollout.ts
 */
import { rng, check, finish } from '../../lib/sim.ts';

type Stats = {
  requests: number;
  errors: number;
};

type Decision = 'promote' | 'hold' | 'rollback';

type RolloutResult = {
  outcome: string;
  usersHurt: number;
};

const MIN_CANARY_REQUESTS = 50;
const ROLLBACK_THRESHOLD = 0.05;
const PROMOTE_THRESHOLD = 0.02;
const TOTAL_REQUESTS_PER_STAGE = 2000;
const BASELINE_ERROR_RATE = 0.01;
const ROLLOUT_STAGES_PERCENT = [5, 25, 100];

function rate(stats: Stats): number {
  if (stats.requests === 0) {
    return 0;
  }

  return stats.errors / stats.requests;
}

function decide(canary: Stats, baseline: Stats): Decision {
  /**
   * TODO: first matching rule wins.
   * requests < 50 -> 'hold'; diff > 0.05 -> 'rollback'; diff <= 0.02 -> 'promote'; else 'hold'.
   * diff = rate(canary) - rate(baseline).
   */
  if (canary.requests < MIN_CANARY_REQUESTS) {
    return 'hold';
  }

  const diff = rate(canary) - rate(baseline);

  if (diff > ROLLBACK_THRESHOLD) {
    return 'rollback';
  }

  if (diff <= PROMOTE_THRESHOLD) {
    return 'promote';
  }

  return 'hold';
}

/** ---- unit checks (don't edit) ---- */
/** 1% error rate. */
const base: Stats = { requests: 1900, errors: 19 };

check('clearly bad canary -> rollback', decide({ requests: 100, errors: 15 }, base) === 'rollback');
check('healthy canary -> promote', decide({ requests: 100, errors: 1 }, base) === 'promote');
check('tiny sample -> hold', decide({ requests: 10, errors: 3 }, base) === 'hold');
check('4% vs 1% baseline -> hold', decide({ requests: 500, errors: 20 }, base) === 'hold');

/** ---- staged simulation (don't edit) ---- */
function countErrors(requestCount: number, errorProbability: number, rand: () => number): number {
  return Array.from({ length: requestCount }, () => rand() < errorProbability).filter(Boolean).length;
}

function formatPercent(stats: Stats): string {
  return (rate(stats) * 100).toFixed(1);
}

/** Each stage sees 2000 requests in total; `percent`% of them hit the new prompt. */
function rollout(newPromptErrorRate: number): RolloutResult {
  const rand = rng(11);
  let usersHurt = 0;

  for (const percent of ROLLOUT_STAGES_PERCENT) {
    const canaryRequests = Math.round((TOTAL_REQUESTS_PER_STAGE * percent) / 100);
    const baselineRequests = TOTAL_REQUESTS_PER_STAGE - canaryRequests;
    const canary = {
      requests: canaryRequests,
      errors: countErrors(canaryRequests, newPromptErrorRate, rand),
    };
    const baseline = {
      requests: baselineRequests,
      errors: countErrors(baselineRequests, BASELINE_ERROR_RATE, rand),
    };

    usersHurt += canary.errors;

    const decision = decide(canary, baseline);

    console.log(`  stage ${percent}%: canary ${formatPercent(canary)}% vs baseline ${formatPercent(baseline)}% -> ${decision}`);

    if (decision === 'rollback') {
      return {
        outcome: 'rolled back at ' + percent + '%',
        usersHurt,
      };
    }

    /** On 'hold' (before 100%) we collect more data at the next stage (simplification). */
  }

  return {
    outcome: 'fully promoted',
    usersHurt,
  };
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

/**
 * REFLECTION (a model answer is in labs/ANSWERS.md)
 *
 * 1. Why require a minimum sample size before judging? What goes wrong with 3 requests?
 *
 * A: With 3 requests, one error is 33%. That is noise, so you would roll back healthy changes or promote broken ones
 *
 * 2. This lab gates on ERROR RATE only. What other signals would you gate on for an LLM change?
 *
 * A: Also gate on latency, cost per request, refusal rate, and eval scores on sampled traffic
 *
 * 3. What must exist BEFORE rollout so rollback is instant?
 *
 * A: Keep versioned prompts (each with an id) and config switch. Rollback then means ponting back to the previous id with no redeploys.
 */
