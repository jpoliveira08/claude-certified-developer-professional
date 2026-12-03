// LAB 03·1 · Instrument an API call: one JSON line per call, failures included.   (~30 min, needs an API key)
//
// ═══ 1. THE BIG PICTURE ═══════════════════════════════════════════════════════════════════════════════════════════
// - Your company calls Claude from several features (chat, reports, classifiers) for several customers.
// - Today nobody can answer: "How many tokens did we use? How slow was it? Did the cache work? What did it cost?"
// - Observability = being able to answer such questions from data your system writes out while it runs.
// - The simplest useful step: wrap every API call in a function that writes ONE small record (one JSON line) per call.
// - Two rules for that record:
//     1. Record FAILED calls too. A dashboard built only from successes looks healthy during an outage.
//     2. Never record the prompt or the reply text. Numbers and labels only (privacy; see lab 4).
// - The question this lab answers: what is the minimum data to log per call so later labs (2, 3, 5) can find problems?
//
// ═══ 2. WORDS USED IN THIS LAB ════════════════════════════════════════════════════════════════════════════════════
// - wrapper         : a function (`tracedCall`) that calls the real API for you and does extra work around it (logging).
// - structured log  : a log line in a fixed machine-readable format (here JSON) instead of free text, so you can query it.
// - JSONL           : "JSON Lines". A file with ONE JSON object per line. Easy to append to; easy to read line by line.
// - tenant          : one of your customers (e.g. 'acme', 'globex'). Lets you ask "is it slow for one customer only?"
// - feature         : which part of your product made the call (e.g. 'chat', 'report'). Same idea, per feature.
// - token           : a chunk of text (~3/4 of a word). Cost and size are counted in tokens.
// - stop_reason     : why the model stopped. 'end_turn' = finished normally, 'tool_use' = wants a tool run,
//                     'max_tokens' = cut off because it hit your output limit, 'refusal' = it declined to answer.
// - HTTP status     : a number the server returns on failure. 429 = "too many requests" (rate limited),
//                     400/404 = your request was wrong, 500+ = server-side problem.
// - cache tokens    : prompt caching lets Claude reuse an already-processed start of your prompt at a lower price.
//                     cacheWrite = tokens stored into the cache (first time), cacheRead = tokens reused from it.
//                     Details: 06-cost-latency/README.md.
// - latencyMs       : how long the call took, in milliseconds (1000 ms = 1 s).
//
// ═══ 3. THE DATA ══════════════════════════════════════════════════════════════════════════════════════════════════
// - Input : the API response `res`. It has `res.usage` (token counts) and `res.stop_reason`. You add `meta` (tenant, feature).
// - Output: one line appended to `calls.jsonl` next to this file. Each line is a `CallRecord` (type below).
// - Lab 2 reads a file in the same format: `sample-calls.jsonl`, a hand-made file with 10 such lines so you can
//   practice without an API key. Open it and compare it to the CallRecord type below.
// - ASSUMPTION 1: `costUsd` comes from `lib/prices.ts`. Its prices are 0 until YOU fill them in from the pricing page,
//   so until then every costUsd you log is 0. That is expected, not a bug in your code.
// - ASSUMPTION 2: this lab logs to a local file. Real systems send these events to a log/metrics service
//   (or emit OpenTelemetry spans; see README topic 1), but the fields are the same.
//
// ═══ 4. WORKED EXAMPLE (made-up numbers) ══════════════════════════════════════════════════════════════════════════
// A call succeeds in 1200 ms. Usage says: input 200, output 300, cache_read 4000, cache_creation null.
//   cacheWriteTokens = null ?? 0 = 0      (null means "no caching happened", so we store 0)
//   record = { ts, model, tenant: 'acme', feature: 'chat', latencyMs: 1200, stopReason: 'end_turn', errorStatus: null,
//              inputTokens: 200, outputTokens: 300, cacheWriteTokens: 0, cacheReadTokens: 4000, costUsd: <computed> }
// Another call fails with HTTP 429 after 150 ms. There is no response, so:
//   record = { ..., latencyMs: 150, stopReason: null, errorStatus: 429, all token counts: 0, costUsd: 0 }
//
// ═══ 5. YOUR 2 TODOs (they are two halves of one idea) ════════════════════════════════════════════════════════════
//   response arrives --TODO 1--> record of a SUCCESS appended      call throws --TODO 2--> record of a FAILURE appended, error rethrown
//
//   TODO 1  (success path)  Build a CallRecord from `res` and append it to calls.jsonl.
//                           WHY: this is the raw material for every metric (success rate, latency, cost, cache hit ratio).
//   TODO 2  (failure path)  In the catch block, append a record with errorStatus = the HTTP status, stopReason = null,
//                           tokens and cost = 0, then `throw err` again (the caller still needs to know it failed).
//                           WHY: without it, a rate-limit outage leaves NO trace in the log, and dashboards stay green.
//
// ═══ 6. DONE WHEN ═════════════════════════════════════════════════════════════════════════════════════════════════
// - After one run `calls.jsonl` has 2 lines (acme + globex), each with all 12 fields, and no prompt text in them.
// - With a bad model name (temporarily use 'nope' in main) a line appears with errorStatus 400 or 404 and stopReason null.
// - This lab calls the real API, so it has no PASS/FAIL checks and I can't promise exact numbers: latency and tokens vary.
//
// ═══ 7. STUCK? ═══════════════════════════════════════════════════════════════════════════════════════════════════
// Open 03-observability/README.md → topics 1 and 2.
// Hint ladder: 1) copy the field-by-field table in TODO 1 into an object literal typed as CallRecord.
//              2) pull the four token numbers into variables first; you need them twice (record AND costUsd).
//              3) in the catch block you build the same object, just with the failure values.
// Run: node --env-file=.env 03-observability/labs/01-instrument.ts
import fs from 'node:fs';
import type Anthropic from '@anthropic-ai/sdk';
import { client, MODELS } from '../../lib/client.ts';
import { costUsd } from '../../lib/prices.ts'; // costUsd(model, { input, output, cacheWrite, cacheRead }) -> dollars

