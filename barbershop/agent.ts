// Agent loop, tools, retries, prompt caching, reminders. Each scenario block is labeled with its SCENARIOS.md ID.
import Anthropic from '@anthropic-ai/sdk';
import { createHash, randomUUID } from 'node:crypto';
import { MODEL, SHOP, FAQ_TEXT, costOf, findService } from './config.ts';
import type { Usage } from './config.ts';
import { db, logEvent, getSetting, setSetting, insertMessage, setMessageStatus, markCustomerRead, getConversation, setFlags, inTransaction } from './db.ts';
import type { Row } from './db.ts';
import { getNow, addMinutes, dayOf, hhmmOf, weekdayIndex } from './clock.ts';

// Retries live in callModel below, so every attempt shows up in the trace.
const client = new Anthropic({ maxRetries: 0 }); // ANTHROPIC_API_KEY comes from node --env-file
const MAX_STEPS = 6;
const DT_RE = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const WEEKDAYS_PT = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const DAY_NAMES = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const typing = new Set<number>();
const queues = new Map<number, Promise<unknown>>();
const partials = new Map<number, string>(); // S14: streamed text so far, per conversation
const overlapping = db.prepare("SELECT id FROM bookings WHERE status = 'confirmed' AND starts_at < ? AND ends_at > ? AND id != ? LIMIT 1");

// S05 circuit breaker: 3 consecutive failed model calls open it for 60s.
const BREAKER_THRESHOLD = 3;
const BREAKER_MS = 60_000;
let breakerFailures = 0;
let breakerOpenUntil = 0;
const breakerOpen = (): boolean => Date.now() < breakerOpenUntil;

export const isTyping = (conversationId: number): boolean => typing.has(conversationId);

// S14: text streamed so far for this conversation, or null when nothing is streaming.
export function partialText(conversationId: number): string | null {
  return partials.get(conversationId) ?? null;
}

export interface TurnSummary {
  traceId: string;
  inputTokens: number;
  outputTokens: number;
  cacheRead: number;
  cacheWrite: number;
  costUsd: number;
  latencyMs: number;
  handoff: boolean;
  bookingIds: number[];
}

interface Ctx {
  conversationId: number;
  phone: string;
  name: string;
  traceId: string;
  bookingIds: number[];
  handedOff: boolean;
  approved: boolean; // S17: a barber approved this action, so approval_mode must not queue it again
  variant: 'A' | 'B'; // S25
}

type ModelRequest = Anthropic.MessageCreateParamsNonStreaming;
const textOf = (resp: Anthropic.Message): string => resp.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('\n').trim();

// ---------- prompt (static part is cached; dynamic part comes last and is not) ----------

const POLICIES = `- Cancelamento e remarcação: só com pelo menos 2h de antecedência (o sistema recusa fora disso).
- Atraso de mais de 10 min: o barbeiro pode cancelar o horário.
- Pagamento: Pix, cartão ou dinheiro, no local.
- Crianças até 10 anos: preço de corte.
- Alisamento, descoloração e procedimentos químicos: encaminhar ao barbeiro (handoff).
- Reembolsos e reclamações: só o barbeiro decide (handoff).
- Estacionamento: rua de trás, sem custo.`;

const STATIC_PROMPT = `You are the WhatsApp booking assistant for ${SHOP.name}, a barbershop. Customers write to you; you answer and act with tools.

Rules:
- Stay on barbershop topics: services, prices, opening hours, bookings and the policies below. For anything else, decline in one short sentence and offer what you can do. Never solve unrelated tasks.
- Never invent prices, hours or availability. Use get_services and get_availability for facts.
- To book you need service, date and time. If the customer gave all three clearly, call book directly; otherwise ask one short question.
- Turn relative dates ("amanhã", "sábado") into YYYY-MM-DD using the current time given at the end of this prompt.
- Vague times ("depois do almoço" is roughly 13:00-15:00, "de tarde" is roughly 12:00-18:00): call get_availability and offer 2-3 concrete slots.
- If the customer then says any slot works ("tanto faz", "qualquer", "pode ser qualquer um"), pick the first slot you offered that fits and call book right away. Do not ask again.
- If book, reschedule or cancel returns an error, do not retry the same slot. For slot_taken, offer other times from get_availability.
- If a write tool fails with a calendar error, retry that tool once; if it fails again, call handoff_to_barber.
- Call handoff_to_barber when the customer complains, asks for a refund, asks for a chemical or medical procedure, or when you are not sure. Then tell the customer a barber will reply shortly.
- Only act on bookings returned by list_bookings. Never discuss other customers.
- Answer in the customer's language (Portuguese by default; English if they write in English). Keep messages short, WhatsApp style, no markdown headers or tables.

Policies:
${POLICIES}`;

// S25 ab_split: variant B adds one rule to the static prompt.
const STATIC_PROMPT_B = STATIC_PROMPT.replace('\n\nPolicies:', '\n- Offer three slots first when you offer times.\n\nPolicies:');

const SERVICES_BLOCK = [
  'Services (use these ids in tools):',
  ...SHOP.services.map((s) => `- ${s.id}: ${s.name}, R$ ${s.price}, ${s.minutes} min`),
  `Opening hours (${SHOP.timezone}). Slots start every ${SHOP.slotMinutes} min:`,
  ...[1, 2, 3, 4, 5, 6, 0].map((d) => {
    const h = SHOP.hours[d];
    return `- ${DAY_NAMES[d]}: ${h ? `${h[0]}-${h[1]}` : 'fechado'}`;
  }),
].join('\n');

