# Topic 1 · Traces and spans

Module: [03 Observability](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- A **trace** is the full story of one request. It is made of nested **spans**: each span is one unit of work, such as one model call or one tool call.
- Example: a refund chat takes 12.0 s in total. Its trace reads `agent_run` 12.0 s → `llm_call` (turn 1) 0.9 s → `tool:lookup_order` 0.3 s → `llm_call` (turn 2) 10.6 s. The longest span shows the slow step.
- A span can carry extra facts (attributes) such as the model name or the `stop_reason` (why the model stopped).
- **OpenTelemetry (OTel)** is the open standard (a shared format) for emitting traces, metrics and logs, so any backend can read them. Claude's SDKs can emit OTel spans, but OpenTelemetry export is a beta feature (see the docs link below).

📖 https://platform.claude.com/docs/en/manage-claude/opentelemetry · https://platform.claude.com/docs/en/manage-claude/opentelemetry/sdk · https://opentelemetry.io/docs/concepts/signals/

## How to spot it in a scenario
- **"Which step", "where the time went", "inside one request"**. Signal: the question wants per-step timing for one request, which only a trace gives.
- **The request has several model and tool calls in order**. Signal: each call should be its own span, nested under the run, so the time can be split.
- **The team only has averages or totals**. Signal: an average over all requests cannot say what one request did.
- **"Send the data to our existing backend, no vendor-specific format"**. Signal: use OpenTelemetry.

## How to solve it
1. **Decide the unit of the question: one request or many.** Why: a one-request question needs a trace; a many-request question (how often, how many) needs aggregates from topic 2 and 3.
2. **Check that every step has its own span with a start and an end time.** Why: a span's duration is the only way to attribute time to a step. Without spans you know only the total.
3. **Open that trace and sort the spans by duration.** Expected result: one span holds most of the time (in the example, `llm_call` turn 2 is 10.6 s of 12.0 s).
4. **Investigate the span that holds the time, then re-check the trace after the change.** Why: a fix should target the measured step, not a guess.
- **Rule:** if the question is about what happened inside one request, the answer is that request's trace and its spans. Averages and log counts cannot name the step.

## Worked scenario
A customer's refund chat took 12.0 s. Its trace shows `agent_run` 12.0 s, `llm_call` turn 1 0.9 s, `tool:lookup_order` 0.3 s and `llm_call` turn 2 10.6 s. What is the best first step?
- A. Compare the monthly average latency. Wrong: an average over all requests cannot say what this one request spent its time on.
- B. Raise `max_tokens` and rerun the request. Wrong: a guess with no evidence; it does not look at the slow span.
- C. Open this trace and focus on the turn 2 `llm_call` span (10.6 s of 12.0 s). Best: it points to the step to investigate next, such as why that call was slow.
- D. Count the log lines that mention the order id. Wrong: it counts lines, not seconds, so it cannot show which step was slow.

## Wrong answers the exam uses
- **"Check the average latency first."** Averages hide the one slow request. Use the trace of that request.
- **"Add more log lines."** Plain text lines have no parent-child link, so you cannot see which step ran inside which.
- **"Raise the token limit."** A setting change with no evidence. It may make the slow step slower.

## In the barbershop
- Look at `logEvent` in [db.ts](../../barbershop/db.ts): every event has a `trace_id`, so the events that share one id make up one turn. The events are flat rows, not nested objects.
- Look at `GET /api/obs/traces/:id` in [server.ts](../../barbershop/server.ts): it sorts those events by time and gives each a `depth`, so `/obs` shows the steps indented under the turn.
- Try **S03 max_tokens_cut** with `max_tokens_policy` = `retry`: the trace has two model-call spans, one per attempt. See [SCENARIOS](../../barbershop/SCENARIOS.md).

## Check yourself
**Q1.** An order request took 40 seconds. The agent made two LLM calls and one `get_order` tool call. You need to find which step used the time. What is the best first step?
A. Compare the monthly average latency across all requests.
B. Raise `max_tokens` and rerun the request.
C. Open the trace for that request and compare the timing of each span.
D. Count how many log lines mention the order ID.

**Q2.** A dashboard shows one request as `agent_run` with an `llm_call`, a `tool:get_order` call and a second `llm_call` nested under it. Which statement is correct?
A. The trace is the whole request, and each call is a span nested inside it.
B. Each span is a whole request, and the trace is one step inside it.
C. Only tool calls create spans; LLM calls appear only in the logs.
D. Spans are metrics, and traces are the cost numbers per request.

**Q3.** Your team wants to send agent traces to whatever observability backend the company already uses, without a vendor-specific format. Which choice fits best?
A. A custom plain-text log format parsed with regular expressions.
B. A proprietary tracing library that works with only one vendor.
C. A database table of prompts that you query with SQL.
D. OpenTelemetry spans, the open standard that Claude's SDKs can emit.
