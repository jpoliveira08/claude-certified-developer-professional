// LAB 01·3 · Put a long-running agent on a context diet.   (~20 min, offline, optional extra)
//
// ═══ 1. THE BIG PICTURE ═══════════════════════════════════════════════════════════════════════════════════════════
// - A research agent works in rounds: it asks for a tool (a web search), your code runs it, the result goes back to it.
// - The API remembers nothing, so EVERY call resends the whole conversation. After 12 rounds that is ~38,000 tokens.
// - Your budget per call is 15,000 tokens. Over budget = slower, pricier, and eventually the call fails.
// - Most of the weight is old search results (~3000 tokens each) that the agent no longer needs.
// - A teammate says "just delete the oldest messages". That sounds fine, but it can BREAK the conversation.
// - The question: how do you shrink the history safely? (Answer: "context editing": blank out old results, keep structure.)
//
// ═══ 2. WORDS USED IN THIS LAB ════════════════════════════════════════════════════════════════════════════════════
// - token       : a chunk of text (~3/4 of a word). Size and cost are counted in tokens.
// - context     : everything sent to the model on one call (all the messages so far).
// - tool_use    : a block in an ASSISTANT message: "please run this tool with these inputs". It has an id (e.g. 't3').
// - tool_result : a block in the next USER message: the tool's output. It carries the SAME id as its tool_use.
// - pairing     : the API's rule that every tool_use must have its tool_result, and every tool_result its tool_use.
//                 If one half is missing the API rejects the whole request.
// - placeholder : a tiny stand-in text ('[cleared]') that replaces a big result's content.
//
// ═══ 3. THE DATA ═══════════════════════════════════════════════════════════════════════════════════════════════════
// - `history` is built for you: 1 user question, then 12 rounds of [assistant text + tool_use] and [user tool_result].
// - Each block has `tokens` (its size). `total()` adds them up, so you can see the effect of your change.
// - Block sizes are made up: text ~100 tokens, tool_use 60, tool_result 3000.
//
// ═══ 4. WORKED EXAMPLE (tiny) ═════════════════════════════════════════════════════════════════════════════════════
// Three rounds, keepLast = 1:
//   before:  result t1 (3000)   result t2 (3000)   result t3 (3000)
//   after:   result t1 (  20)   result t2 (  20)   result t3 (3000)     <- only the NEWEST keeps its full content
// Every tool_use is still there, and so is every tool_result, so the pairing is intact.
//
// ═══ 5. YOUR TODO ═════════════════════════════════════════════════════════════════════════════════════════════════
//   TODO  clearOldToolResults(history, keepLast)   returns a NEW history (don't change the original):
//     - count how many tool_result blocks exist (call it n)
//     - walk the history again; the first n - keepLast tool results are "old": replace content with '[cleared]', tokens 20
//     - the last `keepLast` results, all text blocks and all tool_use blocks stay exactly as they are
//     - never delete a block
//   WHY: shrinking sizes (not removing blocks) keeps the pairing valid, so the API accepts the history.
//
// ═══ 6. DONE WHEN ═════════════════════════════════════════════════════════════════════════════════════════════════
// - All checks pass. A correct run prints about:  before: 38260 tokens, after: 8460 tokens.
// - The last check (naive delete BREAKS pairing) is an experiment: it should PASS because the delete is shown to be broken.
// - You can answer the 3 questions at the bottom (model answers in labs/ANSWERS.md).
//
// ═══ 7. STUCK? ════════════════════════════════════════════════════════════════════════════════════════════════════
// Open 01-agent-architecture/README.md → topic 4 "Context and memory".
// Hint ladder: first compute `n`. Then use a counter `seen` that goes up by 1 each time you meet a tool_result.
//              A result is old when `seen < n - keepLast`.
// Run: node 01-agent-architecture/labs/03-context-diet.ts
import { check, finish } from '../../lib/sim.ts';

type Block = { kind: 'text' | 'tool_use' | 'tool_result'; toolId?: string; tokens: number; content: string };
type Message = { role: 'user' | 'assistant'; blocks: Block[] };