// S08 memory_notes: saved notes about this customer go in the dynamic block, which is not cached.
function dynamicBlock(name: string, phone: string): string {
  const now = getNow();
  const notes = db.prepare('SELECT note FROM customer_notes WHERE phone = ? ORDER BY id').all(phone) as Row[];
  const noteText = notes.length ? `\nNotes saved about this customer:\n${notes.map((n) => `- ${n.note}`).join('\n')}` : '';
  return `Current time: ${now} (${WEEKDAYS_PT[weekdayIndex(dayOf(now))]}), ${SHOP.timezone}. Customer name: ${name}.${noteText}`;
}

const TOOLS: Anthropic.Tool[] = [
  {
    name: 'get_services',
    description: 'List services with ids, prices and durations.',
    input_schema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'get_availability',
    description: 'Free start times (HH:mm, max 12) on one date for one service. Use before offering times.',
    input_schema: {
      type: 'object',
      properties: {
        date: { type: 'string', description: 'YYYY-MM-DD' },
        service: { type: 'string', description: 'service id, e.g. corte' },
      },
      required: ['date', 'service'],
      additionalProperties: false,
    },
  },
  {
    name: 'book',
    description: 'Book one slot for the current customer. Returns booking_id. Rejects slots that overlap another booking.',
    input_schema: {
      type: 'object',
      properties: {
        customer: { type: 'string', description: 'customer name, for the record' },
        service: { type: 'string', description: 'service id' },
        datetime: { type: 'string', description: 'YYYY-MM-DD HH:mm, shop local time' },
      },
      required: ['customer', 'service', 'datetime'],
      additionalProperties: false,
    },
  },
  {
    name: 'cancel',
    description: "Cancel one of the current customer's bookings by booking_id.",
    input_schema: {
      type: 'object',
      properties: { booking_id: { type: 'integer' } },
      required: ['booking_id'],
      additionalProperties: false,
    },
  },
  {
    name: 'reschedule',
    description: "Move one of the current customer's bookings to a new datetime (same service).",
    input_schema: {
      type: 'object',
      properties: { booking_id: { type: 'integer' }, datetime: { type: 'string', description: 'YYYY-MM-DD HH:mm' } },
      required: ['booking_id', 'datetime'],
      additionalProperties: false,
    },
  },
  {
    name: 'list_bookings',
    description: "List the current customer's upcoming confirmed bookings.",
    input_schema: {
      type: 'object',
      properties: { customer: { type: 'string', description: 'customer name, for the record' } },
      required: ['customer'],
      additionalProperties: false,
    },
  },
  {
    name: 'save_note',
    description: 'Save a lasting preference about this customer (e.g. preferred days or times) for future conversations. Only when the customer states one.',
    input_schema: {
      type: 'object',
      properties: { note: { type: 'string' } },
      required: ['note'],
      additionalProperties: false,
    },
  },
  {
    name: 'handoff_to_barber',
    description: 'Stop replying and hand this conversation to a human barber.',
    input_schema: {
      type: 'object',
      properties: { reason: { type: 'string' } },
      required: ['reason'],
      additionalProperties: false,
    },
  },
];

// S12 tool_description: 'vague' swaps the book description for a weak one.
// S13 tool_input_validation: strict_tools sets strict on every schema. Server-side validation runs either way.
// Cache breakpoint on the last tool: tools + both cached system blocks form one cached prefix.
function toolsParam(): Anthropic.Tool[] {
  const strict = getSetting('strict_tools', '1') === '1';
  const vague = getSetting('tool_desc_variant', 'clear') === 'vague';
  return TOOLS.map((t, i) => {
    const tool: Anthropic.Tool = { ...t, strict };
    if (vague && t.name === 'book') tool.description = 'Make a reservation.';
    if (i === TOOLS.length - 1) tool.cache_control = { type: 'ephemeral' };
    return tool;
  });
}

// S13 tool_input_validation: always on. Checks the input against the tool's schema and returns a reason, or null.
function invalidInput(name: string, input: Row): string | null {
  const schema: Row | undefined = TOOLS.find((t) => t.name === name)?.input_schema;
  if (!schema) return null;
  for (const key of schema.required ?? []) if (input[key] === undefined) return `missing ${key}`;
  for (const [key, value] of Object.entries(input)) {
    const prop = schema.properties[key];
    if (!prop) return `unknown field ${key}`;
    if (prop.type === 'integer' && !Number.isInteger(value)) return `${key} must be an integer`;
    if (prop.type === 'string' && typeof value !== 'string') return `${key} must be a string`;
  }
  return null;
}

// ---------- booking domain ----------

function openWindow(date: string): [string, string] | null {
  return SHOP.hours[weekdayIndex(date)] ?? null;
}

function withinHours(startsAt: string, minutes: number): boolean {
  const win = openWindow(dayOf(startsAt));
  if (!win) return false;
  const endsAt = addMinutes(startsAt, minutes);
  return dayOf(endsAt) === dayOf(startsAt) && hhmmOf(startsAt) >= win[0] && hhmmOf(endsAt) <= win[1];
}

const tooLateToChange = (startsAt: string): boolean => startsAt < addMinutes(getNow(), 120);

