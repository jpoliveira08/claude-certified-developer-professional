/**
 * LAB 03.1 - Instrument an API call: one JSON line per call, failures included.
 * Full instructions: 01-instrument.md
 * Run: node --env-file=.env 03-observability/labs/01-instrument.ts
 */
import fs from 'node:fs';
import type Anthropic from '@anthropic-ai/sdk';
import { client, MODELS } from '../../lib/client.ts';
/** costUsd(model, { input, output, cacheWrite, cacheRead }) -> dollars */
import { costUsd } from '../../lib/prices.ts';

const LOG = new URL('./calls.jsonl', import.meta.url);

export type CallRecord = {
  ts: string;
  model: string;
  tenant: string;
  feature: string;
  latencyMs: number;
  /** null when the call threw */
  stopReason: string | null;
  /** HTTP status when the call threw */
  errorStatus: number | null;
  inputTokens: number;
  outputTokens: number;
  cacheWriteTokens: number;
  cacheReadTokens: number;
  costUsd: number;
};

type CallMeta = { tenant: string; feature: string };

function appendRecord(record: CallRecord): void {
  fs.appendFileSync(LOG, JSON.stringify(record) + '\n');
}

export async function tracedCall(
  params: Anthropic.MessageCreateParamsNonStreaming,
  meta: CallMeta,
): Promise<Anthropic.Message> {
  const startedAt = Date.now();

  try {
    const response = await client.messages.create(params);
    const latencyMs = Date.now() - startedAt;

    /**
     * TODO 1: build ONE CallRecord from the response and append it to the log.
     * Why: every later metric (success rate, p95, cache ratio, cost) comes from these lines.
     * Copy ts/model/tenant/feature/latencyMs/stopReason; errorStatus = null;
     * tokens from res.usage (cache fields `?? 0`); costUsd = costUsd(model, four token numbers).
     * Never store params.messages or res.content.
     */
    const usage = response.usage;
    const input = usage.input_tokens;
    const output = usage.output_tokens;
    const cacheWrite = usage.cache_creation_input_tokens ?? 0;
    const cacheRead = usage.cache_read_input_tokens ?? 0;

    appendRecord({
      ts: new Date().toISOString(),
      model: params.model,
      tenant: meta.tenant,
      feature: meta.feature,
      latencyMs,
      stopReason: response.stop_reason,
      errorStatus: null,
      inputTokens: input,
      outputTokens: output,
      cacheWriteTokens: cacheWrite,
      cacheReadTokens: cacheRead,
      costUsd: costUsd(params.model, { input, output, cacheWrite, cacheRead }),
    });

    return response;
  } catch (err) {
    const latencyMs = Date.now() - startedAt;

    /**
     * TODO 2: log a CallRecord for the FAILED call too, then rethrow.
     * Why: otherwise a 429 storm never shows up and dashboards look fine.
     * stopReason = null; errorStatus = err.status ?? null; tokens and costUsd = 0.
     */
    appendRecord({
      ts: new Date().toISOString(),
      model: params.model,
      tenant: meta.tenant,
      feature: meta.feature,
      latencyMs,
      stopReason: null,
      errorStatus: (err as { status?: number }).status ?? null,
      inputTokens: 0,
      outputTokens: 0,
      cacheWriteTokens: 0,
      cacheReadTokens: 0,
      costUsd: 0,
    });

    throw err;
  }
}

async function main() {
  const demoCalls = [
    ['acme', 'Say hi in 3 words.'],
    ['globex', 'Name one color.'],
  ] as const;

  for (const [tenant, question] of demoCalls) {
    await tracedCall(
      {
        model: MODELS.cheap,
        max_tokens: 50,
        messages: [{ role: 'user', content: question }],
      },
      { tenant, feature: 'demo' },
    );
  }

  console.log('Wrote', LOG.pathname);
}

/** Only run when executed directly, not when imported by 02-aggregate.ts. */
const isRunDirectly = import.meta.url === `file://${process.argv[1]}`;

if (isRunDirectly) {
  main();
}

/**
 * Stretch: also record time-to-first-token (TTFT, needs client.messages.stream).
 * Why does the exam care? "Latency" has two meanings (TTFT = how fast it feels vs total time) and the fixes differ. See folder 06.
 */

/**
 * REFLECTION (fill in as bullets; a model answer is in labs/ANSWERS.md)
 *
 * 1. Why must the failure path (TODO 2) exist? Name one outage a successes-only log would hide.
 */
/** A: A 429 rate-limit storm returns no `usage`. Wihtou the catch record the log has to trace of it, so success-only dashboards stay green while users get nothing. */

/**
 * 2. Why do we store tenant and feature on every record?
 */
/** A: So we can slack: "slow only for globex" or "only the `report` feature". An overall average hides both */

/**
 * 3. Why log token counts and a prompt id/hash but not the prompt text?
 */
/** A: Privacy and zero data retention. Token counts and labels diagnose most problems */