// 12 rounds: user asks / assistant calls a tool / user message carries the (big) tool result.
const history: Message[] = [{ role: 'user', blocks: [{ kind: 'text', tokens: 100, content: 'Research topic X thoroughly.' }] }];
for (let i = 1; i <= 12; i++) {
  history.push({ role: 'assistant', blocks: [
    { kind: 'text', tokens: 120, content: `Step ${i}: searching` },
    { kind: 'tool_use', toolId: `t${i}`, tokens: 60, content: `search(query ${i})` },
  ] });
  history.push({ role: 'user', blocks: [{ kind: 'tool_result', toolId: `t${i}`, tokens: 3000, content: `<3000 tokens of search results ${i}>` }] });
}

const total = (h: Message[]) => h.reduce((sum, m) => sum + m.blocks.reduce((s, b) => s + b.tokens, 0), 0);

function clearOldToolResults(h: Message[], keepLast: number): Message[] {
  // TODO: return a NEW history (don't mutate `h`: other code still needs the original to compare against).
  //   1. Find the tool_result blocks in order (look at every message's blocks where kind === 'tool_result').
  //   2. All but the last `keepLast` of them become { ...block, tokens: 20, content: '[cleared]' }.
  //      (Keep `toolId` so the pairing with its tool_use survives: the spread `...block` does that for you.)
  //   3. Everything else is copied unchanged.
  //   Tip: count tool results first (`const n = ...`), then walk again with a counter `seen`; a result is old when seen < n - keepLast.
  //   Example with n = 12 and keepLast = 2: results #1..#10 are old (cleared), #11 and #12 are kept.
  const n = h.flatMap((m) => m.blocks).filter((b) => b.kind === 'tool_result').length; // how many results exist
  let seen = 0; // how many results we have walked past to far

  return h.map((m) => ({
    ...m,
    blocks: m.blocks.map((b) => {
      if (b.kind !== 'tool_result') {
        return b
      }
      const old = seen < n - keepLast; // everything except the last keepLast is old
      seen++;

      return old ? {...b, tokens: 20, content: '[cleared]'} : b;
    })
  }));
}

// Is this history still valid for the API? Every tool_use needs a tool_result with the same id.
function pairingValid(h: Message[]): boolean {
  const uses = new Set<string>();
  const results = new Set<string>();
  for (const m of h) for (const b of m.blocks) {
    if (b.kind === 'tool_use' && b.toolId) uses.add(b.toolId);
    if (b.kind === 'tool_result' && b.toolId) results.add(b.toolId);
  }
  // both directions: a tool_use without a result is invalid, and so is a result without its tool_use
  return [...uses].every((id) => results.has(id)) && [...results].every((id) => uses.has(id));
}

console.log('before:', total(history), 'tokens');
const edited = clearOldToolResults(history, 2);
console.log('after: ', total(edited), 'tokens');

check('under the 15k budget', total(edited) <= 15_000, `(${total(edited)})`);
check('every tool_use still has its tool_result (and vice versa)', pairingValid(edited));
check('last 2 results untouched', edited.flatMap((m) => m.blocks).filter((b) => b.kind === 'tool_result').slice(-2).every((b) => b.tokens === 3000));
check('assistant text untouched', edited.filter((m) => m.role === 'assistant').every((m) => m.blocks[0]!.content.startsWith('Step')));
check('original history not mutated', total(history) > 35_000);

// ---- Experiment: the "just delete the oldest messages" approach ----
const naive = history.slice(Math.floor(history.length / 2)); // drops the first half
check('naive delete BREAKS tool pairing (that is why we do not do it)', !pairingValid(naive));
finish();

// ═══ REFLECTION (answer in comments; model answers are in labs/ANSWERS.md) ═══
// 1. Why does the naive delete break?
//    (Good answer: names the exact thing that gets cut. Hint: the first half of the 25 messages ends right after an
//     assistant message that holds a tool_use. Which message holds its tool_result, and is it still there?)
// A: It could slice between an assistant message holding a tool_use and the user message holding its tool_result

// 2. Prompt caching ("reuse the already-processed beginning of the prompt at a lower price") matches the START of the
//    prompt. What happens to your cache when you rewrite old messages?
//    (Good answer: says whether the cache still matches, and who pays. Hint: folder 06. Real context editing and
//     compaction are designed so this happens rarely, not on every turn.)
// A: Prompt caching matches the start of the prompt, so changing old messages,
// changes the start, cache is not valid and the user pays the full price

// 3. Which facts did clearing throw away? Where would you store the important ones?
//    (Good answer: says the detail is gone for good, and names the place to save facts BEFORE clearing. Hint: memory tool.)
// A: details of old search results, we can save in a memory tool (or
// our own store)
