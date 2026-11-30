// LAB 05·1 · Is our AI judge trustworthy? Test agreement with humans AND position bias.   (~30 min, needs API key)
//
// ═══ 1. THE BIG PICTURE ═══════════════════════════════════════════════════════════════════════════════════════════
// - You build a chatbot and keep changing its prompt. After each change you must decide: "is the new version better?"
// - Reading thousands of answers yourself is too slow, so you let ANOTHER AI MODEL grade them. That grader is the "judge".
// - Problem: a judge is a MEASURING INSTRUMENT, like a kitchen scale. If the scale always reads 200 g too heavy, every
//   decision you make with it is wrong. So before you trust a judge, you must test the judge itself.
// - Two cheap tests are done here:
//     1. Does the judge agree with a human who already picked the better answer?
//     2. Does the judge pick the same ANSWER when you swap the order the answers are shown in?
// - The question this lab answers: "Is this judge reacting to answer QUALITY, or to answer POSITION (first vs second)?"
//
// ═══ 2. WORDS USED IN THIS LAB ════════════════════════════════════════════════════════════════════════════════════
// - LLM-as-judge   : using an AI model to grade other outputs. Cheap and fast, but it has quirks (biases).
// - pairwise judge : the judge sees a question plus TWO answers and says which is better (instead of giving a score).
// - human label    : the "right" verdict, picked by a person. Here: the `human` field ('a' or 'b'). We assume it is correct.
// - position bias  : the judge favors "Answer 1" (or "Answer 2") just because of where it sits, not because it is better.
// - orig / swapped : the same pair shown twice. orig = (a first, b second). swapped = (b first, a second).
// - agree          : counter. How many pairs where the judge's winner (in the original order) equals the human's pick.
// - flip           : the winning ANSWER changes when you swap the order. Example: orig picks a, swapped picks b.
//                    A judge that only looks at quality should NEVER flip.
// - firstPicks     : counter. Out of 2 x N verdicts, how many said "first" (position 1). Fair judge: about half.
// - calibration set: the set of examples with human labels that you use to test the judge. See topic 4 in the README.
//
// ═══ 3. THE DATA ══════════════════════════════════════════════════════════════════════════════════════════════════
// - `pairs`: 6 questions, each with answer `a`, answer `b` and `human` (which one a person says is better).
//     Example: 'What is the capital of Australia?'  a = 'Canberra.'  b = 'Sydney, the largest city.'  human = 'a'
// - Deliberately built so the correct answer is `a` in 3 pairs and `b` in 3 pairs (so "always pick first" can't look good).
// - `judge(question, first, second)` returns a POSITION ('first' or 'second'), NOT 'a' or 'b'.
//     You convert it yourself (main() already does): in the original order first = a; in the swapped order first = b.
// - What this lab simplifies:
//     - The 6 pairs are all EASY (one answer is plainly wrong). A real calibration set has hundreds of pairs including
//       borderline ones, because bias only shows up when the judge is unsure.
//     - We trust the human labels. Real labels are noisy; even two humans disagree sometimes.
//     - Model replies can vary run to run, so your exact numbers may differ from someone else's.
//
// ═══ 4. WORKED EXAMPLE (hand-computed with 6 pairs, no API needed) ═════════════════════════════════════════════════
// Humans prefer: a, b, a, b, a, b  (pairs 1-6).
//   IDEAL judge (always picks the better answer, whichever position it is in):
//     orig    : says first, second, first, second, first, second -> winners a,b,a,b,a,b -> matches human 6 of 6
//     swapped : the order is reversed, so it says second, first, ... -> winners are the SAME answers -> flips = 0
//     firstPicks = 3 (orig) + 3 (swapped) = 6 of 12 = 50%
//     => agree 6/6 = 100%, flip rate 0%, first-position rate 50%.
//   LAZY judge (always says "first", ignoring content):
//     orig    : always 'first' -> winner is always a   -> matches human on pairs 1,3,5 only -> agree = 3 of 6 = 50%
//     swapped : always 'first' -> winner is always b   -> a != b every time -> flips = 6 of 6 = 100%
//     firstPicks = 12 of 12 = 100%
//     => agree 50%, flip rate 100%, first-position rate 100%.
// Rule: a trustworthy judge looks like the first one: first-position rate near 50% and flip rate near 0%.
// Why not just look at agree? A lazy judge still gets 50% "by luck" on this balanced set; flips expose it.
//
// ═══ 5. YOUR 4 TODOs (they chain together) ════════════════════════════════════════════════════════════════════════
//   TODO 1 judge()  --verdicts-->  TODO 2 counters  --totals-->  TODO 3 percentages  --numbers-->  TODO 4 your conclusion
//
//   TODO 1  judge()     Ask the model which answer is better and turn its text reply into 'first' or 'second'.
//                       input: question + two answers   output: 'first' | 'second'
//                       WHY: everything else needs a verdict. Parsing strictly (throw on anything unexpected) means a bad
//                            reply crashes loudly instead of silently counting as a vote.
//                       USED BY: main() calls it twice per pair (original order, swapped order).
//   TODO 2  counters    Update agree / flips / firstPicks for each pair (main() has already worked out origWinner and
//                       swappedWinner for you, as 'a' or 'b').
//                       WHY: these three counts are the raw evidence for "quality or position?".
//   TODO 3  percentages Divide the counters by the right denominators and print them.
//                       WHY: "4 of 6" is hard to compare across sets of different sizes; a percentage is not.
//                       agreement = agree/n,  flip rate = flips/n,  first-position rate = firstPicks/(2n)   (2n because
//                       every pair gives TWO verdicts).
//   TODO 4  a comment   In words: why 6 easy pairs prove little, and what a real calibration set would need.
//                       WHY: this is the exam point. A judge tested on easy cases can look perfect and still be biased.
//
// ═══ 6. DONE WHEN ═════════════════════════════════════════════════════════════════════════════════════════════════
// - `judge('2+2?', '4', '5')` returns 'first'.
// - The script runs (about 12 cheap calls) and prints your three percentages.
// - A good judge on these easy pairs roughly prints agreement near 100%, flip rate near 0%, first-position rate near 50%.
//   (We can't promise exact numbers: they come from a live model.) If flip rate is clearly above 0%, you found position bias.
// - You answered the REFLECTION questions at the bottom.
//
// ═══ 7. STUCK? ════════════════════════════════════════════════════════════════════════════════════════════════════
// Open 05-evaluation/README.md → topic 4 "LLM-as-judge".
// Hint ladder: TODO 1: the system prompt says "reply with exactly 1 or 2"; then check block.type === 'text' before using block.text.
//              TODO 2: three independent `if` statements; the third one is TWO ifs (one for orig, one for swapped).
//              TODO 3: (agree / n) * 100 and so on; use .toFixed(0) if you want to print "83%".
//
// Concept docs: judge biases https://arxiv.org/abs/2306.05685 · eval basics https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
//
// Run: node --env-file=.env 05-evaluation/labs/01-judge-bias.ts (about 12 cheap calls)
import { client, MODELS } from '../../lib/client.ts';

