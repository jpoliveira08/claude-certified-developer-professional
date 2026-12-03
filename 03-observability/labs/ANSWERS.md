# Domain 3 · Answers (open AFTER you've tried the lab)

Each section says **where** the code goes: the file, the line number (in the lab as it is now), and what to replace. Line numbers refer to the lab files in this folder. If a number is off by a few lines, search for the text in the "Replace" column.

---

## 01 · Instrument (`01-instrument.ts`)

### TODO 1 · success record, inside `try`

**Where:** line 124, the `return res;` line. Paste this **directly above** it (below the TODO 1 comment block).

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
```

### TODO 2 · failure record, inside `catch`

**Where:** line 136, the `throw err;` line. Paste this **directly above** it. Keep `throw err;` as the last line.

```ts
const rec: CallRecord = {
  ts: new Date().toISOString(), model: params.model, tenant: meta.tenant, feature: meta.feature,
  latencyMs, stopReason: null, errorStatus: (err as { status?: number }).status ?? null,
  inputTokens: 0, outputTokens: 0, cacheWriteTokens: 0, cacheReadTokens: 0, costUsd: 0,
};
fs.appendFileSync(LOG, JSON.stringify(rec) + '\n');
```

**Run it:** `node --env-file=.env 03-observability/labs/01-instrument.ts`.
**Expected output:** `calls.jsonl` has 2 lines (acme, globex), each with all 12 fields and no prompt or reply text. With `model: 'nope'` in `main` you get a line with `errorStatus` 400 or 404 and `stopReason` null.

**Reflection answers**
1. **Why the failure path?** A 429 rate-limit storm returns no `usage`. Without the catch record the log has no trace of it, so success-only dashboards stay green while users get nothing.
2. **Why `tenant` and `feature` on every record?** So you can slice: "slow only for globex" or "only the `report` feature". An overall average hides both.
3. **Why tokens and a hash but not the text?** Privacy and zero data retention. Token counts and labels diagnose most problems; lab 04 covers the rest.

**Exam takeaway:** one structured event per call: tokens, cache tokens, cost, latency, stop_reason, tags (tenant/feature), no content. Failures are logged too.

---

## 02 · Aggregate (`02-aggregate.ts`)

Everything goes in the same file. Work top to bottom.

### TODO 1 · `percentile()`

**Where:** inside `function percentile`, line 94. Replace `return 0;` (the last line of the function) with:

```ts
if (sorted.length === 0) return 0;
const index = Math.max(0, Math.ceil((p / 100) * sorted.length) - 1);
return sorted[index]!;
```

### TODO 2 · success rule and SLI 1

**Where:** after the TODO 2 comment block, which ends at line 103. Paste:

```ts
const ok = (r: CallRecord) => r.errorStatus === null && (r.stopReason === 'end_turn' || r.stopReason === 'tool_use');
const successRate = records.filter(ok).length / records.length;
console.log(`success rate: ${(successRate * 100).toFixed(0)}%`);   // 50%
```

### TODO 3 · latency p50 / p95

**Where:** after the TODO 3 comment block, which ends at line 110. Paste:

```ts
const latencies = records.map((r) => r.latencyMs).sort((a, b) => a - b);
console.log('latency p50:', percentile(latencies, 50), 'p95:', percentile(latencies, 95));   // 1200, 10200
```

### TODO 4 · cache hit ratio per model

**Where:** after the TODO 4 comment block, which ends at line 118. Paste:

```ts
const sums = new Map<string, { read: number; write: number; input: number }>();
for (const r of records) {
  const s = sums.get(r.model) ?? { read: 0, write: 0, input: 0 };
  s.read += r.cacheReadTokens; s.write += r.cacheWriteTokens; s.input += r.inputTokens;
  sums.set(r.model, s);
}
for (const [model, s] of sums) {
  const total = s.read + s.write + s.input;
  console.log(`cache ratio ${model}:`, total === 0 ? 0 : (s.read / total).toFixed(2));   // sonnet 0.46, haiku 0
}
```

### TODO 5 · cost by tenant

**Where:** after the TODO 5 comment, which ends at line 124. Paste:

```ts
const costByTenant = new Map<string, number>();
for (const r of records) costByTenant.set(r.tenant, (costByTenant.get(r.tenant) ?? 0) + r.costUsd);
console.log('cost by tenant:', [...costByTenant].sort((a, b) => b[1] - a[1]));   // globex ≈ 0.253, acme ≈ 0.027
```

### TODO 6 · failure cohorts

**Where:** at the end of the file, after the TODO 6 comment block and before the `// ═══ REFLECTION` block. Paste:

```ts
const failures = new Map<string, number>();
for (const r of records.filter((r) => !ok(r))) {
  const key = `${r.model} | ${r.errorStatus ?? r.stopReason}`;
  failures.set(key, (failures.get(key) ?? 0) + 1);
}
console.log('failure cohorts:', [...failures].sort((a, b) => b[1] - a[1]));
// top row: 'claude-sonnet-5-5 | max_tokens' : 3
```

**Expected output on the sample file:** success 50%, p50 1200, p95 10200, cache ratio 0.46 (sonnet) and 0 (haiku), globex far more expensive than acme, and a cohort table whose top row is `claude-sonnet-5-5 | max_tokens` with count 3. The other two failures are `claude-sonnet-5-5 | 429` and `claude-sonnet-5-5 | refusal`.

**Systemic cohort:** the 3 `max_tokens` calls all come from the `report` feature, all with zero cache and output at 4096. That is the output limit being hit, not random noise. Fix: raise `max_tokens` or shorten the output, and alert on the `max_tokens` share per feature.

