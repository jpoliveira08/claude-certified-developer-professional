// LAB 06·3 · Hit the latency target with the FEWEST changes.   (~25 min, offline)
//
// ═══ 1. THE BIG PICTURE ═══════════════════════════════════════════════════════════════════════════════════════════
// - You own a research assistant. A user asks a question; the assistant calls tools, then writes a long answer.
// - Today the user stares at a blank screen for ~15 seconds. The product team set two targets:
//     show the first text within 2 seconds, and finish within 8 seconds.
// - Five changes ("levers") are available. Each one has a cost (quality, effort, risk), so you want the SMALLEST set
//   that meets BOTH targets.
// - The trap: people say "just turn on streaming". Streaming helps ONE of the two targets, not both.
// - The question: which smallest combination of levers meets both targets, and why can't streaming alone do it?
//
// ═══ 2. WORDS USED IN THIS LAB ════════════════════════════════════════════════════════════════════════════════════
// - TTFT / "time to first token": how long until the user first sees ANY text. It is what makes an app feel fast or slow.
// - total latency     : how long until the LAST token arrives (the answer is complete).
// - streaming         : the server sends text as it is written instead of waiting for the whole answer.
//                       It changes WHEN the user starts seeing text (TTFT), not when the answer is finished.
// - prefill           : the model reading your whole prompt before it can write the first word. Longer prompt = longer prefill.
// - generate          : the model writing the answer, one token at a time. Long answers are slow: this is usually the biggest part.
// - tool call         : the model asks your code to run something (search, database). Here each takes 800 ms.
// - parallel tools    : independent tool calls run at the same time instead of one after another.
// - prompt cache hit  : the start of the prompt was already processed and cached (lab 1), so prefill is ~10x faster.
// - lever             : one change you can switch on. The 5 levers are listed in the code below.
// - baseline          : today's configuration with every lever off.
// - ms                : milliseconds. 1000 ms = 1 s.
// - bitmask           : a number whose binary digits say which levers are ON. See TODO 2.
//
// ═══ 3. THE SIMULATION (made-up numbers that behave like the real thing) ═════════════════════════════════════════
// - Nothing calls an API. `latency(cfg)` is a tiny formula. The speeds in SPEED are invented but realistic in shape:
//     big model  : reads 8,000 prompt tokens/s, writes 60 tokens/s
//     small model: reads 20,000 prompt tokens/s, writes 150 tokens/s
// - Baseline: 20,000 input tokens, 600 output tokens, 3 tool calls, big model, no streaming, no parallel tools, no cache.
// - Skipped or simplified on purpose:
//     * real latency varies from call to call (queueing, network). Here it is one fixed number.
//     * the tools run before the answer starts. Real agents may interleave tools and text.
//     * the "10x faster with cache" and the speeds are assumptions, not measurements.
//     * levers have side effects not shown here: the small model can be less accurate, a shorter answer can be less complete,
//       parallel tools only work when the calls don't depend on each other. See reflection Q3.
//
// ═══ 4. WORKED EXAMPLE (the baseline, hand-computed) ═════════════════════════════════════════════════════════════
//   overhead = 150 ms
//   prefill  = 20,000 / 8,000 x 1000   = 2,500 ms
//   tools    = 3 x 800                 = 2,400 ms
//   generate = 600 / 60 x 1000         = 10,000 ms     <- the biggest piece
//   total    = 150 + 2,500 + 2,400 + 10,000 = 15,050 ms  (~15 s)
//   Without streaming, TTFT = total = 15,050 ms.   With streaming, the user sees text after the prefill + tools and ONE token:
//   TTFT = 150 + 2,500 + 2,400 + 1000/60 = 5,067 ms (about 5.1 s), but total is STILL 15,050 ms.
//   So streaming alone: TTFT 5.1 s (target 2 s: still too slow), total 15 s (target 8 s: unchanged). It fixes neither target.
//   What each lever does alone to the baseline (total ms): parallel tools 13,450, cache hit 12,800,
//   shorter output 10,050, small model 7,550. Only the small model gets near 8 s alone, and none reach 2 s TTFT.
//
// ═══ 5. YOUR 2 TODOs (they chain together) ═══════════════════════════════════════════════════════════════════════
//   TODO 1  latency(cfg)        -->  TODO 2  try all 32 lever combinations  -->  print the ones that meet both targets
//
//   TODO 1  latency(cfg)   input: a Cfg (a configuration) -> output: { ttftMs, totalMs }.
//           Follow the formulas in the comment inside the function.
//           WHY: it is the "calculator" for every combination. Check it on the baseline: total should be 15,050.
//   TODO 2  the loop      Go through every on/off combination of the 5 levers, compute latency with TODO 1, and keep
//           the combinations that meet BOTH targets (TTFT <= 2000 AND total <= 8000).
//           WHY: with 5 levers there are 2^5 = 32 combinations. Trying all is the only way to find the SMALLEST winner.
//           USED BY: the sort and the table printed below, then the checks.
//
// ═══ 6. DONE WHEN ═════════════════════════════════════════════════════════════════════════════════════════════════
// - All 5 checks print PASS.
// - A correct run prints:  baseline: { ttft: 15050, total: 15050 }  and a table whose first row is
//   "streaming + parallel tools + small model" with ttft 1957 and total 5950.
//   (The table lists up to 6 winners; with these numbers there are 5 winners.)
// - You wrote the REFLECTION answers at the bottom.
//
// ═══ 7. STUCK? ═══════════════════════════════════════════════════════════════════════════════════════════════════
// Open 06-cost-latency/README.md → topic 4 "Latency: two different numbers".
// Hint ladder: TODO 1: write the four pieces as separate consts (prefill, tools, generate, oneToken) before adding them.
//              TODO 2: the mask is a number 0..31. For each i in 0..4, `(mask >> i) & 1` is 1 if lever i is ON.
//                      Start with cfg = baseline and apply each ON lever with `l.apply(cfg)`.
//              If TODO 1 is right, the first check passes (baseline about 15 s).
// Run: node 06-cost-latency/labs/03-latency-budget.ts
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

