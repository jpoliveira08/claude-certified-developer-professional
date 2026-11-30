# Domain 3 · Answers (open AFTER you've tried the lab)

## 01 · Instrument

```ts
const u = res.usage;
const input = u.input_tokens, output = u.output_tokens;
const cacheWrite = u.cache_creation_input_tokens ?? 0, cacheRead = u.cache_read_input_tokens ?? 0;
const rec: CallRecord = {
  ts: new Date().toISOString(), model: params.model, tenant: meta.tenant, feature: meta.feature,
  latencyMs, stopReason: res.stop_reason, errorStatus: null,
  inputTokens: input, outputTokens: output, cacheWriteTokens: cacheWrite, cacheReadTokens: cacheRead,
  costUsd: costUsd(params.model, { input, output, cacheWrite, cacheRead }),
};
fs.appendFileSync(LOG, JSON.stringify(rec) + '\n');
// in catch: same record with stopReason null, errorStatus (err as { status?: number }).status ?? null, zeros
```
**Exam takeaway:** one structured event per call: tokens, cache tokens, cost, latency, stop_reason, tags (tenant/feature), no content.

## 02 · Aggregate

```ts
function percentile(sorted: number[], p: number) {
  if (!sorted.length) return 0;
  return sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)]!;
}
const ok = (r: CallRecord) => r.errorStatus === null && (r.stopReason === 'end_turn' || r.stopReason === 'tool_use');
const successRate = records.filter(ok).length / records.length;                      // 0.5
const lat = records.map((r) => r.latencyMs).sort((a, b) => a - b);                    // p50 1200, p95 10200
// cache ratio per model: sums of cacheReadTokens / (cacheReadTokens + cacheWriteTokens + inputTokens)
// failures: records.filter((r) => !ok(r)) grouped by `${r.model} | ${r.errorStatus ?? r.stopReason}`
```
Systemic cohort: `claude-sonnet-5-5 | max_tokens` (3 of the 5 failures, all the `report` feature, all with zero cache): the `max_tokens` budget is too small for that feature. Fix: raise max_tokens or shorten the output; alert on `max_tokens` share per feature. p95 ≫ p50 means a slow tail (the report calls) that averages hide. `max_tokens` is *not* a success: the user got a cut-off answer.

## 03 · Cache-miss hunt

```ts
function hitRatio(rs: Row[]) {
  const read = rs.reduce((s, r) => s + r.cacheRead, 0), write = rs.reduce((s, r) => s + r.cacheWrite, 0), inp = rs.reduce((s, r) => s + r.input, 0);
  const total = read + write + inp;
  return total === 0 ? 0 : read / total;
}
function firstPrefixChange(rs: Row[]) { for (let i = 1; i < rs.length; i++) if (rs[i]!.prefixHash !== rs[i - 1]!.prefixHash) return i; return -1; }
// buckets: for (let b = 0; b < rows.length; b += 10) buckets.push(hitRatio(rows.slice(b, b + 10)));
// firstBadBucket = buckets.findIndex((r) => r < 0.5)
```
1. A timestamp (`time-30`, `time-31`…) was added to the *start* of the system prompt, so every request has a new prefix.
2. Move the timestamp after the cache breakpoint (end of the prompt), or remove it.
3. Alert on cache hit ratio dropping below a threshold. Request count was flat, so a count alert never fires.
**Exam takeaway:** cost up + traffic flat → check cache metrics and tokens per request.

## 04 · Privacy redactor

```ts
function toLog(e: RawEvent, captureContent = false) {
  const promptText = e.system + '\n' + e.messages.map((m) => m.content).join('\n');
  const base = {
    requestId: e.requestId, tenant: e.tenant, model: e.model, usage: e.usage, latencyMs: e.latencyMs,
    toolNames: e.toolCalls.map((t) => t.name), promptChars: promptText.length, replyChars: e.reply.length,
    promptHash: sha16(promptText),
  };
  return captureContent ? { ...base, system: e.system, messages: e.messages, reply: e.reply, toolCalls: e.toolCalls } : base;
}
```
1. Hashes of short or guessable text can be brute-forced; use a keyed hash (HMAC with a secret) if that matters.
2. Default OFF; enable per tenant, explicitly, with an owner and an expiry.
3. Token counts, stop_reason, tool names, latency, prompt/version id, and replaying with synthetic inputs.
**Exam takeaway:** under ZDR log metadata, make content capture an explicit off-by-default flag.

## 05 · Sampling

```ts
function shouldKeep(t: Trace, r: () => number) {
  if (t.error || t.latencyMs > 8000) return true;
  return r() < 0.02;
}
```
1. Kept traces over-represent errors (about 20% vs the real 1%), so the overall error rate computed from them is wrong. Weight healthy traces by 50, or compute rates from metrics that count every request.
2. Good for *why* (investigation); not for *how often* (use metrics).
3. Also keep: refusals, a prompt version under canary, a tenant being investigated, unusually long tool chains.
**Exam takeaway:** sample by value (errors, slow), aggregate with metrics for rates, use cohorts to find systemic causes.
