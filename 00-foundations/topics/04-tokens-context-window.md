# Topic 4 · Tokens and the context window

Module: [00 Foundations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- A **token** is a chunk of text, roughly ¾ of a word. You are billed per token.
- **Output** tokens cost more than **input** tokens.
- The **context window** is the maximum number of tokens (your whole input plus the reply) the model can handle in one call.
- Example: a 12-round research agent where each tool result is about 3,000 tokens sends about 38,000 tokens of history on its last call. Every earlier round is paid for again.
- Common confusion: the window counts input and output together, so a huge prompt leaves little room for the reply.

## In the barbershop
- Try **S02 bad_request**: set `inject_error=bad_request` on `/barber`, then send a message. Look for one 400 error and no retry in `/obs`. See [SCENARIOS](../../barbershop/SCENARIOS.md).
- Try **S07 context_growth**: set `history_limit=4`, send about 10 messages, then repeat with `30`. In `/obs` cost, input tokens per call stay flat with 4 and grow with 30. See [SCENARIOS](../../barbershop/SCENARIOS.md).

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
