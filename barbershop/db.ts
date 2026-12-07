// Schema, transactions, events writer, settings. Phone numbers are masked in stored payloads.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROMPT_VERSION } from './config.ts';
import type { Usage } from './config.ts';

export type Row = Record<string, any>;

const dbPath = process.env.BARBER_DB ?? fileURLToPath(new URL('./data/shop.db', import.meta.url));
mkdirSync(dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);

db.exec(`
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS conversations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  phone TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL,
  agent_paused INTEGER NOT NULL DEFAULT 0,
  handoff INTEGER NOT NULL DEFAULT 0,
  handoff_reason TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  conversation_id INTEGER NOT NULL REFERENCES conversations(id),
  ts TEXT NOT NULL,
  sender TEXT NOT NULL,
  text TEXT NOT NULL,
  status TEXT,
  trace_id TEXT
);
CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  conversation_id INTEGER NOT NULL REFERENCES conversations(id),
  phone TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  service TEXT NOT NULL,
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  reminder_sent_at TEXT,
  trace_id TEXT
);
CREATE INDEX IF NOT EXISTS bookings_time ON bookings(status, starts_at);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT NOT NULL,
  trace_id TEXT NOT NULL,
  conversation_id INTEGER,
  kind TEXT NOT NULL,
  model TEXT,
  input_tokens INTEGER,
  output_tokens INTEGER,
  cache_read_tokens INTEGER,
  cache_write_tokens INTEGER,
  cost_usd REAL,
  latency_ms REAL,
  prompt_version TEXT,
  payload_json TEXT
);
CREATE INDEX IF NOT EXISTS events_trace ON events(trace_id);
CREATE INDEX IF NOT EXISTS events_conv ON events(conversation_id);
CREATE TABLE IF NOT EXISTS ratings (message_id INTEGER PRIMARY KEY, rating INTEGER, created_at TEXT);
CREATE TABLE IF NOT EXISTS pending_actions (id INTEGER PRIMARY KEY, conversation_id INTEGER, booking_id INTEGER, action TEXT, new_starts_at TEXT, status TEXT, created_at TEXT);
CREATE TABLE IF NOT EXISTS customer_notes (id INTEGER PRIMARY KEY, phone TEXT, note TEXT, created_at TEXT);
INSERT OR IGNORE INTO settings (key, value) VALUES
  ('clock_now', '2026-12-07 10:00'),
  ('calendar_fail', '0'),
  ('latency_ms', '0'),
  ('overload_next', '0'),
  ('inject_error', 'none'),
  ('inject_count', '1'),
  ('timeout_ms', '0'),
  ('max_tokens', '1024'),
  ('max_tokens_policy', 'retry'),
  ('history_limit', '30'),
  ('strict_tools', '1'),
  ('tool_desc_variant', 'clear'),
  ('effort', 'none'),
  ('streaming', '0'),
  ('mode', 'agent'),
  ('approval_mode', '0'),
  ('batch_reminders', '0'),
  ('ab_split', '0');
`);

// Phone-like digit runs (11-15 digits, optional +). Dates and times never match.
export function maskPhones(text: string): string {
  // Not a decimal's fraction: `ttft_ms: 575.4123456789992` would otherwise become invalid JSON (575.***9992).
  return text.replace(/(?<![\d.])\+?\d{11,15}\b/g, (m) => `***${m.slice(-4)}`);
}

export function getSetting(key: string, fallback = ''): string {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as Row | undefined;
  return row ? String(row.value) : fallback;
}

export function setSetting(key: string, value: string | number): void {
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, String(value));
}

const insertEvent = db.prepare(`INSERT INTO events
  (ts, trace_id, conversation_id, kind, model, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, cost_usd, latency_ms, prompt_version, payload_json)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);

export interface EventExtra {
  model?: string;
  usage?: Usage;
  costUsd?: number;
  latencyMs?: number;
  payload?: unknown;
}

export function logEvent(traceId: string, conversationId: number | null, kind: string, extra: EventExtra = {}): void {
  const u = extra.usage;
  insertEvent.run(
    new Date().toISOString(),
    traceId,
    conversationId,
    kind,
    extra.model ?? null,
    u?.input ?? null,
    u?.output ?? null,
    u?.cacheRead ?? null,
    u?.cacheWrite ?? null,
    extra.costUsd ?? null,
    extra.latencyMs ?? null,
    PROMPT_VERSION,
    extra.payload === undefined ? null : maskPhones(JSON.stringify(extra.payload)),
  );
}

export function inTransaction<T>(fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const out = fn();
    db.exec('COMMIT');
    return out;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function upsertConversation(phone: string, name: string): Row {
  db.prepare('INSERT INTO conversations (phone, customer_name, created_at) VALUES (?, ?, ?) ON CONFLICT(phone) DO UPDATE SET customer_name = excluded.customer_name').run(phone, name, new Date().toISOString());
  return db.prepare('SELECT * FROM conversations WHERE phone = ?').get(phone) as Row;
}

export function getConversation(id: number): Row | undefined {
  return db.prepare('SELECT * FROM conversations WHERE id = ?').get(id) as Row | undefined;
}

export function insertMessage(m: { conversation_id: number; ts: string; sender: string; text: string; status: string | null; trace_id: string | null }): number {
  const r = db.prepare('INSERT INTO messages (conversation_id, ts, sender, text, status, trace_id) VALUES (?, ?, ?, ?, ?, ?)').run(m.conversation_id, m.ts, m.sender, m.text, m.status, m.trace_id);
  return Number(r.lastInsertRowid);
}

export function setMessageStatus(id: number, status: string): void {
  db.prepare('UPDATE messages SET status = ? WHERE id = ?').run(status, id);
}

export function markCustomerRead(conversationId: number): void {
  db.prepare("UPDATE messages SET status = 'read' WHERE conversation_id = ? AND sender = 'customer' AND status != 'read'").run(conversationId);
}

export function setFlags(id: number, f: { agent_paused?: boolean; handoff?: boolean; handoff_reason?: string }): void {
  const cur = getConversation(id);
  if (!cur) return;
  const flag = (v: boolean | undefined, old: number) => (v === undefined ? old : v ? 1 : 0);
  db.prepare('UPDATE conversations SET agent_paused = ?, handoff = ?, handoff_reason = ? WHERE id = ?').run(
    flag(f.agent_paused, cur.agent_paused),
    flag(f.handoff, cur.handoff),
    f.handoff_reason ?? cur.handoff_reason,
    id,
  );
}
