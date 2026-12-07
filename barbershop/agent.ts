// Agent loop, tools, retries, prompt caching, reminders.
import Anthropic from '@anthropic-ai/sdk';
import { randomUUID } from 'node:crypto';
import { MODEL, PROMPT_VERSION, SHOP, costOf, findService } from './config.ts';
import type { Usage } from './config.ts';
import { db, logEvent, getSetting, setSetting, insertMessage, setMessageStatus, markCustomerRead, getConversation, setFlags, inTransaction } from './db.ts';
import type { Row } from './db.ts';
import { getNow, addMinutes, dayOf, hhmmOf, weekdayIndex } from './clock.ts';

const client = new Anthropic(); // ANTHROPIC_API_KEY comes from node --env-file
const MAX_STEPS = 6;
const MAX_HISTORY = 30;
const DT_RE = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const WEEKDAYS_PT = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const DAY_NAMES = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const typing = new Set<number>();
const queues = new Map<number, Promise<unknown>>();
const overlapping = db.prepare("SELECT id FROM bookings WHERE status = 'confirmed' AND starts_at < ? AND ends_at > ? AND id != ? LIMIT 1");

export const isTyping = (conversationId: number): boolean => typing.has(conversationId);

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
}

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

const SERVICES_BLOCK = [
  'Services (use these ids in tools):',
  ...SHOP.services.map((s) => `- ${s.id}: ${s.name}, R$ ${s.price}, ${s.minutes} min`),
  `Opening hours (${SHOP.timezone}). Slots start every ${SHOP.slotMinutes} min:`,
  ...[1, 2, 3, 4, 5, 6, 0].map((d) => {
    const h = SHOP.hours[d];
    return `- ${DAY_NAMES[d]}: ${h ? `${h[0]}-${h[1]}` : 'fechado'}`;
  }),
].join('\n');

function dynamicBlock(name: string): string {
  const now = getNow();
  return `Current time: ${now} (${WEEKDAYS_PT[weekdayIndex(dayOf(now))]}), ${SHOP.timezone}. Customer name: ${name}.`;
}

const TOOLS: Anthropic.Tool[] = [
  {
    name: 'get_services',
    description: 'List services with ids, prices and durations.',
    strict: true,
    input_schema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'get_availability',
    description: 'Free start times (HH:mm, max 12) on one date for one service. Use before offering times.',
    strict: true,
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
    strict: true,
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
    strict: true,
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
    strict: true,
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
    strict: true,
    input_schema: {
      type: 'object',
      properties: { customer: { type: 'string', description: 'customer name, for the record' } },
      required: ['customer'],
      additionalProperties: false,
    },
  },
  {
    name: 'handoff_to_barber',
    description: 'Stop replying and hand this conversation to a human barber.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: { reason: { type: 'string' } },
      required: ['reason'],
      additionalProperties: false,
    },
  },
];

// Cache breakpoint on the last tool: tools + both cached system blocks form one cached prefix.
function toolsParam(): Anthropic.Tool[] {
  return TOOLS.map((t, i) => (i === TOOLS.length - 1 ? { ...t, cache_control: { type: 'ephemeral' as const } } : t));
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

function cancel(ctx: Ctx, id: number): Row {
  const b = ownBooking(ctx, id);
  if (!b) return { ok: false, error: 'booking_not_found' };
  if (b.status !== 'confirmed') return { ok: false, error: 'not_active', status: b.status };
  if (tooLateToChange(b.starts_at)) return { ok: false, error: 'within_2h_policy', hint: 'cancellations need 2h notice; hand off if the customer insists' };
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

function handoff(ctx: Ctx, reason: string): Row {
  setFlags(ctx.conversationId, { agent_paused: true, handoff: true, handoff_reason: reason });
  ctx.handedOff = true;
  logEvent(ctx.traceId, ctx.conversationId, 'handoff', { payload: { reason } });
  return { ok: true, note: 'barber notified; agent is paused for this conversation' };
}

async function executeTool(name: string, input: Row, ctx: Ctx): Promise<Row> {
  const latency = Number(getSetting('latency_ms', '0'));
  if (latency > 0) await sleep(latency);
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
    case 'handoff_to_barber':
      return handoff(ctx, String(input.reason));
    default:
      return { error: 'unknown_tool', name };
  }
}

// ---------- model call with overload simulation and retry ----------

function overloadedError(): Anthropic.APIError {
  return new Anthropic.InternalServerError(529, { type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } }, 'Overloaded (simulated)', undefined);
}

async function callModel(params: Anthropic.MessageCreateParamsNonStreaming, traceId: string, conversationId: number): Promise<Anthropic.Message> {
  for (let attempt = 1; ; attempt++) {
    const t0 = performance.now();
    try {
      const latency = Number(getSetting('latency_ms', '0'));
      if (latency > 0) await sleep(latency);
      const pending = Number(getSetting('overload_next', '0'));
      if (pending > 0) {
        setSetting('overload_next', pending - 1);
        throw overloadedError();
      }
      return await client.messages.create(params);
    } catch (err) {
      const status = err instanceof Anthropic.APIError ? err.status : undefined;
      logEvent(traceId, conversationId, 'error', { latencyMs: performance.now() - t0, payload: { where: 'llm_call', attempt, status, message: (err as Error).message } });
      const retryable = status === 429 || (status !== undefined && status >= 500);
      if (!retryable || attempt >= 3) throw err;
      await sleep(500 * 2 ** (attempt - 1) + Math.random() * 250);
    }
  }
}

