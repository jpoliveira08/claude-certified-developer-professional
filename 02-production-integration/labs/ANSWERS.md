# Domain 2 · Answers (open AFTER you've tried the lab)

## 01 · Classify failures

**Goal:** sort each outcome into the right next action, and compute how long to wait before a retry.

**What each TODO does and why**
- `decide(o)`: maps one outcome to one of 8 actions. It exists so every call goes through one place that branches on the failure class.
- `backoffMs(attempt)`: returns a random wait between 0 and the exponential ceiling. The randomness (jitter) stops clients from retrying in sync.

**Solution**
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

**Walkthrough**
- The 11 outcome checks all PASS. The 429, 529 and 500 errors map to `retry_backoff`; the 400 and 401 map to `fail_fast`.
- `backoffMs` is random, so the numbers change each run. One run printed 135 ms for attempt 0 (ceiling 500), 2,866 ms for attempt 3 (ceiling 4,000) and 13,044 ms for attempt 10 (ceiling 30,000).

**Model answers**
- Jitter: if every client waits the same time, they all come back together and collide again. Randomness spreads them out.
- `max_tokens` and `refusal` are not retried as-is. The same request gives the same truncation or the same refusal.
  - `max_tokens` needs a bigger output budget or a shorter ask.
  - `refusal` goes to safety handling. A blind retry only doubles the cost.
- No. `end_turn` and `tool_use` are normal stop reasons, not failures.
- The cap stops the wait from doubling forever. Without it, attempt 10 waits 500 × 2¹⁰ ms = 512 s. With `capMs = 30_000`, no wait exceeds 30 s.

**Common mistakes**
- Retrying every non-200 response, including 400 and 401.
- Forgetting the `Math.min` cap, so waits grow without limit.
- Using `Math.random()` without multiplying it by the ceiling.

**Exam takeaway:** one undifferentiated retry path is the root cause. Branch on the failure class.

## 02 · Retry storm

**Goal:** show that backoff without jitter makes clients retry in waves, and that jitter spreads the load.

**What each TODO does and why**
- TODO 1 `noJitter(attempt)`: returns the ceiling exactly. Every client on the same attempt waits the same time.
- TODO 2 `fullJitter(attempt, rand)`: returns `rand() * ceiling`. Each client waits a random time between 0 and the ceiling.

**Solution**
```ts
const noJitter: DelayFn = (attempt) => ceiling(attempt);
const fullJitter: DelayFn = (attempt, rand) => rand() * ceiling(attempt);
```

**Walkthrough**
- Without jitter: 1,040 requests in total, peak 200 in one tick, 160 succeeded, 40 gave up.
- With full jitter: 636 requests in total, peak 200, all 200 succeeded, 0 gave up.
- Jitter cut the total traffic by about 40% and removed the give-ups. The peak did not change, because the first wave still hits all at once.

**Model answers**
- Without jitter, all 180 rejected clients retry on the same tick (2, 6, 14, 30…). Load comes in waves that exceed capacity every time.
- Jitter spreads the load but does not add capacity. The real protection is:
  - **queue + backpressure**: producers never send faster than you can serve;
  - per-client limits;
  - honoring `retry-after`.
- When `retry-after` is present, it replaces your computed delay. The server knows better than your formula.

**Common mistakes**
- Expecting jitter to fix a capacity problem. It only fixes timing.
- Forgetting the `rand()` multiplier in TODO 2, which makes it identical to TODO 1.

**Exam takeaway:** backoff spaces retries out, jitter de-synchronises them, and queues protect capacity.

## 03 · Fallback parity

**Goal:** route each request to the first platform that supports every feature it needs, and report which optional features get dropped.

**What each TODO does and why**
- `route(req, up)`: walks the platforms in order and returns the first one that supports all of `req.needs`. It also lists the `req.optional` features that platform lacks in `dropped`. This stops a failover from silently losing a feature the agent relies on.

**Solution**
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

**Walkthrough**
- A chat request goes to bedrock, the first platform that supports it.
- An extract request skips bedrock (no structured outputs), uses vertex, and drops batch.
- With first-party up, the same extract request keeps batch.
- agentX has no capable platform, so `route` returns `null`. The caller must degrade, not guess.
- With only bedrock up, extract returns `null` for the same reason.

**Model answers**
- For agentX with no capable platform, queue it, serve a cached or limited answer, or fail with a clear "try later". Do not run it on a platform where it silently misbehaves.
- Keep the feature matrix in config. Check it against each platform's docs, or run a smoke test per platform per feature.
- Failing over blindly trades a loud outage for silent quality loss.

**Common mistakes**
- Checking `req.optional` as well as `req.needs`, so a request with optional features never fails over.
- Treating a non-empty `dropped` list as an error. It is a warning the caller should log or surface.

**Exam takeaway:** check feature parity before the outage, and design a degraded mode.

## 04 · Tenant quota

**Goal:** show that one shared rate limit lets a noisy tenant starve a quiet one, and that one bucket per tenant isolates them.

**What each TODO does and why**
- `tryAcquire(tenant, cost, nowMs)`: this method is the token bucket.
  1. Create the tenant's bucket full if it is new.
  2. Refill it by `elapsed seconds × refillPerSec`, capped at `capacity`.
  3. Take `cost` tokens and allow the request if there are enough; otherwise reject it.
