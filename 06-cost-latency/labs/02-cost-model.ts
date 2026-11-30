// LAB 06·2 · Where does the money actually go? Model it before you optimize.   (~25 min, offline; needs prices)
//
// ═══ 1. THE BIG PICTURE ═══════════════════════════════════════════════════════════════════════════════════════════
// - Your app sends 2 million requests a month to Claude. Finance says: "cut the bill by 40%".
// - Four ideas are on the table (each is a "lever"):
//     PROMPT CACHING = re-use the already-processed start of the prompt at a lower price (lab 1).
//     ROUTING        = send easy requests to the cheap model (haiku) and keep the main model (sonnet) for the rest.
//     BATCH          = send work that can wait to the Batch API, which is asynchronous and 50% cheaper.
//     ALL THREE      = combine them.
// - Guessing which lever wins is risky: the answer depends on your token mix and prices.
// - So you build a small spreadsheet-in-code: for each plan, compute the monthly bill.
// - The question: which lever (or combination) saves the most, and does it save 40%?
//
// ═══ 2. WORDS USED IN THIS LAB ════════════════════════════════════════════════════════════════════════════════════
// - token         : a chunk of text (~3/4 of a word). Prices are in USD per 1,000,000 tokens ("MTok").
// - input / output: input = what you send; output = what the model writes back. Output costs about 5x more per token.
// - static prefix : the 2,500 tokens that are the SAME on every request (system prompt + tool definitions).
// - dynamic part  : the 500 tokens that change on every request (the user's message).
// - cache write   : first time the static prefix is stored in the cache: 1.25x the normal input price.
// - cache read    : re-using it later: 0.1x the normal input price (0.05x on Sonnet 5.5).
// - hit rate (h)  : fraction of requests that find the prefix in the cache. 0.9 = 90%. A MISS writes the cache again.
// - share         : fraction of all requests a rule applies to (cheapShare 0.7 = 70% of traffic goes to haiku).
// - batch discount: fraction taken off the price for batched requests. 0.5 means 50% cheaper.
// - plan          : one row of the comparison table: a cheapShare, a cacheHitRate (or null = no caching) and a batchShare.
// - baseline      : today's setup, everything on the main model, no caching, no batch. Everything else is compared to it.
//
// ═══ 3. THE DATA / THE SIMULATION ═════════════════════════════════════════════════════════════════════════════════
// - Constants below: REQUESTS = 2,000,000 a month; STATIC = 2,500; DYNAMIC = 500; OUTPUT = 400 tokens per request.
//   They are made up for the lab. In real life you read them from your usage data (the Usage and Cost API).
// - Prices come from lib/prices.ts, which ships with ZEROS on purpose (prices change, so you copy them yourself).
//   Open https://platform.claude.com/docs/en/about-claude/pricing and copy, per model, USD per million tokens:
//     in         = "Base input tokens"
//     out        = "Output tokens"
//     cacheWrite = "5m cache writes"              (= 1.25 x in)
//     cacheRead  = "Cache hits and refreshes"     (= 0.1 x in; Sonnet 5.5 and Opus 5.5 use 0.05 x in)
//   When this lab was written the page said:  haiku-5-5  in 0.10, out 0.50, write 0.125, read 0.01
//                                             sonnet-5-5 in 2,    out 10,   write 2.50,  read 0.10
//   and "Batch API: 50 percent discount on both input and output tokens" -> BATCH_DISCOUNT = 0.5.
//   If the page now says something else, use the page. The structure of the answer stays the same.
// - Simplifications (the real world is messier):
//     * both models get the SAME token counts and the SAME 400-token reply. Real models write different lengths.
//     * the hit rate is applied evenly: a fraction h of requests read the cache, the rest write it.
//     * quality is NOT modeled. Routing 70% to haiku is only valid if evals say haiku is good enough (reflection Q2).
//     * 2,500 static tokens is above the 512-token minimum cacheable size for these models. Below it, caching is skipped silently.
//     * batch results do not come back instantly, so batching only fits work nobody is waiting on.
//
// ═══ 4. WORKED EXAMPLE (hand-computed with the prices above; check your table against it) ═══════════════════════
// Formula for one request:  cost = sum of (tokens x price per million) / 1,000,000 over input, output, writes, reads.
//
// BASELINE, one request on sonnet (no caching, all 3,000 input tokens are normal input):
//     input  3,000 x 2  =  6,000
//     output   400 x 10 =  4,000
//     total 10,000 / 1,000,000 = $0.01   x 2,000,000 requests = $20,000 a month
//   -> input is 60% of the bill, output 40%.
//
// SAME request on haiku:  3,000 x 0.10 = 300,  400 x 0.50 = 200  -> 500 / 1,000,000 = $0.0005  x 2M = $1,000 a month.
//
// CACHING at 90% hits on sonnet (per average request):
//     input        500 x 2    = 1,000
//     cacheWrite   2,500 x 0.10 = 250 tokens x 2.5 = 625     (10% of requests re-write the prefix)
//     cacheRead    2,500 x 0.90 = 2,250 tokens x 0.1 = 225   (90% read it)
//     output       400 x 10   = 4,000
//     total 5,850 / 1,000,000 = $0.00585  x 2M = $11,700 -> 42% cheaper than $20,000.
//
// ROUTING 70% to haiku:  0.7 x $1,000 + 0.3 x $20,000 = 700 + 6,000 = $6,700 -> 67% cheaper.
// BATCH 40%:             cost x (1 - 0.4 x 0.5) = 20,000 x 0.8 = $16,000   -> 20% cheaper.
// ALL THREE:             (0.7 x 0.00030375 + 0.3 x 0.00585) x 2M x 0.8 = about $3,148 -> 84% cheaper.
//   (0.00030375 is haiku's per-request cost with 90% caching: 500x0.1 + 250x0.125 + 2250x0.01 + 400x0.5 = 303.75.)
//
// ═══ 5. YOUR TODOs (they chain together) ═════════════════════════════════════════════════════════════════════════
//   prices.ts + BATCH_DISCOUNT  -->  monthlyCost(plan)  -->  the table  -->  the checks and your reflection
//
//   TODO 0  Fill in lib/prices.ts (3 models) and BATCH_DISCOUNT below.
//           WHY: with zeros every cost is $0 and every check says FAIL. You copy numbers because prices change.
//   TODO 1  monthlyCost(plan)   input: one Plan -> output: dollars per month (a number).
//           For each of the two models (haiku with share = plan.cheapShare, sonnet with the rest):
//             a) build the token counts for ONE request (the caching version or the no-caching version),
//             b) multiply costUsd(...) by REQUESTS x share,
//             c) shrink by the batch discount, then add the two models together.
//           WHY: this one function is the whole model. The table calls it once per plan.
//           USED BY: the table, then the checks, then your answer to "which lever wins".
//
// ═══ 6. DONE WHEN ═════════════════════════════════════════════════════════════════════════════════════════════════
// - All 5 checks print PASS.
// - With the prices above, the table shows (monthlyUsd): baseline 20000 (0%), caching 11700 (-42%), routing 6700 (-67%),
//   batch 16000 (-20%), all three 3148 (-84%). Your numbers match if your prices match. Different prices -> different numbers.
// - You wrote the REFLECTION answers at the bottom.
//
// ═══ 7. STUCK? ═══════════════════════════════════════════════════════════════════════════════════════════════════
// Open 06-cost-latency/README.md → topics 1-3 (cost = tokens x price; caching; routing and batch).
// Hint ladder: TODO 0: if the pricing page shows a table, read the row for the model; each column is one field.
//              TODO 1: first make it work for the baseline plan only; you should get 20000.
//              Then add the caching branch (check 11700), then the share split (6700), then the batch factor (16000).
// Run: node 06-cost-latency/labs/02-cost-model.ts
import { costUsd, PRICES } from '../../lib/prices.ts';
import { MODELS } from '../../lib/client.ts';
import { check, finish } from '../../lib/sim.ts';

