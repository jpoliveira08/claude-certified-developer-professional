// LAB 02·3 · Failover that doesn't silently break features.   (~20 min, offline)
//
// ═══ 1. THE BIG PICTURE ════════════════════════════════════════════════════════════════════════════════════════════
// - Claude can be reached through several PLATFORMS: Anthropic's own API ("first_party"), Amazon Bedrock, Google Cloud Vertex AI.
// - Your app normally uses one (the primary). If it goes down you "fail over": send traffic to another platform that is still up.
// - The trap: the platforms do NOT all support the same features. Last month the fallback "worked", but every request that
//   needed structured outputs started failing, because that platform lacked the feature. A loud outage became a silent one.
// - Fix: before choosing a fallback, check that it supports what THIS request needs, and say what you lose if it doesn't.
// - The question this lab answers: "given the platforms that are up, where can this request go, and what do we drop?"
//
// ═══ 2. WORDS USED IN THIS LAB ═════════════════════════════════════════════════════════════════════════════════════
// - platform         : a place you can call Claude from: 'first_party' (Anthropic API), 'bedrock' (AWS), 'vertex' (Google Cloud).
// - failover/fallback: switching to another platform when the primary is down.
// - feature          : a capability of the API, e.g. tools, prompt caching, batch, structured outputs.
// - structured outputs: the model's answer is forced into a JSON shape you define.
// - prompt caching   : reuse of an unchanged prompt prefix to cut cost and latency.   batch: cheaper asynchronous bulk processing.
// - beta feature     : a feature still in preview; often available on the first-party API first. 'beta_feature_x' is an invented placeholder.
// - feature parity   : "the other platform supports the same features". Parity is what you must CHECK, not assume.
// - needs            : features a request cannot work without (must-have).
// - optional         : features that are nice to have; the request still works without them.
// - dropped          : the optional features you lose on the chosen platform (the request still works, a bit worse).
// - up               : the list of platforms that are healthy right now, in order of preference (first = most preferred).
// - degrade          : serve something worse (cached answer, "try later", a simpler answer) instead of failing hard.
// - Set              : a JavaScript collection of unique values; `set.has(x)` tells you whether x is inside.
//
// ═══ 3. THE DATA / THE SIMULATION ══════════════════════════════════════════════════════════════════════════════════
// - `SUPPORT` is a table: for each platform, the set of features it supports. It is ILLUSTRATIVE (made up for the exercise).
//   Real support changes over time; the links in the NOTE below point to the real docs.
// - Three example requests: `chat`, `extract` and `agentX`, each with its needs and optional features.
// - Deliberately skipped:
//     - no real health checks and no real API calls; `up` is just a list you pass in.
//     - real platforms also differ in model names/ids, pricing, region availability and rate limits. This lab only models features.
//     - the lab picks the FIRST platform that works (in preference order), not the "best" one.
//
// ═══ 4. WORKED EXAMPLE ═════════════════════════════════════════════════════════════════════════════════════════════
// Request `extract`: needs ['structured_outputs'], optional ['batch']. Platforms up, in order: ['bedrock', 'vertex'].
// - bedrock supports tools, prompt_caching, batch. No structured_outputs -> cannot serve it, skip.
// - vertex supports tools, prompt_caching, structured_outputs -> has everything in `needs`, so choose it.
// - The optional 'batch' is not in vertex's set -> dropped = ['batch'].
// - Result: { platform: 'vertex', dropped: ['batch'] }
// Request `agentX` needs ['tools', 'beta_feature_x']. Only first_party has beta_feature_x. If only bedrock and vertex are up:
// - no platform covers all needs -> { platform: null, dropped: [] }  and the caller must degrade (queue, cached answer, "try later").
//
// ═══ 5. YOUR TODO ══════════════════════════════════════════════════════════════════════════════════════════════════
//   TODO  route(req, up)   Walk through `up` in order; return the first platform that supports ALL of req.needs, plus `dropped`.
//                          input : a request and the list of healthy platforms     output: { platform, dropped }
//                          WHY: this is the parity check that must happen BEFORE failing over, not after users see errors.
//                          USED BY: the code that actually sends the request; `platform: null` tells it to serve a degraded response.
//   Steps inside the TODO:
//     1. for each platform p in `up` (keep the order, it is the preference order)
//     2. if req.needs.every(f => SUPPORT[p].has(f)) the platform qualifies
//     3. compute dropped = the optional features p does not support, and return { platform: p, dropped }
//     4. if no platform qualifies, return { platform: null, dropped: [] }
//
// ═══ 6. DONE WHEN ══════════════════════════════════════════════════════════════════════════════════════════════════
// - All 5 checks print PASS, then "All checks passed".
// - Not implemented yet, the starter returns null for everything: some checks already PASS by accident (the 'null' ones). That is normal.
//
// ═══ 7. STUCK? ═════════════════════════════════════════════════════════════════════════════════════════════════════
// Open 02-production-integration/README.md -> topic 1 "Reliability" (fallback, feature parity).
// Hint ladder: write the loop `for (const platform of up)` first and `return` inside it on the first match.
//              Then add the `.every(...)` test. Finally add `dropped`.
// The support matrix is ILLUSTRATIVE. In real life, check each platform's page for what it supports:
//   Bedrock https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock
//   Google  https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/overview
//   Betas   https://platform.claude.com/docs/en/api/beta-headers
// Run: node 02-production-integration/labs/03-fallback-parity.ts
import { check, finish } from '../../lib/sim.ts';