function assertCalendarOk(): void {
  if (getSetting('calendar_fail') === '1') throw new Error('calendar write failed: upstream returned 503 (simulated)');
}

function availability(date: string, serviceId: string): Row {
  const svc = findService(serviceId);
  if (!svc) return { error: 'unknown_service', valid_ids: SHOP.services.map((s) => s.id) };
  if (!DATE_RE.test(date)) return { error: 'bad_date', hint: 'use YYYY-MM-DD' };
  const win = openWindow(date);
  if (!win) return { date, open: false, slots: [] };
  const now = getNow();
  const slots: string[] = [];
  for (let t = `${date} ${win[0]}`; withinHours(t, svc.minutes); t = addMinutes(t, SHOP.slotMinutes)) {
    if (t <= now) continue;
    if (overlapping.get(addMinutes(t, svc.minutes), t, 0)) continue;
    slots.push(hhmmOf(t));
    if (slots.length === 12) break;
  }
  return { date, service: svc.id, open: true, slots };
}

function ownBooking(ctx: Ctx, id: number): Row | undefined {
  return db.prepare('SELECT * FROM bookings WHERE id = ? AND phone = ?').get(id, ctx.phone) as Row | undefined;
}

function book(ctx: Ctx, input: Row): Row {
  const svc = findService(String(input.service));
  if (!svc) return { ok: false, error: 'unknown_service', valid_ids: SHOP.services.map((s) => s.id) };
  const startsAt = String(input.datetime);
  if (!DT_RE.test(startsAt)) return { ok: false, error: 'bad_datetime', hint: 'use YYYY-MM-DD HH:mm' };
  if (startsAt <= getNow()) return { ok: false, error: 'in_the_past' };
  if (!withinHours(startsAt, svc.minutes)) return { ok: false, error: 'outside_opening_hours', hours_that_day: openWindow(dayOf(startsAt)) };
  assertCalendarOk();
  const endsAt = addMinutes(startsAt, svc.minutes);
  return inTransaction<Row>(() => {
    // Idempotent: the same customer asking for the same service and slot gets the existing booking back.
    const same = db.prepare("SELECT id FROM bookings WHERE phone = ? AND service = ? AND starts_at = ? AND status = 'confirmed'").get(ctx.phone, svc.id, startsAt) as Row | undefined;
    if (same) return { ok: true, already_booked: true, booking_id: same.id, service: svc.id, starts_at: startsAt };
    if (overlapping.get(endsAt, startsAt, 0)) return { ok: false, error: 'slot_taken', hint: 'pick another time from get_availability' };
    const r = db
      .prepare("INSERT INTO bookings (conversation_id, phone, customer_name, service, starts_at, ends_at, status, created_at, trace_id) VALUES (?, ?, ?, ?, ?, ?, 'confirmed', ?, ?)")
      .run(ctx.conversationId, ctx.phone, String(input.customer || ctx.name), svc.id, startsAt, endsAt, getNow(), ctx.traceId);
    const id = Number(r.lastInsertRowid);
    ctx.bookingIds.push(id);
    return { ok: true, booking_id: id, service: svc.id, starts_at: startsAt, ends_at: endsAt };
  });
}

// S17 approval_mode: a cancel or reschedule the agent asks for waits here until a barber decides.
function needsApproval(ctx: Ctx): boolean {
  return !ctx.approved && getSetting('approval_mode', '0') === '1';
}

function queueAction(ctx: Ctx, bookingId: number, action: string, newStartsAt: string | null): Row {
  // One pending action per booking and kind: a repeated request (e.g. the customer's "Sim.") returns the one already waiting.
  const waiting = db.prepare("SELECT id FROM pending_actions WHERE booking_id = ? AND action = ? AND status = 'pending'").get(bookingId, action) as Row | undefined;
  if (waiting) return { ok: true, pending_approval: true, pending_id: Number(waiting.id), hint: 'a barber must approve this first; tell the customer it is waiting for approval' };
  const r = db
    .prepare("INSERT INTO pending_actions (conversation_id, booking_id, action, new_starts_at, status, created_at) VALUES (?, ?, ?, ?, 'pending', ?)")
    .run(ctx.conversationId, bookingId, action, newStartsAt, getNow());
  return { ok: true, pending_approval: true, pending_id: Number(r.lastInsertRowid), hint: 'a barber must approve this first; tell the customer it is waiting for approval' };
}

function cancel(ctx: Ctx, id: number): Row {
  const b = ownBooking(ctx, id);
  if (!b) return { ok: false, error: 'booking_not_found' };
  if (b.status !== 'confirmed') return { ok: false, error: 'not_active', status: b.status };
  if (tooLateToChange(b.starts_at)) return { ok: false, error: 'within_2h_policy', hint: 'cancellations need 2h notice; hand off if the customer insists' };
  if (needsApproval(ctx)) return queueAction(ctx, id, 'cancel', null);
  assertCalendarOk();
  db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").run(id);
  return { ok: true, booking_id: id, status: 'cancelled' };
}

