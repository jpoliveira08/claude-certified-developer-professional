# Lab 06.2: Where does the money actually go?

~25 min, offline. Needs prices filled in.

## Big picture

- Your app sends 2 million requests a month. Finance says: cut the bill by 40%.
- Levers: **prompt caching** (lab 1), **routing** (easy requests to haiku), **batch** (Batch API, async, 50% cheaper), or all three.
- Which wins depends on your token mix and prices, so build a small spreadsheet-in-code.
- Question: which lever (or combination) saves the most, and does it reach 40%?

## Key terms

| Term | Meaning |
| --- | --- |
| input / output | What you send / what the model writes. Output costs about 5x more per token. |
| static prefix | 2,500 tokens identical on every request (system prompt + tools). |
| dynamic part | 500 tokens that change per request (user message). |
| cache write / read | 1.25x / 0.1x normal input price (0.05x on Sonnet 5.5). |
| hit rate `h` | Fraction of requests that find the prefix cached. A miss writes it again. |
| share | Fraction of traffic a rule applies to (`cheapShare` 0.7 = 70% to haiku). |
| batch discount | Fraction off for batched requests (0.5 = half price). |
| plan | One table row: `cheapShare`, `cacheHitRate` (null = no caching), `batchShare`. |
| baseline | Everything on the main model, no caching, no batch. |

## Data and simulation notes

- Constants: `REQUESTS` 2,000,000, `STATIC` 2,500, `DYNAMIC` 500, `OUTPUT` 400. Made up; in real life read them from the Usage and Cost API.
- Prices come from `lib/prices.ts` (zeros on purpose). Copy USD per million tokens from
  <https://platform.claude.com/docs/en/about-claude/pricing>:

| Model | in | out | write | read |
| --- | --- | --- | --- | --- |
| haiku-5-5 | 0.10 | 0.50 | 0.125 | 0.01 |
| sonnet-5-5 | 2 | 10 | 2.50 | 0.10 |

- "Batch API: 50 percent discount on both input and output tokens" gives `BATCH_DISCOUNT = 0.5`. If the page differs, the page wins.
- Simplified: same tokens and reply for both models; hit rate applied evenly; quality NOT modeled; batch only fits work nobody waits on.

## Worked example

Per request: `cost = sum(tokens x price) / 1,000,000`.

- **Baseline** (sonnet): 3,000 x 2 + 400 x 10 = 10,000 -> $0.01 x 2M = **$20,000**.
- **Caching, h = 0.9**: 500 x 2 + 250 x 2.5 + 2,250 x 0.1 + 400 x 10 = 5,850 -> **$11,700** (-42%).
- **Routing 70%**: 0.7 x 1,000 + 0.3 x 20,000 = **$6,700** (-67%).
- **Batch 40%**: 20,000 x (1 - 0.4 x 0.5) = **$16,000** (-20%).
- **All three**: (0.7 x 0.00030375 + 0.3 x 0.00585) x 2M x 0.8 = about **$3,148** (-84%).

## Your TODOs

| TODO | Input -> output | Why |
| --- | --- | --- |
| 0 | Fill `lib/prices.ts` and `BATCH_DISCOUNT` | With zeros every cost is $0 and checks fail. |
| 1 `monthlyCost(plan)` | `Plan` -> dollars per month | The whole model; the table calls it once per plan. |

Inside TODO 1, for each model (haiku share = `cheapShare`, sonnet the rest):

1. Tokens for ONE request. No caching: `input = STATIC + DYNAMIC`. With caching (`h`): `input = DYNAMIC`, `cacheWrite = STATIC x (1 - h)`, `cacheRead = STATIC x h`.
2. `cost = costUsd(model, tokens) x REQUESTS x share`.
3. Apply batch: `cost x (1 - batchShare x BATCH_DISCOUNT)`. Sum both models.

## Done when

- All 5 checks print PASS.
- With the prices above: baseline 20000, caching 11700 (-42%), routing 6700 (-67%), batch 16000 (-20%), all three 3148 (-84%).
- Reflection answers written.

## Stuck?

- Open `06-cost-latency/README.md`, topics 1-3.
- Make the baseline plan work first (20000), then caching (11700), then the share split (6700), then batch (16000).

```bash
node 06-cost-latency/labs/02-cost-model.ts
```
