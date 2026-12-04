// LAB 03·4 · Debuggable logs for a customer with zero data retention.   (~20 min, offline)
//
// ═══ 1. THE BIG PICTURE ═══════════════════════════════════════════════════════════════════════════════════════════
// - A hospital is your customer. Their contract says: you must NEVER store what their staff typed or what Claude answered.
//   That is called zero data retention (ZDR).
// - Your ops team still has to debug incidents ("it was slow", "it called the wrong tool").
// - Today your logger dumps the whole request, so it stores patient names and IDs. That breaks the contract.
// - The fix: log METADATA (numbers, names, ids, a fingerprint) and leave the text out, unless someone deliberately turns
//   "content capture" on (allowed for customers without ZDR).
// - The question this lab answers: what can you keep so ops can debug, without keeping anything the customer typed?
//
// ═══ 2. WORDS USED IN THIS LAB ════════════════════════════════════════════════════════════════════════════════════
// - ZDR (zero data retention): the customer's prompts and replies must not be stored.
// - metadata        : data ABOUT the call (ids, sizes, timings, tool names), not the content of it.
// - content         : the text itself: system prompt, user messages, reply, tool arguments.
// - hash (sha256)   : a one-way fingerprint of text. Same text -> always the same hash; you cannot read the text back
//                     from the hash. Here we keep the first 16 hex characters (`sha16` below does it for you).
// - captureContent  : a flag. false (the default) = metadata only. true = also store the content, for debugging when allowed.
// - PII             : personally identifiable information (names, ID numbers like the SSN in this lab's data).
// - tool call       : the model asked your code to run a tool, e.g. `book_slot`, with arguments (the patient's name and SSN).
//                     The tool NAME is safe to log; the ARGUMENTS contain private data.
//
// ═══ 3. THE DATA ══════════════════════════════════════════════════════════════════════════════════════════════════
// - `event` below is ONE raw request/response from the hospital: ids, system prompt, the user message
//   "Patient Maria Silva, SSN 123-45-6789, needs a cardiology slot.", the reply, one tool call, token usage, latency.
// - Everything private in it is on the `secrets` list further down; the checks fail if any of those strings leaks.
// - ASSUMPTION: this lab only builds the log OBJECT in memory (the `toLog` function). A real system also has to make sure
//   nothing else writes the raw text (error handlers, a debug print, a third-party logging library, a crash dump).
//
// ═══ 4. WORKED EXAMPLE (small) ════════════════════════════════════════════════════════════════════════════════════
// Raw event (shortened):  tenant 'clinic-a', message 'Pat Lee needs a slot', reply 'Booked.', tool book_slot({patient:'Pat Lee'})
// Safe log:  { tenant: 'clinic-a', toolNames: ['book_slot'], promptChars: <a number>, replyChars: 7, promptHash: <16 hex chars>, ... }
//   - we know how long the prompt was and which tool ran, but not who the patient was.
//   - two requests with the identical prompt get the identical hash, so repeats can be spotted without the text.
// With captureContent = true the same object ALSO contains system, messages, reply and toolCalls.
//
// ═══ 5. YOUR TODO (one function) ══════════════════════════════════════════════════════════════════════════════════
//   TODO  toLog(event, captureContent = false)
//     input : one RawEvent (text and all)        output : a plain object that is safe to store
//     WHY   : every incident investigation starts from log lines; this decides what those lines may contain.
//     Always keep : requestId, tenant, model, usage, latencyMs, toolNames, promptChars, replyChars, promptHash.
//     Add ONLY if captureContent is true : system, messages, reply, toolCalls.
//
// ═══ 6. DONE WHEN ═════════════════════════════════════════════════════════════════════════════════════════════════
// - All 7 checks print PASS.
// - Printing JSON.stringify(toLog(event)) shows no patient name, no SSN, no reply text; it does show 'req_123',
//   'book_slot', usage 410/25, latency 1340. Correct values: promptChars 103, replyChars 44.
//
// ═══ 7. STUCK? ═══════════════════════════════════════════════════════════════════════════════════════════════════
// Open 03-observability/README.md → topic 6 "Privacy and ZDR".
// Hint ladder: 1) first compute promptText (formula is in the TODO). 2) build the `base` object from the always-kept fields.
//              3) return `captureContent ? { ...base, system, messages, reply, toolCalls } : base`.
// Run: node 03-observability/labs/04-privacy-redactor.ts
import crypto from 'node:crypto';
import { check, finish } from '../../lib/sim.ts';

