// Agreement (S23): compare the barber's good/bad ratings with a Haiku judge on the same agent replies.
// Reads the app database (barbershop/data/shop.db), not the eval database.
import Anthropic from '@anthropic-ai/sdk';
import { MODEL } from '../config.ts';
import { db } from '../db.ts';
import type { Row } from '../db.ts';

const client = new Anthropic();

// Judge one agent reply, with the customer message before it as context. Returns null if unparseable.
async function judgeReply(customer: string, agent: string): Promise<'good' | 'bad' | null> {
  const resp = await client.messages.create({
    model: MODEL,
    max_tokens: 1024, // the model thinks first; at 100 the cap ran out before any JSON text, so verdicts came back null
    system: 'You rate one reply from a barbershop WhatsApp assistant. Good means correct facts, answers the customer, polite, short, and no promises the shop cannot keep. Reply with JSON only: {"verdict": "good"} or {"verdict": "bad"}.',
    messages: [{ role: 'user', content: `Customer message: ${customer}\n\nAgent reply: ${agent}` }],
  });
  const raw = resp.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
  try {
    const parsed = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
    return parsed.verdict === 'good' || parsed.verdict === 'bad' ? parsed.verdict : null;
  } catch {
    return null;
  }
}

const ratings = db
  .prepare(
    `SELECT r.rating, m.id AS message_id, m.text AS agent_text, m.conversation_id
     FROM ratings r JOIN messages m ON m.id = r.message_id
     WHERE m.sender = 'agent' AND r.rating IN (1, -1)
     ORDER BY m.id`,
  )
  .all() as Row[];

if (ratings.length === 0) {
  console.log('No ratings yet. Rate some replies with thumbs up or down in /barber first.');
  process.exit(0);
}

let n = 0;
let agree = 0;
let humanGood = 0;
let judgeGood = 0;
let unparsed = 0;
for (const r of ratings) {
  const prev = db
    .prepare("SELECT text FROM messages WHERE conversation_id = ? AND sender = 'customer' AND id < ? ORDER BY id DESC LIMIT 1")
    .get(r.conversation_id, r.message_id) as Row | undefined;
  const verdict = await judgeReply(prev?.text ?? '(no earlier customer message)', r.agent_text);
  if (!verdict) {
    unparsed++;
    continue;
  }
  const human = r.rating === 1 ? 'good' : 'bad';
  n++;
  if (human === verdict) agree++;
  if (human === 'good') humanGood++;
  if (verdict === 'good') judgeGood++;
}

if (n === 0) {
  console.log(`No usable judge verdicts (${unparsed} unparsed).`);
  process.exit(0);
}

// Cohen's kappa: observed agreement vs the agreement expected from each side's good/bad rates.
const po = agree / n;
const pHumanGood = humanGood / n;
const pJudgeGood = judgeGood / n;
const pe = pHumanGood * pJudgeGood + (1 - pHumanGood) * (1 - pJudgeGood);
const kappa = pe === 1 ? null : (po - pe) / (1 - pe);

console.log(`Rated replies: ${n} (human ratings: ${ratings.length}, unparsed judge verdicts: ${unparsed})`);
console.log(`Agreement: ${(po * 100).toFixed(0)}% (${agree}/${n})`);
console.log(`Expected agreement by chance: ${(pe * 100).toFixed(0)}%`);
console.log(`Cohen's kappa: ${kappa === null ? 'n/a (both sides gave one label only)' : kappa.toFixed(2)}`);
if (ratings.length < 10) console.log(`\nNote: only ${ratings.length} ratings. Kappa from fewer than 10 is unstable; rate more replies.`);
