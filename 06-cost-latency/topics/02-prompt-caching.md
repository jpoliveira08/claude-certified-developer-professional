# Topic 2 · Prompt caching

Module: [06 Cost and latency](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- The API is stateless, so every call reprocesses the whole prompt. Prompt caching stores an already-processed prefix (the start of the prompt) so a later call with the same start can reuse it at a lower price.
- Prices, as multiples of normal input: a 5-minute cache write costs 1.25×, and a 1-hour write costs 2×. A cache read costs 0.1× for most models, but 0.05× for Opus 5.5 and Sonnet 5.5, and 0.025× for Fable 5.1, Fable 5.2, Mythos 5.1 and Mythos 5.2. Check the pricing page for current numbers; the barbershop price table (Haiku 5.5) uses the same 1.25× and 0.1× ratios.
- It is a prefix match: the text must be identical from the start up to a breakpoint (a marker you set with `cache_control`). Any change before the breakpoint invalidates everything after it.
- Entries expire after a time-to-live (TTL): 5 minutes by default, or 1 hour with the longer option (at extra cost). Each read refreshes the TTL.
- Caching helps when the same long prefix is sent many times within one TTL. Compare `cache_creation_input_tokens` (written) and `cache_read_input_tokens` (read) in the usage data: writes on every call with zero reads means the prefix keeps changing or the TTL lapses.
- Common confusion: a timestamp or user name placed first breaks the prefix on every call, so reads stay near zero.

## How to spot it in a scenario
- The same big block (system prompt, tool definitions, a document) goes out with every call. This is a caching candidate: the repeated part is the cacheable part.
- Per-request data (timestamp, user name, request id) sits at the top of the prompt. This means the prefix changes each call; the fix is to move that data after the static part.
- The stem gives a gap between calls longer than the TTL (for example, calls every 10 minutes with a 5-minute TTL). Entries expire between calls, so reads stop.
- The stem says a cache-write count is high and read count is zero. This points to a changing prefix or expiry, not to a missing feature.
- Each call carries a different document, with no repeats. Caching has nothing to reuse, and writing costs more than normal input, so it adds cost.

## How to solve it
1. Check that the prefix repeats: how many calls in one TTL window send identical text up to the breakpoint. Why: a read only saves money when the same prefix is read again.
2. Do the arithmetic (below). Why: one write costs more than normal input, so you need enough reads to make up the difference.
3. Order the prompt static → dynamic: tools, system prompt, large documents, then the per-user question, with the breakpoint after the last static block. Why: the prefix must match from the start, so anything varying early breaks it.
4. Compare the TTL with the gap between calls. Why: if the gap is longer than the TTL, the entry is gone before the next read.
5. Confirm in usage data that reads are above zero. Why: that is the only proof the saving is happening.

What must not change between calls, or the cache misses: the tool definitions (names, descriptions, order), the system prompt text, the document text, and anything placed before the breakpoint.

The arithmetic, step by step (illustrative; made-up price: normal input costs $1 per million tokens; the 1.25× and 0.1× multipliers are the default-model ones above):
- Setup: a 5,000-token static prefix, 100 calls within one 5-minute window, and the dynamic part left out for simplicity.
- Without caching: 100 × 5,000 = 500,000 tokens × $1/M = $0.50.
- With caching, call 1 writes: 5,000 × 1.25 × $1/M = $0.00625.
- With caching, calls 2-100 read: 99 × 5,000 × 0.1 × $1/M = $0.0495.
- With caching, total: $0.00625 + $0.0495 = about $0.056, roughly 89% less than $0.50. For Opus 5.5 or Sonnet 5.5, whose read is 0.05×, the reads cost 99 × 5,000 × 0.05 × $1/M = $0.02475, so the total is about $0.031, roughly 94% less.
- Break-even: two calls already pay off. Uncached: $0.01. Cached: $0.00625 + $0.0005 (one read) = $0.00675.
- Single call per prefix: the cache costs 1.25× the uncached price, so caching makes that case dearer.

Rule that picks the answer: cache a long prefix that repeats within the TTL, with everything per-request placed after the breakpoint. If the prefix never repeats, caching only adds the write premium.

## Worked scenario
A research tool sends a 30,000-token paper with every question. Two questions about the same paper arrive within 5 minutes, but the paper comes after the question, so the prefix changes each time and reads are zero. Using the made-up price above, one uncached paper costs 30,000 × $1/M = $0.03 per question. Which change makes the second question read from cache?
- **Move the question after the paper, and put the breakpoint after the paper**: the second question reads 30,000 tokens at 0.1×, which is $0.003 (illustrative). Best, because the repeated part becomes a stable prefix.
- **Keep the question first and add a breakpoint after the paper**: the question still sits before the breakpoint, so the prefix changes each time. Fails, because a breakpoint cannot fix content that varies before it.
- **Put the question and paper in a batch job**: Batch is asynchronous, and the user is waiting. Fails for an interactive tool, and it is not a cache.
- **Raise max_tokens**: changes how long the answer may be, not what is cached. Fails.

## Wrong answers the exam uses
- **Put the changing data first**: tempting because it feels like the "most important" context. It fails because the prefix must match from the start.
- **Add another breakpoint after the changing line**: tempting because it sounds like "more caching". It fails because the changing text is still inside the cached prefix.
- **Shorten the prompt**: lowers input cost, but does not fix a zero hit rate. Fails as the cache fix.
- **Use Batch to get the discount**: Batch is a different discount for work that can wait. Fails for user-facing calls and does not reuse prefixes.

## In the barbershop
- The prompt is built so the static parts come first. The last tool gets a breakpoint, and the two system blocks each get one; the per-customer memory notes go in an uncached dynamic block. See [agent.ts](../../barbershop/agent.ts).
- Try **S20 mid_conversation_note** (verified live): on `/`, send a first question. On `/barber`, take over, reply, then hand back. On `/`, send two more messages. In `/obs`, the trace for the first message after the hand-back has `barber_note` true, and its cache-read tokens stay high (about 2,000). See [SCENARIOS](../../barbershop/SCENARIOS.md).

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
