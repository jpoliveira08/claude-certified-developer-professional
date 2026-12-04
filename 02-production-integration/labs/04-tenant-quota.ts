/**
 * LAB 02.4: One noisy tenant must not starve everyone else.
 * Instructions, terms and worked example: 04-tenant-quota.md
 * Run: node 02-production-integration/labs/04-tenant-quota.ts
 */
import { check, finish } from '../../lib/sim.ts';

type Bucket = {
  tokens: number;
  last: number;
};

type TenantStats = {
  noisyOk: number;
  noisyRejected: number;
  quietOk: number;
  quietRejected: number;
};

const SIMULATED_SECONDS = 60;
const NOISY_REQUESTS_PER_SECOND = 50;
const QUIET_REQUESTS_PER_SECOND = 2;
const MS_PER_SECOND = 1000;

class Limiter {
  capacity: number;
  refillPerSec: number;
  buckets = new Map<string, Bucket>();

  constructor(capacity: number, refillPerSec: number) {
    this.capacity = capacity;
    this.refillPerSec = refillPerSec;
  }

  private getOrCreateBucket(tenant: string, nowMs: number): Bucket {
    let bucket = this.buckets.get(tenant);

    if (!bucket) {
      bucket = { tokens: this.capacity, last: nowMs };
      this.buckets.set(tenant, bucket);
    }

    return bucket;
  }

  private refill(bucket: Bucket, nowMs: number): void {
    const elapsedSeconds = (nowMs - bucket.last) / MS_PER_SECOND;

    bucket.tokens = Math.min(this.capacity, bucket.tokens + elapsedSeconds * this.refillPerSec);
    bucket.last = nowMs;
  }

  tryAcquire(tenant: string, cost: number, nowMs: number): boolean {
    /**
     * TODO: token bucket per tenant (state in this.buckets).
     * 1) no bucket yet -> create full { tokens: capacity, last: nowMs }.
     * 2) refill: tokens = min(capacity, tokens + elapsedSeconds * refillPerSec); last = nowMs.
     * 3) tokens >= cost -> subtract cost, return true; else return false.
     */
    const bucket = this.getOrCreateBucket(tenant, nowMs);

    this.refill(bucket, nowMs);

    if (bucket.tokens >= cost) {
      bucket.tokens -= cost;

      return true;
    }

    return false;
  }
}

/** 60 simulated seconds: noisy sends 50 requests each second (first), quiet sends 2. */
function simulate(keyFor: (tenant: string) => string): TenantStats {
  /** Burst of 10, then 5 requests/second per bucket. */
  const limiter = new Limiter(10, 5);
  const stats: TenantStats = {
    noisyOk: 0,
    noisyRejected: 0,
    quietOk: 0,
    quietRejected: 0,
  };

  for (let second = 0; second < SIMULATED_SECONDS; second++) {
    const nowMs = second * MS_PER_SECOND;

    for (let request = 0; request < NOISY_REQUESTS_PER_SECOND; request++) {
      if (limiter.tryAcquire(keyFor('noisy'), 1, nowMs)) {
        stats.noisyOk++;
      } else {
        stats.noisyRejected++;
      }
    }

    for (let request = 0; request < QUIET_REQUESTS_PER_SECOND; request++) {
      if (limiter.tryAcquire(keyFor('quiet'), 1, nowMs)) {
        stats.quietOk++;
      } else {
        stats.quietRejected++;
      }
    }
  }

  return stats;
}

/** ONE bucket for all tenants. */
const shared = simulate(() => 'everyone');
/** One bucket per tenant. */
const perTenant = simulate((tenant) => tenant);

console.log('shared    ', shared);
console.log('per-tenant', perTenant);

check('shared bucket starves the quiet tenant', shared.quietRejected > 50);
check('per-tenant: quiet tenant is never rejected', perTenant.quietRejected === 0);
check('per-tenant: noisy tenant is still limited', perTenant.noisyRejected > 2000);
check('per-tenant: noisy gets about capacity + refill, not zero', perTenant.noisyOk > 100 && perTenant.noisyOk <= 10 + 5 * 60);
finish();

/**
 * REFLECTION (a model answer is in labs/ANSWERS.md)
 *
 * 1. What does the noisy tenant's client do with a rejection? (retry storm? queue? Link back to lab 2.)
 *
 * A: It could queue/back off with jitter
 *
 * 2. Anthropic limits by requests AND tokens per minute. How would you change `cost` to model token limits?
 *
 * Set cost to the estimated number of tokens in each request instead of flat 1, and size the bucket's
 * capacity and refill rate in tokens
 *
 * 3. Which exam phrases point to this design? ("multi-tenant", "isolation", "noisy neighbor", "cost allocation")
 *
 * isolation, noisy neighbor
 *
 * 4. The two rows print the same noisyOk (305). Why does isolation not change how much noisy gets?
 *
 * Isolation does not change how much noisy gets, Isolation protects quiet, noisy is still
 * capped at its own bucket
 */
