# Lab 02.2: The retry storm

Offline, about 20 min.

## Big picture

- A gateway sits in front of Claude. A deploy restarts everything and 200 clients send a request at the same instant.
- The gateway serves 20 requests per second. The other 180 get 429 and must retry with exponential backoff.
- The trap: if every client waits exactly the same time, they all return together and overload it again (a retry storm).
- You plug two wait rules into a ready-made simulation and compare.
- Question answered: "does jitter help, and what does it NOT fix?"

## Key terms

| Term | Meaning |
| --- | --- |
| tick | One simulated second. |
| `CAPACITY` | Requests served per tick (20). Extra ones get 429. |
| `MAX_ATTEMPTS` | A client gives up after 8 rejections. |
| ceiling | Largest wait: `min(64, 2 ** (attempt + 1))` ticks: 2, 4, 8, 16, 32, 64, 64... |
| full jitter | Random wait between 0 and the ceiling. |
| thundering herd | Many clients acting at the same instant. |
| `DelayFn` | `(attempt, rand) -> ticks`; `rand()` is in [0, 1). |
| `totalRequests` | All requests sent, including retries (the load). |
| `peak` | Most requests in any single tick. |

## Simulation notes

- `simulate(delay)` is given. Each tick the first 20 due clients (by number) are served; the rest schedule a retry `delay(...)` ticks later (rounded, at least 1).
- `rng(42)` is seeded, so results are identical on every run.
- 200, 20, 8 and 64 are lab picks. Simplified: no network delay variance, no gateway crash, no `retry-after`, no queue.

## Worked example

`noJitter` load per tick (tick:requests): `0:200  2:180  6:160  14:140  30:120  62:100  126:80  190:60`

- Tick 0: 200 send, 20 served, 180 rejected, all wait ceiling(0) = 2 and return together at tick 2.
- Total 1040 requests, but only 8 x 20 = 160 clients succeed.
- `fullJitter` scatters the same 180 over ticks 1 and 2: `0:200  1:145  2:77  3:45 ...`
- Peak stays 200 in both: tick 0 is unavoidable. Jitter only changes what happens after.

## TODOs

| TODO | Input -> output | Why |
| --- | --- | --- |
| 1 `noJitter(attempt)` | attempt -> `ceiling(attempt)` | Baseline that shows the herd. |
| 2 `fullJitter(attempt, rand)` | attempt, rand -> `rand() * ceiling(attempt)` | Clients that failed together return at different times. |

## Done when

- All 3 checks print PASS.
- noJitter prints `{ totalRequests: 1040, peak: 200, succeeded: 160, gaveUp: 40 }`.
- fullJitter shows fewer `totalRequests` and `gaveUp` (correct: 636, 200 succeeded, 0 gave up).
- Reflection questions answered.

## Stuck?

- README topic 1 "Reliability" and topic 2 "Scale and throughput".
- Hints: TODO 1 is `return ceiling(attempt);`. TODO 2 is the same times `rand()`.

Run:

```
node 02-production-integration/labs/02-retry-storm.ts
```
