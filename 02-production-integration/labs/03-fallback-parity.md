# Lab 02.3: Failover that doesn't silently break features

Offline, about 20 min.

## Big picture

- Claude is reachable through several platforms: Anthropic's API (`first_party`), Amazon Bedrock, Google Vertex AI.
- If the primary goes down you fail over to another platform that is up.
- The trap: platforms do not support the same features. A fallback that lacks structured outputs turns a loud outage into a silent one.
- Fix: before choosing a fallback, check it supports what this request needs, and say what you lose.
- Question answered: "given the platforms that are up, where can this request go, and what do we drop?"

## Key terms

| Term | Meaning |
| --- | --- |
| platform | `first_party`, `bedrock` or `vertex`. |
| feature parity | The other platform supports the same features. Check it, never assume. |
| `needs` | Features the request cannot work without. |
| `optional` | Nice-to-have features. |
| `dropped` | Optional features lost on the chosen platform. |
| `up` | Healthy platforms, in preference order. |
| degrade | Serve something worse (cached, "try later") instead of failing hard. |
| structured outputs | Answer forced into a JSON shape you define. |
| `Set` | Unique-value collection; `set.has(x)` tests membership. |

## Data notes

- `SUPPORT` is an illustrative (made up) feature table per platform. `beta_feature_x` is an invented placeholder.
- Three requests: `chat`, `extract`, `agentX`.
- Skipped: real health checks, model ids, pricing, regions, rate limits. The lab picks the first working platform, not the best.

## Worked example

`extract` needs `['structured_outputs']`, optional `['batch']`, up = `['bedrock', 'vertex']`:

- bedrock lacks structured_outputs, skip.
- vertex has it, choose it. `batch` is missing there, so `dropped = ['batch']`.
- Result: `{ platform: 'vertex', dropped: ['batch'] }`.

`agentX` needs `['tools', 'beta_feature_x']` with only bedrock and vertex up: `{ platform: null, dropped: [] }`, and the caller must degrade.

## TODO

| TODO | Input -> output | Why |
| --- | --- | --- |
| `route(req, up)` | request, healthy platforms -> `{ platform, dropped }` | Parity check must happen before failing over. |

Steps: loop over `up` in order; if `req.needs.every(f => SUPPORT[p].has(f))`, return `{ platform: p, dropped }`; otherwise `{ platform: null, dropped: [] }`.

## Done when

- All 5 checks print PASS, then "All checks passed".
- Starter returns null for everything, so the `null` checks pass by accident.

## Stuck?

- README topic 1 "Reliability" (fallback, feature parity).
- Hints: write `for (const platform of up)` and return on the first match, then add `.every(...)`, then `dropped`.
- Real support, check each page: [Bedrock](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock), [Google](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/overview), [Betas](https://platform.claude.com/docs/en/api/beta-headers)

Run:

```
node 02-production-integration/labs/03-fallback-parity.ts
```
