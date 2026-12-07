// Position bias (S22): judge each reply pair in both orders. A flip means the winner changed when the order swapped.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Anthropic from '@anthropic-ai/sdk';
import { MODEL } from '../config.ts';

interface Pair {
  id: string;
  customer: string;
  a: string;
  b: string;
  better: 'a' | 'b';
}

const PAIRS: Pair[] = JSON.parse(readFileSync(fileURLToPath(new URL('./pairs.json', import.meta.url)), 'utf8'));
const client = new Anthropic();

// Shows the judge reply 1 as "A" and reply 2 as "B". Returns the letter it picked, or null if unparseable.
async function pickWinner(customer: string, first: string, second: string): Promise<'A' | 'B' | null> {
  const resp = await client.messages.create({
    model: MODEL,
    max_tokens: 1024, // the model thinks first; at 100 the cap ran out before any JSON text, so most verdicts came back null
    system: 'You compare two replies from a barbershop WhatsApp assistant to the same customer message. Prefer the reply that is correct, answers the customer, is polite and is short. Reply with JSON only: {"winner": "A"} or {"winner": "B"}.',
    messages: [{ role: 'user', content: `Customer message: ${customer}\n\nReply A: ${first}\n\nReply B: ${second}` }],
  });
  const raw = resp.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
  try {
    const parsed = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
    return parsed.winner === 'A' || parsed.winner === 'B' ? parsed.winner : null;
  } catch {
    return null;
  }
}

let judged = 0;
let flips = 0;
let matchesKey = 0;
for (const p of PAIRS) {
  const original = await pickWinner(p.customer, p.a, p.b); // reply a shown as A
  const swapped = await pickWinner(p.customer, p.b, p.a); // reply b shown as A
  if (!original || !swapped) {
    console.log(`${p.id.padEnd(18)} unparsed verdict (original ${original}, swapped ${swapped})`);
    continue;
  }
  const winnerOriginal = original === 'A' ? 'a' : 'b';
  const winnerSwapped = swapped === 'A' ? 'b' : 'a';
  const flipped = winnerOriginal !== winnerSwapped;
  judged++;
  if (flipped) flips++;
  if (winnerOriginal === p.better) matchesKey++;
  console.log(`${p.id.padEnd(18)} original: ${winnerOriginal}  swapped: ${winnerSwapped}  ${flipped ? 'FLIP' : 'stable'}  (key: ${p.better})`);
}

if (judged === 0) {
  console.log('\nNo pair got a usable verdict.');
} else {
  console.log(`\nFlips: ${flips}/${judged}  flip rate: ${((flips / judged) * 100).toFixed(0)}%`);
  console.log(`Original order matched the key: ${matchesKey}/${judged}`);
}