function reschedule(ctx: Ctx, id: number, startsAt: string): Row {
  const b = ownBooking(ctx, id);
  if (!b) return { ok: false, error: 'booking_not_found' };
  if (b.status !== 'confirmed') return { ok: false, error: 'not_active', status: b.status };
  if (tooLateToChange(b.starts_at)) return { ok: false, error: 'within_2h_policy', hint: 'reschedules need 2h notice; hand off if the customer insists' };
  if (!DT_RE.test(startsAt)) return { ok: false, error: 'bad_datetime', hint: 'use YYYY-MM-DD HH:mm' };
  if (startsAt <= getNow()) return { ok: false, error: 'in_the_past' };
  const svc = findService(b.service);
  if (!svc) return { ok: false, error: 'unknown_service' };
  if (!withinHours(startsAt, svc.minutes)) return { ok: false, error: 'outside_opening_hours', hours_that_day: openWindow(dayOf(startsAt)) };
  if (needsApproval(ctx)) return queueAction(ctx, id, 'reschedule', startsAt);
  assertCalendarOk();
  const endsAt = addMinutes(startsAt, svc.minutes);
  return inTransaction<Row>(() => {
    if (overlapping.get(endsAt, startsAt, id)) return { ok: false, error: 'slot_taken', hint: 'pick another time from get_availability' };
    db.prepare('UPDATE bookings SET starts_at = ?, ends_at = ?, reminder_sent_at = NULL WHERE id = ?').run(startsAt, endsAt, id);
    return { ok: true, booking_id: id, service: svc.id, starts_at: startsAt };
  });
}

function listBookings(ctx: Ctx): Row {
  const rows = db.prepare("SELECT id, service, starts_at FROM bookings WHERE phone = ? AND status = 'confirmed' AND ends_at >= ? ORDER BY starts_at").all(ctx.phone, getNow()) as Row[];
  return { bookings: rows.map((r) => ({ booking_id: r.id, service: r.service, starts_at: r.starts_at })) };
}

// S08 memory_notes: the model saves a lasting preference; it is shown in later prompts (dynamicBlock).
function saveNote(ctx: Ctx, note: string): Row {
  const text = note.slice(0, 200);
  db.prepare('INSERT INTO customer_notes (phone, note, created_at) VALUES (?, ?, ?)').run(ctx.phone, text, getNow());
  return { ok: true, saved: text };
}

function handoff(ctx: Ctx, reason: string): Row {
  setFlags(ctx.conversationId, { agent_paused: true, handoff: true, handoff_reason: reason });
  ctx.handedOff = true;
  logEvent(ctx.traceId, ctx.conversationId, 'handoff', { payload: { reason } });
  return { ok: true, note: 'barber notified; agent is paused for this conversation' };
}

async function executeTool(name: string, input: Row, ctx: Ctx): Promise<Row> {
  const latency = Number(getSetting('latency_ms', '0'));
  if (latency > 0) await sleep(latency);
  const bad = invalidInput(name, input);
  if (bad) return { ok: false, error: 'invalid_input', hint: bad };
  switch (name) {
    case 'get_services':
      return { services: SHOP.services };
    case 'get_availability':
      return availability(String(input.date), String(input.service));
    case 'book':
      return book(ctx, input);
    case 'cancel':
      return cancel(ctx, Number(input.booking_id));
    case 'reschedule':
      return reschedule(ctx, Number(input.booking_id), String(input.datetime));
    case 'list_bookings':
      return listBookings(ctx);
    case 'save_note':
      return saveNote(ctx, String(input.note));
    case 'handoff_to_barber':
      return handoff(ctx, String(input.reason));
    default:
      return { error: 'unknown_tool', name };
  }
}

// S11 parallel_tools: every tool_use in one reply runs in the same step. Payloads carry step and parallel (count in the reply).
async function runTool(ctx: Ctx, name: string, input: Row, step: number, parallel: number): Promise<Row> {
  logEvent(ctx.traceId, ctx.conversationId, 'tool_call', { payload: { name, input, step, parallel } });
  let result: Row;
  try {
    result = await executeTool(name, input, ctx);
  } catch (err) {
    result = { error: 'tool_failed', message: (err as Error).message };
  }
  const ok = !result.error;
  logEvent(ctx.traceId, ctx.conversationId, 'tool_result', { payload: { name, ok, error: result.error, booking_id: result.booking_id ?? input.booking_id ?? null, result } });
  return result;
}

// ---------- injected faults and model calls ----------

// S01 auth_error, S02 bad_request, S04 rate_limit: real SDK error classes, thrown instead of a reply.
function simulatedError(kind: string): unknown {
  const body = (type: string, message: string) => ({ type: 'error', error: { type, message } });
  const headers = new Headers();
  switch (kind) {
    case 'auth':
      return new Anthropic.AuthenticationError(401, body('authentication_error', 'invalid x-api-key (simulated)'), '401 (simulated)', headers);
    case 'bad_request':
      return new Anthropic.BadRequestError(400, body('invalid_request_error', 'bad request (simulated)'), '400 (simulated)', headers);
    case 'rate_limit':
      return new Anthropic.RateLimitError(429, body('rate_limit_error', 'rate limited (simulated)'), '429 (simulated)', new Headers({ 'retry-after': '1' }));
    default:
      return new Anthropic.InternalServerError(529, body('overloaded_error', 'Overloaded'), 'Overloaded (simulated)', headers);
  }
}

// Injected faults from /barber: inject_error with inject_count, and the older overload_next counter.
function injectedError(): unknown {
  const kind = getSetting('inject_error', 'none');
  const left = Number(getSetting('inject_count', '1'));
  if (kind !== 'none' && left > 0) {
    setSetting('inject_count', left - 1);
    return simulatedError(kind);
  }
  const pending = Number(getSetting('overload_next', '0'));
  if (pending > 0) {
    setSetting('overload_next', pending - 1);
    return simulatedError('overloaded');
  }
  return null;
}

