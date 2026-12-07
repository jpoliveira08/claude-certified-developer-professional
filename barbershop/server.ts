// HTTP server: static pages, JSON API (polling), observability API.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MODEL, PROMPT_VERSION, PRICE_SOURCE, SHOP } from './config.ts';
import { db, getSetting, setSetting, upsertConversation, getConversation, insertMessage, markCustomerRead, setFlags, type Row } from './db.ts';
import { getNow, advanceClock, addMinutes } from './clock.ts';
import { enqueueTurn, isTyping, setBookingStatus, runReminders } from './agent.ts';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const PORT = Number(process.env.PORT ?? 3000);
const HTML = 'text/html; charset=utf-8';
const PAGES: Record<string, [string, string]> = {
  '/': ['public/index.html', HTML],
  '/barber': ['public/barber.html', HTML],
  '/obs': ['public/obs.html', HTML],
  '/app.js': ['public/app.js', 'text/javascript; charset=utf-8'],
};

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

async function readBody(req: IncomingMessage): Promise<Row> {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  return raw ? JSON.parse(raw) : {};
}

const one = (sql: string, ...args: any[]): Row => db.prepare(sql).get(...args) as Row;
const many = (sql: string, ...args: any[]): Row[] => db.prepare(sql).all(...args) as Row[];

function pct(xs: number[], p: number): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return Math.round(s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))]);
}

function toggles(): Row {
  return {
    calendar_fail: getSetting('calendar_fail') === '1',
    latency_ms: Number(getSetting('latency_ms', '0')),
    overload_next: Number(getSetting('overload_next', '0')),
  };
}

