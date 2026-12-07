# Topic 7 · Streaming

Module: [00 Foundations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- Normally you wait for the full reply, then get it all at once.
- **Streaming** sends the reply piece by piece as it is generated, so the user sees text right away.
- It improves **time to first token (TTFT)**: the time until the first words appear.
- Example: a reply takes 8 seconds. With streaming, text starts after about 1 second, but the reply still finishes at 8 seconds.
- Common confusion: streaming improves perceived speed. It does **not** make the total time shorter.

## In the barbershop
- Try **S14 streaming**: set `streaming=1`, then ask a long question. Watch the text grow in the chat bubble before the final reply, and check `ttft_ms` in `/obs`. See [SCENARIOS](../../barbershop/SCENARIOS.md).

## Check yourself
**Q1.** A product team turns on streaming. Users still wait about 8 seconds for the full answer, and the team says streaming failed. What is the best reply?
A. Streaming failed, so turn it off and pick a bigger model
B. Lower the temperature, which makes the full answer arrive sooner
C. Streaming improves time to first token; the total time stays about the same
D. Streaming cuts total time for long replies, so 8 seconds means the stream is stuck

**Q2.** Which statement about streaming is correct?
A. Streaming gives a cheaper answer, since fewer tokens are generated
B. Streaming makes Claude more accurate by checking each chunk
C. Streaming makes the total response time shorter for long answers
D. Streaming sends the same reply piece by piece, so the perceived speed changes, not the content

**Q3.** A chat UI should show words as they are written, so users see the first words quickly. Which option is best?
A. Streaming, which sends the reply piece by piece
B. A lower temperature, which makes words appear faster
C. A larger context window, which shows more text sooner
D. Structured outputs with a JSON schema
