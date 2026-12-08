# Topic 2 · Your first call

Module: [00 Foundations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- An **API key** is a secret string that identifies your account and is sent with each request. Keep it in `.env`, never in code or git.
- One request means "here is the conversation so far, write the next reply." Its fields: `model` (which Claude), `max_tokens` (cap on the reply), `system` (standing rules, optional) and `messages` (the conversation, each turn tagged `user` or `assistant`).
- The reply is an **array of content blocks**: pieces such as a `text` block or a `tool_use` block (topic 5). It is not one plain string. `usage` reports how many tokens you were billed for.
- `max_tokens: 200` caps the reply at 200 tokens. It does not cap your input.
- Common confusion: the answer is not in `res.text`. Read the blocks in `res.content` whose `type` is `'text'`.

## How to spot it in a scenario
- The code prints `undefined`, or an empty string, while the call succeeded. The reply is a list of blocks, so read by block type.
- The reply stops short and `max_tokens` is named. That cap limits only the reply.
- A key is in the source code, a config file in git, or a prompt. This is a secret-handling bug.
- The bill is high for a short answer. Input tokens are billed too (topic 4).

## How to solve it
1. Load the key from the environment (`.env`), never from the code. *Why:* a key committed to git can be copied by anyone who sees the repo.
2. Set the four fields: `model`, `max_tokens`, `system`, `messages`. *Why:* each controls a different thing: which model answers, how long the reply can be, the standing rules, and the conversation so far.
3. Read the reply as blocks: keep the `text` blocks and handle `tool_use` blocks separately. *Why:* one reply can hold several blocks, and a `tool_use` block is a request, not an answer.
4. Check `stop_reason` and `usage` on every call. *Why:* `stop_reason` says whether the reply is complete (topic 6); `usage` says what you paid for (topic 4).
- **Rule:** a call is "request in, content blocks out." Read the answer from the blocks, and keep secrets out of code.

## Worked scenario
A developer's bot cuts every reply off after about 50 tokens. The prompt is 4,000 tokens, and `max_tokens` is set to 50. **Question:** what is the best change?
- A. Raise `max_tokens` to a size that fits the answer. **Correct:** the 50 limited only the reply, so the reply now runs to the new cap, and `stop_reason` is `end_turn` when it finishes.
- B. Shorten the prompt so it fits under 50. **Wrong:** `max_tokens` never limits input, and the prompt is still billed.
- C. Add more messages to `messages`. **Wrong:** more input does not make the reply longer.
- D. Move the key into the `system` prompt. **Wrong:** this has nothing to do with the cut-off, and keys never go to the model.

## Wrong answers the exam uses
- "Shorten the prompt to fit `max_tokens`." The cap counts the reply only.
- "Read `res.text`." The reply is a list of content blocks.
- "Hard-code the key to fix a failed call." A bad key is fixed by replacing it, not by putting it in code.

## In the barbershop
- Trace the request: `agentLoop` builds `model`, `system`, `messages` and `tools`. `replyWithCap` sets `max_tokens` from the setting (default 1024). `callModel` sends it.
- `llmCall` reads `usage` and logs it, so the numbers show in `/obs`.
- The client is created at the top of [`agent.ts`](../../barbershop/agent.ts) as `new Anthropic({ maxRetries: 0 })`, which reads the key from the env file. Its built-in retries are off, so the app's own retry in `callModel` is the only one.

## Check yourself
**Q1.** A developer's call succeeds, but `console.log(res.text)` prints `undefined`. What is the best fix?
A. Add a `system` prompt so Claude returns plain text
B. Read the text from the `text` blocks in `res.content`
C. Raise `max_tokens` so the reply is longer
D. Hard-code the API key in the request so the reply is returned

**Q2.** A team sets `max_tokens: 200` on a prompt that is 5,000 tokens long. What does the 200 limit?
A. The 5,000-token input, which gets shortened to fit
B. The whole request, input plus reply
C. The reply only
D. The number of messages allowed in `messages`

**Q3.** A developer keeps the API key in a config file that is committed to git. What is the best practice?
A. Keep it in the code, since only the team sees the repository
B. Put it in `messages` so it is sent with each request
C. Put it in the `system` prompt so the model knows it
D. Store it in `.env`, keeping it out of code and git
