# Topic 2 · Prompt caching

Module: [06 Cost and latency](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- The API is stateless, so every call reprocesses the whole prompt. Prompt caching reuses an already-processed prefix (the start of the prompt) at a lower price.
- Cache reads cost much less than normal input; cache writes (storing the prefix) cost a bit more than normal input.
- It is a prefix match: put static content (system prompt, tool definitions, large documents) first and dynamic content last. A change before a breakpoint (set with `cache_control`) invalidates everything after it.
- Entries expire after a time-to-live (TTL) of 5 minutes or 1 hour, and each read refreshes it. Compare `cache_creation_input_tokens` (written) with `cache_read_input_tokens` (read): writes on every call with no reads means the prefix keeps changing or the TTL lapses between calls.
- Example: with a 5-minute TTL, a call made 7 minutes after the last cache use finds nothing to read.
- Common confusion: a timestamp or user name placed first in the prompt breaks the prefix on every call, so reads stay near zero.

## In the barbershop
- Try **S20 mid_conversation_note**: barber takes over, then hands back. Check that cache reads stay above 0 on the next call in `/obs`. See [SCENARIOS](../../barbershop/SCENARIOS.md).

## Check yourself
**Q1.** A chatbot's logs show `cache_creation_input_tokens` high on every call and `cache_read_input_tokens` at zero. What is the most likely cause?
A. Writes are a one-time cost, so zero reads on later calls is expected.
B. The prefix keeps changing between calls, or the TTL expires between calls.
C. Cache writes are billed at the read price, so the read counter is misreported.
D. The user name is placed first in the prompt, which is the recommended order, so writes on every call are expected.

**Q2.** A team wants cache reads on repeated calls that include a large document. Which prompt layout is best?
A. The per-user question first, then the large document, then the system prompt.
B. A timestamp first, then the per-user question, then the document and system prompt.
C. Per-user data first, then the system prompt, then the document.
D. System prompt, tool definitions, and the large document first, then the per-user question last.

**Q3.** A cached prefix was written at 10:00 with a 5-minute TTL, and nothing read it afterwards. A request with the same prefix arrives at 10:20. What happens?
A. The entry has expired, so the request writes the cache again.
B. The request reads the cache, since time alone refreshes the entry.
C. The request reads the cache at a discount, since the prefix is unchanged.
D. The request fails, because expired entries must be cleared by hand.
