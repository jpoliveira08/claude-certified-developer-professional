# Domain 6 · Answers (open AFTER you've tried the lab)

## 01 · Prompt caching (API)

```ts
const cached: Anthropic.TextBlockParam[] = [{ type: 'text', text: LONG_POLICY, cache_control: { type: 'ephemeral' } }];
const broken: Anthropic.TextBlockParam[] = [{ type: 'text', text: `Current time: ${Date.now()}\n` + LONG_POLICY, cache_control: { type: 'ephemeral' } }];
```
Call 1 shows `cache_creation_input_tokens > 0`; call 2 shows `cache_read_input_tokens > 0`. For `broken`, the text starts differently on each call, so the prefix never matches: both calls write, none read.
Cost math: per request without caching all `(input + cacheWrite)` tokens are billed at the normal input price; with caching 1 write + 999 reads, with the read price much lower than input. If `cache_creation_input_tokens` stays 0, the prompt is below the minimum cacheable size.
**Exam takeaway:** static first, dynamic last; diagnose with cache write vs read tokens.

## 02 · Cost model

```ts
function monthlyCost(plan: Plan): number {
  let total = 0;
  for (const [model, share] of [[MODELS.cheap, plan.cheapShare], [MODELS.mid, 1 - plan.cheapShare]] as const) {
    const h = plan.cacheHitRate;
    const tokens = h === null
      ? { input: STATIC + DYNAMIC, output: OUTPUT, cacheWrite: 0, cacheRead: 0 }
      : { input: DYNAMIC, output: OUTPUT, cacheWrite: STATIC * (1 - h), cacheRead: STATIC * h };
    const cost = costUsd(model, tokens) * REQUESTS * share;
    total += cost * (1 - plan.batchShare * BATCH_DISCOUNT);
  }
  return total;
}
```
Which lever wins depends on your prices: routing usually wins on big models (it changes the per-token price for most traffic); caching wins when the static prefix dominates input; batch wins by `batchShare × discount`. With `cacheHitRate: 0.1`, misses re-write the cache at a premium, so caching can cost *more* than not caching.
Prove routing keeps quality with an eval suite on the cheap model per task type (folder 05).
**Exam takeaway:** model the real token mix, then pick the lever; routing + caching + batch compose.

## 03 · Latency budget

```ts
function latency(c: Cfg) {
  const speed = SPEED[c.model];
  const prefill = ((c.cacheHit ? c.inputTokens / 10 : c.inputTokens) / speed.prefillTokPerSec) * 1000;
  const tools = (c.toolCalls === 0 ? 0 : c.parallelTools ? 1 : c.toolCalls) * TOOL_MS;
  const generate = (c.outputTokens / speed.outTokPerSec) * 1000;
  const totalMs = OVERHEAD_MS + prefill + tools + generate;
  const ttftMs = c.streaming ? OVERHEAD_MS + prefill + tools + 1000 / speed.outTokPerSec : totalMs;
  return { ttftMs, totalMs };
}
// loop:
for (let mask = 0; mask < 2 ** levers.length; mask++) {
  let cfg = baseline; const names: string[] = [];
  levers.forEach((l, i) => { if ((mask >> i) & 1) { cfg = l.apply(cfg); names.push(l.name); } });
  const r = latency(cfg);
  if (r.ttftMs <= TARGET.ttftMs && r.totalMs <= TARGET.totalMs) winners.push({ names, ...r });
}
```
Smallest winning set: **streaming + parallel tools + small model** (about 1.96 s TTFT, 5.95 s total).
1. Without streaming, TTFT equals total, and nothing else gets total under 2 s. Streaming is the only lever that makes TTFT small, but it does nothing for total time, which is why other levers are needed too.
2. Caching matters more when input is huge (100k tokens → prefill dominates).
3. Small model: quality (evals). Shorter output: completeness. Parallel tools: tool side effects/ordering.
**Exam takeaway:** streaming fixes perceived latency (TTFT) only; total time needs fewer/shorter/faster work.

## 04 · Tenant budget

```ts
check(tenant: string, est: number): Decision {
  const budget = this.budgets[tenant];
  if (budget === undefined) return 'reject';
  const after = (this.spent.get(tenant) ?? 0) + est;
  if (after > budget) return 'reject';
  if (after > 0.8 * budget) return 'downgrade';
  return 'allow';
}
record(tenant: string, actual: number) { this.spent.set(tenant, (this.spent.get(tenant) ?? 0) + actual); }
```
1. Input tokens can be counted exactly (token counting endpoint); output is bounded by `max_tokens`, so use that as the worst case or an average per feature.
2. Reserve the estimated cost at `check` time and settle with the actual cost afterwards (or use an atomic counter) so concurrent calls can't both slip through.
3. The customer agreed to it (terms) and quality is still acceptable on the cheaper model.
**Exam takeaway:** enforce budgets before the call, per tenant.