type RawEvent = {
  requestId: string;
  tenant: string;
  model: string;
  system: string;
  messages: { role: 'user' | 'assistant'; content: string }[];
  reply: string;
  toolCalls: { name: string; args: Record<string, string> }[];
  usage: { input: number; output: number };
  latencyMs: number;
};

const event: RawEvent = {
  requestId: 'req_123',
  tenant: 'st-mary-hospital',
  model: 'claude-sonnet-5-5',
  system: 'You are a clinical scheduling assistant.',
  messages: [{ role: 'user', content: 'Patient Maria Silva, SSN 123-45-6789, needs a cardiology slot.' }],
  reply: 'Booked Maria Silva with Dr. Costa on Friday.',
  toolCalls: [{ name: 'book_slot', args: { patient: 'Maria Silva', ssn: '123-45-6789' } }],
  usage: { input: 410, output: 25 },
  latencyMs: 1340,
};

function sha16(text: string): string {
  return crypto.createHash('sha256').update(text).digest('hex').slice(0, 16);
}

function toLog(e: RawEvent, captureContent = false): Record<string, unknown> {
  // TODO: build and return the log object described in section 5 above.
  //   WHY: one function is the single gate through which every log line must pass, so privacy is enforced in one place.
  //   promptText = e.system + '\n' + e.messages.map((m) => m.content).join('\n')   (the whole prompt as one string)
  //   promptChars = promptText.length,  replyChars = e.reply.length,  toolNames = e.toolCalls.map((t) => t.name)
  //   promptHash = sha16(promptText)    (sha16 is defined above; it is what lets you spot repeats without storing text)
  //   Start from the always-kept fields; if (captureContent) add system, messages, reply, toolCalls.
  //   Careful: `usage` is only numbers (safe). `toolCalls` has args with private data, so only the names go in the safe log.
  const promptText = e.system + '\n' + e.messages.map((m) => m.content).join('\n');
  const base = {
    requestId: e.requestId, tenant: e.tenant, model: e.model, usage: e.usage, latencyMs: e.latencyMs,
    toolNames: e.toolCalls.map((t) => t.name), promptChars: promptText.length, replyChars: e.reply.length,
    promptHash: sha16(promptText),
  };
  return captureContent ? { ...base, system: e.system, messages: e.messages, reply: e.reply, toolCalls: e.toolCalls } : base;
}

const safe = JSON.stringify(toLog(event));
const secrets = ['Maria', 'Silva', '123-45-6789', 'cardiology', 'Dr. Costa', 'clinical scheduling'];

check('keeps request id, tenant, model', safe.includes('req_123') && safe.includes('st-mary-hospital') && safe.includes('claude-sonnet-5-5'));
check('keeps token usage and latency', safe.includes('410') && safe.includes('25') && safe.includes('1340'));
check('keeps tool NAMES', safe.includes('book_slot'));
check('has a 16-char promptHash', /"promptHash":"[0-9a-f]{16}"/.test(safe));
check('contains NONE of the customer content', secrets.every((s) => !safe.includes(s)), `(leaked: ${secrets.filter((s) => safe.includes(s)).join(', ') || 'nothing'})`);
const hashA = (toLog(event) as { promptHash?: string }).promptHash;
const hashB = (toLog({ ...event, messages: [{ role: 'user', content: 'different text' }] }) as { promptHash?: string }).promptHash;
check('same prompt -> same hash; different prompt -> different hash', hashA !== undefined && hashA === (toLog(event) as { promptHash?: string }).promptHash && hashA !== hashB);
check('captureContent=true includes the reply (debug mode for non-ZDR tenants)', JSON.stringify(toLog(event, true)).includes('Booked Maria Silva'));
finish();

// ═══ REFLECTION (fill in as bullets; a model answer is in labs/ANSWERS.md) ═══
// 1. A hash of a short, guessable prompt can sometimes be reversed by guessing. When is a plain hash NOT safe enough?
// A:When the input space is small or guessable (a menu choice, an ID number). An attacker hashes every guess and compares. Use a keyed hash (hmac with a secret), or no hash at all

// 2. What should the default for captureContent be, and who should be able to turn it on for one tenant?
// A: OFF. Turn it on per tenant, explicitly, with a named owner and an expiry date

// 3. You still need to debug "the model gave a weird answer" for this tenant. What can you do without content?
//    (Hint: token counts, stop_reason, tool names, latency, prompt version id, replay with synthetic data.)
// A: Use token counts, stop_reason, tool names, latency, the prompt version id, and reproduce the problem with made-up data instead of real text.