const LOG = new URL('./calls.jsonl', import.meta.url);

export type CallRecord = {
  ts: string;
  model: string;
  tenant: string;
  feature: string;
  latencyMs: number;
  stopReason: string | null; // null when the call threw
  errorStatus: number | null; // HTTP status when the call threw
  inputTokens: number;
  outputTokens: number;
  cacheWriteTokens: number;
  cacheReadTokens: number;
  costUsd: number;
};

export async function tracedCall(
  params: Anthropic.MessageCreateParamsNonStreaming,
  meta: { tenant: string; feature: string },
): Promise<Anthropic.Message> {
  const started = Date.now();
  try {
    const res = await client.messages.create(params);
    const latencyMs = Date.now() - started;
    // TODO 1: build ONE CallRecord from the response and append it to the log file.
    //   WHY: every later metric (success rate, p95, cache hit ratio, cost per tenant) is computed from these lines.
    //   Where each field comes from (formula in plain words: copy, copy, copy; only costUsd is calculated):
    //     ts <- new Date().toISOString()              model <- params.model
    //     tenant, feature <- meta                      latencyMs <- latencyMs (computed just above)
    //     stopReason <- res.stop_reason                errorStatus <- null (it succeeded)
    //     inputTokens <- res.usage.input_tokens        outputTokens <- res.usage.output_tokens
    //     cacheWriteTokens <- res.usage.cache_creation_input_tokens ?? 0
    //     cacheReadTokens  <- res.usage.cache_read_input_tokens ?? 0
    //         (the two cache fields can be null when no caching happened, so `?? 0` turns null into 0)
    //     costUsd <- costUsd(params.model, { input, output, cacheWrite, cacheRead })  using the four numbers above
    //         (the variable and the imported function share the name `costUsd`; the field on the record is just a key)
    //   Write it with: fs.appendFileSync(LOG, JSON.stringify(record) + '\n')
    //     ('\n' ends the line, which is what makes the file JSONL; append (not write) keeps earlier lines.)
    //   Do NOT put params.messages or res.content in the record: that is the customer's text.
    //   Done when: calls.jsonl has 2 lines after a run, and neither contains the prompt text.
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

    return res;
  } catch (err) {
    const latencyMs = Date.now() - started;
    // TODO 2: log a CallRecord for the FAILED call too, then rethrow (leave `throw err` below as it is).
    //   WHY: if you only log successes, a rate-limit storm (lots of 429s) never shows up and the dashboard looks fine.
    //   There was no response, so there are no tokens to read: use 0 for all four token fields and 0 for costUsd.
    //   Same shape as TODO 1, but with these values:
    //     stopReason <- null        errorStatus <- (err as { status?: number }).status ?? null
    //         (API errors carry the HTTP status; `?? null` covers errors with no status, like a network drop)
    //     inputTokens, outputTokens, cacheWriteTokens, cacheReadTokens, costUsd <- 0
    //   Done when: temporarily using a bad model name (e.g. 'nope') writes a line with errorStatus 404 or 400.
    const rec: CallRecord = {
      ts: new Date().toISOString(), model: params.model, tenant: meta.tenant, feature: meta.feature,
      latencyMs, stopReason: null, errorStatus: (err as { status?: number }).status ?? null,
      inputTokens: 0, outputTokens: 0, cacheWriteTokens: 0, cacheReadTokens: 0, costUsd: 0,
    };
    fs.appendFileSync(LOG, JSON.stringify(rec) + '\n');
    throw err;
  }
}

async function main() {
  for (const [tenant, q] of [
    ['acme', 'Say hi in 3 words.'],
    ['globex', 'Name one color.'],
  ] as const) {
    await tracedCall(
      { model: MODELS.cheap, max_tokens: 50, messages: [{ role: 'user', content: q }] },
      { tenant, feature: 'demo' },
    );
  }
  console.log('Wrote', LOG.pathname);
}

// Only run when executed directly, not when imported by aggregate.ts.
if (import.meta.url === `file://${process.argv[1]}`) main();

// Stretch: also record time-to-first-token (TTFT: how long until the FIRST word arrives; needs client.messages.stream).
// Why does the exam care?
// "Latency" has two meanings (TTFT = how fast it feels vs total time = how long until done) and the fixes differ. See folder 06.
// ═══ REFLECTION (fill in as bullets; a model answer is in labs/ANSWERS.md) ═══
// 1. Why must the failure path (TODO 2) exist? Name one outage a successes-only log would hide.
//    Good answer contains: a concrete failure (429 rate limit, timeout), and "the dashboard would still look healthy".
// A: A 429 rate-limit storm returns no `usage`. Wihtou the catch record the log has to trace of it, so success-only dashboards stay green while users get nothing.

// 2. Why do we store tenant and feature on every record?
//    Good answer contains: "so we can slice later" (e.g. slow only for one customer or one feature), which an overall average hides.
// A: So we can slack: "slow only for globex" or "only the `report` feature". An overall average hides both

// 3. Why log token counts and a prompt id/hash but not the prompt text?
//    Good answer contains: privacy / zero data retention, and that numbers are enough to diagnose most problems (lab 4 goes deeper).
// A: Privacy and zero data retention. Token counts and labels diagnose most problems