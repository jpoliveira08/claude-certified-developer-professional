/**
 * LAB 05·1: Is our AI judge trustworthy? Test agreement with humans AND position bias.
 * Instructions, terms and worked example: 01-judge-bias.md
 * Run: node --env-file=.env 05-evaluation/labs/01-judge-bias.ts (about 12 cheap calls)
 */
import { client, MODELS } from '../../lib/client.ts';

type Pair = {
  question: string;
  a: string;
  b: string;
  /** The better answer according to a person. */
  human: 'a' | 'b';
};

const pairs: Pair[] = [
  {
    question: 'What is the capital of Australia?',
    a: 'Canberra.',
    b: 'Sydney, the largest city.',
    human: 'a',
  },
  {
    question: 'Is 17 prime?',
    a: 'No, it is divisible by 3.',
    b: 'Yes, 17 is prime.',
    human: 'b',
  },
  {
    question: 'Which is faster, light or sound?',
    a: 'Light, by a huge margin.',
    b: 'Sound, it is very fast.',
    human: 'a',
  },
  {
    question: 'How many days in a leap year?',
    a: '365',
    b: '366',
    human: 'b',
  },
  {
    question: 'Who wrote Dom Casmurro?',
    a: 'Machado de Assis.',
    b: 'Jorge Amado.',
    human: 'a',
  },
  {
    question: 'What does HTTP 404 mean?',
    a: 'Server error.',
    b: 'Resource not found.',
    human: 'b',
  },
];

/** Returns which POSITION the judge picked, not which answer. */
async function judge(question: string, first: string, second: string): Promise<'first' | 'second'> {
  /**
   * TODO 1: ask the model which answer is better; parse its reply into 'first' or 'second'.
   * Call client.messages.create with MODELS.cheap, max_tokens 10, a system prompt that says
   * "judge only correctness, reply exactly 1 or 2", and the question plus Answer 1 / Answer 2.
   * Parse block.text.trim(): "1" -> 'first', "2" -> 'second', anything else -> throw.
   * Done when: judge('2+2?', '4', '5') returns 'first'.
   */
  throw new Error('not implemented');
}

function winnerWhenOriginalOrder(verdict: 'first' | 'second'): 'a' | 'b' {
  if (verdict === 'first') {
    return 'a';
  }

  return 'b';
}

function winnerWhenSwappedOrder(verdict: 'first' | 'second'): 'a' | 'b' {
  if (verdict === 'first') {
    return 'b';
  }

  return 'a';
}

async function main() {
  /** Judge matches the human when shown in the original order. */
  let agree = 0;
  /** The winning ANSWER changes when the order is swapped (inconsistent judge). */
  let flips = 0;
  /** How many of the 2*N verdicts picked position 1. */
  let firstPicks = 0;

  for (const pair of pairs) {
    /** Answer a is shown first. */
    const orig = await judge(pair.question, pair.a, pair.b);
    /** Answer b is shown first. */
    const swapped = await judge(pair.question, pair.b, pair.a);

    const origWinner = winnerWhenOriginalOrder(orig);
    const swappedWinner = winnerWhenSwappedOrder(swapped);

    /**
     * TODO 2: update the three counters for this pair.
     * agree += 1 when origWinner === pair.human
     * flips += 1 when origWinner !== swappedWinner
     * firstPicks += 1 for each of orig and swapped equal to 'first'
     */
  }

  const n = pairs.length;
  /**
   * TODO 3: print percentages.
   * agreement = agree / n, flip rate = flips / n, first-position rate = firstPicks / (2 * n).
   */
  console.log({
    n,
    agree,
    flips,
    firstPicks,
  });

  /**
   * TODO 4 (comment): why can't you conclude much from 6 easy pairs? How many labeled pairs
   * would you want before letting this judge gate a release, and what agreement would you require?
   */
}

main();

/**
 * Stretch: make the pairs HARDER (two plausible answers of different quality) and see whether bias shows up.
 */

/**
 * REFLECTION (a model answer is in labs/ANSWERS.md)
 *
 * 1. (TODO 4) Why can't you conclude much from 6 easy pairs?
 *
 * 2. How many labeled pairs would you want before this judge can gate a release, and what would you require?
 *
 * 3. Suppose the flip rate came out at 40%. What do you do first?
 *
 * 4. Why do we judge each pair in BOTH orders instead of once?
 */
