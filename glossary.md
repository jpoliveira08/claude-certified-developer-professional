# Glossary: stuck on a term? Look here first

One line each, plus where to learn more. Anthropic links are verified against the official docs index; the rest are well-known external references (open one and tell me if it's dead). Anthropic's own glossary: https://platform.claude.com/docs/en/about-claude/glossary

## Claude / API basics
| Term | Meaning | Learn more |
|---|---|---|
| System prompt | Standing instructions placed before the conversation (role, rules, format) | https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices |
| Structured output | Forcing replies to match a JSON schema so code can parse them | https://platform.claude.com/docs/en/build-with-claude/structured-outputs |
| Extended thinking / effort | Letting the model reason before answering; "effort" trades quality vs speed/cost | https://platform.claude.com/docs/en/build-with-claude/effort |
| Agent Skills | Folders of instructions/scripts the agent loads only when relevant | https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview |
| Files API / PDF / Vision | Upload documents, read PDFs and images | https://platform.claude.com/docs/en/build-with-claude/pdf-support |
| Model ID / alias | The string you pass as `model`; an alias can move to a newer version over time, a pinned ID doesn't | https://platform.claude.com/docs/en/about-claude/models/model-ids-and-versions |
| Beta header | Opt-in flag for features still in beta; may be missing on cloud platforms | https://platform.claude.com/docs/en/api/beta-headers |

## Reliability and scale (Domain 2)
| Term | Meaning | Learn more |
|---|---|---|
| Exponential backoff + jitter | Wait longer after each failure (1s, 2s, 4s…) plus randomness so clients don't retry in sync | https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/ |
| Circuit breaker | After repeated failures, stop calling the broken dependency for a while, then test it again | https://martinfowler.com/bliki/CircuitBreaker.html |
| Backpressure | When overloaded, slow or reject incoming work instead of piling up retries | https://platform.claude.com/docs/en/api/rate-limits (for the limits that cause it) |
| Idempotent | Doing it twice has the same effect as once (e.g., "set status=sent", not "send") | https://docs.stripe.com/api/idempotent_requests |
| Canary / progressive rollout | Send a small % of traffic to the new version first, widen only if healthy | https://martinfowler.com/bliki/CanaryRelease.html |
| OAuth | Standard way to let an app act on a user's behalf with scoped tokens; used by remote MCP servers | https://oauth.net/2/ |
| RAG | Retrieve relevant text, put it in the prompt, then generate | https://en.wikipedia.org/wiki/Retrieval-augmented_generation |
| Embedding | A list of numbers representing meaning; similar text → nearby vectors | https://platform.claude.com/docs/en/build-with-claude/embeddings |
| BM25 / hybrid search | BM25 = classic keyword ranking; hybrid = keyword + vector search combined | https://en.wikipedia.org/wiki/Okapi_BM25 |
| Reranking | A second, more precise pass that reorders the top retrieved results | (covered in the retrieval part of folder 02) |
| Recall@k / precision | Recall@k = was the right doc in the top k results; precision = how many results were relevant | https://en.wikipedia.org/wiki/Precision_and_recall |
| Citations / grounding | Tying each claim to a source passage so it can be checked | https://platform.claude.com/docs/en/build-with-claude/citations |

## Observability and evaluation (Domains 3, 5)
| Term | Meaning | Learn more |
|---|---|---|
| Trace / span | One request's full story / one step inside it | https://opentelemetry.io/docs/concepts/signals/traces/ |
| SLI / SLO | The measured number / the target for it | https://sre.google/sre-book/service-level-objectives/ |
| p50 / p95 / p99 | Latency that 50% / 95% / 99% of requests beat; tails reveal problems averages hide | (any SRE intro; the SLO chapter above covers it) |
| ZDR (zero data retention) | Provider doesn't store your prompts/outputs; so you shouldn't log them either | https://platform.claude.com/docs/en/manage-claude/api-and-data-retention |
| Golden set / regression suite | Fixed test cases with known answers / cases that must keep passing | https://platform.claude.com/docs/en/test-and-evaluate/develop-tests |
| Cohen's kappa | Agreement between two raters beyond what chance would give | https://en.wikipedia.org/wiki/Cohen%27s_kappa |
| Position bias | A judge favoring the first (or second) option regardless of quality | https://arxiv.org/abs/2306.05685 |

## Security (Domain 7)
| Term | Meaning | Learn more |
|---|---|---|
| Prompt injection | Untrusted text containing instructions the model may obey | https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks |
| Lethal trifecta | Private data + untrusted input + external communication = exfiltration risk | https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/ |
| Least privilege | Give each agent/tool only the access its task needs | https://code.claude.com/docs/en/permissions |
| Sandbox | OS-enforced isolation for Claude Code's shell commands. It covers shell commands only; credential files stay readable unless you deny them | https://code.claude.com/docs/en/sandboxing |
| Workload identity federation | Software proves who it is with a short-lived token from its platform instead of a stored API key | https://cloud.google.com/iam/docs/workload-identity-federation |
| Hook | Your script run at a point in the agent's lifecycle (e.g., before a tool runs); can block it | https://code.claude.com/docs/en/hooks-guide |

## Claude Code and agent fleets (Domain 8)
| Term | Meaning | Learn more |
|---|---|---|
| Headless mode | Run Claude Code non-interactively (`claude -p "..."`) for scripts and CI | https://code.claude.com/docs/en/headless |
| Subagent | A helper agent with its own context that returns only a result | https://code.claude.com/docs/en/sub-agents |
| Git worktree | A second working folder of the same repo on its own branch | https://code.claude.com/docs/en/worktrees |
| Managed settings | Admin-enforced Claude Code settings users can't override | https://code.claude.com/docs/en/managed-settings |
| MCP allowlist | Org rule listing which MCP servers are permitted | https://code.claude.com/docs/en/managed-mcp |
| Shadow mode | A new automated check runs and reports but doesn't block, so you can measure it first | (concept explained in folder 08) |

## Added by the readability refactor (modules 00, 04, 05, 08)
Each term is also explained where it is first used, in the folder named in the last column.

| Term | Meaning | Where |
|---|---|---|
| stop_reason | Field saying why Claude stopped (`end_turn`, `tool_use`, `max_tokens`) | folder 00 |
| tool_use / tool_result | Claude's request to run a tool / your answer, carrying the same id | folder 00 |
| Content block | One piece of a message: text, tool_use, or tool_result | folder 00 |
| Stateless API | The server remembers nothing between calls; you resend the history | folder 00 |
| Token / context window | A chunk of text, billed per token / the max tokens one call can hold | folder 00 |
| Agent loop | Repeat: ask for a tool, run it, send the result, until done | folder 00 |
| TTFT | Time to first token; what streaming improves | folder 00 |
| MCP server / client | Server supplies tools and data; client offers them to the model | folder 00 |
| Checkpoint / resume | Saved agent state / continuing from it after a crash | folder 01 |
| Side effect | An action that changes the outside world and can't be undone by re-running | folder 01 |
| Harness | The code you wrote around the model (builds the prompt, truncates, keeps history) | folder 04 |
| Standard error | How far a measured rate could be off by luck alone | folder 04 |
| Baseline | What normal looks like, used to set an alert line | folder 04 |
| Standard deviation (σ) | How much a normal metric wobbles; mean + 3σ is a common alert line | folder 04 |
| Model alias / pin | A name that can move to a newer version / fixing an exact version | folder 04 |
| Mitigation | A quick action that stops the harm without needing the root cause | folder 04 |
| Blameless postmortem | An incident write-up about systems, not people | folder 04 |
| Regression eval | A saved test that fails if a fixed problem returns | folder 04 |
| Pairwise judge | A judge shown two answers that picks the better one | folder 05 |
| Flip rate | Share of pairs where swapping answer order changes the winner | folder 05 |
| Percentage points | The plain difference between two percentages (96% to 84% = 12 points) | folder 05 |
| Baseline / candidate (evals) | The version in production / the new version trying to ship | folder 05 |
| Class balance | How common each label is (e.g. 90% good, 10% bad) | folder 05 |
| Verbosity bias / self-preference | A judge favoring longer answers / its own model family's output | folder 05 |
| Fan-out / wave | Split a job into parallel pieces / one batch of them run together | folder 08 |
| Gate | A required check; a failure blocks the merge | folder 08 |
| Precision / recall | Of the AI's comments, how many were real / of the real issues, how many it found | folder 08 |
| Unattended run | An agent running with nobody watching (e.g. a nightly CI job) | folder 08 |
| Escalate | Hand the problem to a human because the agent can't continue | folder 08 |
| Overshoot | Spending past a limit because cost is only known after a step runs | folder 08 |