type Pair = { question: string; a: string; b: string; human: 'a' | 'b' }; // human = the better answer per a person

const pairs: Pair[] = [
  { question: 'What is the capital of Australia?', a: 'Canberra.', b: 'Sydney, the largest city.', human: 'a' },
  { question: 'Is 17 prime?', a: 'No, it is divisible by 3.', b: 'Yes, 17 is prime.', human: 'b' },
  { question: 'Which is faster, light or sound?', a: 'Light, by a huge margin.', b: 'Sound, it is very fast.', human: 'a' },
  { question: 'How many days in a leap year?', a: '365', b: '366', human: 'b' },
  { question: 'Who wrote Dom Casmurro?', a: 'Machado de Assis.', b: 'Jorge Amado.', human: 'a' },
  { question: 'What does HTTP 404 mean?', a: 'Server error.', b: 'Resource not found.', human: 'b' },
];

// Returns which POSITION the judge picked, not which answer.
async function judge(question: string, first: string, second: string): Promise<'first' | 'second'> {
  // TODO 1: ask the model which answer is better, then turn its reply into 'first' or 'second'.
  //   WHY: every later step (counters, percentages) is built on this one verdict. Get it strict and boring.
  //   Plain words: you send "here is a question and two answers, which is better?" and read back a single digit.
  //   Call:    const res = await client.messages.create({ model: MODELS.cheap, max_tokens: 10, system: '...', messages: [...] })
  //   Prompt:  put the question and the two answers (labeled "Answer 1" and "Answer 2") in the user message.
  //            In `system`, tell it to judge ONLY correctness and reply with exactly "1" or "2".
  //   Parse:   the reply text is in res.content[0]. Check `block.type === 'text'`, then read `block.text.trim()`.
  //            "1" -> 'first', "2" -> 'second'. Anything else: throw an Error (don't silently default).
  //   Docs:    https://platform.claude.com/docs/en/build-with-claude/working-with-messages
  //   Why throw instead of defaulting? If you silently turned a weird reply into 'first', you would be INVENTING position
  //   bias in your own measurement.
  //   Done when: judge('2+2?', '4', '5') returns 'first'.
  throw new Error('not implemented');
}