const SPEED = {
  big: { prefillTokPerSec: 8000, outTokPerSec: 60 },
  small: { prefillTokPerSec: 20000, outTokPerSec: 150 },
};
const OVERHEAD_MS = 150;
const TOOL_MS = 800;
const TARGET = { ttftMs: 2000, totalMs: 8000 };

const baseline: Cfg = { inputTokens: 20000, outputTokens: 600, model: 'big', streaming: false, parallelTools: false, toolCalls: 3, cacheHit: false };

function latency(c: Cfg): { ttftMs: number; totalMs: number } {
  // TODO 1: turn a configuration into { ttftMs, totalMs } by following THE MODEL above.   (Cfg in -> two numbers out)
  //   WHY: every later step (trying lever combinations) just calls this function.
  //   Plain words: total = network + reading the prompt + running tools + writing the answer.
  //     TTFT = the same, except with streaming you only wait for the FIRST output token instead of all of them.
  //   Steps:
  //   const speed = SPEED[c.model];
  //   prefill  = (c.cacheHit ? c.inputTokens / 10 : c.inputTokens) / speed.prefillTokPerSec * 1000
  //   tools    = (c.parallelTools ? 1 : c.toolCalls) * TOOL_MS          (if c.toolCalls is 0, tools = 0)
  //   generate = c.outputTokens / speed.outTokPerSec * 1000
  //   totalMs  = OVERHEAD_MS + prefill + tools + generate
  //   oneToken = 1 / speed.outTokPerSec * 1000
  //   ttftMs   = c.streaming ? OVERHEAD_MS + prefill + tools + oneToken : totalMs
  //   Check with the baseline (section 4): prefill 2500, tools 2400, generate 10000 -> totalMs 15050.
  //   Note `tools` is 800 x number of calls when sequential, but only 800 total when parallel (a single "round").
  return { ttftMs: 0, totalMs: 0 };
}

