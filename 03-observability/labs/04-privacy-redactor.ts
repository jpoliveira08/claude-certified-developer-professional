/**
 * LAB 03.4 - Debuggable logs for a customer with zero data retention (offline).
 * Full instructions: 04-privacy-redactor.md
 * Run: node 03-observability/labs/04-privacy-redactor.ts
 */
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

type PromptHashField = { promptHash?: string };

const event: RawEvent = {
  requestId: 'req_123',
  tenant: 'st-mary-hospital',
  model: 'claude-sonnet-5-5',
  system: 'You are a clinical scheduling assistant.',
  messages: [
    {
      role: 'user',
      content: 'Patient Maria Silva, SSN 123-45-6789, needs a cardiology slot.',
    },
  ],
  reply: 'Booked Maria Silva with Dr. Costa on Friday.',
  toolCalls: [
    {
      name: 'book_slot',
      args: { patient: 'Maria Silva', ssn: '123-45-6789' },
    },
  ],
  usage: { input: 410, output: 25 },
  latencyMs: 1340,
};

function sha16(text: string): string {
  return crypto.createHash('sha256').update(text).digest('hex').slice(0, 16);
}

function buildPromptText(rawEvent: RawEvent): string {
  const messageTexts = rawEvent.messages.map((message) => message.content);

  return rawEvent.system + '\n' + messageTexts.join('\n');
}

function toLog(rawEvent: RawEvent, captureContent = false): Record<string, unknown> {
  /**
   * TODO: build the safe log object (single privacy gate for every log line).
   * promptText = system + '\n' + message contents joined by '\n'.
   * Always keep requestId, tenant, model, usage, latencyMs, toolNames, promptChars, replyChars, promptHash = sha16(promptText).
   * Only if captureContent add system, messages, reply, toolCalls. Tool args are private: names only in the safe log.
   */
  const promptText = buildPromptText(rawEvent);
  const base = {
    requestId: rawEvent.requestId,
    tenant: rawEvent.tenant,
    model: rawEvent.model,
    usage: rawEvent.usage,
    latencyMs: rawEvent.latencyMs,
    toolNames: rawEvent.toolCalls.map((toolCall) => toolCall.name),
    promptChars: promptText.length,
    replyChars: rawEvent.reply.length,
    promptHash: sha16(promptText),
  };

  if (!captureContent) {
    return base;
  }

  return {
    ...base,
    system: rawEvent.system,
    messages: rawEvent.messages,
    reply: rawEvent.reply,
    toolCalls: rawEvent.toolCalls,
  };
}

function promptHashOf(rawEvent: RawEvent): string | undefined {
  return (toLog(rawEvent) as PromptHashField).promptHash;
}

const safe = JSON.stringify(toLog(event));
const secrets = ['Maria', 'Silva', '123-45-6789', 'cardiology', 'Dr. Costa', 'clinical scheduling'];
const leakedSecrets = secrets.filter((secret) => safe.includes(secret));

check(
  'keeps request id, tenant, model',
  safe.includes('req_123') && safe.includes('st-mary-hospital') && safe.includes('claude-sonnet-5-5'),
);
check('keeps token usage and latency', safe.includes('410') && safe.includes('25') && safe.includes('1340'));
check('keeps tool NAMES', safe.includes('book_slot'));
check('has a 16-char promptHash', /"promptHash":"[0-9a-f]{16}"/.test(safe));
check(
  'contains NONE of the customer content',
  secrets.every((secret) => !safe.includes(secret)),
  `(leaked: ${leakedSecrets.join(', ') || 'nothing'})`,
);

const hashA = promptHashOf(event);
const hashB = promptHashOf({
  ...event,
  messages: [{ role: 'user', content: 'different text' }],
});

check(
  'same prompt -> same hash; different prompt -> different hash',
  hashA !== undefined && hashA === promptHashOf(event) && hashA !== hashB,
);
check(
  'captureContent=true includes the reply (debug mode for non-ZDR tenants)',
  JSON.stringify(toLog(event, true)).includes('Booked Maria Silva'),
);
finish();

/**
 * REFLECTION (fill in as bullets; a model answer is in labs/ANSWERS.md)
 *
 * 1. A hash of a short, guessable prompt can sometimes be reversed by guessing. When is a plain hash NOT safe enough?
 */
/** A:When the input space is small or guessable (a menu choice, an ID number). An attacker hashes every guess and compares. Use a keyed hash (hmac with a secret), or no hash at all */

/**
 * 2. What should the default for captureContent be, and who should be able to turn it on for one tenant?
 */
/** A: OFF. Turn it on per tenant, explicitly, with a named owner and an expiry date */

/**
 * 3. You still need to debug "the model gave a weird answer" for this tenant. What can you do without content?
 */
/** A: Use token counts, stop_reason, tool names, latency, the prompt version id, and reproduce the problem with made-up data instead of real text. */
