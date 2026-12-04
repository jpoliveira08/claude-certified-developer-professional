/**
 * LAB 00: Build an agent loop by hand.
 * Instructions, vocabulary and worked example: 00-foundations/lab.md
 * Run: node --env-file=.env 00-foundations/lab.ts
 */
import type Anthropic from '@anthropic-ai/sdk';
import { client, MODELS } from '../lib/client.ts';

const tools: Anthropic.Tool[] = [
  {
    name: 'get_order_status',
    description: 'Look up the status of one order by its id (like "A-1001"). Returns a short status string.',
    input_schema: {
      type: 'object',
      properties: {
        order_id: {
          type: 'string',
          description: 'The order id, e.g. A-1001',
        },
      },
      required: ['order_id'],
    },
  },
];

/**
 * Always cap the loop, an unbounded loop is a cost incident waiting to happen.
 */
const MAX_TURNS = 5;

const ORDER_STATUSES: Record<string, string> = {
  'A-1001': 'shipped',
  'A-1002': 'processing',
};

/**
 * The "real" tool. Claude never runs this, only your code does.
 */
function getOrderStatus(orderId: string): string {
  return ORDER_STATUSES[orderId] ?? 'not found';
}

function extractText(content: Anthropic.ContentBlock[]): string {
  return content
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('\n');
}

function runToolUseBlock(block: Anthropic.ToolUseBlock): Anthropic.ToolResultBlockParam {
  const input = block.input as { order_id: string };

  return {
    type: 'tool_result',
    tool_use_id: block.id,
    content: getOrderStatus(input.order_id),
  };
}

function buildToolResults(content: Anthropic.ContentBlock[]): Anthropic.ToolResultBlockParam[] {
  const results: Anthropic.ToolResultBlockParam[] = [];

  for (const block of content) {
    if (block.type === 'tool_use') {
      results.push(runToolUseBlock(block));
    }
  }

  return results;
}

async function main() {
  const messages: Anthropic.MessageParam[] = [
    {
      role: 'user',
      content: 'Where is my order A-1001? And what about A-1002?',
    },
  ];

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const res = await client.messages.create({
      model: MODELS.cheap,
      max_tokens: 1024,
      tools,
      messages,
    });
    console.log(`turn ${turn}: stop_reason=${res.stop_reason}`, res.usage);

    /**
     * TODO 1: push { role: 'assistant', content: res.content } to `messages`.
     * WHY: API is stateless; a tool_result (TODO 3) must answer a tool_use already in history.
     */
    messages.push({
      role: 'assistant',
      content: res.content,
    });

    /**
     * TODO 2: if res.stop_reason !== 'tool_use', print the text blocks and return.
     * WHY: loop exit. Claude can write text AND ask for a tool, so check stop_reason, not "is there text".
     */
    if (res.stop_reason !== 'tool_use') {
      console.log(extractText(res.content));

      return;
    }

    /**
     * TODO 3: for EVERY tool_use block build { type: 'tool_result', tool_use_id: block.id, content: getOrderStatus(input.order_id) }
     * then push ONE user message holding all the results.
     * WHY: this is how Claude sees tool output; every tool_use needs its own tool_result.
     */
    messages.push({
      role: 'user',
      content: buildToolResults(res.content),
    });
  }

  console.log('Gave up: hit MAX_TURNS');
}

main();

/**
 * Stretch (10 min): print how many turns it took and total input/output tokens.
 * Notice that input tokens grow every turn. That growth is the root of the cost and context problems in Domains 1 and 6.
 */

/**
 * REFLECTION (answer in your own words; see README topics)
 *
 * 1. Claude asked for A-1001 and A-1002 in the same reply. What would the API do if you sent a tool_result for only one?
 *
 * 2. What would you see if you removed TODO 1 (never saved Claude's reply)? Which exact rule is broken?
 *
 * 3. If stop_reason were 'max_tokens' instead, would your loop do the right thing? What should it do?
 *
 * 4. Why does input_tokens grow every turn even though you only add a few lines?
 *
 * There is no ANSWERS.md for this lab; the README topics are the answer key.
 */
