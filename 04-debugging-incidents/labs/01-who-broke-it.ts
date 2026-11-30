// LAB 04·1 · Four wrong answers, four different culprits.   (~25 min, offline)
//
// ═══ 1. THE BIG PICTURE ═══════════════════════════════════════════════════════════════════════════════════════════
// - You run an AI assistant. Four users complained: "the assistant gave a wrong answer".
// - Everyone's first reaction is "the model is wrong, rewrite the prompt / buy a bigger model".
// - But an answer passes through several stages, and a mistake at ANY stage ends up as a wrong final answer:
//     1. DATA     : retrieval / a worker agent finds the information            (upstream)
//     2. TOOLS    : the assistant calls functions (price lookup, search...)      (tools)
//     3. HARNESS  : YOUR code that sits around the model: it cuts, reformats and passes the text on   (contextSeen)
//     4. MODEL    : Claude reads what it was given and writes the answer         (finalAnswer)
// - Fixing the wrong stage wastes time and can break things that worked. So debugging means finding WHERE the
//   problem STARTED, not where it became visible.
// - The one question this lab answers: "for each of these four tickets, which stage is the culprit?"
//
// ═══ 2. WORDS USED IN THIS LAB ════════════════════════════════════════════════════════════════════════════════════
// - trace       : the saved record of one request: what went in, what each stage did, what came out.
// - culprit     : the stage where the problem started. One of 'tool' | 'data' | 'harness' | 'model'.
// - harness     : all the code YOU wrote around the model (builds the prompt, truncates long text, keeps history...).
//                 It is not the model, and it is not a tool. Bugs here are common and invisible in the final answer.
// - truncation  : cutting text short (e.g. "keep only the first 200 characters") to save space.
// - retrieval   : searching a document index for passages to give the model. If the page isn't in the index, it
//                 can't be found.
// - upstream    : text produced BEFORE your harness touched it (the retrieval result, or a worker agent's report).
// - contextSeen : the exact text the MODEL actually received AFTER your harness processed it.
// - goldFact    : the fact a correct answer needs (the "gold" = known-correct reference). Lets code check the trace.
// - Trace fields, one line each:
//     upstream      what retrieval / a worker produced
//     contextSeen   what the model really saw
//     tools         tool calls: name, ok (true/false), and an error message if it failed
//     finalAnswer   what the user got
//
// ═══ 3. THE DATA (and what this lab simplifies) ═══════════════════════════════════════════════════════════════════
// - Four hand-written traces, A to D. Each was built to have exactly ONE culprit:
//     A: policy page missing from the search index  -> the fact never existed upstream
//     B: the pricing tool timed out                 -> the model improvised a price
//     C: a worker's long report was cut to 200 chars -> the fact existed upstream but was cut before the model saw it
//     D: everything delivered fine                  -> the model misread "30 days" as "3 days"
// - SIMPLIFICATIONS (real life is messier):
//     - "Did the model see the fact?" is checked with `text.includes(goldFact)`, an exact-text match.
//       Real facts can be paraphrased ("one month" instead of "30 days"), so real checks are fuzzier.
//     - Each trace has exactly one culprit. Real incidents can have two at once (fix the earliest stage first, re-test).
//     - You get `goldFact` for free. In real life a human (or an eval) must first decide what the right answer was.
//
// ═══ 4. WORKED EXAMPLE (a made-up fifth ticket, not in the lab) ═══════════════════════════════════════════════════
// Ticket E: goldFact = "free shipping over $50".
//   tools = []                                   -> no tool failed, so not 'tool'
//   upstream = "Free shipping over $50 applies." -> the fact DID arrive, so not 'data'
//   contextSeen = "Free shipp"                   -> the model never saw it, so 'harness' (something cut the text)
// The questions are asked in a fixed order, and the FIRST "yes" is the culprit:
//   1. Did a tool report an error?                  yes -> 'tool'
//   2. Was the fact missing from upstream?          yes -> 'data'
//   3. Was the fact lost before reaching the model? yes -> 'harness'
//   4. None of the above (model saw it)?                -> 'model'
// The order matters. Trace B has an empty upstream too, so question 2 would ALSO say yes for B.
// The tool failure is the earlier, more specific cause (the data is missing BECAUSE the tool failed), so it goes first.
//
// ═══ 5. YOUR TODO (one function, four checks inside it) ═══════════════════════════════════════════════════════════
//   diagnose(trace)   input: one Trace   output: 'tool' | 'data' | 'harness' | 'model'
//   WHY: it is the "find the origin before you fix" habit turned into code. Cheapest evidence first.
//   WHAT USES IT: the checks at the bottom run it on A, B, C, D and compare with the expected culprit.
//   Chain: trace  --4 ordered checks-->  one culprit  --(you, afterwards)-->  the right first action (REFLECTION Q1).
//
// ═══ 6. DONE WHEN ═════════════════════════════════════════════════════════════════════════════════════════════════
// - 4 PASS lines (trace A -> data, B -> tool, C -> harness, D -> model) and "All checks passed".
// - Before you implement it, the starter prints 3 FAIL lines and 1 PASS (everything returns 'model', so D passes).
// - You answered the REFLECTION questions at the bottom.
//
// ═══ 7. STUCK? ════════════════════════════════════════════════════════════════════════════════════════════════════
// Open 04-debugging-incidents/README.md → topic 1 "Find where the problem originates".
// Hint ladder: 1. Write the four tests from the TODO comment as four separate `if (...) return ...` lines.
//              2. Put them in different orders and re-run. Which order makes A, B, C, D all pass?
//              3. Ask: if a tool failed, is "data" also true? (Yes: so which must come first?)
// Run: node 04-debugging-incidents/labs/01-who-broke-it.ts
import { check, finish } from '../../lib/sim.ts';