- Giving each tenant its own key is what isolates them.

**Solution**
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

**Walkthrough**
- Shared bucket: noisy gets 305 through and 2,695 rejected. Quiet gets 0 through and 120 rejected, because noisy drains the bucket first every second.
- Per-tenant: noisy still gets 305 through and 2,695 rejected. Quiet gets all 120 through, because its own bucket is always full (it sends 2/s and refills 5/s).
- The 305 comes from 10 (the starting burst) plus 59 seconds × 5 tokens of refill.

**Model answers**
1. A rejected noisy client should queue or back off with jitter (see lab 02), not retry in a tight loop.
2. To model token limits, pass `cost = estimated tokens` instead of 1, and size `capacity` and `refillPerSec` in tokens.
3. The phrases "multi-tenant", "isolation", "noisy neighbor" and "cost allocation" point to per-tenant quotas or queues. Any two of them is enough.
4. Isolation does not change how much noisy gets. Noisy's own bucket has the same size (capacity 10, refill 5/s) in both runs. Isolation only protects quiet.

**Common mistakes**
- Refilling before creating the bucket, or creating it empty instead of full.
- Forgetting to store a new bucket in `this.buckets`, so every call starts full again.
- Refilling without the `capacity` cap, which lets an idle tenant build up an unlimited burst.

**Exam takeaway:** multi-tenant means per-tenant quotas or queues. A shared limit lets one tenant starve the rest.

## 05 · RAG stage diagnosis

**Goal:** find the first pipeline stage that failed for each question, and measure retrieval recall@5.

**What each TODO does and why**
- TODO 1 `diagnose(c)`: checks the stages in pipeline order and returns the first one that failed. The first failure is the root cause, because later stages cannot succeed without earlier ones.
- TODO 2 `recallAtK(all)`: the share of cases where the gold document is in the top 5 retrieved. It measures retrieval alone, so you can track it separately from the model's answers.

**Solution**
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

**Walkthrough**
- The six diagnoses are `not_indexed`, `retrieval_miss`, `rerank_drop`, `generation_failure`, `ok`, `retrieval_miss`, in that order. All six checks PASS.
- Recall@5 is 3 of 6 = 0.5. The three cases with the gold document in the top 5 are the rerank_drop, generation_failure and ok cases.

**Model answers**
1. A generation-prompt rewrite could only have helped 1 of the 5 failures: the `generation_failure` case. The other four never had the right document to work with.
2. First fixes, one per stage:
   - `not_indexed`: fix ingestion.
   - `retrieval_miss`: hybrid search, better chunking, or better embeddings.
   - `rerank_drop`: a better reranker or a larger candidate pool.
   - `generation_failure`: citation instructions and a groundedness check.
3. Track **retrieval recall@k** on a labelled question set, plus the groundedness of answers, over time.
4. The assistant should say "I don't know" and cite nothing, instead of inventing an answer. Grounding means answering only from retrieved sources, and admitting when they don't contain the answer.

**Common mistakes**
- Checking retrieval before indexing. A document that was never indexed also never appears in the top 5, so you would blame the wrong stage.
- Defining recall over only the indexed cases. The lab divides by all cases, as the header explains.

**Exam takeaway:** diagnose by stage and fix the stage that failed, not the prompt by default.

## 06 · Canary rollout

**Goal:** decide, at each stage of a rollout, whether to promote, hold or roll back a new prompt, based on its error rate against the baseline.

**What each TODO does and why**
- `decide(canary, baseline)`: applies four rules in order. The minimum-sample rule comes first so a tiny sample can never trigger a rollback. The rollback and promote rules compare the canary's error rate with the baseline's, in fractions (5 points = 0.05).

**Solution**
```ts
function decide(canary: Stats, baseline: Stats): Decision {
  if (canary.requests < 50) return 'hold';
  const diff = rate(canary) - rate(baseline);
  if (diff > 0.05) return 'rollback';
  if (diff <= 0.02) return 'promote';
  return 'hold';
}
```

**Walkthrough**
- All four unit checks PASS. The 100-request canary with 15 errors rolls back against the 1% baseline. The 10-request canary holds even though its rate is 30%.
- Bad prompt (15% errors): at 5% the canary runs at 16.0% against a 1.4% baseline, so the rollout stops there. 16 users are hurt.
- Good prompt (1% errors): all three stages promote, and the rollout reaches 100%. 23 users are hurt over the whole run.
- A big-bang release of the bad prompt would hurt about 300 users in the same window.

**Model answers**
1. With 3 requests, one error is 33%. That is noise, so you would roll back healthy changes or promote broken ones.
2. Also gate on latency, cost per request, refusal rate, and eval scores on sampled traffic.
3. Keep versioned prompts (each with an id) and a config switch. Rollback then means pointing back to the previous id, with no redeploy.

**Common mistakes**
- Putting the rollback rule before the minimum-sample rule.
- Comparing against `0.05` as if the rates were percentages. Both rates are fractions, so 5 points is 0.05.
- Reading "hold" as "promote" at the last stage. A hold at 100% means the rollout is not finished.

**Exam takeaway:** progressive rollout with automatic rollback limits the blast radius: 16 users hurt at the canary, against about 300 for a big-bang release.
