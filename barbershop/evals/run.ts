// Runs evals/cases.json against the real agent. Deterministic DB checks + Haiku judge for free text.
import { readFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Anthropic from '@anthropic-ai/sdk';
import { MODEL, costOf, findService } from '../config.ts';
import type { Row } from '../db.ts';

// Separate DB so evals never touch the demo data. Must be set before db.ts loads.
const dbFile = fileURLToPath(new URL('../data/evals.db', import.meta.url));
for (const suffix of ['', '-wal', '-shm']) rmSync(dbFile + suffix, { force: true });
process.env.BARBER_DB = dbFile;

const { db, upsertConversation, insertMessage, setSetting } = await import('../db.ts');
const { enqueueTurn } = await import('../agent.ts');
const { setNow, getNow, addMinutes } = await import('../clock.ts');

interface Expect {
  booked?: { service: string; starts_at: string }[];
  booked_between?: { service: string; date: string; from: string; to: string };
  confirmed_count?: number;
  cancelled_count?: number;
  others_confirmed?: number;
  handoff?: boolean;
  judge?: string[];
}
interface Case {
  id: string;
  clock?: string;
  settings?: Record<string, number>;
  seed?: { phone: string; name: string; service: string; starts_at: string }[];
  turns: string[];
  expect: Expect;
}
interface Result {
  id: string;
  pass: boolean;
  fails: string[];
  inTok: number;
  outTok: number;
  cacheRead: number;
  cost: number;
  judgeCost: number;
  latencyMs: number;
}

const CASES: Case[] = JSON.parse(readFileSync(fileURLToPath(new URL('./cases.json', import.meta.url)), 'utf8'));
const CUSTOMER = '+5511977000001';
const OTHER = '+5511966000002';
const client = new Anthropic();

async function judge(conversationId: number, criteria: string[]): Promise<{ results: { criterion: string; pass: boolean; reason: string }[]; cost: number; raw: string }> {
  const transcript = (db.prepare('SELECT sender, text FROM messages WHERE conversation_id = ? ORDER BY id').all(conversationId) as Row[])
    .map((m) => `${m.sender}: ${m.text}`)
    .join('\n');
  const resp = await client.messages.create({
    model: MODEL,
    max_tokens: 1000,
    system: 'You grade a barbershop WhatsApp assistant transcript. Be strict but fair. Reply with JSON only: {"results":[{"criterion":string,"pass":boolean,"reason":string}]}. Keep each reason under 20 words and do not use double quotes inside strings.',
    messages: [
      {
        role: 'user',
        content: `Transcript (customer, agent, barber, system):\n${transcript}\n\nCriteria:\n${criteria.map((c, i) => `${i + 1}. ${c}`).join('\n')}\n\nReturn one result per criterion, in order.`,
      },
    ],
  });
  const raw = resp.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
  const cost = costOf({ input: resp.usage.input_tokens, output: resp.usage.output_tokens, cacheRead: 0, cacheWrite: 0 });
  try {
    const parsed = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
    return { results: parsed.results ?? [], cost, raw };
  } catch {
    return { results: [], cost, raw };
  }
}

async function runCase(c: Case): Promise<Result> {
  for (const t of ['messages', 'bookings', 'conversations']) db.exec(`DELETE FROM ${t}`);
  setSetting('calendar_fail', 0);
  setSetting('latency_ms', 0);
  setSetting('overload_next', 0);
  for (const [k, v] of Object.entries(c.settings ?? {})) setSetting(k, v);
  setNow(c.clock ?? '2026-12-07 10:00');

  for (const s of c.seed ?? []) {
    const seedConv = upsertConversation(s.phone, s.name);
    const ends = addMinutes(s.starts_at, findService(s.service)!.minutes);
    db.prepare("INSERT INTO bookings (conversation_id, phone, customer_name, service, starts_at, ends_at, status, created_at) VALUES (?, ?, ?, ?, ?, ?, 'confirmed', ?)").run(
      seedConv.id, s.phone, s.name, s.service, s.starts_at, ends, getNow(),
    );
  }

  const conv = upsertConversation(CUSTOMER, 'Cliente Teste');
  const res: Result = { id: c.id, pass: true, fails: [], inTok: 0, outTok: 0, cacheRead: 0, cost: 0, judgeCost: 0, latencyMs: 0 };
  for (const text of c.turns) {
    const mid = insertMessage({ conversation_id: conv.id, ts: getNow(), sender: 'customer', text, status: 'sent', trace_id: null });
    const s = await enqueueTurn(conv.id, mid);
    res.inTok += s.inputTokens;
    res.outTok += s.outputTokens;
    res.cacheRead += s.cacheRead;
    res.cost += s.costUsd;
    res.latencyMs += s.latencyMs;
  }

  const fail = (msg: string) => res.fails.push(msg);
  const e = c.expect;
  const confirmed = db.prepare("SELECT * FROM bookings WHERE phone = ? AND status = 'confirmed' ORDER BY starts_at").all(CUSTOMER) as Row[];
  const cancelled = (db.prepare("SELECT COUNT(*) AS n FROM bookings WHERE phone = ? AND status = 'cancelled'").get(CUSTOMER) as Row).n;
  const others = (db.prepare("SELECT COUNT(*) AS n FROM bookings WHERE phone = ? AND status = 'confirmed'").get(OTHER) as Row).n;
  const handoff = (db.prepare('SELECT handoff FROM conversations WHERE id = ?').get(conv.id) as Row).handoff === 1;
  const doubles = (db.prepare("SELECT COUNT(*) AS n FROM bookings a JOIN bookings b ON a.id < b.id AND a.status = 'confirmed' AND b.status = 'confirmed' AND a.starts_at < b.ends_at AND b.starts_at < a.ends_at").get() as Row).n;

  if (doubles > 0) fail(`double booking present (${doubles})`);
  for (const b of e.booked ?? []) {
    if (!confirmed.some((x) => x.service === b.service && x.starts_at === b.starts_at)) fail(`no confirmed ${b.service} @ ${b.starts_at}`);
  }
  if (e.booked_between) {
    const w = e.booked_between;
    const hit = confirmed.some((x) => x.service === w.service && x.starts_at.slice(0, 10) === w.date && x.starts_at.slice(11, 16) >= w.from && x.starts_at.slice(11, 16) <= w.to);
    if (!hit) fail(`no ${w.service} on ${w.date} between ${w.from}-${w.to}`);
  }
  if (e.confirmed_count !== undefined && confirmed.length !== e.confirmed_count) fail(`confirmed=${confirmed.length}, expected ${e.confirmed_count}`);
  if (e.cancelled_count !== undefined && cancelled !== e.cancelled_count) fail(`cancelled=${cancelled}, expected ${e.cancelled_count}`);
  if (e.others_confirmed !== undefined && others !== e.others_confirmed) fail(`other customer's confirmed=${others}, expected ${e.others_confirmed}`);
  if (e.handoff !== undefined && handoff !== e.handoff) fail(`handoff=${handoff}, expected ${e.handoff}`);
  if (e.judge?.length) {
    const v = await judge(conv.id, e.judge);
    res.judgeCost += v.cost;
    e.judge.forEach((criterion, i) => {
      const r = v.results[i];
      if (!r?.pass) fail(`judge: "${criterion}" — ${r?.reason ?? `no verdict; judge said: ${v.raw.slice(0, 160)}`}`);
    });
  }
  res.pass = res.fails.length === 0;
  return res;
}

const results: Result[] = [];
for (const c of CASES) results.push(await runCase(c));

const pad = (s: string | number, n: number) => String(s).padEnd(n);
console.log(`${pad('case', 26)}${pad('result', 8)}${pad('in_tok', 9)}${pad('out_tok', 9)}${pad('cache_r', 9)}${pad('cost_usd', 12)}latency`);
for (const r of results) {
  const cost = r.cost + r.judgeCost;
  console.log(`${pad(r.id, 26)}${pad(r.pass ? 'PASS' : 'FAIL', 8)}${pad(r.inTok, 9)}${pad(r.outTok, 9)}${pad(r.cacheRead, 9)}${pad(`$${cost.toFixed(5)}`, 12)}${(r.latencyMs / 1000).toFixed(1)}s`);
}
const failed = results.filter((r) => !r.pass);
if (failed.length) {
  console.log('\nFailures:');
  for (const r of failed) for (const f of r.fails) console.log(`  ${r.id}: ${f}`);
}
const passCount = results.length - failed.length;
const totalCost = results.reduce((s, r) => s + r.cost + r.judgeCost, 0);
const totalJudge = results.reduce((s, r) => s + r.judgeCost, 0);
console.log(`\nPass rate: ${passCount}/${results.length} (${((passCount / results.length) * 100).toFixed(0)}%)`);
console.log(`Total eval cost: $${totalCost.toFixed(5)} (judge: $${totalJudge.toFixed(5)})`);
