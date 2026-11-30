// LAB 00 · Build an agent loop by hand.   (~45 min, needs an API key)
//
// ═══ 1. THE BIG PICTURE ═══════════════════════════════════════════════════════════════════════════════════════════
// - You want Claude to answer: "Where is my order A-1001? And what about A-1002?"
// - Claude cannot look up orders. Only YOUR code can (here: a tiny fake database in getOrderStatus()).
// - So the conversation is a back-and-forth:
//     Claude says "please run get_order_status for A-1001"  ->  your code runs it  ->  you tell Claude the result
//     ... and repeat until Claude has everything it needs and writes the final answer.
// - That back-and-forth, written as a `for` loop, IS an agent. Frameworks (Agent SDK, Managed Agents) just hide it.
// - The question this lab answers: what exactly must my code send back each turn so Claude can continue?
//
// ═══ 2. WORDS USED IN THIS LAB ════════════════════════════════════════════════════════════════════════════════════
// - tool         : a function you describe to Claude (name, description, input_schema) so it can ASK you to run it.
// - input_schema : a JSON Schema listing the tool's arguments, e.g. { order_id: string }.
// - message      : one entry in the conversation: { role: 'user' | 'assistant', content: ... }.
// - messages     : the array of ALL messages so far. The API remembers nothing ("stateless"), so this array is Claude's
//                  only memory and you resend all of it on every call.
// - content block: a piece of a message's content. Claude's reply (`res.content`) is an ARRAY of blocks, not a string.
//                  Block types used here: 'text' (words) and 'tool_use' (a request to run a tool).
// - tool_use     : a block in Claude's reply: "run THIS tool with THESE inputs". It has a unique `id` (e.g. 'toolu_01A...').
// - tool_result  : a block you send back in a USER message with your tool's output. Its `tool_use_id` must equal the
//                  `id` of the tool_use it answers. That is how Claude knows which answer belongs to which request.
// - stop_reason  : WHY Claude stopped writing. 'tool_use' = "I need a tool run, then call me again".
//                  'end_turn' = "I'm finished". Your code branches on this.
// - turn         : one trip around the loop = one API call. turn 0 is the first call.
// - MAX_TURNS    : a safety cap (5 here). Without it a bug could loop forever and run up the bill.
// - usage        : token counts the API reports per call (input_tokens, output_tokens). Tokens = what you pay for.
//
// ═══ 3. THE SETUP (what is real, what is fake) ═══════════════════════════════════════════════════════════════════
// - REAL: the call to Claude (client.messages.create). It costs a few cents at most (cheap model, 5-turn cap).
// - FAKE: the order "database" is a 2-entry object: A-1001 = 'shipped', A-1002 = 'processing', anything else 'not found'.
// - One tool only: get_order_status. Real systems have many tools, but the loop is identical.
// - Output varies between runs: Claude's wording and sometimes the number of turns differ. The shape below is stable.
//
// ═══ 4. WORKED EXAMPLE: one trip around the loop ══════════════════════════════════════════════════════════════════
// (Illustrative. The ids and exact wording you see will differ.)
//
//   turn 0   messages we send : [ user: "Where is my order A-1001? And what about A-1002?" ]
//            Claude replies   : stop_reason = 'tool_use', content = [
//                                 text:     "Let me check both orders."
//                                 tool_use: id 'toolu_A', input { order_id: 'A-1001' }
//                                 tool_use: id 'toolu_B', input { order_id: 'A-1002' }   <- several in ONE reply is normal
//                               ]
//            We then append   : assistant: (Claude's whole reply, exactly as received)     <- TODO 1
//                               user: [ tool_result toolu_A -> 'shipped',
//                                       tool_result toolu_B -> 'processing' ]              <- TODO 3
//
//   turn 1   messages we send : 3 messages now (user question, assistant reply, user tool results)
//            Claude replies   : stop_reason = 'end_turn', content = [ text: "A-1001 has shipped; A-1002 is processing." ]
//            We print the text and return.                                                 <- TODO 2
//
// - Notice: input tokens on turn 1 are higher than on turn 0, because turn 1 resends everything from turn 0 plus more.
// - Claude might instead ask for one order per turn. Then you see 3 turns, not 2. Both are fine.
//
// ═══ 5. YOUR 3 TODOs (they chain together) ════════════════════════════════════════════════════════════════════════
//   Claude replies --TODO 1--> reply saved in history --TODO 2--> finished? print & stop --TODO 3--> tool results added --> next turn
//
//   TODO 1  save Claude's reply   Append { role: 'assistant', content: res.content } to `messages`.
//                                 WHY: the tool_results you send later must point at a tool_use that is IN the history.
//                                      If you skip this, the API rejects the next call (see QUIZ Q1).
//   TODO 2  stop when finished    If res.stop_reason is not 'tool_use': print the text blocks, then `return`.
//                                 WHY: this is the loop's exit. No tool wanted = Claude has given its final answer.
//                                 Why not just check "is there text"? Claude often writes text AND asks for a tool.
//   TODO 3  run tools, reply      For EVERY tool_use block: run getOrderStatus, wrap the string in a tool_result with
//                                 the block's id, then push ONE user message holding all the results.
//                                 WHY: this is how Claude "sees" the tool's output. One reply can hold several
//                                      tool_use blocks, and every one needs an answer or the API rejects the call.
//   Order inside one turn matters: TODO 1 first (history gets the assistant message), TODO 3 last (history gets the
//   user message). Together they keep the roles alternating: user, assistant, user, assistant...
//
// ═══ 6. DONE WHEN ═════════════════════════════════════════════════════════════════════════════════════════════════
// - The script runs without throwing, and prints lines like:
//     turn 0: stop_reason=tool_use { input_tokens: ..., output_tokens: ... }
//     turn 1: stop_reason=end_turn { input_tokens: ..., output_tokens: ... }
//     <a sentence saying A-1001 shipped and A-1002 is processing>
// - The last text mentions BOTH orders, with the right statuses (shipped / processing).
// - It does NOT print "Gave up: hit MAX_TURNS". If it does, the loop is not feeding tool results back correctly.
// - input_tokens on the last turn is bigger than on turn 0 (history growth, see the Stretch at the bottom).
// - You can answer the reflection questions at the bottom.
//
// ═══ 7. STUCK? ════════════════════════════════════════════════════════════════════════════════════════════════════
// Open 00-foundations/README.md → topic 5 "Tool use and the agent loop" (and topic 6 for stop_reason).
// Hint ladder: API error says a tool_result has no matching tool_use      -> you skipped TODO 1 (assistant reply not saved).
//              API error says a tool_use has no tool_result                -> TODO 3 answered only some of the tool_use blocks.
//              Loops until MAX_TURNS                                       -> TODO 3 must push a user message of tool_result blocks.
//              TypeScript says `input` is unknown -> cast it: block.input as { order_id: string }.
// Run: node --env-file=.env 00-foundations/lab.ts
import type Anthropic from '@anthropic-ai/sdk';
import { client, MODELS } from '../lib/client.ts';