type Trace = {
  id: string;
  goldFact: string;
  upstream: string;
  contextSeen: string;
  tools: { name: string; ok: boolean; error?: string }[];
  finalAnswer: string;
};

const traces: Trace[] = [
  { // A: asked for the refund window; the index didn't have the policy page
    id: 'A', goldFact: '30 days',
    upstream: 'Shipping takes 3-5 business days. Returns require a receipt.',
    contextSeen: 'Shipping takes 3-5 business days. Returns require a receipt.',
    tools: [], finalAnswer: 'Refunds are possible within 14 days.',
  },
  { // B: asked for today's price; the pricing tool timed out and the model improvised
    id: 'B', goldFact: '$49',
    upstream: '',
    contextSeen: 'TOOL get_price failed: timeout',
    tools: [{ name: 'get_price', ok: false, error: 'timeout' }], finalAnswer: 'The price is $39.',
  },
  { // C: a worker agent returned a long report; the orchestrator cut it to 200 chars before the supervisor read it
    id: 'C', goldFact: 'contract expires 2027-03-01',
    upstream: 'Summary of 14 clauses... [800 chars] ...the contract expires 2027-03-01 unless renewed.',
    contextSeen: 'Summary of 14 clauses... [first 200 chars only]',
    tools: [], finalAnswer: 'The contract has no stated expiry date.',
  },
  { // D: everything was delivered correctly; the model still misread it
    id: 'D', goldFact: '30 days',
    upstream: 'Our refund window is 30 days from delivery.',
    contextSeen: 'Our refund window is 30 days from delivery.',
    tools: [], finalAnswer: 'You have 3 days to request a refund.',
  },
];

type Culprit = 'tool' | 'data' | 'harness' | 'model';

function diagnose(t: Trace): Culprit {
  // TODO: apply the four checks in an order that gets A, B, C, D right.
  //   WHAT: return the FIRST culprit whose evidence is present. Ask the questions from the worked example, in order.
  //   WHY ORDER MATTERS: the checks overlap. If a tool failed, the fact is also missing upstream, so the 'data'
  //   test would match too. You want the earlier, more specific cause, so explicit error evidence goes first.
  //   Useful tests (copy these into `if` statements):
  //     t.tools.some((x) => !x.ok)                       -> a tool failed
  //     !t.upstream.includes(t.goldFact)                  -> the fact never arrived upstream
  //     t.upstream.includes(t.goldFact) && !t.contextSeen.includes(t.goldFact)   -> lost by the harness
  //     t.contextSeen.includes(t.goldFact)                -> model saw it
  //   Hint: trace B has an empty upstream too, so "data" would also match it. Which check must come first?
  //   Last line stays as the fallback: if nothing above matched, the model saw the fact and still got it wrong.
  return 'model';
}

const expected: Record<string, Culprit> = { A: 'data', B: 'tool', C: 'harness', D: 'model' };
for (const t of traces) check(`trace ${t.id} -> ${expected[t.id]}`, diagnose(t) === expected[t.id], `(got ${diagnose(t)})`);
finish();

// ═══ REFLECTION (answer in comments, as bullets; model answers are in labs/ANSWERS.md) ═══
// 1. For each ticket, what is the FIRST thing you'd do? (A: ?, B: ?, C: ?, D: ?)
//    Options: fix ingestion / add timeout+retry+error handling / raise the truncation limit or summarize properly /
//    add an eval case + try a clearer prompt.
//    A good answer contains: one action per ticket that targets the culprit your code returned (not "rewrite the prompt").
// 2. Which ticket would "rewrite the system prompt" have fixed? What would it have cost you in the other three?
//    A good answer contains: exactly one ticket (the one where the model SAW the fact), plus the idea that a prompt
//    change cannot supply missing data, fix a timeout, or un-cut text, and can introduce regressions elsewhere.
// 3. Why is it important to log `contextSeen` (what the model actually received), not just the original inputs?
//    A good answer contains: "the harness changes the inputs before the model sees them", and which ticket
//    would be impossible to tell apart from a model error without it.