// TODO 0b: BATCH_DISCOUNT is the fraction taken off a batched request's price (0.5 = half price).
const BATCH_DISCOUNT = 0; // TODO (you): fraction off for batch, e.g. 0.3 means 30% cheaper. Read it from the pricing page.
const REQUESTS = 2_000_000;
const STATIC = 2500;
const DYNAMIC = 500;
const OUTPUT = 400;

type Plan = { name: string; cheapShare: number; cacheHitRate: number | null; batchShare: number };

function monthlyCost(plan: Plan): number {
  // TODO 1: compute the monthly dollars for this plan.   (Plan in -> one number out)
  //   WHAT: loop over the two models: cheap (share = plan.cheapShare) and main (share = 1 - plan.cheapShare).
  //   For each model:
  //   1. tokens for ONE request (h = plan.cacheHitRate):
  //        no caching (h is null): { input: STATIC + DYNAMIC, output: OUTPUT, cacheWrite: 0, cacheRead: 0 }
  //        with caching:           { input: DYNAMIC, output: OUTPUT, cacheWrite: STATIC * (1 - h), cacheRead: STATIC * h }
  //        WHY: a fraction h of requests READ the static prefix (cheap), the rest WRITE it (a bit pricier than normal).
  //        Example h = 0.9: cacheRead = 2,500 x 0.9 = 2,250 tokens, cacheWrite = 2,500 x 0.1 = 250 tokens.
  //   2. cost = costUsd(model, tokens) * REQUESTS * share
  //        WHY: costUsd prices ONE request; multiply by how many requests this model handles per month.
  //   3. apply batch: cost * (1 - plan.batchShare * BATCH_DISCOUNT)
  //        WHY: only batchShare of the traffic is discounted. Example 40% of traffic x 50% off = 20% off overall -> x 0.8.
  //   Return the sum over both models. (When cheapShare is 0 the cheap model contributes 0.)
  //   Sanity check with the prices in section 3: the baseline plan must return 20000.
  return 0;
}

