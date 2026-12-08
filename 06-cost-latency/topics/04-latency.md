# Topic 4 · Latency: two different numbers

Module: [06 Cost and latency](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- Time to first token (TTFT) is when the user first sees something; total latency is when the last token arrives. A target can break on either one, so measure which before you choose a fix.
- Streaming (sending tokens as they are generated) reduces TTFT, the wait before the first words appear. The docs say streaming reduces time to first token or fragment; they do not say whether total time changes, so do not count on it for a total-time target.
- What cuts total time: shorter outputs (output tokens are generated one after another, so they take time), a smaller or faster model, lower effort (how much the model reasons before answering), and fewer sequential round trips (running independent tool calls at the same time, called parallel tool execution).
- Streaming tool calls send the tool-call arguments as the model writes them (input_json_delta events, parsed only after the block closes), which can remove a frozen spinner. By default the API buffers and validates each tool parameter before streaming it, so a large parameter can show nothing until complete. `eager_input_streaming: true` on the tool definition (a stable field) turns on eager streaming, but the JSON may then be partial or invalid, so guard the parse. The docs do not say whether total time changes.
- Example: a chat answer leaves the user staring at a blank box for 6 seconds, and the full answer takes 8 seconds. Streaming can fix the 6-second blank box (TTFT). The docs do not say whether the 8 seconds change, so measure total time after the change.
- Common confusion: using streaming as the cure for a total-latency target.

## How to spot it in a scenario
- The complaint says "looks frozen", "blank screen", or "nothing happens for a while". This is a TTFT problem.
- The target is stated as total time ("the full answer under 5 seconds") and the stem reports a total above it. This is a total-latency problem, even if text appears early.
- Several tool calls run one after another, and none needs another's result. Those calls can overlap, which cuts total time.
- The answer is very long (full lists, essays) and the stem says output is slow. Output length is driving total time.
- Streaming is already on, but the total still misses the target. Streaming is not the fix; look at the other levers.

## How to solve it
1. Name the number that breaks the target: TTFT or total. Why: streaming targets TTFT, while shortening and parallel calls target total time; the wrong one wastes the change.
2. Measure that number from traces (the barbershop logs `ttft_ms` per model call). Why: a guess about the bottleneck is how teams optimize the wrong part.
3. If it is TTFT → turn on streaming. For a tool call, stream the arguments (`eager_input_streaming: true`) for visible progress. Why: streaming targets the first token; check total time separately, because the docs do not say it changes.
4. If it is total → find where the time goes: model time (output length, model size, effort) or sequential tool calls. Fix it: run independent tools in parallel, shorten outputs, or lower effort / use a smaller model if evals show quality holds. Why: each fix removes one part of the total.
5. Re-measure the same number after the change. Rule: fix the number that breaks the target; a change that moves the other number does not count as a fix.

## Worked scenario
An agent answers "compare the three plans" in 14 seconds total; the target is 8 seconds total. The trace shows the first token at 0.9 seconds. The agent makes three independent lookups one after another, each taking 3 seconds, so 9 of the 14 seconds are tool time and the other 5 are model time. Which change is best?
- **Run the three lookups in parallel**: the lookups now take about 3 seconds together, so the total is about 14 − 9 + 3 = 8 seconds. Best, because it removes the serial wait that breaks the target.
- **Turn on streaming**: the first token already arrives at 0.9 seconds, so TTFT is not the broken number. Fails, because the number that breaks the target is total time.
- **Stream the tool-call arguments**: the three lookups still run one after another, so the 9 seconds of tool time remain. Fails, because streaming the arguments does not make them run in parallel.
- **Move the request to Batch**: the user is waiting, and Batch is asynchronous. Fails.

## Wrong answers the exam uses
- **Streaming for a total-time target**: tempting because it is the standard fix for slow-feeling apps. It fails because it targets the first token, and the docs do not say it shortens the whole answer.
- **Smaller model or lower effort for a first-token complaint**: tempting because it speeds things up. It fails when the first token was already fast, and it may cost quality.
- **Raise max_tokens**: tempting because it sounds like "more room". It allows longer outputs, and longer outputs take more generation time, so it does not shorten a total-time miss.
- **Streaming tool calls to make the tool faster**: tempting because the word "stream" suggests speed. It shows the arguments as they are written; it does not change how the tool itself runs.

## In the barbershop
- Try **S14 streaming**: set `streaming` = `1`, send `Explique cada serviço com detalhes.` The reply appears in the typing bubble before the final message. In the trace, the model-call span has `ttft_ms`.
- Try **S15 effort**: send the same request with effort `low`, then `high`. Compare cost and latency per turn in `/obs`.
- Try **S11 parallel_tools**: send `Quanto custa corte e barba, e tem horário amanhã às 9h pra corte?`. Several `tool_call` spans appear in one reply; compare their timestamps to see whether they overlap. See [SCENARIOS](../../barbershop/SCENARIOS.md).

## Check yourself
**Q1.** An agent's answer arrives in 9 seconds in total, against a 5-second target. The first words appear after 1 second. Which change addresses the number that breaks the target?
A. Turn on streaming, since users already see text quickly and it will speed up the full answer.
B. Keep the setup, since the first words appear quickly and nothing is wrong.
C. Move the agent to Batch, which returns results faster than realtime.
D. Shorten the outputs or lower the effort level, since total time is what breaks the target.

**Q2.** A tool-using agent calls three independent tools one after another, each taking 2 seconds, so the step takes 6 seconds. Which change cuts that total time?
A. Stream the tool-call arguments, so the spinner moves while they are written.
B. Run the three independent tool calls in parallel.
C. Stream the final text answer to the user.
D. Use Batch for the tool calls, since it is cheaper.

**Q3.** Users say the app looks frozen while the model writes a long tool call, and the team wants visible progress sooner. Which is the right fix?
A. Stream the tool call, since that makes the tool itself run faster.
B. Use Batch, since asynchronous work reports progress sooner.
C. Stream the tool-call arguments as they are written, which removes the frozen spinner but not the total time.
D. Raise max_tokens, so the whole call is written in one go.
