/**
 * LAB 01·3 · Put a long-running agent on a context diet.
 * Full instructions: ./03-context-diet.md
 * Run: node 01-agent-architecture/labs/03-context-diet.ts
 */
import { check, finish } from '../../lib/sim.ts';

type Block = {
  kind: 'text' | 'tool_use' | 'tool_result';
  toolId?: string;
  tokens: number;
  content: string;
};

type Message = {
  role: 'user' | 'assistant';
  blocks: Block[];
};

/** 12 rounds: user asks / assistant calls a tool / user message carries the (big) tool result. */
const history: Message[] = [
  {
    role: 'user',
    blocks: [{ kind: 'text', tokens: 100, content: 'Research topic X thoroughly.' }],
  },
];

for (let round = 1; round <= 12; round++) {
  history.push({
    role: 'assistant',
    blocks: [
      { kind: 'text', tokens: 120, content: `Step ${round}: searching` },
      { kind: 'tool_use', toolId: `t${round}`, tokens: 60, content: `search(query ${round})` },
    ],
  });
  history.push({
    role: 'user',
    blocks: [
      {
        kind: 'tool_result',
        toolId: `t${round}`,
        tokens: 3000,
        content: `<3000 tokens of search results ${round}>`,
      },
    ],
  });
}

function sumBlockTokens(blocks: Block[]): number {
  return blocks.reduce((sum, block) => sum + block.tokens, 0);
}

function total(messages: Message[]): number {
  return messages.reduce((sum, message) => sum + sumBlockTokens(message.blocks), 0);
}

function allBlocks(messages: Message[]): Block[] {
  return messages.flatMap((message) => message.blocks);
}

function toolResultsOf(messages: Message[]): Block[] {
  return allBlocks(messages).filter((block) => block.kind === 'tool_result');
}

function clearOldToolResults(messages: Message[], keepLast: number): Message[] {
  /**
   * TODO: return a NEW history (don't mutate the input).
   * The first (n - keepLast) tool_results become { ...block, tokens: 20, content: '[cleared]' }; the rest is copied unchanged.
   */
  const resultCount = toolResultsOf(messages).length;
  /** How many results we have walked past so far. */
  let seen = 0;

  return messages.map((message) => ({
    ...message,
    blocks: message.blocks.map((block) => {
      if (block.kind !== 'tool_result') {
        return block;
      }

      /** Everything except the last keepLast is old. */
      const isOld = seen < resultCount - keepLast;
      seen++;

      if (isOld) {
        return { ...block, tokens: 20, content: '[cleared]' };
      }

      return block;
    }),
  }));
}

/** Is this history still valid for the API? Every tool_use needs a tool_result with the same id. */
function pairingValid(messages: Message[]): boolean {
  const toolUseIds = new Set<string>();
  const toolResultIds = new Set<string>();

  for (const block of allBlocks(messages)) {
    if (block.kind === 'tool_use' && block.toolId) {
      toolUseIds.add(block.toolId);
    }

    if (block.kind === 'tool_result' && block.toolId) {
      toolResultIds.add(block.toolId);
    }
  }

  /** Both directions: a tool_use without a result is invalid, and so is a result without its tool_use. */
  const everyUseHasResult = [...toolUseIds].every((id) => toolResultIds.has(id));
  const everyResultHasUse = [...toolResultIds].every((id) => toolUseIds.has(id));

  return everyUseHasResult && everyResultHasUse;
}

console.log('before:', total(history), 'tokens');
const edited = clearOldToolResults(history, 2);
console.log('after: ', total(edited), 'tokens');

check('under the 15k budget', total(edited) <= 15_000, `(${total(edited)})`);
check('every tool_use still has its tool_result (and vice versa)', pairingValid(edited));
check(
  'last 2 results untouched',
  toolResultsOf(edited)
    .slice(-2)
    .every((block) => block.tokens === 3000),
);
check(
  'assistant text untouched',
  edited
    .filter((message) => message.role === 'assistant')
    .every((message) => message.blocks[0]!.content.startsWith('Step')),
);
check('original history not mutated', total(history) > 35_000);

/** ---- Experiment: the "just delete the oldest messages" approach ---- */
/** Drops the first half. */
const naive = history.slice(Math.floor(history.length / 2));
check('naive delete BREAKS tool pairing (that is why we do not do it)', !pairingValid(naive));
finish();

/**
 * REFLECTION (answer in comments; model answers are in labs/ANSWERS.md)
 *
 * 1. Why does the naive delete break?
 *    (Hint: the first half of the 25 messages ends right after an assistant message that holds a tool_use.
 *     Which message holds its tool_result, and is it still there?)
 * A: It could slice between an assistant message holding a tool_use and the user message holding its tool_result
 *
 * 2. Prompt caching ("reuse the already-processed beginning of the prompt at a lower price") matches the START of the
 *    prompt. What happens to your cache when you rewrite old messages?
 *    (Hint: folder 06.)
 * A: Prompt caching matches the start of the prompt, so changing old messages,
 * changes the start, cache is not valid and the user pays the full price
 *
 * 3. Which facts did clearing throw away? Where would you store the important ones?
 *    (Hint: memory tool.)
 * A: details of old search results, we can save in a memory tool (or
 * our own store)
 */