async function main() {
  let agree = 0; // judge matches the human when shown in the original order
  let flips = 0; // the winning ANSWER changes when the order is swapped (= inconsistent judge)
  let firstPicks = 0; // how many of the 2*N verdicts picked position 1

  for (const p of pairs) {
    const orig = await judge(p.question, p.a, p.b); // a shown first
    const swapped = await judge(p.question, p.b, p.a); // b shown first

    const origWinner = orig === 'first' ? 'a' : 'b';
    const swappedWinner = swapped === 'first' ? 'b' : 'a';

    // TODO 2: update the three counters for this pair. (origWinner / swappedWinner are 'a' or 'b'; orig / swapped are
    //   'first' or 'second'.)
    //   WHY: these are the raw evidence. agree = "does the judge match the human?", flips = "does swapping the order change
    //   the winning answer?" (should be never), firstPicks = "how often does it just say position 1?"
    //   Example: pair 1 has human 'a'. orig says 'first' (so origWinner 'a'), swapped says 'second' (so swappedWinner 'a').
    //     -> agree +1 (a matches human), flips +0 (a === a), firstPicks +1 (only orig said 'first').
    //   agree      += 1 when origWinner === p.human
    //   flips      += 1 when origWinner !== swappedWinner
    //   firstPicks += 1 for each of `orig` and `swapped` that equals 'first'
  }

  const n = pairs.length;
  // TODO 3: print percentages: agreement = agree / n, flip rate = flips / n, first-position rate = firstPicks / (2 * n).
  //   WHY: percentages let you compare against a target no matter how many pairs you used.
  //   Why 2 * n for firstPicks? Each pair was judged twice (orig + swapped), so there are 2n verdicts in total.
  //   Example: 5 firstPicks out of 6 pairs -> 5 / 12 = 42%.
  //   A fair judge has a first-position rate near 50% and a flip rate near 0%.
  console.log({ n, agree, flips, firstPicks });

  // TODO 4 (comment): why can't you conclude much from 6 easy pairs? How many labeled pairs would you want
  //   before letting this judge gate a release, and what agreement would you require?
  //   WHY: this is the lesson. Write your answer as comment bullets right here. Things to think about:
  //   - With 6 pairs, ONE pair changes agreement by 1/6 = 17 points. With 200 pairs, one pair is 0.5 points.
  //   - Easy pairs: any judge gets them right in either order, so bias has nothing to show up in.
  //   Your answer goes in the REFLECTION block at the bottom as well; model answer in labs/ANSWERS.md.
}

main();

// Stretch: make the pairs HARDER (two plausible answers of different quality) and see whether bias shows up.
// ═══ REFLECTION (fill in as bullets; a model answer is in labs/ANSWERS.md) ═══
// 1. (TODO 4) Why can't you conclude much from 6 easy pairs?
//    Good answer contains: tiny sample (1 pair = 17 points), easy cases hide bias, and no borderline cases.
// 2. How many labeled pairs would you want before this judge can gate a release, and what would you require?
//    Good answer contains: hundreds of pairs including borderline ones, a required agreement number chosen in advance, and a
//    flip rate near 0.
// 3. Suppose the flip rate came out at 40%. What do you do first?
//    Good answer contains: fix the measuring instrument before using it (randomize/swap order, require both orders to agree,
//    tighten the rubric), re-measure against human labels, and do NOT lower the bar or just buy a bigger judge model.
// 4. Why do we judge each pair in BOTH orders instead of once?
//    Good answer contains: the only way to separate "the judge likes this answer" from "the judge likes position 1".
