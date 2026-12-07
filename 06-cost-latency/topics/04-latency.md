# Topic 4 · Latency: two different numbers

Module: [06 Cost and latency](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- Time to first token (TTFT) is when the user first sees something; total latency is when the last token arrives. Measure which number breaks the target before choosing a fix.
- Streaming fixes perceived latency (TTFT), not total time. Shorter outputs, a smaller or faster model, lower effort (how hard the model works on a reply), fewer sequential round trips (such as parallel tool execution, which runs independent tool calls at once), cache hits and trimmed context do cut total time.
- Streaming tool calls show the tool-call arguments as they are written, which removes a frozen spinner. The tool still runs after the arguments are complete, so total time is unchanged.
- Example: a chat answer leaves the user staring at a blank box for 6 seconds, and the full answer takes 8 seconds. Streaming fixes the blank box, not the 8 seconds.
- Common confusion: using streaming as the cure for a total-latency target.

## In the barbershop
- Try **S15 effort**: send the same request with effort `low`, then `high`. Compare cost and latency per turn in `/obs`. See [SCENARIOS](../../barbershop/SCENARIOS.md).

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