type Platform = 'first_party' | 'bedrock' | 'vertex';
type Request = { id: string; needs: string[]; optional: string[] };

const SUPPORT: Record<Platform, Set<string>> = {
  first_party: new Set(['tools', 'prompt_caching', 'batch', 'beta_feature_x', 'structured_outputs']),
  bedrock: new Set(['tools', 'prompt_caching', 'batch']),
  vertex: new Set(['tools', 'prompt_caching', 'structured_outputs']),
};

const chat: Request = { id: 'chat', needs: ['tools', 'prompt_caching'], optional: [] };
const extract: Request = { id: 'extract', needs: ['structured_outputs'], optional: ['batch'] };
const agentX: Request = { id: 'agentX', needs: ['tools', 'beta_feature_x'], optional: [] };

function route(req: Request, up: Platform[]): { platform: Platform | null; dropped: string[] } {
  // TODO: pick the platform for this request (see section 5 of the header for the 4 steps).
  //   WHY: failing over blindly trades a loud outage for silent quality loss; check parity first.
  //   Loop over `up` in order; for each platform check that every item of req.needs is in SUPPORT[platform]
  //   (Set has .has(x); arrays have .every(...)). On the first match compute `dropped` with
  //   req.optional.filter((f) => !SUPPORT[platform].has(f)) and return it.
  //   Example: extract on ['bedrock', 'vertex'] -> bedrock lacks structured_outputs, vertex has it -> { vertex, dropped: ['batch'] }.
  //   If the loop ends with no match, the existing `return { platform: null, dropped: [] }` below is the right answer.
  for (const p of up) {
    if (req.needs.every((f) => SUPPORT[p].has(f))) {
      return { platform: p, dropped: req.optional.filter((f) => !SUPPORT[p].has(f)) };
    }
  }
  return { platform: null, dropped: [] };
}

const r1 = route(chat, ['bedrock']);
check('chat on bedrock', r1.platform === 'bedrock' && r1.dropped.length === 0);

const r2 = route(extract, ['bedrock', 'vertex']);
check('extract skips bedrock (no structured outputs), uses vertex, drops batch', r2.platform === 'vertex' && r2.dropped.join() === 'batch');

const r3 = route(extract, ['first_party', 'vertex']);
check('extract on first_party keeps batch', r3.platform === 'first_party' && r3.dropped.length === 0);

const r4 = route(agentX, ['bedrock', 'vertex']);
check('agentX has no capable fallback -> null (degrade)', r4.platform === null);

const r5 = route(extract, ['bedrock']);
check('extract with only bedrock up -> null', r5.platform === null);
finish();

// ═══ REFLECTION (fill in as bullets; a model answer is in labs/ANSWERS.md) ═══
// 1. For agentX with only bedrock/vertex up, what would you serve the user? (cached answer? queue it? "try later"?)
//    Good answer contains: one concrete degraded option (queue and retry later, cached/limited answer, or a clear "try later")
//    and the reason: running on a platform without beta_feature_x would silently misbehave.
// A: We could queue the work with an expiry, drain it when the primary recovers,
// and push the result to the user thorugh a channel they will see

// 2. Where should this matrix live so it doesn't go stale?
//    Good answer contains: config rather than code scattered around, plus a check that catches change (a smoke test per
//    platform per feature, or a review against the platform docs).
// A: we can keep it as a separate data file like a JSON versioned, with verification date
// and source per entry

// 3. Why is "just fail over to whatever is up" the wrong default?
//    Good answer contains: silent quality loss (features missing, wrong behavior) is worse and harder to notice than a clear outage.
// Because the tool that might be up could not offer what the agent needs
// leading to a silent quality loss instead of a loud outage
