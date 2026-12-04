/**
 * LAB 02.2: The retry storm.
 * Instructions, terms and worked example: 02-retry-storm.md
 * Run: node 02-production-integration/labs/02-retry-storm.ts
 */
import { rng, check, finish } from '../../lib/sim.ts';

const CLIENTS = 200;
/** Requests the gateway serves per tick. */
const CAPACITY = 20;
const MAX_ATTEMPTS = 8;
const MAX_TICKS = 5000;
const MAX_DELAY_TICKS = 64;

type DelayFn = (attempt: number, rand: () => number) => number;

interface SimulationResult {
  totalRequests: number;
  peak: number;
  succeeded: number;
  gaveUp: number;
}

function findDueClients(finished: boolean[], nextAt: number[], tick: number): number[] {
  const dueClients: number[] = [];

  for (let client = 0; client < CLIENTS; client++) {
    if (!finished[client] && nextAt[client] === tick) {
      dueClients.push(client);
    }
  }

  return dueClients;
}

function simulate(delay: DelayFn): SimulationResult {
  const rand = rng(42);
  /** Tick when each client sends its next request. */
  const nextAt: number[] = Array(CLIENTS).fill(0);
  const rejected: number[] = Array(CLIENTS).fill(0);
  const finished: boolean[] = Array(CLIENTS).fill(false);
  let totalRequests = 0;
  let peak = 0;
  let succeeded = 0;
  let gaveUp = 0;

  for (let tick = 0; tick < MAX_TICKS && !finished.every(Boolean); tick++) {
    const dueClients = findDueClients(finished, nextAt, tick);

    totalRequests += dueClients.length;
    peak = Math.max(peak, dueClients.length);

    dueClients.forEach((client, position) => {
      if (position < CAPACITY) {
        finished[client] = true;
        succeeded++;

        return;
      }

      rejected[client]!++;

      if (rejected[client]! >= MAX_ATTEMPTS) {
        finished[client] = true;
        gaveUp++;

        return;
      }

      const waitTicks = delay(rejected[client]! - 1, rand);

      nextAt[client] = tick + Math.max(1, Math.round(waitTicks));
    });
  }

  return {
    totalRequests,
    peak,
    succeeded,
    gaveUp,
  };
}

function ceiling(attempt: number): number {
  return Math.min(MAX_DELAY_TICKS, 2 ** (attempt + 1));
}

const noJitter: DelayFn = (attempt) => {
  /**
   * TODO 1: return ceiling(attempt); same attempt means same wait (the herd baseline).
   */
  return ceiling(attempt);
};

const fullJitter: DelayFn = (attempt, rand) => {
  /**
   * TODO 2: return rand() * ceiling(attempt); random wait scatters the clients.
   */
  return rand() * ceiling(attempt);
};

const noJitterResult = simulate(noJitter);
const fullJitterResult = simulate(fullJitter);

console.log('noJitter  ', noJitterResult);
console.log('fullJitter', fullJitterResult);

check('noJitter: 1040 requests, 40 gave up', noJitterResult.totalRequests === 1040 && noJitterResult.gaveUp === 40);
check('fullJitter sends fewer total requests', fullJitterResult.totalRequests < noJitterResult.totalRequests);
check('fullJitter fewer clients give up', fullJitterResult.gaveUp < noJitterResult.gaveUp);
finish();

/**
 * REFLECTION (a model answer is in labs/ANSWERS.md)
 *
 * 1. In noJitter, why do the retries arrive in big waves? (Look at which ticks carry the load: 0, 2, 6, 14, 30, ...)
 *
 * Because all clients had the same time interval, so in each tick a wave of requests would be arriving
 *
 * 2. Jitter reduced wasted requests, but the gateway still serves only 20 per tick. What would REALLY protect it?
 *    Experiment: temporarily set CAPACITY to 60, run, then set it back to 20 (the first check expects 1040 and will FAIL at 60; that is fine).
 *
 * Jitter spreads the load but doesn't add capacity. Real protection: **queu + backpressure**
 *
 * 3. Anthropic's API can send a `retry-after` header on 429. Where would it fit in this design?
 *
 * A: It would replace the computed delay, so we should rely on the server response about how long to wait but it's still worth adding jitter on top
 */