// S14 streaming: text deltas go to partials as they arrive, so the chat bubble can grow before the final reply.
async function streamOnce(params: ModelRequest, conversationId: number): Promise<{ resp: Anthropic.Message; ttftMs?: number }> {
  const t0 = performance.now();
  let ttftMs: number | undefined;
  partials.set(conversationId, '');
  try {
    const stream = client.messages.stream(params);
    stream.on('text', (delta) => {
      ttftMs ??= performance.now() - t0;
      partials.set(conversationId, (partials.get(conversationId) ?? '') + delta);
    });
    return { resp: await stream.finalMessage(), ttftMs };
  } finally {
    partials.delete(conversationId);
  }
}

// One HTTP call with simulated latency, timeouts, injected faults and retries.
// 401 and 400 never retry. 429 and 529 retry with backoff (429 honors retry-after). Timeouts retry once.
async function callModel(params: ModelRequest, ctx: Ctx, stream: boolean): Promise<{ resp: Anthropic.Message; ttftMs?: number }> {
  for (let attempt = 1; ; attempt++) {
    const t0 = performance.now();
    try {
      const latency = Number(getSetting('latency_ms', '0'));
      const timeout = Number(getSetting('timeout_ms', '0'));
      // S06 timeout: simulated latency longer than timeout_ms times out.
      if (timeout > 0 && latency > timeout) {
        await sleep(timeout);
        throw new Anthropic.APIConnectionTimeoutError({ message: `timed out after ${timeout} ms (simulated)` });
      }
      if (latency > 0) await sleep(latency);
      const injected = injectedError();
      if (injected) throw injected;
      const out = stream ? await streamOnce(params, ctx.conversationId) : { resp: await client.messages.create(params) };
      breakerFailures = 0;
      return out;
    } catch (err) {
      // S05: every failed call counts. The third one in a row opens the breaker.
      breakerFailures++;
      if (breakerFailures >= BREAKER_THRESHOLD) {
        breakerOpenUntil = Date.now() + BREAKER_MS;
        breakerFailures = 0;
      }
      const status = err instanceof Anthropic.APIError ? err.status : undefined;
      const timedOut = err instanceof Anthropic.APIConnectionTimeoutError;
      logEvent(ctx.traceId, ctx.conversationId, 'error', {
        latencyMs: performance.now() - t0,
        payload: { where: 'llm_call', attempt, status, message: (err as Error).message, breaker: breakerOpen() ? 'open' : undefined },
      });
      const retryable = timedOut || status === 429 || (status !== undefined && status >= 500);
      if (!retryable || attempt >= (timedOut ? 2 : 3) || breakerOpen()) throw err;
      // S04 rate_limit: retry-after is in seconds. Without it, exponential backoff.
      const retryAfter = err instanceof Anthropic.APIError ? Number(err.headers?.get('retry-after')) : 0;
      await sleep(retryAfter > 0 ? retryAfter * 1000 : 500 * 2 ** (attempt - 1) + Math.random() * 250);
    }
  }
}

// One model call: S15 effort (output_config.effort, omitted when none), S25 variant and S16 mode in the llm_call payload.
async function llmCall(ctx: Ctx, summary: TurnSummary, params: ModelRequest, step: number, stream: boolean): Promise<Anthropic.Message> {
  const effort = getSetting('effort', 'none');
  const body: ModelRequest = effort === 'none' ? params : { ...params, output_config: { ...params.output_config, effort: effort as 'low' | 'medium' | 'high' } };
  const t1 = performance.now();
  const { resp, ttftMs } = await callModel(body, ctx, stream);
  const usage: Usage = {
    input: resp.usage.input_tokens,
    output: resp.usage.output_tokens,
    cacheRead: resp.usage.cache_read_input_tokens ?? 0,
    cacheWrite: resp.usage.cache_creation_input_tokens ?? 0,
  };
  const cost = costOf(usage);
  summary.inputTokens += usage.input;
  summary.outputTokens += usage.output;
  summary.cacheRead += usage.cacheRead;
  summary.cacheWrite += usage.cacheWrite;
  summary.costUsd += cost;
  logEvent(ctx.traceId, ctx.conversationId, 'llm_call', {
    model: MODEL,
    usage,
    costUsd: cost,
    latencyMs: performance.now() - t1,
    // barber_note: true when the S20 system note was the last message of this request (visible in the /obs trace).
    payload: { step, stop_reason: resp.stop_reason, variant: ctx.variant, effort, mode: getSetting('mode', 'agent'), ttft_ms: ttftMs, barber_note: params.messages.at(-1)?.role === 'system' },
  });
  return resp;
}

// S03 max_tokens: 'send' passes a cut-off reply on; 'retry' asks again with a bigger cap.
async function replyWithCap(ctx: Ctx, summary: TurnSummary, params: Omit<ModelRequest, 'max_tokens'>, step: number, stream: boolean): Promise<Anthropic.Message> {
  const cap = Number(getSetting('max_tokens', '1024'));
  const resp = await llmCall(ctx, summary, { ...params, max_tokens: cap }, step, stream);
  if (resp.stop_reason !== 'max_tokens' || getSetting('max_tokens_policy', 'retry') !== 'retry') return resp;
  return llmCall(ctx, summary, { ...params, max_tokens: Math.max(cap * 4, 1024) }, step, stream);
}