const plans: Plan[] = [
  { name: 'baseline (all main model)', cheapShare: 0, cacheHitRate: null, batchShare: 0 },
  { name: 'prompt caching (90% hits)', cheapShare: 0, cacheHitRate: 0.9, batchShare: 0 },
  { name: 'route 70% to cheap model', cheapShare: 0.7, cacheHitRate: null, batchShare: 0 },
  { name: 'batch 40% of traffic', cheapShare: 0, cacheHitRate: null, batchShare: 0.4 },
  { name: 'all three', cheapShare: 0.7, cacheHitRate: 0.9, batchShare: 0.4 },
];

const main = MODELS.mid;
const pricesFilledIn = PRICES[main]!.in > 0 && PRICES[MODELS.cheap]!.in > 0;
if (!pricesFilledIn) console.log('!! lib/prices.ts still has zeros. Fill it in first, then re-run.\n');

const base = monthlyCost(plans[0]!);
console.table(
  plans.map((p) => {
    const c = monthlyCost(p);
    return { plan: p.name, monthlyUsd: Math.round(c), vsBaseline: base ? `${(((c - base) / base) * 100).toFixed(0)}%` : 'n/a' };
  }),
);

check('prices are filled in', pricesFilledIn);
check('baseline cost is positive', base > 0);
check('every optimization is cheaper than baseline', plans.slice(1).every((p) => monthlyCost(p) < base));
check('combining all three beats each one alone', plans.slice(1, 4).every((p) => monthlyCost(plans[4]!) < monthlyCost(p)));
check('BATCH_DISCOUNT filled in', BATCH_DISCOUNT > 0);
finish();

// ═══ REFLECTION (fill in as bullets; a model answer is in labs/ANSWERS.md) ═══
// Q1. Which single lever saved the most with YOUR prices? Does the answer depend on the output/input ratio?
//     A good answer contains: the winning lever and its %, plus why. Caching only touches the static INPUT part,
//     so with output-heavy traffic it matters less. Routing changes the price of EVERY token for the routed share.
// Q2. Routing 70% to the cheap model saves money only if quality holds. How would you PROVE that? (folder 05)
//     A good answer contains: an eval suite (test cases with expected results) run on the cheap model per task type,
//     compared with the main model, plus a rule for escalating hard or low-confidence requests.
// Q3. Change cacheHitRate to 0.1 in the "prompt caching" plan. Is caching still a win? What would cause such a low hit rate?
//     A good answer contains: the new monthly cost vs the $20,000 baseline (write the number you got), why a miss is
//     MORE expensive than no caching (write 1.25x vs 1x), and causes (prefix keeps changing, TTL expiring).
