# Topic 1 · Traces and spans

Module: [03 Observability](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- A **trace** is the full story of one request. It is made of nested **spans**, where each span is one unit of work, such as one LLM call or one tool call.
- Example: `agent_run` → `llm_call` (turn 1) → `tool:get_order` → `llm_call` (turn 2). Each step has its own span, so you can see which step was slow or wrong.
- **OpenTelemetry (OTel)** is the open standard for emitting traces, metrics and logs. Claude's SDKs can emit OTel spans.

## In the barbershop
- Look at `logEvent` in [db.ts](../../barbershop/db.ts): every event has a `trace_id`, so the events that share one id make up one turn, like one trace of spans.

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