// The five levers. Each one edits a copy of the config.
const levers: { name: string; apply: (c: Cfg) => Cfg }[] = [
  { name: 'streaming', apply: (c) => ({ ...c, streaming: true }) },
  { name: 'parallel tools', apply: (c) => ({ ...c, parallelTools: true }) },
  { name: 'prompt cache hit', apply: (c) => ({ ...c, cacheHit: true }) },
  { name: 'small model', apply: (c) => ({ ...c, model: 'small' }) },
  { name: 'shorter output (300 tokens)', apply: (c) => ({ ...c, outputTokens: 300 }) },
];

const b = latency(baseline);
console.log('baseline:', { ttft: Math.round(b.ttftMs), total: Math.round(b.totalMs) });

const winners: { names: string[]; ttftMs: number; totalMs: number }[] = [];
// TODO 2: try every combination of levers and collect the ones that meet both targets.   (no input -> fills `winners`)
//   WHY: there are 5 levers, so 2 ** 5 = 32 combinations (each lever is either ON or OFF). We try all 32 to find the smallest winner.
//   How the loop works: let `mask` count from 0 to 2 ** levers.length - 1.
//     Think of `mask` in binary: mask 5 = 00101 means "lever 0 and lever 2 are ON, the others OFF".
//     Bit i of mask set means "apply levers[i]". Test bit i with:  (mask >> i) & 1
//   For each mask:
//     1. start with cfg = baseline, and a list `names` of the levers you switch on;
//     2. for each lever whose bit is set: cfg = lever.apply(cfg) and remember its name;
//     3. compute latency(cfg);
//     4. if ttftMs <= TARGET.ttftMs AND totalMs <= TARGET.totalMs, push { names, ttftMs, totalMs } to `winners`.
//   The 2000 and 8000 come from the product targets in section 1 (not from the physics of the model).
//   USED BY: the sort below puts winners with the fewest levers first, and the table prints the top 6.
winners.sort((x, y) => x.names.length - y.names.length);
console.table(winners.slice(0, 6).map((w) => ({ levers: w.names.join(' + '), ttft: Math.round(w.ttftMs), total: Math.round(w.totalMs) })));

const s = latency(levers[0]!.apply(baseline));
check('baseline total is about 15 s', Math.abs(b.totalMs - 15050) < 5);
check('streaming alone: TTFT drops a lot but TOTAL is unchanged', s.ttftMs < 6000 && Math.abs(s.totalMs - b.totalMs) < 1);
check('a combination of levers meets both targets', winners.length > 0);
check('the smallest winning set has 3 levers', winners[0]?.names.length === 3, `(${winners[0]?.names.join(' + ')})`);
check('it includes streaming (only streaming fixes TTFT here)', winners[0]?.names.includes('streaming') === true);
finish();

// ═══ REFLECTION (fill in as bullets; a model answer is in labs/ANSWERS.md) ═══
// Q1. Why do none of the winning sets lack streaming, even though other levers cut total time more?
//     A good answer contains: without streaming TTFT equals total, so TTFT <= 2000 would need total <= 2000;
//     even with every other lever on, total is still 3,050 ms. Streaming is the only lever that separates TTFT from total.
// Q2. Prompt caching didn't make the smallest set. When would it? (try making inputTokens 100,000 in `baseline`, then undo it)
//     A good answer contains: when the prompt is huge, prefill dominates (12.5 s at 100k tokens on the big model),
//     so a cache hit (10x less prefill) becomes necessary. Say what the new smallest set is.
// Q3. Which lever might hurt QUALITY or correctness? What would you check before shipping it? (folder 05)
//     A good answer contains: one lever per risk (small model -> accuracy, shorter output -> completeness,
//     parallel tools -> dependent calls or side effects) and "run the eval suite before and after".
