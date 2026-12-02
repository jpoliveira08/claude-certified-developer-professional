// LAB 02·4 · One noisy tenant must not starve everyone else.   (~20 min, offline)
//
// ═══ 1. THE BIG PICTURE ════════════════════════════════════════════════════════════════════════════════════════════
// - You run a platform used by many customers ("tenants"). All of them share ONE Claude rate limit, and you protect it with a limiter.
// - Tenant "noisy" fires 50 requests every second. Tenant "quiet" sends only 2 per second.
// - Today everyone shares one limiter. Noisy eats all the capacity, so quiet (who is well-behaved!) gets 429s all day.
//   This is the "noisy neighbor" problem.
// - The fix: give each tenant its OWN bucket, so one tenant's burst can only hurt itself.
// - The question this lab answers: "how do I limit each tenant separately, and what does the difference look like in numbers?"
//
// ═══ 2. WORDS USED IN THIS LAB ═════════════════════════════════════════════════════════════════════════════════════
// - tenant          : one customer of your platform ('noisy' and 'quiet' here).
// - rate limit      : a cap on how many requests you may send per unit of time.
// - noisy neighbor  : one tenant using so much shared capacity that others suffer. "Starve" = get (almost) nothing.
// - token bucket    : a limiter. A bucket holds up to `capacity` tokens and refills at `refillPerSec`.
//                     A request costs tokens: enough in the bucket -> take them and allow; not enough -> reject.
//                     IMPORTANT: these "tokens" are bucket coins, NOT LLM tokens (text chunks). Don't mix them up.
// - capacity        : the bucket's maximum = the biggest burst you allow (10 in this lab).
// - refillPerSec    : how fast the bucket refills = the steady rate you allow (5 per second in this lab).
// - cost            : how many bucket tokens one request uses (1 here; see reflection question 2 for token-based limits).
// - nowMs           : the current time in milliseconds. It is PASSED IN so the simulation is deterministic (no real clock).
// - keyFor          : decides which bucket a tenant uses. Shared run: everybody -> 'everyone'. Per-tenant run: tenant -> its own name.
// - backpressure    : telling callers to slow down or wait (instead of letting them hammer you).
//
// ═══ 3. THE DATA / THE SIMULATION ══════════════════════════════════════════════════════════════════════════════════
// - `simulate()` runs 60 simulated seconds. In each second, noisy sends 50 requests, THEN quiet sends 2, all at the same instant.
// - The limiter is `new Limiter(10, 5)`: capacity 10, refill 5 tokens per second, each request costs 1.
// - It runs twice: once with one shared bucket, once with one bucket per tenant. Same traffic, different isolation.
// - Deliberately simplified:
//     - rejected requests are simply counted and dropped. Real clients would queue or back off (lab 02).
//     - time is fake: the loop passes `nowMs = s * 1000`. Nothing sleeps.
//     - this limiter guards YOUR entrance. It is not Anthropic's limiter; you can't change that one.
//     - noisy is processed before quiet each second, which is the worst case for quiet.
//
// ═══ 4. WORKED EXAMPLE ═════════════════════════════════════════════════════════════════════════════════════════════
// Bucket with capacity 10, refill 5 per second, starting full (10 tokens); each request costs 1.
// - t = 0 s : 50 requests arrive. The first 10 are allowed (10 -> 0 tokens). The other 40 are rejected.
// - t = 1 s : elapsed 1 s -> refill 1 x 5 = 5 tokens (0 + 5, capped at 10). Of 50 requests, 5 are allowed, 45 rejected.
// - A tenant that is idle for 60 s would refill 60 x 5 = 300, but the cap keeps it at 10. So a burst is never bigger than 10.
// Over 60 s the noisy tenant gets 10 + 59 x 5 = 305 requests through and 2,695 rejected (3,000 sent). That matches what the lab prints.
// Shared bucket: noisy drains it first each second, so quiet finds it empty every time: 0 of 120 allowed.
// Per-tenant: quiet has its own bucket. It sends 2/s while refilling 5/s, so it is always full: 120 of 120 allowed.
//
// ═══ 5. YOUR TODO ══════════════════════════════════════════════════════════════════════════════════════════════════
//   TODO  tryAcquire(tenant, cost, nowMs)   Decide whether this tenant may make a request right now; return true (allow) or false (reject).
//                          input : tenant name (the bucket key), cost, current time    output: boolean
//                          WHY: this single method IS the token bucket. Giving each tenant its own key isolates them.
//                          USED BY: simulate(), once per request.
//   Steps inside:
//     1. First time we see this tenant: create its bucket FULL (tokens = capacity, last = nowMs).
//     2. Refill: elapsedSeconds = (nowMs - last) / 1000;  tokens = min(capacity, tokens + elapsedSeconds x refillPerSec);  last = nowMs.
//     3. If tokens >= cost: tokens -= cost, return true. Otherwise return false (and leave tokens as they are).
//
// ═══ 6. DONE WHEN ══════════════════════════════════════════════════════════════════════════════════════════════════
// - All 4 checks print PASS.
// - A correct run prints these two rows (the numbers are deterministic):
//     shared      { noisyOk: 305, noisyRejected: 2695, quietOk: 0,   quietRejected: 120 }
//     per-tenant  { noisyOk: 305, noisyRejected: 2695, quietOk: 120, quietRejected: 0 }
// - Look at what changed between the rows: noisy is identical, only quiet is rescued.
// - Before you implement it, the starter allows everything (returns true), so nobody is limited and some checks FAIL.
//
// ═══ 7. STUCK? ═════════════════════════════════════════════════════════════════════════════════════════════════════
// Open 02-production-integration/README.md -> topic 2 "Scale and throughput".
// Hint ladder: first make step 1 work (a Map lookup with a default). Then add step 2 on its own and print the tokens.
//              Last, step 3. Remember to update `b.last` even when you reject.
// Run: node 02-production-integration/labs/04-tenant-quota.ts
import { check, finish } from '../../lib/sim.ts';