// ---------- conversation history and turn loop ----------

function historyForModel(conversationId: number): Anthropic.MessageParam[] {
  const rows = db
    .prepare("SELECT sender, text FROM messages WHERE conversation_id = ? AND sender IN ('customer', 'agent', 'barber') ORDER BY id DESC LIMIT ?")
    .all(conversationId, MAX_HISTORY) as Row[];
  const out: Anthropic.MessageParam[] = rows.reverse().map((r) =>
    r.sender === 'agent'
      ? { role: 'assistant', content: r.text }
      : { role: 'user', content: r.sender === 'barber' ? `[barber] ${r.text}` : r.text },
  );
  while (out.length && out[0].role === 'assistant') out.shift();
  return out;
}

function emitAgentMessage(conversationId: number, traceId: string, text: string): void {
  const id = insertMessage({ conversation_id: conversationId, ts: getNow(), sender: 'agent', text, status: null, trace_id: traceId });
  logEvent(traceId, conversationId, 'message_out', { payload: { text, message_id: id } });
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

  const ctx: Ctx = { conversationId, phone: conv.phone, name: conv.customer_name, traceId, bookingIds: summary.bookingIds, handedOff: false };
  const messages = historyForModel(conversationId);
  const system = [
    { type: 'text' as const, text: STATIC_PROMPT, cache_control: { type: 'ephemeral' as const } },
    { type: 'text' as const, text: SERVICES_BLOCK, cache_control: { type: 'ephemeral' as const } },
    { type: 'text' as const, text: dynamicBlock(ctx.name) },
  ];

  typing.add(conversationId);
  try {
    let finished = false;
    for (let step = 0; step < MAX_STEPS && !finished; step++) {
      const t1 = performance.now();
      const resp = await callModel({ model: MODEL, max_tokens: 1024, system, tools: toolsParam(), messages }, traceId, conversationId);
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
      logEvent(traceId, conversationId, 'llm_call', { model: MODEL, usage, costUsd: cost, latencyMs: performance.now() - t1, payload: { step, stop_reason: resp.stop_reason } });
      messages.push({ role: 'assistant', content: resp.content });

      if (resp.stop_reason === 'tool_use') {
        const results: Anthropic.ToolResultBlockParam[] = [];
        for (const block of resp.content) {
          if (block.type !== 'tool_use') continue;
          const input = block.input as Row;
          logEvent(traceId, conversationId, 'tool_call', { payload: { name: block.name, input } });
          let result: Row;
          try {
            result = await executeTool(block.name, input, ctx);
          } catch (err) {
            result = { error: 'tool_failed', message: (err as Error).message };
          }
          const ok = !result.error;
          logEvent(traceId, conversationId, 'tool_result', { payload: { name: block.name, ok, booking_id: result.booking_id ?? input.booking_id ?? null, result } });
          results.push({ type: 'tool_result', tool_use_id: block.id, content: JSON.stringify(result), is_error: !ok });
        }
        messages.push({ role: 'user', content: results });
        continue;
      }

      finished = true;
      const text = resp.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('\n').trim();
      if (text) emitAgentMessage(conversationId, traceId, text);
    }
    if (!finished) throw new Error('step_limit_exceeded');
  } catch (err) {
    const reason = err instanceof Anthropic.APIError && err.status === 529 ? 'model_overloaded' : 'agent_error';
    logEvent(traceId, conversationId, 'error', { payload: { where: 'turn', reason, message: (err as Error).message } });
    setFlags(conversationId, { agent_paused: true, handoff: true, handoff_reason: reason });
    ctx.handedOff = true;
    logEvent(traceId, conversationId, 'handoff', { payload: { reason } });
    emitAgentMessage(conversationId, traceId, 'Estou com instabilidade no sistema agora. Um barbeiro vai te responder em instantes.');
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

// ---------- barber actions and reminders ----------

export function setBookingStatus(bookingId: number, status: string): Row | undefined {
  const b = db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId) as Row | undefined;
  if (!b) return undefined;
  db.prepare('UPDATE bookings SET status = ? WHERE id = ?').run(status, bookingId);
  return { ...b, status };
}

// Template reminder for confirmed bookings starting within the next 24h of the fake clock.
export function runReminders(): number {
  const now = getNow();
  const horizon = addMinutes(now, 24 * 60);
  const due = db
    .prepare("SELECT * FROM bookings WHERE status = 'confirmed' AND reminder_sent_at IS NULL AND starts_at > ? AND starts_at <= ?")
    .all(now, horizon) as Row[];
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
