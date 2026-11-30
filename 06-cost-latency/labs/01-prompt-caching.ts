// LAB 06·1 · Prompt caching: see it work, then break it.   (~30 min, needs API key + prices filled in)
//
// ═══ 1. THE BIG PICTURE ═══════════════════════════════════════════════════════════════════════════════════════════
// - You run an app that sends the SAME long instructions (a "system prompt") at the start of every request.
// - The API remembers nothing between calls, so you pay to have those same tokens processed again on every call.
// - PROMPT CACHING lets Claude keep the already-processed start of your prompt for a few minutes and re-use it at a
//   much lower price. You switch it on by putting a marker (`cache_control`) on a block of your prompt.
// - But it only works if the start of the prompt is IDENTICAL each time. One changing character near the top ruins it.
// - The question: how do you SEE caching working in the API response, how do you accidentally break it, and how much
//   money does it save over 1,000 requests?
//
// ═══ 2. WORDS USED IN THIS LAB ════════════════════════════════════════════════════════════════════════════════════
// - token             : a chunk of text (~3/4 of a word). Prices are quoted per 1 million tokens ("MTok").
// - prefix            : the START of the prompt. Caching matches prefixes only (tools, then system, then messages).
// - cache write       : the first call stores the prefix in the cache. Costs a bit MORE than normal input (1.25x).
// - cache read (hit)  : a later call re-uses the stored prefix. Costs much LESS than normal input (0.1x).
// - cache breakpoint  : the `cache_control` marker. It means "cache everything from the top up to and including here".
// - TTL               : time to live. The cache entry lives 5 minutes by default; each read refreshes the clock.
// - minimum size      : prompts shorter than a minimum (512 tokens for the models in this lab) are silently NOT cached.
// - usage fields (printed by `call`):
//     input      = input tokens that were NOT read from or written to the cache (it does NOT include cached tokens)
//     cacheWrite = tokens written to the cache by this call   (API name: cache_creation_input_tokens)
//     cacheRead  = tokens read from the cache by this call    (API name: cache_read_input_tokens)
//     output     = tokens the model generated
//   Total prompt size = input + cacheWrite + cacheRead.
// - null / 0          : a usage field can come back null when nothing happened. Treat null as 0 (`?? 0`).
//
// ═══ 3. THE DATA / PRICES (and what this lab skips) ═══════════════════════════════════════════════════════════════
// - LONG_POLICY is 400 lines like "Rule 7: always answer politely and concisely." That is a few thousand tokens. The
//   exact count is printed by your run (look at cacheWrite on call 1); it is well above the 512-token minimum.
// - This lab calls the REAL API with the cheap model (haiku), so it costs well under a cent.
// - lib/prices.ts ships with zeros ON PURPOSE: prices change, so you copy them from the pricing page:
//     https://platform.claude.com/docs/en/about-claude/pricing
//   Where each column comes from (USD per million tokens, as read from that page when this lab was written):
//     in         = "Base input tokens"      e.g. haiku-5-5: 0.10
//     out        = "Output tokens"          e.g. haiku-5-5: 0.50    (output costs about 5x input)
//     cacheWrite = "5m cache writes"        e.g. haiku-5-5: 0.125   (= 1.25 x in)
//     cacheRead  = "Cache hits and refreshes" e.g. haiku-5-5: 0.01  (= 0.1 x in; on Sonnet 5.5 it is 0.05 x in)
//   Check the page again: if it differs from these numbers, the page wins.
// - SKIPPED on purpose: only ONE kind of cache (5-minute). The 1-hour option writes at 2x instead of 1.25x.
// - SKIPPED on purpose: the cost math in TODO 3 assumes all 1,000 daily requests land inside the 5-minute window.
//   In real life, if traffic pauses for over 5 minutes, the next request writes again (that's what Quiz Q2 is about).
//
// ═══ 4. WORKED EXAMPLE (made-up round numbers; your real token counts will differ) ═══════════════════════════════
// Haiku prices above. Prompt = 4,000 static tokens + 10 question tokens. Reply = 50 tokens. Formula:
//   cost = (tokens x price per million) / 1,000,000, added up for each kind of token.
//
//   NO caching, one request:
//     input  4,010 x 0.10  = 401.0
//     output    50 x 0.50  =  25.0
//     total 426.0 / 1,000,000                      = $0.000426    x 1,000 requests = $0.426
//
//   WITH caching, call 1 (the WRITE):
//     input      10 x 0.10  =   1.0
//     cacheWrite 4,000 x 0.125 = 500.0
//     output     50 x 0.50  =  25.0
//     total 526.0 / 1,000,000                      = $0.000526   (a bit MORE than no-cache: the write premium)
//   WITH caching, each later call (a READ):
//     input      10 x 0.10  =   1.0
//     cacheRead  4,000 x 0.01  =  40.0
//     output     50 x 0.50  =  25.0
//     total  66.0 / 1,000,000                      = $0.000066
//   1 write + 999 reads = 0.000526 + 999 x 0.000066  = $0.06646   (vs $0.426: about 84% cheaper)
//   BROKEN cache (every call writes): 1,000 x 0.000526 = $0.526, MORE than no caching at all.
//
// ═══ 5. YOUR 3 TODOs (they chain together) ═══════════════════════════════════════════════════════════════════════
//   TODO 1 (make it cacheable)  -->  u1, u2 (usage numbers)  -->  TODO 3 (cost math)
//   TODO 2 (break it on purpose) is a side experiment that proves WHY TODO 1 works.
//
//   TODO 1  `cached`   Put a cache_control marker on the system prompt block.
//                      input -> output: the plain block -> the same block carrying the marker.
//                      WHY: without the marker nothing is cached, so call 2 re-pays full price.
//                      USED BY: the two calls below; their usage is stored in u1 (write call) and u2 (read call).
//   TODO 2  `broken`   Same as `cached` but with a timestamp glued to the FRONT of the text; call it twice.
//                      WHY: the start now differs on every call, so the prefix never matches -> writes only, no reads.
//   TODO 3  cost math  Using u1 and u2, price 1,000 requests with and without caching and print the % saved.
//                      WHY: this is the number you would show finance. USED BY: nothing else; it is the payoff.
//
// ═══ 6. DONE WHEN ═════════════════════════════════════════════════════════════════════════════════════════════════
// - There are no automatic checks in this lab. YOU check the printed usage:
//     call 1:  { input: small, cacheWrite: BIG (> 0), cacheRead: 0 or null, output: <=50 }
//     call 2:  { input: small, cacheWrite: 0 or null, cacheRead: BIG (about the same number as call 1's cacheWrite) }
//     broken:  both calls show cacheWrite > 0 and cacheRead 0 or null.
// - Your TODO 3 prints "with caching" much lower than "without caching" (the worked example gives about 84%;
//   yours depends on your real token counts and prices).
// - If cacheWrite stays 0 on call 1, the prompt is below the minimum cacheable size: increase REPEAT.
// - You wrote the REFLECTION answers at the bottom.
//
// ═══ 7. STUCK? ═══════════════════════════════════════════════════════════════════════════════════════════════════
// Open 06-cost-latency/README.md → topic 2 "Prompt caching" (and topic 1 for the cost formula).
// Hint ladder: TODO 1: copy the block from the comment exactly; the marker goes INSIDE the object, next to `text`.
//              TODO 2: use a template string:  `Current time: ${Date.now()}\n` + LONG_POLICY  inside the same kind of block.
//              TODO 3: write a helper `withoutCaching` and `withCaching`, each a costUsd(...) call, then print both x 1000.
//
// Concept doc: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
// Run: node --env-file=.env 06-cost-latency/labs/01-prompt-caching.ts
import type Anthropic from '@anthropic-ai/sdk';
import { client, MODELS } from '../../lib/client.ts';
import { costUsd } from '../../lib/prices.ts'; // costUsd(model, { input, output, cacheWrite, cacheRead }) -> dollars