const tools: Anthropic.Tool[] = [
  {
    name: 'get_order_status',
    description: 'Look up the status of one order by its id (like "A-1001"). Returns a short status string.',
    input_schema: {
      type: 'object',
      properties: { order_id: { type: 'string', description: 'The order id, e.g. A-1001' } },
      required: ['order_id'],
    },
  },
];

// The "real" tool. Claude never runs this, only your code does.
function getOrderStatus(orderId: string): string {
  const db: Record<string, string> = { 'A-1001': 'shipped', 'A-1002': 'processing' };
  return db[orderId] ?? 'not found';
}

async function main() {
  const messages: Anthropic.MessageParam[] = [
    { role: 'user', content: 'Where is my order A-1001? And what about A-1002?' },
  ];

  const MAX_TURNS = 5; // always cap the loop, an unbounded loop is a cost incident waiting to happen
  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const res = await client.messages.create({
      model: MODELS.cheap,
      max_tokens: 1024,
      tools,
      messages
    });
    console.log(`turn ${turn}: stop_reason=${res.stop_reason}`, res.usage);

    // TODO 1: append Claude's reply to `messages` as { role: 'assistant', content: res.content }.
    //         (Without this, the next call has no memory of asking for the tool.)
    //         WHY: the API is stateless, and a tool_result (TODO 3) must answer a tool_use that is already in the history.
    messages.push({
      role: 'assistant',
      content: res.content
    });
    // TODO 2: if res.stop_reason is NOT 'tool_use', Claude is done:
    //         print the text blocks (res.content items with type === 'text') and return.
    //         WHY: this is the loop's exit. Claude can write text AND ask for a tool in one reply, so check stop_reason, not "is there text".
    if (res.stop_reason !== 'tool_use') {
      const text = res.content
        .filter((block) => block.type === 'text')
        .map((block) => block.text)
        .join('\n');
      console.log(text);
      return;
    }

    // TODO 3: otherwise, for EVERY block with type === 'tool_use' (there can be several in one reply):
    //         - run getOrderStatus(block.input.order_id)   (input is typed `unknown`, cast it)
    //         - build { type: 'tool_result', tool_use_id: block.id, content: <the string> }
    //         then append ONE user message whose content is the array of all tool_result blocks.
    //         WHY: this is how Claude "sees" the tool output. Every tool_use needs its own tool_result, all inside one user message.
    const results: Anthropic.ToolResultBlockParam[] = [];
    for (const block of res.content) {
      if (block.type === 'tool_use') {
        const input = block.input as { order_id: string};

        results.push({
          type: 'tool_result',
          tool_use_id: block.id,
          content: getOrderStatus(input.order_id),
        });
      }
    }
    messages.push({ role: 'user', content: results });
  }
  console.log('Gave up: hit MAX_TURNS');
}

main();

// Stretch (10 min): print how many turns it took and total input/output tokens.
// Notice that input tokens grow every turn. That growth is the root of the cost and context problems in Domains 1 and 6.
//
// ═══ REFLECTION (answer in your own words; hints point to README topics) ══════════════════════════════════════════
// 1. Claude asked for A-1001 and A-1002 in the same reply. What would the API do if you sent a tool_result for only one?
//    (Good answer: it rejects the request, because every tool_use needs a result. README topic 5.)
// 2. What would you see if you removed TODO 1 (never saved Claude's reply)? Which exact rule is broken?
//    (Good answer: a tool_result with no matching tool_use in the history. Quiz Q1 is this case.)
// 3. If stop_reason were 'max_tokens' instead, would your loop do the right thing? What should it do?
//    (Good answer: your TODO 2 treats it as "finished" and prints a cut-off answer. README topic 6: raise the cap or ask shorter.)
// 4. Why does input_tokens grow every turn even though you only add a few lines?
//    (Good answer: stateless API, the whole history is resent each turn. README topics 3 and 4.)
// Model answers: there is no ANSWERS.md for this lab; the hints above plus the README topics are the answer key.