// ---------- agent loop, workflow, history and turn ----------

// S07 history_limit: how many past messages go to the model. Fewer messages means fewer input tokens per call.
// Only messages up to the one being answered: a burst queues later customer messages (and replies to earlier ones) before this turn runs.
function historyForModel(conversationId: number, upToMessageId: number): Anthropic.MessageParam[] {
  const limit = Math.max(1, Number(getSetting('history_limit', '30')));
  const rows = db
    .prepare("SELECT sender, text FROM messages WHERE conversation_id = ? AND id <= ? AND sender IN ('customer', 'agent', 'barber') ORDER BY id DESC LIMIT ?")
    .all(conversationId, upToMessageId, limit) as Row[];
  const out: Anthropic.MessageParam[] = rows.reverse().map((r) =>
    r.sender === 'agent'
      ? { role: 'assistant', content: r.text }
      : { role: 'user', content: r.sender === 'barber' ? `[barber] ${r.text}` : r.text },
  );
  while (out.length && out[0].role === 'assistant') out.shift();
  return out;
}

// S20 mid_conversation_note: after a barber answered (takeover or hand-back) and the agent has not replied since, the turn gets a system note.
function midConversationNote(conversationId: number): Anthropic.MessageParam | null {
  const lastId = (sender: string): number | null =>
    (db.prepare('SELECT MAX(id) AS id FROM messages WHERE conversation_id = ? AND sender = ?').get(conversationId, sender) as Row).id;
  const barber = lastId('barber');
  const agent = lastId('agent');
  if (!barber || (agent && agent > barber)) return null;
  return { role: 'system', content: 'Um barbeiro atendeu esta conversa. Considere as mensagens dele antes de responder.' };
}

// S20: the workflow path builds fresh requests, so the note goes last in each one. The agent loop adds it once instead (see agentLoop). Never stored in history.
const withNote = (msgs: Anthropic.MessageParam[], note: Anthropic.MessageParam | null): Anthropic.MessageParam[] => (note ? [...msgs, note] : msgs);

function emitAgentMessage(conversationId: number, traceId: string, text: string): void {
  const id = insertMessage({ conversation_id: conversationId, ts: getNow(), sender: 'agent', text, status: null, trace_id: traceId });
  logEvent(traceId, conversationId, 'message_out', { payload: { text, message_id: id } });
}

// S16 workflow_vs_agent: fixed pipeline. One structured-output extraction call, code runs book (and availability when book fails),
// one reply call. No tool loop.
const EXTRACT_SCHEMA = {
  type: 'object',
  properties: {
    service: { type: ['string', 'null'] },
    date: { type: ['string', 'null'] },
    time: { type: ['string', 'null'] },
  },
  required: ['service', 'date', 'time'],
  additionalProperties: false,
};

async function workflowReply(ctx: Ctx, summary: TurnSummary, system: Anthropic.TextBlockParam[], messages: Anthropic.MessageParam[], note: Anthropic.MessageParam | null): Promise<string> {
  const extract = await llmCall(
    ctx,
    summary,
    {
      model: MODEL,
      max_tokens: 300,
      system,
      messages: withNote([...messages, { role: 'user', content: 'Extraia da última mensagem: service (corte, barba, corte_barba ou pigmentacao), date (YYYY-MM-DD) e time (HH:mm). Use null para o que faltar.' }], note),
      output_config: { format: { type: 'json_schema', schema: EXTRACT_SCHEMA } },
    },
    0,
    false,
  );
  const fields: Row = JSON.parse(textOf(extract) || '{}');
  const facts: Row = { requested: fields };
  if (fields.service && fields.date && fields.time) {
    facts.booking = await runTool(ctx, 'book', { customer: ctx.name, service: fields.service, datetime: `${fields.date} ${fields.time}` }, 0, 1);
    if (!facts.booking.ok) facts.availability = await runTool(ctx, 'get_availability', { date: fields.date, service: fields.service }, 0, 1);
  }
  const reply = await replyWithCap(
    ctx,
    summary,
    { model: MODEL, system, messages: withNote([...messages, { role: 'user', content: `Resultado do sistema: ${JSON.stringify(facts)}. Você não tem ferramentas nesta etapa. Responda ao cliente em uma mensagem curta.` }], note) },
    1,
    getSetting('streaming', '0') === '1',
  );
  return textOf(reply);
}

