/**
 * LAB 06·3 · Hit the latency target with the FEWEST changes. (~25 min, offline)
 * Full instructions: 03-latency-budget.md
 * Run: node 06-cost-latency/labs/03-latency-budget.ts
 */
import { check, finish } from '../../lib/sim.ts';

type Cfg = {
  inputTokens: number;
  outputTokens: number;
  model: 'big' | 'small';
  streaming: boolean;
  parallelTools: boolean;
  toolCalls: number;
  cacheHit: boolean;
};

type Latency = { ttftMs: number; totalMs: number };

type Lever = { name: string; apply: (config: Cfg) => Cfg };

type Winner = { names: string[]; ttftMs: number; totalMs: number };

const SPEED = {
  big: { prefillTokPerSec: 8000, outTokPerSec: 60 },
  small: { prefillTokPerSec: 20000, outTokPerSec: 150 },
};
const OVERHEAD_MS = 150;
const TOOL_MS = 800;
const TARGET = { ttftMs: 2000, totalMs: 8000 };

const baseline: Cfg = {
  inputTokens: 20000,
  outputTokens: 600,
  model: 'big',
  streaming: false,
  parallelTools: false,
  toolCalls: 3,
  cacheHit: false,
};

function latency(config: Cfg): Latency {
  /**
   * TODO 1: turn a configuration into { ttftMs, totalMs } (Cfg in -> two numbers out).
   * prefill  = (cacheHit ? inputTokens / 10 : inputTokens) / speed.prefillTokPerSec * 1000
   * tools    = (parallelTools ? 1 : toolCalls) * TOOL_MS   (0 when toolCalls is 0)
   * generate = outputTokens / speed.outTokPerSec * 1000
   * totalMs  = OVERHEAD_MS + prefill + tools + generate
   * ttftMs   = streaming ? OVERHEAD_MS + prefill + tools + 1000 / speed.outTokPerSec : totalMs
   * Baseline must give totalMs 15050.
   */
  return { ttftMs: 0, totalMs: 0 };
}

/** The five levers. Each one edits a copy of the config. */
const levers: Lever[] = [
  { name: 'streaming', apply: (config) => ({ ...config, streaming: true }) },
  { name: 'parallel tools', apply: (config) => ({ ...config, parallelTools: true }) },
  { name: 'prompt cache hit', apply: (config) => ({ ...config, cacheHit: true }) },
  { name: 'small model', apply: (config) => ({ ...config, model: 'small' }) },
  { name: 'shorter output (300 tokens)', apply: (config) => ({ ...config, outputTokens: 300 }) },
];

const baselineLatency = latency(baseline);
console.log('baseline:', {
  ttft: Math.round(baselineLatency.ttftMs),
  total: Math.round(baselineLatency.totalMs),
});

const winners: Winner[] = [];
/**
 * TODO 2: try every combination of levers and collect the ones that meet both targets (fills `winners`).
 * For mask in 0 .. 2 ** levers.length - 1, apply levers[i] when (mask >> i) & 1 is 1, starting from baseline.
 * Push { names, ttftMs, totalMs } when ttftMs <= TARGET.ttftMs AND totalMs <= TARGET.totalMs.
 */
winners.sort((first, second) => first.names.length - second.names.length);
console.table(
  winners.slice(0, 6).map((winner) => ({
    levers: winner.names.join(' + '),
    ttft: Math.round(winner.ttftMs),
    total: Math.round(winner.totalMs),
  })),
);

const streamingOnly = latency(levers[0]!.apply(baseline));
check('baseline total is about 15 s', Math.abs(baselineLatency.totalMs - 15050) < 5);
check(
  'streaming alone: TTFT drops a lot but TOTAL is unchanged',
  streamingOnly.ttftMs < 6000 && Math.abs(streamingOnly.totalMs - baselineLatency.totalMs) < 1,
);
check('a combination of levers meets both targets', winners.length > 0);
check(
  'the smallest winning set has 3 levers',
  winners[0]?.names.length === 3,
  `(${winners[0]?.names.join(' + ')})`,
);
check(
  'it includes streaming (only streaming fixes TTFT here)',
  winners[0]?.names.includes('streaming') === true,
);
finish();

/**
 * REFLECTION (fill in as bullets; a model answer is in labs/ANSWERS.md)
 *
 * Q1. Why do none of the winning sets lack streaming, even though other levers cut total time more?
 *
 * Q2. Prompt caching didn't make the smallest set. When would it? (try making inputTokens 100,000 in `baseline`, then undo it)
 *
 * Q3. Which lever might hurt QUALITY or correctness? What would you check before shipping it? (folder 05)
 */