const REPEAT = 400;
const LONG_POLICY = Array.from({ length: REPEAT }, (_, i) => `Rule ${i}: always answer politely and concisely.`).join('\n');

async function call(system: Anthropic.TextBlockParam[], question: string) {
  const res = await client.messages.create({
    model: MODELS.cheap,
    max_tokens: 50,
    system,
    messages: [{ role: 'user', content: question }],
  });
  const u = res.usage;
  console.log({
    input: u.input_tokens,
    cacheWrite: u.cache_creation_input_tokens,
    cacheRead: u.cache_read_input_tokens,
    output: u.output_tokens,
  });
  return u;
}

async function main() {
  // TODO 1: make the system prompt cacheable.   (plain block in -> same block + marker out)
  //   WHAT: `system` accepts an array of text blocks, and a block can carry a cache marker. Replace the line below
  //     with one block that has the marker:
  //       { type: 'text', text: LONG_POLICY, cache_control: { type: 'ephemeral' } }
  //     ('ephemeral' is the API's name for the normal cache; it just means "short-lived".)
  //   WHY: the marker means "cache everything up to and including this block". Without it call 2 pays full price again.
  //   Docs: the "Basic usage" part of the prompt caching doc.
  //   Done when: call 1 prints cacheWrite > 0 (the cache was written) and call 2 prints cacheRead > 0 (it was read).
  const cached: Anthropic.TextBlockParam[] = [{ type: 'text', text: LONG_POLICY }];

  console.log('--- call 1 (expect a cache WRITE)');
  const u1 = await call(cached, 'Say hello.');
  console.log('--- call 2 (expect a cache READ)');
  const u2 = await call(cached, 'Say goodbye.');

  // TODO 2: break the cache on purpose.   (side experiment; call twice, compare with the working version)
  //   WHAT: build `broken` like `cached`, but make the text start with `Current time: ${Date.now()}\n` before
  //     LONG_POLICY (keep cache_control), and call it twice with `call(broken, ...)`.
  //   EXPECTED: both calls print cacheWrite > 0 and NO reads (cacheRead 0 or null).
  //   WHY: `Date.now()` is different on every call, so the START of the prompt is different every time. Caching only
  //     matches an identical start, so nothing is ever re-used. (Real-world version: a timestamp or user name at the
  //     top of the system prompt.)
  //   Add a one-line comment here saying why, in your own words.
  //   Tip: Date.now() changes every millisecond, so two separate calls never share a prompt start.

  // TODO 3: cost math for 1000 requests/day with this system prompt and ~50 output tokens.
  //   WHAT: price 1,000 requests two ways, using the token counts printed above (u1 = the write call, u2 = the read call).
  //   WHY: this is the number finance cares about. It also shows that the write call costs MORE than a normal call.
  //   Plain-words formulas (see the worked example in section 4 for real digits):
  //     without = 1000 x cost of one request where ALL prompt tokens are normal input
  //     with    = cost of u1 (the write call) + 999 x cost of u2 (a read call)
  //     % saved = (without - with) / without x 100
  //   WITHOUT caching: every request pays normal input price for the whole prompt:
  //     costUsd(MODELS.cheap, { input: <u1.cache_creation_input_tokens + u1.input_tokens>, output: 50, cacheWrite: 0, cacheRead: 0 }) * 1000
  //     (the whole prompt = the tokens call 1 wrote + the small part it didn't cache)
  //   WITH caching: 1 write call + 999 read calls. For each call pass its own numbers:
  //     costUsd(MODELS.cheap, { input: u.input_tokens, output: 50, cacheWrite: u.cache_creation_input_tokens ?? 0, cacheRead: u.cache_read_input_tokens ?? 0 })
  //     (`?? 0` turns null into 0.)
  //   Print both totals and the % saved. If everything prints 0, lib/prices.ts is still all zeros: fill it in first.
  //   Assumption: all 1,000 requests fall inside the cache lifetime. See section 3.
  void u1;
  void u2;
}

main();

// ═══ REFLECTION (fill in as bullets; a model answer is in labs/ANSWERS.md) ═══
// Q1. Call 1 printed cacheWrite > 0 and call 2 printed cacheRead > 0. What exactly did call 2 save, and what did call 1 pay extra?
//     A good answer contains: reads cost 0.1x normal input, the write cost 1.25x, so caching pays off after a read or two.
// Q2. In the `broken` run, why were there only writes? Name a real-life variable that would cause the same thing.
//     A good answer contains: the START of the prompt differed; caching is prefix matching; timestamp / user name / request id at the top.
// Q3. If your traffic is one request every 10 minutes, what would the usage show, and what are two fixes?
//     A good answer contains: writes but no reads (the 5-minute entry expired); use the 1-hour cache option or batch up requests.
//
// Stretch: put the cache marker on a long list of TOOL definitions instead. Tools come before the system prompt in the
// cached prefix, so editing a tool mid-conversation invalidates the cache for everything after it. Why does that matter?
