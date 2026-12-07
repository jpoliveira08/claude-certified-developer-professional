# Topic 2 · Your first call

Module: [00 Foundations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- An **API key** is a secret string that identifies your account. Keep it in `.env`, never in code or git.
- One request means "here is the conversation so far, write the next reply". Its main fields are `model`, `max_tokens`, optional `system`, and `messages`.
- The reply is an **array of content blocks** (pieces such as text or `tool_use`), not a plain string. `usage` shows how many tokens you were billed for.
- Example: `max_tokens: 1024` caps the reply at 1,024 tokens. It does not limit your input.
- Common confusion: the answer is not in `res.text`. It is in `res.content[i].text` for the blocks whose `type` is `'text'`.

## In the barbershop
- Read the request in `runAgentTurn` in [`agent.ts`](../../barbershop/agent.ts): `model`, `max_tokens`, `system`, `messages`. The usage numbers show up in `/obs`.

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