class Limiter {
  capacity: number;
  refillPerSec: number;
  buckets = new Map<string, { tokens: number; last: number }>();

  constructor(capacity: number, refillPerSec: number) {
    this.capacity = capacity;
    this.refillPerSec = refillPerSec;
  }

  tryAcquire(tenant: string, cost: number, nowMs: number): boolean {
    // TODO: implement the 3 steps from section 5 of the header. State lives in this.buckets (keyed by tenant).
    //   WHY: a per-tenant bucket means a burst from one tenant can only drain ITS OWN bucket.
    //   Step 1: no bucket yet for this tenant? -> create { tokens: this.capacity, last: nowMs } and store it in this.buckets.
    //   Step 2: refill. elapsed seconds x refillPerSec tokens come back, but never above capacity.
    //           Example: 0 tokens left, 1 s later, refill 5/s, capacity 10 -> 5 tokens. After 60 s idle -> min(10, 300) = 10.
    //   Step 3: if tokens >= cost, subtract cost and return true; otherwise return false.
      let b = this.buckets.get(tenant);
      if (!b) { b = { tokens: this.capacity, last: nowMs }; this.buckets.set(tenant, b); }
      const elapsedSec = (nowMs - b.last) / 1000;
      b.tokens = Math.min(this.capacity, b.tokens + elapsedSec * this.refillPerSec);
      b.last = nowMs;
      if (b.tokens >= cost) { b.tokens -= cost; return true; }
      return false;
  }
}

// 60 simulated seconds: noisy sends 50 requests each second (first), quiet sends 2.
function simulate(keyFor: (tenant: string) => string) {
  const limiter = new Limiter(10, 5); // burst of 10, then 5 requests/second per bucket
  const stats = { noisyOk: 0, noisyRejected: 0, quietOk: 0, quietRejected: 0 };
  for (let s = 0; s < 60; s++) {
    const now = s * 1000;
    for (let i = 0; i < 50; i++) limiter.tryAcquire(keyFor('noisy'), 1, now) ? stats.noisyOk++ : stats.noisyRejected++;
    for (let i = 0; i < 2; i++) limiter.tryAcquire(keyFor('quiet'), 1, now) ? stats.quietOk++ : stats.quietRejected++;
  }
  return stats;
}

const shared = simulate(() => 'everyone'); // ONE bucket for all tenants
const perTenant = simulate((t) => t); // one bucket per tenant
console.log('shared    ', shared);
console.log('per-tenant', perTenant);

check('shared bucket starves the quiet tenant', shared.quietRejected > 50);
check('per-tenant: quiet tenant is never rejected', perTenant.quietRejected === 0);
check('per-tenant: noisy tenant is still limited', perTenant.noisyRejected > 2000);
check('per-tenant: noisy gets about capacity + refill, not zero', perTenant.noisyOk > 100 && perTenant.noisyOk <= 10 + 5 * 60);
finish();

// ═══ REFLECTION (fill in as bullets; a model answer is in labs/ANSWERS.md) ═══
// 1. What does the noisy tenant's client do with a rejection? (retry storm? queue? Link back to lab 2.)
//    Good answer contains: it should queue / back off with jitter and respect backpressure, not retry instantly in a loop.
// A: It could queue/back off with jitter

// 2. Anthropic limits by requests AND tokens per minute. How would you change `cost` to model token limits?
//    Good answer contains: pass cost = the estimated number of LLM tokens of the request (and size capacity/refill in tokens). - Not very clear yet
// Set cost to the estimated number of tokens in each request instead of flat 1, and size the bucket's
// capacity and refill rate in tokens


// 3. Which exam phrases point to this design? ("multi-tenant", "isolation", "noisy neighbor", "cost allocation")
//    Good answer contains: you recognise at least two of those phrases as a signal for per-tenant quotas / queues.
// isolation, noisy neighbor

// 4. The two rows print the same noisyOk (305). Why does isolation not change how much noisy gets?
//    Good answer contains: noisy's own bucket (10 + 5/s) is the same size as the shared one; isolation only protects quiet.
// Isolation does not change how much noisy gets, Isolation protects quiet, noisy is still
// capped at its own bucket