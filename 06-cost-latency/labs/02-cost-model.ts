/**
 * LAB 06·2 · Where does the money actually go? Model it before you optimize. (~25 min, offline; needs prices)
 * Full instructions: 02-cost-model.md
 * Run: node 06-cost-latency/labs/02-cost-model.ts
 */
import { costUsd, PRICES } from '../../lib/prices.ts';
import { MODELS } from '../../lib/client.ts';
import { check, finish } from '../../lib/sim.ts';

/**
 * TODO 0b: BATCH_DISCOUNT is the fraction taken off a batched request's price (0.5 = half price).
 * TODO (you): read it from the pricing page, e.g. 0.3 means 30% cheaper.
 */
const BATCH_DISCOUNT = 0;
const REQUESTS = 2_000_000;
const STATIC = 2500;
const DYNAMIC = 500;
const OUTPUT = 400;

type Plan = {
  name: string;
  cheapShare: number;
  cacheHitRate: number | null;
  batchShare: number;
};

function monthlyCost(plan: Plan): number {
  /**
   * TODO 1: compute the monthly dollars for this plan (Plan in -> one number out).
   * For the cheap model (share = plan.cheapShare) and main model (share = 1 - plan.cheapShare):
   *   tokens, no caching (h null): { input: STATIC + DYNAMIC, output: OUTPUT, cacheWrite: 0, cacheRead: 0 }
   *   tokens, caching (h = hit rate): { input: DYNAMIC, output: OUTPUT, cacheWrite: STATIC * (1 - h), cacheRead: STATIC * h }
   *   cost = costUsd(model, tokens) * REQUESTS * share * (1 - plan.batchShare * BATCH_DISCOUNT)
   * Return the sum over both models. The baseline plan must return 20000.
   */
  return 0;
}

const plans: Plan[] = [
  { name: 'baseline (all main model)', cheapShare: 0, cacheHitRate: null, batchShare: 0 },
  { name: 'prompt caching (90% hits)', cheapShare: 0, cacheHitRate: 0.9, batchShare: 0 },
  { name: 'route 70% to cheap model', cheapShare: 0.7, cacheHitRate: null, batchShare: 0 },
  { name: 'batch 40% of traffic', cheapShare: 0, cacheHitRate: null, batchShare: 0.4 },
  { name: 'all three', cheapShare: 0.7, cacheHitRate: 0.9, batchShare: 0.4 },
];

const mainModel = MODELS.mid;
const pricesFilledIn = PRICES[mainModel]!.in > 0 && PRICES[MODELS.cheap]!.in > 0;
if (!pricesFilledIn) {
  console.log('!! lib/prices.ts still has zeros. Fill it in first, then re-run.\n');
}

function formatVersusBaseline(cost: number, baselineCost: number): string {
  if (!baselineCost) {
    return 'n/a';
  }
  const percentChange = ((cost - baselineCost) / baselineCost) * 100;

  return `${percentChange.toFixed(0)}%`;
}

const baselineCost = monthlyCost(plans[0]!);
console.table(
  plans.map((plan) => {
    const cost = monthlyCost(plan);

    return {
      plan: plan.name,
      monthlyUsd: Math.round(cost),
      vsBaseline: formatVersusBaseline(cost, baselineCost),
    };
  }),
);

check('prices are filled in', pricesFilledIn);
check('baseline cost is positive', baselineCost > 0);
check(
  'every optimization is cheaper than baseline',
  plans.slice(1).every((plan) => monthlyCost(plan) < baselineCost),
);
check(
  'combining all three beats each one alone',
  plans.slice(1, 4).every((plan) => monthlyCost(plans[4]!) < monthlyCost(plan)),
);
check('BATCH_DISCOUNT filled in', BATCH_DISCOUNT > 0);
finish();

/**
 * REFLECTION (fill in as bullets; a model answer is in labs/ANSWERS.md)
 *
 * Q1. Which single lever saved the most with YOUR prices? Does the answer depend on the output/input ratio?
 *
 * Q2. Routing 70% to the cheap model saves money only if quality holds. How would you PROVE that? (folder 05)
 *
 * Q3. Change cacheHitRate to 0.1 in the "prompt caching" plan. Is caching still a win? What would cause such a low hit rate?
 */
