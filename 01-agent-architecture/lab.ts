/**
 * LAB 01 · Make an agent survive a crash: checkpoint, resume, and never repeat a real-world action.
 * Full instructions: ./lab.md
 * Run it TWICE: node --env-file=.env 01-agent-architecture/lab.ts
 */
import fs from 'node:fs';
import type Anthropic from '@anthropic-ai/sdk';
import { client, MODELS } from '../lib/client.ts';

/** Works as a file path for fs functions. */
const CHECKPOINT = new URL('./checkpoint.json', import.meta.url);

type Checkpoint = {
  /** The whole conversation so far. */
  messages: Anthropic.MessageParam[];
  /** Tool call id -> result we already produced. */
  doneToolCalls: Record<string, string>;
};

type EmailInput = { to: string; body: string };

function save(checkpoint: Checkpoint): void {
  /**
   * TODO 1: write `checkpoint` to the CHECKPOINT file as JSON text.
   * Use fs.writeFileSync(CHECKPOINT, JSON.stringify(checkpoint, null, 2)).
   */
  fs.writeFileSync(CHECKPOINT, JSON.stringify(checkpoint, null, 2));
}

function load(): Checkpoint | null {
  /**
   * TODO 2: return the saved checkpoint, or null if there is none yet.
   * Use fs.existsSync, then JSON.parse(fs.readFileSync(...)).
   */
  if (fs.existsSync(CHECKPOINT)) {
    return JSON.parse(fs.readFileSync(CHECKPOINT, 'utf-8')) as Checkpoint;
  }

  return null;
}

const tools: Anthropic.Tool[] = [
  {
    name: 'send_email',
    description: 'Send a short email to a customer. This has a real side effect.',
    input_schema: {
      type: 'object',
      properties: {
        to: { type: 'string' },
        body: { type: 'string' },
      },
      required: ['to', 'body'],
    },
  },
];

function sendEmail(to: string, body: string): string {
  console.log(`>>> EMAIL SENT to ${to}: ${body}`);

  return 'sent';
}

function createFreshCheckpoint(): Checkpoint {
  return {
    messages: [
      {
        role: 'user',
        content: 'Email ana@example.com that her refund was approved, then confirm to me.',
      },
    ],
    doneToolCalls: {},
  };
}

function extractText(content: Anthropic.ContentBlock[]): string {
  return content
    .map((block) => {
      if (block.type === 'text') {
        return block.text;
      }

      return '';
    })
    .join('');
}

function runToolCall(block: Anthropic.ToolUseBlock, checkpoint: Checkpoint): string {
  /**
   * TODO 3 (idempotency): never run the same tool call twice.
   * Key on block.id in checkpoint.doneToolCalls: found -> reuse the result, else run sendEmail and store it.
   * Think: a crash after sendEmail but before save() loses the map. Fix: an idempotency key the email SERVICE checks.
   */
  const blockId = block.id;
  let output;

  if (checkpoint.doneToolCalls[blockId]) {
    output = checkpoint.doneToolCalls[blockId];
  } else {
    const input = block.input as EmailInput;
    output = sendEmail(input.to, input.body);
  }

  checkpoint.doneToolCalls[blockId] = output;

  return output;
}

function runToolCalls(content: Anthropic.ContentBlock[], checkpoint: Checkpoint): Anthropic.ToolResultBlockParam[] {
  const results: Anthropic.ToolResultBlockParam[] = [];

  for (const block of content) {
    if (block.type !== 'tool_use') {
      continue;
    }

    const output = runToolCall(block, checkpoint);

    results.push({
      type: 'tool_result',
      tool_use_id: block.id,
      content: output,
    });
  }

  return results;
}

async function main() {
  const checkpoint: Checkpoint = load() ?? createFreshCheckpoint();
  console.log(`Starting with ${checkpoint.messages.length} messages`);

  for (let turn = 0; turn < 5; turn++) {
    const response = await client.messages.create({
      model: MODELS.cheap,
      max_tokens: 1024,
      tools,
      messages: checkpoint.messages,
    });
    checkpoint.messages.push({ role: 'assistant', content: response.content });

    if (response.stop_reason !== 'tool_use') {
      console.log('DONE:', extractText(response.content));

      return;
    }

    const results = runToolCalls(response.content, checkpoint);
    checkpoint.messages.push({ role: 'user', content: results });

    /**
     * TODO 4: the checkpoint is saved here (already wired). Why would saving right after the assistant message be a bug?
     * Saving before the tool_result leaves a tool_use with no matching tool_result (API rejects this).
     */
    save(checkpoint);

    if (turn === 0 && !process.env.NO_CRASH) {
      console.log('!!! simulated crash. Run the script again (or set NO_CRASH=1 to skip).');
      process.exit(1);
    }
  }
}

main();
