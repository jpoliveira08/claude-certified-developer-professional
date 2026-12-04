/**
 * LAB 06·1 · Prompt caching: see it work, then break it. (~30 min, needs API key + prices filled in)
 * Full instructions: 01-prompt-caching.md
 * Run: node --env-file=.env 06-cost-latency/labs/01-prompt-caching.ts
 */
import type Anthropic from '@anthropic-ai/sdk';
import { client, MODELS } from '../../lib/client.ts';
/** costUsd(model, { input, output, cacheWrite, cacheRead }) -> dollars */
import { costUsd } from '../../lib/prices.ts';

const REPEAT = 400;
const LONG_POLICY = Array.from(
  { length: REPEAT },
  (_, ruleNumber) => `Rule ${ruleNumber}: always answer politely and concisely.`,
).join('\n');

async function call(system: Anthropic.TextBlockParam[], question: string) {
  const response = await client.messages.create({
    model: MODELS.cheap,
    max_tokens: 50,
    system,
    messages: [{ role: 'user', content: question }],
  });
  const usage = response.usage;
  console.log({
    input: usage.input_tokens,
    cacheWrite: usage.cache_creation_input_tokens,
    cacheRead: usage.cache_read_input_tokens,
    output: usage.output_tokens,
  });

  return usage;
}

async function main() {
  /**
   * TODO 1: make the system prompt cacheable (plain block in -> same block + marker out).
   * Add `cache_control: { type: 'ephemeral' }` to the block, otherwise call 2 pays full price again.
   */
  const cached: Anthropic.TextBlockParam[] = [{ type: 'text', text: LONG_POLICY }];

  console.log('--- call 1 (expect a cache WRITE)');
  const firstUsage = await call(cached, 'Say hello.');
  console.log('--- call 2 (expect a cache READ)');
  const secondUsage = await call(cached, 'Say goodbye.');

  /**
   * TODO 2: break the cache on purpose.
   * Build `broken` like `cached` but with `Current time: ${Date.now()}\n` before LONG_POLICY, call it twice.
   * Expect writes only. Add a one-line comment saying why, in your own words.
   */

  /**
   * TODO 3: cost math for 1000 requests/day (~50 output tokens).
   * without = 1000 x costUsd(all prompt tokens as input)
   * with    = cost of firstUsage (write) + 999 x cost of secondUsage (read)
   * saved % = (without - with) / without x 100. Treat null usage fields as 0 (`?? 0`).
   */
  void firstUsage;
  void secondUsage;
}

main();

/**
 * REFLECTION (fill in as bullets; a model answer is in labs/ANSWERS.md)
 *
 * Q1. Call 1 printed cacheWrite > 0 and call 2 printed cacheRead > 0. What exactly did call 2 save, and what did call 1 pay extra?
 *
 * Q2. In the `broken` run, why were there only writes? Name a real-life variable that would cause the same thing.
 *
 * Q3. If your traffic is one request every 10 minutes, what would the usage show, and what are two fixes?
 */

/**
 * Stretch: put the cache marker on a long list of TOOL definitions instead. Tools come before the system prompt in the
 * cached prefix, so editing a tool mid-conversation invalidates the cache for everything after it. Why does that matter?
 */
