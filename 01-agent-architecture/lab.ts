// LAB 01 · Make an agent survive a crash: checkpoint, resume, and never repeat a real-world action.   (~60 min, needs an API key)
//
// ═══ 1. THE BIG PICTURE ═══════════════════════════════════════════════════════════════════════════════════════════
// - You run a support agent that must email a customer ("your refund was approved"), then confirm to you.
// - Real agent runs can take minutes or hours (this one has up to 5 turns), and they WILL sometimes crash
//   (network drop, deploy, timeout).
// - If a crash means "start over from scratch", you lose progress AND you may repeat actions that already happened.
//   Worst case: the customer gets the same email twice.
// - So you need two things:
//     1. CHECKPOINT: save the conversation to disk after each finished step, so a restart can continue from there.
//     2. IDEMPOTENCY: make sure a tool with a real-world effect (sending an email) is never executed twice.
// - The question this lab answers: what exactly must be saved, WHEN is it safe to save, and how do you avoid doing the
//   same action twice after a restart?
//
// ═══ 2. WORDS USED IN THIS LAB ════════════════════════════════════════════════════════════════════════════════════
// - checkpoint    : a saved snapshot of the agent's state (here a JSON file, checkpoint.json).
// - resume        : on startup, load the snapshot and carry on instead of beginning again.
// - side effect   : an action that changes the outside world and can't be undone by re-running (sending an email, charging a card).
// - idempotent    : doing it twice has the same effect as doing it once. "Send email" is NOT idempotent by itself.
// - tool_use id   : the unique id (block.id) on each tool request from Claude. Used here as the key for "already done?".
// - doneToolCalls : a map { tool_use id -> result text } saved inside the checkpoint. If an id is in it, the tool already ran.
// - consistent    : a history is consistent when every tool_use is followed by its tool_result. The API rejects it otherwise.
// - messages      : the whole conversation so far. The API is stateless, so this array is what you save and resend.
//
// ═══ 3. THE SIMULATION (what is real, what is fake) ═══════════════════════════════════════════════════════════════
// - REAL: the calls to Claude, and the checkpoint file on your disk.
// - FAKE: sendEmail() only prints ">>> EMAIL SENT ..." and returns 'sent'. No email leaves your machine.
// - FAKE: the crash. After turn 0 the script calls process.exit(1) on purpose (skipped if you set NO_CRASH=1).
// - SIMPLIFIED: a real service would also store the "already sent" fact on ITS side. See the Think note in TODO 3.
//
// ═══ 4. WORKED EXAMPLE (illustrative; ids and wording will differ) ════════════════════════════════════════════════
// Run 1 (no checkpoint file yet):
//   start with 1 message:  [ user: "Email ana@example.com ..." ]
//   turn 0: Claude asks for send_email (tool_use id 'toolu_X')
//           we run sendEmail -> prints ">>> EMAIL SENT"; doneToolCalls = { toolu_X: 'sent' }
//           messages is now 3 long: user, assistant (tool_use toolu_X), user (tool_result toolu_X)
//           save(cp) writes the file, then the script "crashes".
// Run 2 (checkpoint file exists):
//   load() returns the 3 messages -> prints "Starting with 3 messages"
//   turn 1: Claude sees the email was already sent and writes the confirmation -> prints "DONE: ..."
//   ">>> EMAIL SENT" appears ONCE in total across both runs.
// - If Claude does something slightly different (e.g. an extra turn), the numbers shift by a message or two. That's fine.
//
// ═══ 5. YOUR 4 TODOs (they chain together) ════════════════════════════════════════════════════════════════════════
//   TODO 1 save() writes state --> TODO 2 load() reads it back --> TODO 3 skip tools already done --> TODO 4 explain WHEN to save
//
//   TODO 1  save()       cp -> JSON text in the checkpoint file.
//                        WHY: without a file, a restart has nothing to resume from.
//   TODO 2  load()       the file -> cp, or null when no file exists (first run).
//                        WHY: null means "fresh start", an object means "resume". main() uses `load() ?? fresh start`.
//   TODO 3  idempotency  Before running a tool, look its id up in cp.doneToolCalls. Found: reuse the stored result.
//                        Not found: run the tool, store the result under the id.
//                        WHY: after a resume Claude may ask for the same call again; this stops the second email.
//                        Limit (the Think note): the map is only saved at the END of the round. A crash between sendEmail
//                        and save() loses it. Real fix: a key the email SERVICE checks.
//   TODO 4  (a comment)  Explain why save() sits AFTER the tool_result is appended, not right after Claude's reply.
//                        WHY: saving mid-round would store a tool_use with no tool_result = an invalid history.
//
// ═══ 6. DONE WHEN ═════════════════════════════════════════════════════════════════════════════════════════════════
// - Run 1 prints "Starting with 1 messages", then ">>> EMAIL SENT to ana@example.com: ...", then "!!! simulated crash...".
//   After it, 01-agent-architecture/checkpoint.json exists.
// - Run 2 prints "Starting with N messages" with N > 1 (typically 3), then "DONE: ..." and NO second ">>> EMAIL SENT".
// - To start over, delete checkpoint.json first. With a leftover file from a finished run you resume at its last state.
//
// ═══ 7. STUCK? ════════════════════════════════════════════════════════════════════════════════════════════════════
// Open 01-agent-architecture/README.md → topic 3 "Durable execution".
// Hint ladder: TODO 1/2 -> the Use: lines in each TODO give the exact fs calls.
//              TODO 3 -> keep the lookup key as `block.id`; check `cp.doneToolCalls[block.id]` BEFORE calling sendEmail.
//              TODO 4 -> what would the API say about a tool_use with no tool_result?
//
// Concept doc: https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
// (Types don't matter for the exam. In VS Code, hover over a variable to see its fields.)
//
// Run it TWICE: node --env-file=.env 01-agent-architecture/lab.ts
import fs from 'node:fs';
import type Anthropic from '@anthropic-ai/sdk';
import { client, MODELS } from '../lib/client.ts';