async function handleApi(req: IncomingMessage, res: ServerResponse, url: URL): Promise<void> {
  const method = req.method ?? 'GET';
  const path = url.pathname;
  let g: RegExpMatchArray | null;

  // --- shop, clock, toggles ---
  if (method === 'GET' && path === '/api/shop') {
    return send(res, 200, { name: SHOP.name, services: SHOP.services, hours: SHOP.hours, model: MODEL, prompt_version: PROMPT_VERSION });
  }
  if (method === 'GET' && path === '/api/personas') {
    return send(res, 200, JSON.parse(readFileSync(ROOT + 'personas.json', 'utf8')));
  }
  if (method === 'GET' && path === '/api/clock') return send(res, 200, { now: getNow() });
  if (method === 'POST' && path === '/api/clock/advance') {
    const b = await readBody(req);
    const now = advanceClock(Number(b.days ?? 0), Number(b.hours ?? 0));
    return send(res, 200, { now, reminders_sent: runReminders() });
  }
  if (path === '/api/toggles') {
    if (method === 'POST') {
      const b = await readBody(req);
      if ('calendar_fail' in b) setSetting('calendar_fail', b.calendar_fail ? '1' : '0');
      if ('latency_ms' in b) setSetting('latency_ms', Math.max(0, Number(b.latency_ms) || 0));
      if ('overload_next' in b) setSetting('overload_next', Math.max(0, Number(b.overload_next) || 0));
    }
    return send(res, 200, toggles());
  }

  // --- customer chat ---
  if (method === 'POST' && path === '/api/session') {
    const b = await readBody(req);
    const phone = String(b.phone ?? '').replace(/[^\d+]/g, '');
    if (phone.length < 8) return send(res, 400, { error: 'invalid_phone' });
    return send(res, 200, upsertConversation(phone, String(b.name ?? 'Cliente').slice(0, 60)));
  }
  if (method === 'POST' && path === '/api/chat') {
    const b = await readBody(req);
    const conv = getConversation(Number(b.conversation_id));
    const text = String(b.text ?? '').trim().slice(0, 1000);
    if (!conv || !text) return send(res, 400, { error: 'need conversation_id and text' });
    const id = insertMessage({ conversation_id: conv.id, ts: getNow(), sender: 'customer', text, status: 'sent', trace_id: null });
    enqueueTurn(conv.id, id).catch((err) => console.error('turn failed:', err));
    return send(res, 202, { message_id: id });
  }
  if (method === 'GET' && (g = path.match(/^\/api\/conversations\/(\d+)\/messages$/))) {
    const id = Number(g[1]);
    const conv = getConversation(id);
    if (!conv) return send(res, 404, { error: 'not_found' });
    const messages = many('SELECT id, ts, sender, text, status FROM messages WHERE conversation_id = ? ORDER BY id DESC LIMIT 200', id).reverse();
    return send(res, 200, { conversation: conv, messages, typing: isTyping(id) });
  }

  // --- barber dashboard ---
  if (method === 'GET' && path === '/api/conversations') {
    return send(
      res,
      200,
      many(`SELECT c.*,
        (SELECT text FROM messages x WHERE x.conversation_id = c.id ORDER BY x.id DESC LIMIT 1) AS last_text,
        (SELECT COUNT(*) FROM bookings b WHERE b.conversation_id = c.id AND b.status = 'confirmed') AS active_bookings
        FROM conversations c ORDER BY (SELECT MAX(id) FROM messages y WHERE y.conversation_id = c.id) DESC`),
    );
  }
  if (method === 'POST' && (g = path.match(/^\/api\/conversations\/(\d+)\/takeover$/))) {
    const b = await readBody(req);
    const id = Number(g[1]);
    if (!getConversation(id)) return send(res, 404, { error: 'not_found' });
    setFlags(id, { agent_paused: Boolean(b.paused), handoff: b.paused ? undefined : false });
    return send(res, 200, getConversation(id));
  }
  if (method === 'POST' && (g = path.match(/^\/api\/conversations\/(\d+)\/reply$/))) {
    const b = await readBody(req);
    const id = Number(g[1]);
    const text = String(b.text ?? '').trim().slice(0, 1000);
    if (!getConversation(id) || !text) return send(res, 400, { error: 'need text' });
    const msgId = insertMessage({ conversation_id: id, ts: getNow(), sender: 'barber', text, status: null, trace_id: null });
    markCustomerRead(id);
    return send(res, 201, { message_id: msgId });
  }
  if (method === 'GET' && path === '/api/calendar') {
    const days = Math.min(14, Math.max(1, Number(url.searchParams.get('days') ?? 7)));
    const from = getNow().slice(0, 10);
    const to = addMinutes(`${from} 00:00`, days * 1440).slice(0, 10);
    const bookings = many('SELECT * FROM bookings WHERE starts_at >= ? AND starts_at < ? ORDER BY starts_at', `${from} 00:00`, `${to} 00:00`);
    return send(res, 200, { from, days, bookings });
  }
  if (method === 'POST' && (g = path.match(/^\/api\/bookings\/(\d+)\/status$/))) {
    const b = await readBody(req);
    if (!['completed', 'no_show', 'cancelled'].includes(String(b.status))) return send(res, 400, { error: 'bad_status' });
    const row = setBookingStatus(Number(g[1]), String(b.status));
    return row ? send(res, 200, row) : send(res, 404, { error: 'not_found' });
  }

  // --- observability ---
  if (method === 'GET' && path === '/api/obs/conversations') {
    return send(
      res,
      200,
      many(`SELECT c.id, c.phone, c.customer_name, c.handoff, c.agent_paused, c.handoff_reason,
        (SELECT COUNT(DISTINCT trace_id) FROM events e WHERE e.conversation_id = c.id AND e.kind = 'message_in') AS turns,
        (SELECT COALESCE(SUM(cost_usd), 0) FROM events e WHERE e.conversation_id = c.id) AS cost_usd
        FROM conversations c ORDER BY c.id DESC`),
    );
  }
  if (method === 'GET' && (g = path.match(/^\/api\/obs\/conversations\/(\d+)$/))) {
    const id = Number(g[1]);
    const conv = getConversation(id);
    if (!conv) return send(res, 404, { error: 'not_found' });
    return send(res, 200, {
      conversation: conv,
      messages: many('SELECT id, ts, sender, text, trace_id FROM messages WHERE conversation_id = ? ORDER BY id', id),
      events: many("SELECT trace_id, kind, payload_json FROM events WHERE conversation_id = ? AND kind IN ('tool_call', 'tool_result', 'error', 'handoff') ORDER BY id", id),
      traces: many(
        "SELECT trace_id, MIN(ts) AS started, SUM(CASE WHEN kind = 'tool_call' THEN 1 ELSE 0 END) AS tool_calls, SUM(cost_usd) AS cost_usd FROM events WHERE conversation_id = ? GROUP BY trace_id ORDER BY MIN(id)",
        id,
      ),
    });
  }
  if (method === 'GET' && (g = path.match(/^\/api\/obs\/traces\/([\w-]+)$/))) {
    const events = many('SELECT * FROM events WHERE trace_id = ? ORDER BY id', g[1]);
    if (!events.length) return send(res, 404, { error: 'unknown_trace' });
    const depth: Record<string, number> = { message_in: 0, message_out: 1, llm_call: 1, error: 1, handoff: 1, tool_call: 2, tool_result: 2 };
    const t0 = Date.parse(events[0].ts);
    const spans = events.map((e) => ({
      kind: e.kind,
      depth: depth[e.kind] ?? 1,
      offset_ms: Date.parse(e.ts) - t0,
      latency_ms: e.latency_ms,
      model: e.model,
      input_tokens: e.input_tokens,
      output_tokens: e.output_tokens,
      cache_read_tokens: e.cache_read_tokens,
      cache_write_tokens: e.cache_write_tokens,
      cost_usd: e.cost_usd,
      payload: e.payload_json ? JSON.parse(e.payload_json) : null,
    }));
    return send(res, 200, {
      trace_id: g[1],
      conversation_id: events[0].conversation_id,
      total_ms: Math.max(...spans.map((s) => s.offset_ms + (s.latency_ms ?? 0))),
      cost_usd: events.reduce((sum, e) => sum + (e.cost_usd ?? 0), 0),
      spans,
    });
  }
  if (method === 'GET' && path === '/api/obs/cost') {
    const totals = one("SELECT COALESCE(SUM(input_tokens),0) AS i, COALESCE(SUM(cache_read_tokens),0) AS r, COALESCE(SUM(cache_write_tokens),0) AS w, COALESCE(SUM(output_tokens),0) AS o, COALESCE(SUM(cost_usd),0) AS c FROM events WHERE kind = 'llm_call'");
    const perConversation = many(`SELECT e.conversation_id, c.customer_name AS name, COUNT(*) AS llm_calls, SUM(input_tokens) AS input_tokens, SUM(output_tokens) AS output_tokens,
      SUM(cache_read_tokens) AS cache_read_tokens, SUM(cache_write_tokens) AS cache_write_tokens, SUM(cost_usd) AS cost_usd
      FROM events e LEFT JOIN conversations c ON c.id = e.conversation_id WHERE e.kind = 'llm_call' GROUP BY e.conversation_id ORDER BY cost_usd DESC`);
    const perBooking = many('SELECT id, service, starts_at, status, trace_id FROM bookings ORDER BY id DESC LIMIT 100').map((b) => {
      const traceIds = new Set<string>(many("SELECT DISTINCT trace_id FROM events WHERE json_extract(payload_json, '$.booking_id') = ?", b.id).map((r) => r.trace_id));
      if (b.trace_id) traceIds.add(b.trace_id);
      const ids = [...traceIds];
      const cost = ids.length ? Number(one(`SELECT COALESCE(SUM(cost_usd), 0) AS c FROM events WHERE kind = 'llm_call' AND trace_id IN (${ids.map(() => '?').join(',')})`, ...ids).c) : 0;
      return { booking_id: b.id, service: b.service, starts_at: b.starts_at, status: b.status, turns: ids.length, cost_usd: cost };
    });
    const promptTokens = totals.i + totals.r + totals.w;
    return send(res, 200, {
      totals: { ...totals, cache_hit_rate: promptTokens ? totals.r / promptTokens : 0 },
      price_source: PRICE_SOURCE,
      per_conversation: perConversation,
      per_booking: perBooking,
    });
  }
  if (method === 'GET' && path === '/api/obs/health') {
    const attempts = Number(one("SELECT COUNT(*) AS n FROM events WHERE kind = 'tool_call' AND json_extract(payload_json, '$.name') = 'book'").n);
    const booked = Number(one("SELECT COUNT(*) AS n FROM events WHERE kind = 'tool_result' AND json_extract(payload_json, '$.name') = 'book' AND json_extract(payload_json, '$.ok') = 1").n);
    const conv = one('SELECT COUNT(*) AS total, COALESCE(SUM(handoff), 0) AS handoffs FROM conversations c WHERE EXISTS (SELECT 1 FROM messages m WHERE m.conversation_id = c.id AND m.sender = \'customer\')');
    const doubles = Number(one("SELECT COUNT(*) AS n FROM bookings a JOIN bookings b ON a.id < b.id AND a.status = 'confirmed' AND b.status = 'confirmed' AND a.starts_at < b.ends_at AND b.starts_at < a.ends_at").n);
    const toolRes = one("SELECT COUNT(*) AS total, COALESCE(SUM(CASE WHEN json_extract(payload_json, '$.ok') = 0 THEN 1 ELSE 0 END), 0) AS errs FROM events WHERE kind = 'tool_result'");
    const llmLatency = many("SELECT latency_ms FROM events WHERE kind = 'llm_call' AND latency_ms IS NOT NULL").map((r) => Number(r.latency_ms));
    const turnMs = many("SELECT MIN(ts) AS s, MAX(ts) AS e FROM events GROUP BY trace_id HAVING SUM(CASE WHEN kind = 'message_in' THEN 1 ELSE 0 END) > 0").map((r) => Date.parse(r.e) - Date.parse(r.s));
    return send(res, 200, {
      booking_success_rate: attempts ? booked / attempts : null,
      booking_attempts: attempts,
      handoff_rate: conv.total ? Number(conv.handoffs) / Number(conv.total) : 0,
      double_bookings: doubles,
      tool_error_rate: toolRes.total ? Number(toolRes.errs) / Number(toolRes.total) : 0,
      llm_calls: llmLatency.length,
      llm_latency_ms: { p50: pct(llmLatency, 50), p95: pct(llmLatency, 95) },
      turn_latency_ms: { p50: pct(turnMs, 50), p95: pct(turnMs, 95) },
      total_cost_usd: Number(one('SELECT COALESCE(SUM(cost_usd), 0) AS c FROM events').c),
    });
  }

  return send(res, 404, { error: 'not_found', path });
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const page = PAGES[url.pathname];
  if (req.method === 'GET' && page) {
    res.writeHead(200, { 'content-type': page[1] });
    res.end(readFileSync(ROOT + page[0]));
    return;
  }
  handleApi(req, res, url).catch((err) => {
    console.error(err);
    if (!res.headersSent) send(res, 500, { error: String((err as Error).message) });
  });
});

server.listen(PORT, () => {
  console.log(`Barbershop simulator on http://localhost:${PORT}  (customer /, barber /barber, observability /obs)`);
});
