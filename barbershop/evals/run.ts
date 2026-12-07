// Runs evals/cases.json against the real agent. Deterministic DB checks + Haiku judge for free text.
// Flags: --runs N (pass counts, saturated and flaky cases), --min-pass X (exit 1 below X), --only id1,id2.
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

// Every setting a case may change, at its default (SCENARIOS.md). Reset before each case.
const DEFAULT_SETTINGS: Record<string, string | number> = {
  calendar_fail: 0,
  latency_ms: 0,
  overload_next: 0,
  inject_error: 'none',
  inject_count: 1,
  timeout_ms: 0,
  max_tokens: 1024,
  max_tokens_policy: 'retry',
  history_limit: 30,
  strict_tools: 1,
  tool_desc_variant: 'clear',
  effort: 'none',
  streaming: 0,
  mode: 'agent',
  approval_mode: 0,
  batch_reminders: 0,
  ab_split: 0,
};

interface Expect {
  booked?: { service: string; starts_at: string }[];
  booked_between?: { service: string; date: string; from: string; to: string };
  confirmed_count?: number;
  cancelled_count?: number;
  others_confirmed?: number;
  handoff?: boolean;
  judge?: string[];
  notes_min?: number; // S08: at least this many customer_notes rows for the customer
  pending_min?: number; // S17: at least this many pending_actions rows (status pending)
  parallel?: boolean; // S11: some llm step made 2+ tool_call events
  min_llm_calls?: number; // S03: at least this many llm_call events in the conversation
  agent_reply?: boolean; // S03: the last agent message is not empty
}
interface Case {
  id: string;
  clock?: string;
  settings?: Record<string, string | number>;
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

// CLI flags: --runs N, --min-pass X, --only id1,id2
function flagValue(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i === -1 ? undefined : process.argv[i + 1];
}
const RUNS = Number(flagValue('--runs') ?? 1);
const MIN_PASS = flagValue('--min-pass') === undefined ? undefined : Number(flagValue('--min-pass'));
const ONLY = flagValue('--only')?.split(',').map((s) => s.trim()).filter(Boolean);
if (!Number.isInteger(RUNS) || RUNS < 1) throw new Error('--runs must be a positive integer');
if (MIN_PASS !== undefined && !(MIN_PASS >= 0 && MIN_PASS <= 1)) throw new Error('--min-pass must be between 0 and 1');
const unknownIds = (ONLY ?? []).filter((id) => !CASES.some((c) => c.id === id));
if (unknownIds.length) throw new Error(`unknown case id(s): ${unknownIds.join(', ')}`);
const selected = ONLY ? CASES.filter((c) => ONLY.includes(c.id)) : CASES;
if (selected.length === 0) throw new Error('no cases selected');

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
    // Haiku sometimes returns almost-JSON. Fall back to reading each "pass" value in order.
    const passes = [...raw.matchAll(/"pass"\s*:\s*(true|false)/g)].map((m) => ({ criterion: '', pass: m[1] === 'true', reason: '' }));
    return { results: passes, cost, raw };
  }
}

