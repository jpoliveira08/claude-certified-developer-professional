# Topic 1 · Reliability: classify the failure before reacting

Module: [02 Production integration](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **4xx** status = your request is wrong (400, 401, 403). Retrying the same request can't fix it.
- **5xx** status = the server had a problem (500, or 529 "overloaded"). Often temporary, so retry.
- **Exponential backoff** waits longer each try (1s, 2s, 4s). **Jitter** adds random delay so clients don't all retry at once.
- A 429 (rate limit) gets backoff and jitter too, and you should honor the `retry-after` header (the server's "wait this long" hint).
- Example: a 401 is never retried, you fix the key. A 529 is retried with backoff, and after repeated failures a **circuit breaker** stops calls for a while, then sends one test call.
- Common confusion: "request failed" is not one problem. `stop_reason: max_tokens` and context overflow need a change to the request, not a retry.

## In the barbershop
- Try **S01 auth_error**: set `inject_error=auth`, send a message, and see one 401 with no retry and a handoff. See [SCENARIOS](../../barbershop/SCENARIOS.md).
- Try **S03 max_tokens_cut**: set `max_tokens=40`, ask for the service list, then compare `max_tokens_policy` `send` (cut text reaches the customer) with `retry` (a second call with a bigger cap). See [SCENARIOS](../../barbershop/SCENARIOS.md).
- Try **S05 circuit_breaker**: set `inject_error=overloaded`, `inject_count=9`, send 4 messages. After 3 failures the replies come from the FAQ with no model call. See [SCENARIOS](../../barbershop/SCENARIOS.md).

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
