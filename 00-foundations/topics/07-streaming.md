# Topic 7 · Streaming

Module: [00 Foundations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- Normally you wait for the full reply, then get it all at once.
- **Streaming** sends the reply piece by piece as it is generated, so the user sees text right away.
- It improves **time to first token (TTFT)**: the time until the first words appear.
- Example: a reply takes 8 seconds. With streaming, the first text can appear after about 1 second.
- Common confusion: streaming improves perceived speed by showing text sooner. The docs do not say whether it changes total response time.

## Streaming tool input
- When Claude calls a tool, the tool's arguments arrive as JSON in `input_json_delta` events, inside a `tool_use` block that opens with `content_block_start` and closes with `content_block_stop`.
- By default the API **buffers** each tool parameter value: it holds the value until it is complete and valid, then sends it. A long parameter such as a whole file in `content` can show nothing for a while, then arrive in one burst. Text replies do not have this delay.
- Setting `eager_input_streaming: true` on the tool definition sends parameter fragments as Claude generates them. It is a stable per-tool field, not a beta.
- Trade-off: fragments are not validated, so the accumulated JSON can be invalid, or cut off at `max_tokens`. Parse only after `content_block_stop`, and handle the parse error.
- Smaller, faster models do not fix this. Splitting one big parameter into smaller ones only helps if each piece is still streamed.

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

**Q4.** A code tool streams `write_file` calls, but the preview stays blank for 60 seconds on large files, then fills in at once. Text replies stream smoothly. What is the most likely cause, and fix?
A. The model is too slow; switch to a smaller model
B. The tool's large `content` parameter is buffered until complete; set `eager_input_streaming: true` and parse only after `content_block_stop`
C. The connection is overloaded; retry when no delta arrives for 10 seconds
D. Split `content` into a `lines` array so each parameter is small
