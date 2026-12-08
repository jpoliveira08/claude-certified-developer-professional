# Topic 1 · Reliability: classify the failure before reacting

Module: [02 Production integration](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- Every failed call has a **status code** (a number the server sends back) and sometimes a **stop reason** (why the model stopped). Read both before you react.
- **4xx** = your request is wrong (400 bad input, 401 bad key, 403 not allowed). Retrying the same request can't fix it.
- **429** (rate limit, "slow down") and **529** (overloaded, "too busy now") are temporary. Retry them with **exponential backoff** (waits that double: 1s, 2s, 4s) and **jitter** (a random extra delay, so clients don't all retry at the same instant).
- A **circuit breaker** stops calling a failing service after repeated failures, serves a fallback, then sends one test call later.
- Common confusion: "request failed" is not one problem. `stop_reason: max_tokens` and "context too big" need a **changed request**, not a retry. `stop_reason: refusal` needs its own handling: read `stop_details`, then retry on a fallback model (client-side for Haiku 5.5, which has no server-side fallback).

## How to spot it in a scenario
- The stem gives a **status code or stop reason** (401, 429, 529, `max_tokens`, `refusal`). That code decides the class; the symptom ("users see errors") does not.
- A team **retries everything** with a fixed or higher retry count. That is the signal the answer is about classification, not more retries.
- Many clients **retry at the same moments** (1s, 2s, 4s, all together). That is a retry storm: the fix is jitter.
- A fallback to a **second model or platform** is in the story. Check whether the fallback can fix this failure class, and whether it has the features you use (**feature parity**: the other platform supports the same features).
- The service is **down for minutes** and retries keep failing. That is the signal for a circuit breaker and graceful degradation (serving a cached or simpler answer instead of an error).

## How to solve it
1. **Read the code and the stop reason.** Why: they say which class the failure is in.
2. **Ask: would the same request succeed later, unchanged?** Why: only transient failures (429, 529, 5xx, timeouts) can be fixed by waiting. A 400 or 401 won't.
3. **Transient: back off with jitter, honor `retry-after`, cap the attempts.** The `retry-after` header is the server's "wait this many seconds" hint; use it when present. Why: it is the server telling you when it can accept again.
4. **Request problem: change the request.** Examples: raise the output budget or ask for shorter output (`max_tokens`), trim or compact the context, fix the bad input. For `refusal`, read `stop_details` and retry on a fallback model.
5. **Availability problem that persists: fallback or degrade, but only where it works.** Check feature parity before the outage. Why: a fallback that lacks a feature you use silently breaks that traffic.

**Rule:** the failure class picks the reaction. Retry only transient failures, fix requests that are wrong, handle refusals through `stop_details` and a fallback model, and fall back only where the other path can actually serve the request.

## Worked scenario
A nightly job summarizes 10,000 support tickets. About 2% fail with HTTP 400 because one ticket is too long for the input limit, and some calls get 429 at peak hours. Which change is best?

- **A. Retry every failure with backoff, up to 10 times.** Wrong: the 400 comes back the same every time, so 10 retries waste calls and time.
- **B. Retry 400 and 429 with a longer fixed delay.** Wrong: a fixed delay fails the same way for 429s (clients retry in sync), and the 400 is still not fixed by waiting.
- **C. Back off with jitter and honor `retry-after` on 429s; for 400s, split or shorten the ticket and don't retry it as-is.** Correct: the 429s clear once capacity frees, and the 400s get a changed request. Expected result: the 429 tickets all finish later in the run, and the long ticket gets summarized in parts.
- **D. Raise `max_tokens` so long tickets fit.** Wrong: `max_tokens` limits the reply, not the input. The 400 is about the input.

## Wrong answers the exam uses
- **"Retry more / retry longer."** Tempting because it sounds safe. Wrong when the status is 400 or 401: the request is still wrong on attempt 10.
- **"Fall back to another model on any error."** Tempting because it keeps the product up. Wrong for context overflow: another model still can't fit the input. A refusal is the exception, since the documented retry for it is a fallback model.
- **"Fixed delay, same for all clients."** Tempting because it is simple. Wrong after an outage: identical delays make 5,000 clients retry in waves. Jitter is the fix.
- **"Bigger output budget."** Tempting for truncated answers. Wrong for a 400 or a refusal; right only for `max_tokens`.

## In the barbershop
- Try **S01 auth_error**: set `inject_error=auth`, `inject_count=1`, send `Oi` on `/`. Expect one 401 `error` span, no second model call, and the conversation flagged HANDOFF. See [SCENARIOS](../../barbershop/SCENARIOS.md).
- Try **S02 bad_request**: set `inject_error=bad_request`, `inject_count=1`, send `Oi`. Expect one 400 span with no retry, then HANDOFF. See [SCENARIOS](../../barbershop/SCENARIOS.md).
- Try **S03 max_tokens_cut**: set `max_tokens=40`, ask for the service list, then compare `max_tokens_policy` `send` (the cut text reaches the customer) with `retry` (a second call with a bigger cap). See [SCENARIOS](../../barbershop/SCENARIOS.md).
- Try **S05 circuit_breaker**: set `inject_error=overloaded`, `inject_count=9`, send 4 messages. The third failed call opens the breaker for 60 seconds, and later replies come from the FAQ with no model call. See [SCENARIOS](../../barbershop/SCENARIOS.md).

## Check yourself
**Q1.** Your service starts getting HTTP 401 after a teammate rotated the API key in config. Which reaction is best?

A. Retry with exponential backoff and jitter until it succeeds.
B. Stop retrying and fix the credentials, since 401 means the request itself is wrong.
C. Open a circuit breaker and serve a cached answer.
D. Retry 10 times in case the key rotation is still propagating.

**Q2.** During a provider incident, every request returns 529 overloaded for several minutes, even after repeated backoff retries. What is the best next step?

A. Keep retrying at a fixed 1-second interval until it succeeds.
B. Return the raw error to every user.
C. Raise the output budget so responses are more likely to finish.
D. Open a circuit breaker to stop calling for a while, and degrade gracefully (for example, a cached answer).

**Q3.** A long summary comes back with `stop_reason: max_tokens`. What is the best reaction?

A. Raise the output budget or ask for a shorter output, rather than retrying as-is.
B. Retry the identical request right away, since it is a server-side issue.
C. Route the output to the safety-handling path.
D. Retry with exponential backoff, since max_tokens is a 5xx-type error.
