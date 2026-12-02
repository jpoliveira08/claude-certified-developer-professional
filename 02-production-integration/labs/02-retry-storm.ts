// LAB 02·2 · The retry storm.   (~20 min, offline)
//
// ═══ 1. THE BIG PICTURE ════════════════════════════════════════════════════════════════════════════════════════════
// - You run a gateway in front of Claude. A deploy restarts everything, and 200 clients all send a request at the SAME instant.
// - The gateway can only serve 20 requests per second. The other 180 get "429 too many requests" and must retry.
// - Each rejected client waits a bit and retries, waiting longer after each failure (exponential backoff).
// - The trap: if every client waits EXACTLY the same time, they all come back at the same instant again, overload the
//   gateway again, and so on. The retries themselves keep the outage going (a "retry storm").
// - You will plug two different wait rules into a ready-made simulation and compare the damage.
// - The question this lab answers: "does adding randomness (jitter) to backoff help, and what does it NOT fix?"
//
// ═══ 2. WORDS USED IN THIS LAB ═════════════════════════════════════════════════════════════════════════════════════
// - client        : one caller of your gateway (here 200 of them, numbered 0..199).
// - tick          : one simulated second. The simulation moves forward tick by tick.
// - capacity      : how many requests the gateway serves per tick (CAPACITY = 20). Extra requests in that tick are rejected (429).
// - attempt       : how many times THIS client has been rejected so far, minus 1 when computing the wait (0 = first rejection).
// - MAX_ATTEMPTS  : a client gives up after being rejected 8 times (a lab pick, many real clients also cap retries).
// - backoff       : wait longer after each failure.
// - ceiling       : the largest wait for this attempt = min(64, 2 ** (attempt + 1)) ticks.   2, 4, 8, 16, 32, 64, 64, 64...
// - jitter        : randomness added to the wait. "Full jitter" = pick a random wait between 0 and the ceiling.
// - thundering herd : many clients acting at the same instant and overwhelming a service together.
// - DelayFn       : a function (attempt, rand) -> ticks to wait. `rand()` returns a random number in [0, 1).
// - totalRequests : every request sent, including retries. This is the LOAD you put on the gateway.
// - peak          : the most requests that arrived in any single tick.
// - succeeded     : clients that finally got through.   gaveUp: clients that used all 8 attempts and failed.
//
// ═══ 3. THE DATA / THE SIMULATION ══════════════════════════════════════════════════════════════════════════════════
// - `simulate(delay)` is written for you. Each tick: every client due to send does so; the first 20 (by client number) are served,
//   the rest are rejected and schedule their next try `delay(...)` ticks later (rounded to whole ticks, at least 1).
// - `rng(42)` is a seeded random generator, so jitter results are the same on every run.
// - The numbers 200, 20, 8 and 64 are lab picks, not measurements.
// - Deliberately simplified:
//     - real clients have different network delays, so real waves are blurrier than here.
//     - the gateway here never crashes or slows down; it just serves 20 and rejects the rest.
//     - nobody honors a `retry-after` header and there is no queue. Question 3 and the ANSWERS discuss these.
//
// ═══ 4. WORKED EXAMPLE ═════════════════════════════════════════════════════════════════════════════════════════════
// noJitter (everyone waits exactly the ceiling). The real simulation prints this load per tick (tick:requests):
//     0:200  2:180  6:160  14:140  30:120  62:100  126:80  190:60
// - Tick 0: 200 send, 20 served, 180 rejected. Their first wait is ceiling(0) = 2 -> all 180 are back together at tick 2.
// - Tick 2: 180 send, 20 served, 160 rejected. Next wait is ceiling(1) = 4 -> all 160 come back at tick 6. And so on.
// - Total = 200+180+160+140+120+100+80+60 = 1040 requests, but only 8 x 20 = 160 clients ever succeed.
// fullJitter: the same 180 rejected clients each pick a random wait in 0..2, so they scatter over ticks 1 and 2 instead of tick 2 only.
//     0:200  1:145  2:77  3:45  4:49  5:40  6:11 ...   (waves flatten out, many fit inside the 20-per-tick capacity)
// Peak stays 200 in both runs: tick 0 is the unavoidable first burst. Jitter only changes what happens AFTER it.
//
// ═══ 5. YOUR 2 TODOs ═══════════════════════════════════════════════════════════════════════════════════════════════
//   attempt --TODO 1 or TODO 2--> ticks to wait --> simulate() --> { totalRequests, peak, succeeded, gaveUp } --> checks
//
//   TODO 1  noJitter(attempt)    Return `ceiling(attempt)` exactly. Every client with the same attempt waits the same time.
//                                WHY: this is "plain exponential backoff". It is the baseline that shows the herd problem.
//   TODO 2  fullJitter(attempt, rand)   Return `rand() * ceiling(attempt)`: a random wait between 0 and the ceiling.
//                                WHY: clients that failed together now come back at different times.
//   Both are used by simulate() to decide when a rejected client tries again. The checks compare the two runs.
//
// ═══ 6. DONE WHEN ══════════════════════════════════════════════════════════════════════════════════════════════════
// - All 3 checks print PASS.
// - The noJitter line prints exactly:   { totalRequests: 1040, peak: 200, succeeded: 160, gaveUp: 40 }
// - The fullJitter line shows FEWER totalRequests and FEWER gaveUp than noJitter (a correct run gets totalRequests 636, succeeded 200, gaveUp 0).
// - You answered the REFLECTION questions at the bottom.
//
// ═══ 7. STUCK? ═════════════════════════════════════════════════════════════════════════════════════════════════════
// Open 02-production-integration/README.md -> topic 1 "Reliability" (backoff, jitter) and topic 2 "Scale and throughput" (queue, backpressure).
// Hint ladder: TODO 1: one line, `return ceiling(attempt);`.
//              TODO 2: the same line, but multiplied by `rand()`.
// Run: node 02-production-integration/labs/02-retry-storm.ts
import { rng, check, finish } from '../../lib/sim.ts';

