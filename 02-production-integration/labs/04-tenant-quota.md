# Lab 02.4: One noisy tenant must not starve everyone else

Offline, about 20 min.

## Big picture

- A platform serves many customers ("tenants") that share ONE Claude rate limit, protected by a limiter.
- Tenant `noisy` fires 50 requests per second. Tenant `quiet` sends 2.
- With one shared limiter, noisy eats all capacity and quiet (well-behaved) gets 429s all day: the "noisy neighbor" problem.
- Fix: give each tenant its own bucket, so a burst only hurts its sender.
- Question answered: "how do I limit each tenant separately, and what does it look like in numbers?"

## Key terms

| Term | Meaning |
| --- | --- |
| tenant | One customer (`noisy`, `quiet`). |
| token bucket | Holds up to `capacity` tokens, refills at `refillPerSec`. A request needs `cost` tokens: enough -> allow, else reject. These are bucket coins, NOT LLM tokens. |
| `capacity` | Max bucket size = biggest allowed burst (10). |
| `refillPerSec` | Steady allowed rate (5/s). |
| `cost` | Bucket tokens per request (1 here). |
| `nowMs` | Current time, passed in so the simulation is deterministic. |
| `keyFor` | Chooses the bucket: shared run -> `'everyone'`; per-tenant run -> tenant name. |
| backpressure | Telling callers to slow down instead of hammering you. |

## Simulation notes

- 60 simulated seconds. Each second noisy sends 50 requests, then quiet sends 2, all at the same instant (worst case for quiet).
- `new Limiter(10, 5)`: capacity 10, refill 5/s, cost 1. Run twice: one shared bucket, one bucket per tenant.
- Simplified: rejections are just counted; time is fake (`nowMs = s * 1000`); this guards YOUR entrance, not Anthropic's limiter.

## Worked example

Bucket: capacity 10, refill 5/s, starts full.

- t = 0 s: 50 arrive, 10 allowed (10 -> 0 tokens), 40 rejected.
- t = 1 s: refill 5 tokens, so 5 allowed, 45 rejected.
- Idle 60 s would refill 300, but the cap keeps it at 10.
- Noisy over 60 s: 10 + 59 x 5 = 305 allowed, 2,695 rejected.
- Shared: quiet finds it empty every time (0 of 120). Per-tenant: quiet always has tokens (120 of 120).

## TODO

| TODO | Input -> output | Why |
| --- | --- | --- |
| `tryAcquire(tenant, cost, nowMs)` | tenant, cost, time -> boolean | This method IS the token bucket; one key per tenant isolates them. |

Steps:

1. First time seen: create the bucket full (`tokens = capacity`, `last = nowMs`).
2. Refill: `elapsedSeconds = (nowMs - last) / 1000`; `tokens = min(capacity, tokens + elapsedSeconds * refillPerSec)`; `last = nowMs`.
3. If `tokens >= cost`: subtract and return `true`; else return `false`.

## Done when

- All 4 checks print PASS.
- Correct rows:

```
shared      { noisyOk: 305, noisyRejected: 2695, quietOk: 0,   quietRejected: 120 }
per-tenant  { noisyOk: 305, noisyRejected: 2695, quietOk: 120, quietRejected: 0 }
```

- Noisy is identical; only quiet is rescued. The starter allows everything, so some checks fail.

## Stuck?

- README topic 2 "Scale and throughput".
- Hints: do step 1 (Map lookup with default), then step 2 and print tokens, then step 3. Update `last` even when rejecting.

Run:

```
node 02-production-integration/labs/04-tenant-quota.ts
```
