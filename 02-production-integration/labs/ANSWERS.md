# Domain 2 · Answers (open AFTER you've tried the lab)

## 01 · Classify failures

```ts
function decide(o: Outcome): Action {
  if (o.kind === 'http_error') return o.status === 429 || o.status >= 500 ? 'retry_backoff' : 'fail_fast';
  switch (o.stopReason) {
    case 'end_turn': case 'stop_sequence': return 'accept';
    case 'tool_use': return 'run_tools';
    case 'pause_turn': return 'continue_turn';
    case 'max_tokens': return 'raise_max_tokens';
    case 'refusal': return 'safety_path';
    case 'model_context_window_exceeded': return 'compact_context';
  }
}
function backoffMs(attempt: number, baseMs = 500, capMs = 30_000) {
  return Math.random() * Math.min(capMs, baseMs * 2 ** attempt);
}
```
Jitter: if every client waits the same time, they all come back together and collide again; randomness spreads them out.
**Exam takeaway:** one undifferentiated retry path is the root cause. Branch on the failure class.

## 02 · Retry storm

```ts
const noJitter: DelayFn = (attempt) => ceiling(attempt);
const fullJitter: DelayFn = (attempt, rand) => rand() * ceiling(attempt);
```
1. Without jitter all 180 rejected clients retry on the same tick (2, 6, 14, 30…), so load comes in waves that exceed capacity every time.
2. Jitter spreads the load but doesn't add capacity. Real protection: **queue + backpressure** (don't let producers send faster than you serve), per-client limits, and honoring `retry-after`.
3. `retry-after` replaces your computed delay when present (the server knows better than your formula).

## 03 · Fallback parity

```ts
function route(req: Request, up: Platform[]) {
  for (const p of up) {
    if (req.needs.every((f) => SUPPORT[p].has(f))) {
      return { platform: p, dropped: req.optional.filter((f) => !SUPPORT[p].has(f)) };
    }
  }
  return { platform: null, dropped: [] };
}
```
1. For agentX with no capable platform: queue it, serve a cached/limited answer, or fail with a clear "try later". Don't run it on a platform where it silently misbehaves.
2. Keep the matrix in config and add a check against each platform's docs, or a smoke test per platform per feature.
3. Failing over blindly trades a loud outage for silent quality loss.
**Exam takeaway:** check feature parity before the outage; design a degraded mode.

## 04 · Tenant quota

```ts
tryAcquire(tenant: string, cost: number, nowMs: number): boolean {
  let b = this.buckets.get(tenant);
  if (!b) { b = { tokens: this.capacity, last: nowMs }; this.buckets.set(tenant, b); }
  const elapsedSec = (nowMs - b.last) / 1000;
  b.tokens = Math.min(this.capacity, b.tokens + elapsedSec * this.refillPerSec);
  b.last = nowMs;
  if (b.tokens >= cost) { b.tokens -= cost; return true; }
  return false;
}
```
1. A rejected noisy client should queue/back off (lab 2), not hammer.
2. Model token limits by passing `cost = estimated tokens` instead of 1.
**Exam takeaway:** multi-tenant → per-tenant quotas/queues; a shared limit lets one tenant starve the rest.

## 05 · RAG stage diagnosis

```ts
function diagnose(c: Case): Stage {
  if (!c.indexed.includes(c.gold)) return 'not_indexed';
  if (!c.retrievedTop5.includes(c.gold)) return 'retrieval_miss';
  if (!c.rerankedTop3.includes(c.gold)) return 'rerank_drop';
  if (!c.citedDocs.includes(c.gold) || !c.answerCorrect) return 'generation_failure';
  return 'ok';
}
const recallAtK = (all: Case[]) => all.filter((c) => c.retrievedTop5.includes(c.gold)).length / all.length;
```
1. A generation-prompt rewrite could only have helped 1 of the 5 failures.
2. First fixes: not_indexed → fix ingestion; retrieval_miss → hybrid search / chunking / embeddings; rerank_drop → better reranker or larger candidate pool; generation_failure → citation instructions, groundedness check.
3. Track **retrieval recall@k** on a labeled set, plus groundedness of answers.
**Exam takeaway:** diagnose by stage and fix the stage that failed.

## 06 · Canary rollout

```ts
function decide(canary: Stats, baseline: Stats): Decision {
  if (canary.requests < 50) return 'hold';
  const diff = rate(canary) - rate(baseline);
  if (diff > 0.05) return 'rollback';
  if (diff <= 0.02) return 'promote';
  return 'hold';
}
```
1. With 3 requests, one error is 33%: pure noise, so you'd roll back healthy changes or promote broken ones.
2. Also gate on latency, cost per request, refusal rate, and eval scores on sampled traffic.
3. Versioned prompts (each with an id) and a config switch; rollback = point back to the previous id.
**Exam takeaway:** progressive rollout + automatic rollback limits blast radius (about 15 hurt users vs 300).