**Reflection answers**
1. **Why p95 over the average?** A few very slow calls barely move the average, but they are what unhappy users feel. Here p95 is 10.2 s while p50 is 1.2 s: the gap is the slow tail.
2. **Why does `max_tokens` count as a failure?** The HTTP call returned 200, but the answer was cut off, so the user did not get a usable answer. SLIs measure the user's outcome, not the HTTP status.
3. **Which cohort is systemic?** `claude-sonnet-5-5 | max_tokens`: same model, same feature, same output cap. Raise the limit or shorten the output; alert on it.
4. **Why sum tokens for the cache ratio?** Big calls should weigh more than small ones. Averaging per-call ratios lets a tiny call count as much as a huge one.

**Exam takeaway:** SLIs are user-outcome numbers. Look at percentiles and cohorts, not averages.

---

## 03 · Cache-miss hunt (`03-cache-miss-hunt.ts`)

### TODO 1 · `hitRatio()`

**Where:** inside `function hitRatio`, line 74. Replace `return 0;` with:

```ts
const read = rs.reduce((s, r) => s + r.cacheRead, 0);
const write = rs.reduce((s, r) => s + r.cacheWrite, 0);
const input = rs.reduce((s, r) => s + r.input, 0);
const total = read + write + input;
return total === 0 ? 0 : read / total;
```

### TODO 3 · `firstPrefixChange()`

**Where:** inside `function firstPrefixChange`, line 82. Replace `return -1;` with:

```ts
for (let i = 1; i < rs.length; i++) if (rs[i]!.prefixHash !== rs[i - 1]!.prefixHash) return i;
return -1;
```

### TODO 2 · buckets and `firstBadBucket`

**Where:** after line 91 (`let firstBadBucket = -1;`), before the `console.log('bucket ratios:', ...)` line. Paste:

```ts
for (let b = 0; b < rows.length; b += 10) buckets.push(hitRatio(rows.slice(b, b + 10)));
firstBadBucket = buckets.findIndex((r) => r < 0.5);
```

**Expected output:** `bucket ratios: 0.86 0.95 0.95 0.00 0.00 0.00`, overall ratio 0.460, first bad bucket #3 (rows 30-39), prefix change at row 30. All 5 checks PASS.

**What happened:** a timestamp (`time-30`, `time-31`, …) was added to the *start* of the system prompt, so every request has a new prefix and nothing is cached.

**Reflection answers**
1. **What changed and why does it break caching?** A per-request timestamp at the start of the prompt. Caching needs an identical prefix, so a value that changes every request makes every prefix new.
2. **The one-line fix.** Put the timestamp after the cache breakpoint (end of the prompt), or drop it. Static content first, dynamic content last.
3. **Which metric catches this, and at what threshold?** Cache hit ratio. Normal is about 0.95, so alert when it falls below about 0.7 for a few minutes.
4. **Why didn't a request-count alert fire?** Request volume stayed flat. Only the cost per request changed, and a count alert cannot see that.

**Exam takeaway:** cost up + traffic flat → check cache metrics and tokens per request.

---

## 04 · Privacy redactor (`04-privacy-redactor.ts`)

### TODO · `toLog()`

**Where:** inside `function toLog`. Replace the TODO comment lines and `return {};` (lines 86–93) with:

```ts
const promptText = e.system + '\n' + e.messages.map((m) => m.content).join('\n');
const base = {
  requestId: e.requestId, tenant: e.tenant, model: e.model, usage: e.usage, latencyMs: e.latencyMs,
  toolNames: e.toolCalls.map((t) => t.name), promptChars: promptText.length, replyChars: e.reply.length,
  promptHash: sha16(promptText),
};
return captureContent ? { ...base, system: e.system, messages: e.messages, reply: e.reply, toolCalls: e.toolCalls } : base;
```

**Expected output:** all 7 checks PASS. `promptChars` 103, `replyChars` 44, and no patient name, SSN, or reply text in the safe log.

**Reflection answers**
1. **When is a plain hash not safe?** When the input space is small or guessable (a menu choice, an ID number). An attacker hashes every guess and compares. Use a keyed hash (HMAC with a secret), or no hash at all.
2. **Default for `captureContent`?** OFF. Turn it on per tenant, explicitly, with a named owner and an expiry date.
3. **How to debug a weird answer without content?** Use token counts, stop_reason, tool names, latency, the prompt version id, and reproduce the problem with made-up data instead of the real text.

**Exam takeaway:** under ZDR, log metadata. Make content capture an explicit, off-by-default flag.

---

## 05 · Sampling (`05-sampling.ts`)

### TODO 1 · `shouldKeep()`

**Where:** inside `function shouldKeep`, line 71. Replace `return true;` (the last line of the function) with:

```ts
if (t.error || t.latencyMs > 8000) return true;
return r() < 0.02;
```

**Expected output (verified by running the solution):** `total 10000, kept 476`, true error rate 1.05%, kept error rate 22.06%. All 4 checks PASS.

**Reflection answers**
1. **Why is the kept error rate wrong, and how to fix it?** Errors are kept at 100% but healthy traces only at 2%, so errors look about 20 times more common (22% vs 1%). Fix it by weighting each kept healthy trace by 50, or by computing rates from request-level metrics that count every request.
2. **What is this sample good for?** "Why" questions: you have every failure to inspect. Not "how often" questions; use metrics for those.
3. **Other keep-rules for an agent system?** Keep traces with refusals, traces from a prompt version under canary, traces from a tenant under investigation, and unusually long tool chains. Each rule needs a reason: something rare or recently changed that you want to watch.

**Exam takeaway:** sample by value (errors, slow), aggregate with metrics for rates, use cohorts to find systemic causes.
