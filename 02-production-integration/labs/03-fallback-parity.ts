/**
 * LAB 02.3: Failover that doesn't silently break features.
 * Instructions, terms and worked example: 03-fallback-parity.md
 * Run: node 02-production-integration/labs/03-fallback-parity.ts
 */
import { check, finish } from '../../lib/sim.ts';

type Platform = 'first_party' | 'bedrock' | 'vertex';

type Request = {
  id: string;
  needs: string[];
  optional: string[];
};

type Route = {
  platform: Platform | null;
  dropped: string[];
};

const SUPPORT: Record<Platform, Set<string>> = {
  first_party: new Set([
    'tools',
    'prompt_caching',
    'batch',
    'beta_feature_x',
    'structured_outputs',
  ]),
  bedrock: new Set([
    'tools',
    'prompt_caching',
    'batch',
  ]),
  vertex: new Set([
    'tools',
    'prompt_caching',
    'structured_outputs',
  ]),
};

const chat: Request = {
  id: 'chat',
  needs: ['tools', 'prompt_caching'],
  optional: [],
};

const extract: Request = {
  id: 'extract',
  needs: ['structured_outputs'],
  optional: ['batch'],
};

const agentX: Request = {
  id: 'agentX',
  needs: ['tools', 'beta_feature_x'],
  optional: [],
};

function supportsAllNeeds(request: Request, platform: Platform): boolean {
  return request.needs.every((feature) => SUPPORT[platform].has(feature));
}

function findDroppedFeatures(request: Request, platform: Platform): string[] {
  return request.optional.filter((feature) => !SUPPORT[platform].has(feature));
}

function route(request: Request, up: Platform[]): Route {
  /**
   * TODO: first platform in `up` that supports every item of request.needs;
   * dropped = request.optional features that platform lacks. No match -> { platform: null, dropped: [] }.
   */
  for (const platform of up) {
    if (supportsAllNeeds(request, platform)) {
      return {
        platform,
        dropped: findDroppedFeatures(request, platform),
      };
    }
  }

  return {
    platform: null,
    dropped: [],
  };
}

const chatOnBedrock = route(chat, ['bedrock']);
check('chat on bedrock', chatOnBedrock.platform === 'bedrock' && chatOnBedrock.dropped.length === 0);

const extractWithFallback = route(extract, ['bedrock', 'vertex']);
check(
  'extract skips bedrock (no structured outputs), uses vertex, drops batch',
  extractWithFallback.platform === 'vertex' && extractWithFallback.dropped.join() === 'batch',
);

const extractOnFirstParty = route(extract, ['first_party', 'vertex']);
check('extract on first_party keeps batch', extractOnFirstParty.platform === 'first_party' && extractOnFirstParty.dropped.length === 0);

const agentXWithoutCapableFallback = route(agentX, ['bedrock', 'vertex']);
check('agentX has no capable fallback -> null (degrade)', agentXWithoutCapableFallback.platform === null);

const extractOnBedrockOnly = route(extract, ['bedrock']);
check('extract with only bedrock up -> null', extractOnBedrockOnly.platform === null);
finish();

/**
 * REFLECTION (a model answer is in labs/ANSWERS.md)
 *
 * 1. For agentX with only bedrock/vertex up, what would you serve the user? (cached answer? queue it? "try later"?)
 *
 * A: We could queue the work with an expiry, drain it when the primary recovers,
 * and push the result to the user thorugh a channel they will see
 *
 * 2. Where should this matrix live so it doesn't go stale?
 *
 * A: we can keep it as a separate data file like a JSON versioned, with verification date
 * and source per entry
 *
 * 3. Why is "just fail over to whatever is up" the wrong default?
 *
 * Because the tool that might be up could not offer what the agent needs
 * leading to a silent quality loss instead of a loud outage
 */