const CHECKPOINT = new URL('./checkpoint.json', import.meta.url); // works as a file path for fs functions

type Checkpoint = {
  messages: Anthropic.MessageParam[]; // the whole conversation so far
  doneToolCalls: Record<string, string>; // tool call id -> result we already produced
};

function save(cp: Checkpoint): void {
  // TODO 1: write `cp` to the CHECKPOINT file as JSON text.
  //   Use: fs.writeFileSync(CHECKPOINT, JSON.stringify(cp, null, 2))
  //   Done when: after the first run, 01-agent-architecture/checkpoint.json exists.
  fs.writeFileSync(CHECKPOINT, JSON.stringify(cp, null, 2));
}

function load(): Checkpoint | null {
  // TODO 2: return the saved checkpoint, or null if there is none yet.
  //   Use: fs.existsSync(CHECKPOINT), then JSON.parse(fs.readFileSync(CHECKPOINT, 'utf8')) as Checkpoint
  //   Done when: the 2nd run prints "Starting with N messages" with N > 1.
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
      properties: { to: { type: 'string' }, body: { type: 'string' } },
      required: ['to', 'body'],
    },
  },
];

function sendEmail(to: string, body: string): string {
  console.log(`>>> EMAIL SENT to ${to}: ${body}`);
  return 'sent';
}

async function main() {
  const cp: Checkpoint = load() ?? {
    messages: [{ role: 'user', content: 'Email ana@example.com that her refund was approved, then confirm to me.' }],
    doneToolCalls: {},
  };
  console.log(`Starting with ${cp.messages.length} messages`);

  for (let turn = 0; turn < 5; turn++) {
    const res = await client.messages.create({ model: MODELS.cheap, max_tokens: 1024, tools, messages: cp.messages });
    cp.messages.push({ role: 'assistant', content: res.content });

    if (res.stop_reason !== 'tool_use') {
      console.log('DONE:', res.content.map((b) => (b.type === 'text' ? b.text : '')).join(''));
      return;
    }

    const results: Anthropic.ToolResultBlockParam[] = [];
    for (const block of res.content) {
      if (block.type !== 'tool_use') continue;
      // TODO 3 (idempotency): never run the same tool call twice.
      //   Each tool call has a unique id: block.id. Use it as the key in cp.doneToolCalls.
      //   If cp.doneToolCalls[block.id] already exists -> reuse that text as `output` and do NOT call sendEmail.
      //   Otherwise -> call sendEmail(...) and save its result in cp.doneToolCalls[block.id].
      //   Done when: running the script twice prints ">>> EMAIL SENT" only once.
      //   Think (comment): this local map is only saved with the checkpoint (after the whole round). What if the process
      //   dies AFTER sendEmail ran but BEFORE save(cp)? On resume the model asks again, with a NEW tool_use id, and the
      //   email goes out twice. What would protect you in real life? (hint: a stable idempotency key that the EMAIL
      //   SERVICE itself checks, e.g. a business key like "refund-approved:ana@example.com:order-123", or the tool_use
      //   id persisted BEFORE running the tool and sent to the service.)

      let blockId = block.id;
      let output;
      if (cp.doneToolCalls[blockId]) {
        output = cp.doneToolCalls[blockId];
      } else {
        const input = block.input as { to: string; body: string };
        output = sendEmail(input.to, input.body);
      }
      results.push({ type: 'tool_result', tool_use_id: blockId, content: output });
      cp.doneToolCalls[blockId] = output;
    }
    cp.messages.push({ role: 'user', content: results });


    // TODO 4: the checkpoint is saved here (already wired). Answer in a comment:
    //   why would saving right after the assistant message (before the tool results) be a bug?
    // saving before the tool_result leaves a tool_use with no matching tool_result (API rejects this)
    //   (hint: the API rejects a tool_use that has no matching tool_result.)
    save(cp);

    if (turn === 0 && !process.env.NO_CRASH) {
      console.log('!!! simulated crash. Run the script again (or set NO_CRASH=1 to skip).');
      process.exit(1);
    }
  }
}

main();