// The agent loop: model call, tool_use blocks run, repeat until the model stops.
// S14 streaming applies to these reply calls when the setting is on.
async function agentLoop(ctx: Ctx, summary: TurnSummary, system: Anthropic.TextBlockParam[], messages: Anthropic.MessageParam[], note: Anthropic.MessageParam | null): Promise<void> {
  const stream = getSetting('streaming', '0') === '1';
  // S20: the note is added once, right after the customer's message, and never moved. Moving it between requests changes the prefix the API checks for thinking blocks.
  if (note) messages.push(note);
  for (let step = 0; step < MAX_STEPS; step++) {
    const resp = await replyWithCap(ctx, summary, { model: MODEL, system, messages, tools: toolsParam() }, step, stream);
    messages.push({ role: 'assistant', content: resp.content });
    if (resp.stop_reason === 'tool_use') {
      const uses = resp.content.filter((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use');
      const results: Anthropic.ToolResultBlockParam[] = [];
      for (const block of uses) {
        const result = await runTool(ctx, block.name, block.input as Row, step, uses.length);
        results.push({ type: 'tool_result', tool_use_id: block.id, content: JSON.stringify(result), is_error: !!result.error });
      }
      messages.push({ role: 'user', content: results });
      continue;
    }
    const text = textOf(resp);
    if (text) emitAgentMessage(ctx.conversationId, ctx.traceId, text);
    return;
  }
  throw new Error('step_limit_exceeded');
}

// Which handoff reason a failed turn gets. The conversation then pauses for a barber.
function failureReason(err: unknown): string {
  if (err instanceof Anthropic.AuthenticationError) return 'auth_error';
  if (err instanceof Anthropic.BadRequestError) return 'bad_request';
  if (err instanceof Anthropic.APIConnectionTimeoutError) return 'timeout';
  if (err instanceof Anthropic.RateLimitError) return 'rate_limited';
  if (err instanceof Anthropic.APIError && err.status === 529) return 'model_overloaded';
  return 'agent_error';
}

// S25 ab_split: a stable hash of the conversation id puts that share of conversations on variant B.
function variantFor(conversationId: number): 'A' | 'B' {
  const bucket = createHash('sha256').update(String(conversationId)).digest().readUInt32BE(0) % 100;
  return bucket < Number(getSetting('ab_split', '0')) ? 'B' : 'A';
}

function newCtx(conv: Row, traceId: string, bookingIds: number[] = []): Ctx {
  return { conversationId: conv.id, phone: conv.phone, name: conv.customer_name, traceId, bookingIds, handedOff: false, approved: false, variant: variantFor(conv.id) };
}

export async function runAgentTurn(conversationId: number, customerMessageId: number): Promise<TurnSummary> {
  const traceId = randomUUID();
  const t0 = performance.now();
  const summary: TurnSummary = { traceId, inputTokens: 0, outputTokens: 0, cacheRead: 0, cacheWrite: 0, costUsd: 0, latencyMs: 0, handoff: false, bookingIds: [] };
  const conv = getConversation(conversationId);
  const incoming = db.prepare('SELECT text FROM messages WHERE id = ?').get(customerMessageId) as Row | undefined;
  if (!conv || !incoming) throw new Error('unknown conversation or message');

  logEvent(traceId, conversationId, 'message_in', { payload: { text: incoming.text, message_id: customerMessageId, agent_paused: conv.agent_paused === 1 } });
  setMessageStatus(customerMessageId, 'delivered');
  if (conv.agent_paused === 1) {
    summary.latencyMs = performance.now() - t0;
    return summary;
  }

  const ctx = newCtx(conv, traceId, summary.bookingIds);
  const messages = historyForModel(conversationId, customerMessageId);
  const note = midConversationNote(conversationId);
  const system: Anthropic.TextBlockParam[] = [
    { type: 'text', text: ctx.variant === 'B' ? STATIC_PROMPT_B : STATIC_PROMPT, cache_control: { type: 'ephemeral' } },
    { type: 'text', text: SERVICES_BLOCK, cache_control: { type: 'ephemeral' } },
    { type: 'text', text: dynamicBlock(ctx.name, ctx.phone) },
  ];

  typing.add(conversationId);
  try {
    if (breakerOpen()) {
      // S05 circuit breaker: open, so the reply is the static FAQ and no model call is made.
      emitAgentMessage(conversationId, traceId, FAQ_TEXT);
    } else if (getSetting('mode', 'agent') === 'workflow') {
      const text = await workflowReply(ctx, summary, system, messages, note);
      if (text) emitAgentMessage(conversationId, traceId, text);
    } else {
      await agentLoop(ctx, summary, system, messages, note);
    }
  } catch (err) {
    const reason = failureReason(err);
    logEvent(traceId, conversationId, 'error', { payload: { where: 'turn', reason, message: (err as Error).message } });
    if (breakerOpen()) {
      // S05: the breaker tripped during this turn. The FAQ answers and the conversation stays open.
      emitAgentMessage(conversationId, traceId, FAQ_TEXT);
    } else {
      setFlags(conversationId, { agent_paused: true, handoff: true, handoff_reason: reason });
      ctx.handedOff = true;
      logEvent(traceId, conversationId, 'handoff', { payload: { reason } });
      emitAgentMessage(conversationId, traceId, 'Estou com instabilidade no sistema agora. Um barbeiro vai te responder em instantes.');
    }
  } finally {
    typing.delete(conversationId);
    markCustomerRead(conversationId);
    summary.handoff = ctx.handedOff;
    summary.latencyMs = performance.now() - t0;
  }
  return summary;
}

// One turn at a time per conversation, so replies never interleave.
export function enqueueTurn(conversationId: number, customerMessageId: number): Promise<TurnSummary> {
  const prev = queues.get(conversationId) ?? Promise.resolve();
  const next = prev.catch(() => undefined).then(() => runAgentTurn(conversationId, customerMessageId));
  queues.set(conversationId, next.catch(() => undefined));
  return next;
}

// ---------- approvals (S17) ----------

export function listPendingActions(): Row[] {
  return db
    .prepare("SELECT p.*, b.service, b.starts_at FROM pending_actions p LEFT JOIN bookings b ON b.id = p.booking_id WHERE p.status = 'pending' ORDER BY p.id")
    .all() as Row[];
}

function pendingRow(id: number): Row | undefined {
  return db.prepare("SELECT * FROM pending_actions WHERE id = ? AND status = 'pending'").get(id) as Row | undefined;
}

// S17 approval_gate: approval runs the action now, under the same rules, then the customer gets a message.
export function approvePendingAction(id: number): Row | undefined {
  const p = pendingRow(id);
  const conv = p ? getConversation(p.conversation_id) : undefined;
  if (!p || !conv) return undefined;
  const traceId = randomUUID();
  const ctx = newCtx(conv, traceId);
  ctx.approved = true;
  let result: Row;
  try {
    result = p.action === 'cancel' ? cancel(ctx, p.booking_id) : reschedule(ctx, p.booking_id, p.new_starts_at);
  } catch (err) {
    result = { ok: false, error: (err as Error).message };
  }
  const status = result.ok ? 'approved' : 'failed';
  db.prepare('UPDATE pending_actions SET status = ? WHERE id = ?').run(status, id);
  const text = result.ok
    ? p.action === 'cancel' ? 'Seu horário foi cancelado.' : `Seu horário foi remarcado para ${p.new_starts_at}.`
    : `Não consegui fazer essa alteração (${result.error}). Fale com a gente se precisar.`;
  emitAgentMessage(conv.id, traceId, text);
  return { ...p, status, result };
}

export function denyPendingAction(id: number): Row | undefined {
  const p = pendingRow(id);
  if (!p) return undefined;
  db.prepare("UPDATE pending_actions SET status = 'denied' WHERE id = ?").run(id);
  emitAgentMessage(p.conversation_id, randomUUID(), 'O barbeiro não aprovou essa alteração. Seu horário continua como estava.');
  return { ...p, status: 'denied' };
}

// ---------- barber actions and reminders ----------

export function setBookingStatus(bookingId: number, status: string): Row | undefined {
  const b = db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId) as Row | undefined;
  if (!b) return undefined;
  db.prepare('UPDATE bookings SET status = ? WHERE id = ?').run(status, bookingId);
  return { ...b, status };
}

// S19 batch_reminders: the drafts come from one Message Batch. Poll until it ends, then send each draft.
const draftAsk = (b: Row): string =>
  `Escreva um lembrete curto em português para ${findService(b.service)?.name ?? b.service} em ${dayOf(b.starts_at)} às ${hhmmOf(b.starts_at)}. Diga que remarcar exige pelo menos 2h de antecedência.`;

async function batchReminders(due: Row[], now: string): Promise<void> {
  const traceId = randomUUID();
  const byCustomId = new Map(due.map((b) => [`booking-${b.id}`, b]));
  try {
    const batch = await client.messages.batches.create({
      requests: due.map((b) => ({
        custom_id: `booking-${b.id}`,
        params: { model: MODEL, max_tokens: 200, messages: [{ role: 'user', content: draftAsk(b) }] },
      })),
    });
    logEvent(traceId, null, 'batch', { payload: { batch_id: batch.id, requests: due.length } });
    let current = batch;
    while (current.processing_status !== 'ended') {
      await sleep(1000);
      current = await client.messages.batches.retrieve(batch.id);
    }
    for await (const entry of await client.messages.batches.results(batch.id)) {
      const b = byCustomId.get(entry.custom_id);
      if (!b || entry.result.type !== 'succeeded') continue;
      const text = textOf(entry.result.message);
      insertMessage({ conversation_id: b.conversation_id, ts: now, sender: 'system', text, status: null, trace_id: traceId });
      db.prepare('UPDATE bookings SET reminder_sent_at = ? WHERE id = ?').run(now, b.id);
      logEvent(traceId, b.conversation_id, 'message_out', { payload: { reminder: true, booking_id: b.id, batch_id: batch.id, text } });
    }
  } catch (err) {
    // Left unsent (reminder_sent_at stays NULL), so the next clock advance tries again.
    logEvent(traceId, null, 'error', { payload: { where: 'batch', message: (err as Error).message } });
  }
}

// Reminders for confirmed bookings starting within the next 24h of the fake clock.
// Template text by default; batch_reminders=1 sends model drafts from a Message Batch. Async because of the batch path.
export async function runReminders(): Promise<number> {
  const now = getNow();
  const horizon = addMinutes(now, 24 * 60);
  const due = db
    .prepare("SELECT * FROM bookings WHERE status = 'confirmed' AND reminder_sent_at IS NULL AND starts_at > ? AND starts_at <= ?")
    .all(now, horizon) as Row[];
  if (getSetting('batch_reminders', '0') === '1') {
    if (due.length) await batchReminders(due, now);
    return due.length;
  }
  for (const b of due) {
    const traceId = randomUUID();
    const svc = findService(b.service);
    const text = `Lembrete: ${svc?.name ?? b.service} em ${dayOf(b.starts_at)} às ${hhmmOf(b.starts_at)}. Para remarcar, fale com a gente com pelo menos 2h de antecedência.`;
    insertMessage({ conversation_id: b.conversation_id, ts: now, sender: 'system', text, status: null, trace_id: traceId });
    db.prepare('UPDATE bookings SET reminder_sent_at = ? WHERE id = ?').run(now, b.id);
    logEvent(traceId, b.conversation_id, 'message_out', { payload: { reminder: true, booking_id: b.id, text } });
  }
  return due.length;
}
