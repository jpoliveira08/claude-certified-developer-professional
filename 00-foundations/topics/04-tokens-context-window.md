# Topic 4 · Tokens and the context window

Module: [00 Foundations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- A **token** is a chunk of text, roughly three-quarters of an English word. So 1,000 words is about 1,300 tokens. You are billed per token.
- **Input** tokens are everything you send: `system`, `messages`, tool definitions and tool results. **Output** tokens are what Claude writes. Output tokens cost more.
- The **context window** is the maximum number of tokens one call can hold. Input and reply share it.
- Example: a research agent makes 12 tool rounds. Each tool result is about 3,000 tokens. By round 12 it resends about 11 earlier results (33,000 tokens) plus about 5,000 tokens of prompt and tool definitions (assumed numbers), so about 38,000 input tokens. Every earlier round is paid for again.
- Common confusion: the window counts input and output together, so a huge prompt leaves less room for the reply.

## How to spot it in a scenario
- "Cost per call keeps rising through a long agent run." The history is growing, and every call pays for all of it.
- "The request is rejected as too large," with input and reply numbers given. The window is the limit being hit.
- "Tool results are huge" or "the tool returns the full database row." Large results go into every later call.
- "Output is cheap, so long prompts do not matter." The wrong assumption: input is billed on every call.

## How to solve it
1. Estimate input per call: `system` + tools + history + the newest tool results. *Why:* input is what both the window and the bill count.
2. Check the room for the reply: input plus `max_tokens` must fit the window. *Why:* a big prompt leaves less room, so the reply can be cut or the call fails.
3. Shrink what you resend: drop old turns, summarize them, or return only the fields the model needs from each tool. *Why:* fewer input tokens per call means lower cost on every later call.
4. Read `usage` per call. *Why:* the input count per call shows whether the cost grows, and where.
- **Rule:** cost grows with the total tokens sent in each call. Trimming what you resend fixes this; raising limits does not.

## Worked scenario
A research agent runs 8 tool rounds. Each tool result is about 2,000 tokens, and `system` plus tool definitions are about 4,000 tokens. The code resends the full history each round. The last call has about 18,000 input tokens, 4.5 times the first call's 4,000. **Question:** what is the best change?
- A. Raise `max_tokens` so each reply is longer. **Wrong:** the cap does not change input, and input is most of the bill.
- B. Return only the needed fields from each tool, and drop old results the model no longer needs. **Correct:** if each trimmed result is about 300 tokens, the last call falls to about 6,100 input tokens.
- C. Switch to a bigger model. **Wrong:** a bigger model usually costs more per token, and it still resends everything.
- D. Lower temperature so the agent writes less. **Wrong:** temperature changes randomness, not the size of the input.

## Wrong answers the exam uses
- "Output tokens are cheap, so ignore the prompt." Input is billed on every call, and resent history adds up.
- "Raise `max_tokens` to fix the bill." It caps the reply, not the input.
- "A bigger window means no problem." The window is a limit, not a discount; every call still pays for what it sends.

## In the barbershop
- Try **S02 bad_request**: set `inject_error` = `bad_request` on `/barber`, then send a message. Look for one 400 error and no retry in `/obs`. Oversized input falls in this same class. See [SCENARIOS](../../barbershop/SCENARIOS.md).
- Try **S07 context_growth**: set `history_limit` = `4`, send about 10 messages, then repeat with `30`. In `/obs`, input tokens per call stay roughly flat with 4 and grow with 30. See [SCENARIOS](../../barbershop/SCENARIOS.md).

## Check yourself
**Q1.** An agent sends 150,000 input tokens to a model with a 200,000-token context window, and asks for a 60,000-token reply. What is the likely problem?
A. Output tokens are cheap, so the request still fits in budget
B. Claude will split the reply into several calls by itself
C. The window applies to the input only, so the reply has no limit
D. Input plus reply (210,000) is over the 200,000 window

**Q2.** A developer says: "I only pay for what Claude writes back, so long prompts cost nothing." What is the best correction?
A. Input tokens are billed too, and resent history is billed again on every call
B. Only the first call's input is billed; later inputs are free
C. Tokens are billed per word, so prompt length does not matter
D. Input and output tokens cost the same, so prompt length does not matter

**Q3.** A developer says: "The window is only for what I send; the reply has its own separate allowance." What is the best correction?
A. The reply has its own allowance, so the window only limits input
B. Input and reply share one window, so a large prompt leaves less room for the reply
C. The window counts words, so one word equals one token
D. The window is set per request by `max_tokens`