const CLIENTS = 200;
const CAPACITY = 20; // requests the gateway serves per tick
const MAX_ATTEMPTS = 8;

type DelayFn = (attempt: number, rand: () => number) => number;

function simulate(delay: DelayFn) {
  const rand = rng(42);
  const nextAt: number[] = Array(CLIENTS).fill(0); // tick when each client sends its next request
  const rejected: number[] = Array(CLIENTS).fill(0);
  const finished: boolean[] = Array(CLIENTS).fill(false);
  let totalRequests = 0;
  let peak = 0;
  let succeeded = 0;
  let gaveUp = 0;

  for (let tick = 0; tick < 5000 && !finished.every(Boolean); tick++) {
    const due: number[] = [];
    for (let c = 0; c < CLIENTS; c++) if (!finished[c] && nextAt[c] === tick) due.push(c);
    totalRequests += due.length;
    peak = Math.max(peak, due.length);
    due.forEach((c, i) => {
      if (i < CAPACITY) {
        finished[c] = true;
        succeeded++;
        return;
      }
      rejected[c]!++;
      if (rejected[c]! >= MAX_ATTEMPTS) {
        finished[c] = true;
        gaveUp++;
      } else {
        nextAt[c] = tick + Math.max(1, Math.round(delay(rejected[c]! - 1, rand)));
      }
    });
  }
  return { totalRequests, peak, succeeded, gaveUp };
}

const ceiling = (attempt: number) => Math.min(64, 2 ** (attempt + 1));

const noJitter: DelayFn = (attempt) => {
  // TODO 1: return ceiling(attempt). Every client on the same attempt waits exactly the same time (plain exponential backoff).
  //   WHY: this is the baseline. It shows the "herd": clients that failed together all come back together.
  //   Example: attempt 0 -> 2 ticks, attempt 1 -> 4, attempt 2 -> 8, ... (the cap is 64).
  return ceiling(attempt);
};

const fullJitter: DelayFn = (attempt, rand) => {
  // TODO 2: return a random wait between 0 and ceiling(attempt). rand() gives a number in [0, 1).
  //   WHY: random waits scatter the clients over time so they stop colliding.
  //   Formula in plain words: random fraction x ceiling.   Example: attempt 2 -> ceiling 8 -> any wait from 0 to 8 ticks.
  return rand() * ceiling(attempt);
};

const a = simulate(noJitter);
const b = simulate(fullJitter);
console.log('noJitter  ', a);
console.log('fullJitter', b);

check('noJitter: 1040 requests, 40 gave up', a.totalRequests === 1040 && a.gaveUp === 40);
check('fullJitter sends fewer total requests', b.totalRequests < a.totalRequests);
check('fullJitter fewer clients give up', b.gaveUp < a.gaveUp);
finish();

// ═══ REFLECTION (fill in as bullets; a model answer is in labs/ANSWERS.md) ═══
// 1. In noJitter, why do the retries arrive in big waves? (Look at which ticks carry the load: 0, 2, 6, 14, 30, ...)
//    Good answer contains: all rejected clients share the same attempt number, so they get the same wait and return on the same tick.
// Because all clients had the same time interval, so in each tick a wave of requests would be arriving

// 2. Jitter reduced wasted requests, but the gateway still serves only 20 per tick. What would REALLY protect it?
//    Good answer contains: queue + backpressure (producers slow down), per-client limits, honoring retry-after; more capacity.
//    Experiment: temporarily set CAPACITY to 60, run, then set it back to 20 (the first check expects 1040 and will FAIL at 60; that is fine).
// Jitter spreads the load but doesn't add capacity. Real protection: **queu + backpressure**

// 3. Anthropic's API can send a `retry-after` header on 429. Where would it fit in this design?
//    Good answer contains: it replaces the computed delay when present, because the server knows when it can accept again.
// A: It would replace the computed delay, so we should rely on the server response about how long to wait but it's still worth adding jitter on top