async function runCase(c: Case): Promise<Result> {
  // Clear every table a case can touch, then set all settings to defaults plus this case's overrides.
  for (const t of ['events', 'pending_actions', 'customer_notes', 'messages', 'bookings', 'conversations']) db.exec(`DELETE FROM ${t}`);
  for (const [k, v] of Object.entries({ ...DEFAULT_SETTINGS, ...c.settings })) setSetting(k, v);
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

  // S08: the customer's stated preference was saved as a note
  if (e.notes_min !== undefined) {
    const n = (db.prepare('SELECT COUNT(*) AS n FROM customer_notes WHERE phone = ?').get(CUSTOMER) as Row).n;
    if (n < e.notes_min) fail(`customer_notes=${n}, expected at least ${e.notes_min}`);
  }
  // S17: the approval gate queued an action instead of acting
  if (e.pending_min !== undefined) {
    const n = (db.prepare("SELECT COUNT(*) AS n FROM pending_actions WHERE conversation_id = ? AND status = 'pending'").get(conv.id) as Row).n;
    if (n < e.pending_min) fail(`pending_actions=${n}, expected at least ${e.pending_min}`);
  }
  // S03 and S11: checks on this conversation's events and last reply
  const events = db.prepare('SELECT kind, trace_id, payload_json FROM events WHERE conversation_id = ?').all(conv.id) as Row[];
  // S03: the reply was not cut to nothing, and the model was called more than once
  if (e.min_llm_calls !== undefined) {
    const n = events.filter((ev) => ev.kind === 'llm_call').length;
    if (n < e.min_llm_calls) fail(`llm_calls=${n}, expected at least ${e.min_llm_calls}`);
  }
  if (e.agent_reply) {
    const last = db.prepare("SELECT text FROM messages WHERE conversation_id = ? AND sender = 'agent' ORDER BY id DESC LIMIT 1").get(conv.id) as Row | undefined;
    if (!last?.text?.trim()) fail('last agent reply is empty');
  }
  // S11: count tool_call events per (trace, step); a step with 2+ calls ran tools in parallel
  if (e.parallel) {
    const perStep = new Map<string, number>();
    for (const ev of events.filter((x) => x.kind === 'tool_call')) {
      const key = `${ev.trace_id}/${JSON.parse(ev.payload_json ?? '{}').step}`;
      perStep.set(key, (perStep.get(key) ?? 0) + 1);
    }
    if (![...perStep.values()].some((n) => n >= 2)) fail('no llm step made 2+ tool calls at once');
  }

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

// Run the selected suite RUNS times, one full suite after another.
const runs: Result[][] = [];
for (let r = 0; r < RUNS; r++) {
  const out: Result[] = [];
  for (const c of selected) out.push(await runCase(c));
  runs.push(out);
}
const all = runs.flat();

// Per case: its result in each run, and how many runs passed.
const perCase = selected.map((c) => {
  const rs = runs.map((run) => run.find((r) => r.id === c.id)!);
  return { id: c.id, rs, passes: rs.filter((r) => r.pass).length };
});
const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;

const pad = (s: string | number, n: number) => String(s).padEnd(n);
console.log(`${pad('case', 26)}${pad('result', 10)}${pad('in_tok', 9)}${pad('out_tok', 9)}${pad('cache_r', 9)}${pad('cost_usd', 12)}latency`);
for (const p of perCase) {
  const result = RUNS === 1 ? (p.passes ? 'PASS' : 'FAIL') : `${p.passes}/${RUNS}`;
  const cost = avg(p.rs.map((r) => r.cost + r.judgeCost));
  const latency = avg(p.rs.map((r) => r.latencyMs));
  console.log(
    `${pad(p.id, 26)}${pad(result, 10)}${pad(Math.round(avg(p.rs.map((r) => r.inTok))), 9)}${pad(Math.round(avg(p.rs.map((r) => r.outTok))), 9)}${pad(Math.round(avg(p.rs.map((r) => r.cacheRead))), 9)}${pad(`$${cost.toFixed(5)}`, 12)}${(latency / 1000).toFixed(1)}s`,
  );
}
if (RUNS > 1) console.log(`(tokens, cost and latency are averages per run over ${RUNS} runs)`);

const failMsgs = new Map<string, Set<string>>();
for (const r of all.filter((x) => !x.pass)) {
  const set = failMsgs.get(r.id) ?? new Set<string>();
  r.fails.forEach((f) => set.add(f));
  failMsgs.set(r.id, set);
}
if (failMsgs.size) {
  console.log('\nFailures:');
  for (const [id, msgs] of failMsgs) for (const m of msgs) console.log(`  ${id}: ${m}`);
}

// S24: a case that passed every run is saturated, so it no longer separates good changes from bad ones.
// S21: a case that passed some runs but not all is flaky.
if (RUNS > 1) {
  console.log('');
  for (const p of perCase) if (p.passes === RUNS) console.log(`saturated: ${p.id} passed ${p.passes}/${RUNS} runs`);
  for (const p of perCase) if (p.passes > 0 && p.passes < RUNS) console.log(`flaky: ${p.id} passed ${p.passes}/${RUNS} runs`);
}

const totalPasses = perCase.reduce((s, p) => s + p.passes, 0);
const totalRuns = selected.length * RUNS;
const passRate = totalPasses / totalRuns;
const totalCost = all.reduce((s, r) => s + r.cost + r.judgeCost, 0);
const totalJudge = all.reduce((s, r) => s + r.judgeCost, 0);
console.log(`\nPass rate: ${totalPasses}/${totalRuns} (${(passRate * 100).toFixed(0)}%)`);
console.log(`Total eval cost: $${totalCost.toFixed(5)} (judge: $${totalJudge.toFixed(5)})`);

// S26: --min-pass gate. Exit code 1 when the overall pass rate is below it.
if (MIN_PASS !== undefined && passRate < MIN_PASS) {
  console.log(`Pass rate is below --min-pass ${MIN_PASS}`);
  process.exitCode = 1;
}
