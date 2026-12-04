# Lab 07·3: Audit your agents for the lethal trifecta

(~15 min, offline)

## Big picture

- Security asks: "of our 5 production agents, which could be tricked into leaking data?"
- The attack pattern: Mallory writes instructions into something the agent reads, the agent obeys "collect the private data and send it to me".
- It needs three ingredients at once, the **lethal trifecta**:
  1. access to private data
  2. exposure to untrusted input
  3. a way to communicate externally
- Remove any one with a deterministic control (code or config, never a prompt) and the path is closed.
- **Question:** which agents have all three open, and which leg is cheapest to close first?

## Key terms

| Term | Meaning |
| --- | --- |
| leg | `privateData`, `untrustedInput`, `externalComms` |
| present | The agent's boolean flag for that leg is true |
| open leg | Present AND not mitigated |
| mitigated | `privateData` by `scopedData`; `externalComms` by `approvalOnSend` or `recipientAllowlist`; `untrustedInput` cannot be mitigated by config |
| risk | `critical` = 3 open legs, `watch` = 2, `ok` = 0 or 1 |
| blast radius | Damage one successful attack can do; scoping shrinks it |

## Simulation notes

- `agents` is a hand-written list of 5 agents described by true/false flags. Nothing is executed.
- Real audits read tool lists and scopes; here each agent is three yes/no answers plus mitigation flags.
- Untrusted input is treated as always open: an agent whose job is reading tickets or the web always has it.

## Worked example

| Agent | privateData | untrustedInput | externalComms | Open legs | Risk |
| --- | --- | --- | --- | --- | --- |
| calendar-bot (scopedData) | mitigated | open | open | 2 | watch |
| intern-bot (also approvalOnSend) | mitigated | open | mitigated | 1 | ok |

## TODOs

`agent -> openLegs -> risk -> cheapestFix`

| TODO | Input -> output | Why |
| --- | --- | --- |
| 1 `openLegs(a)` | agent -> legs present and not mitigated | Scoped or approval-gated agents are not exposed |
| 2 `risk(a)` | agent -> `critical` (3) / `watch` (2) / `ok` | One label per agent for sorting |
| 3 `cheapestFix(a)` | agent -> leg to close first (`externalComms`, else `privateData`) for critical agents, else `null` | Closing the send path is the smallest change |

## Done when

- 7 PASS lines and "All checks passed" (the starter passes 2 by default).
- Expected labels in order: critical, watch, watch, ok, watch.

## Stuck?

- README: `07-guardrails-security/README.md`, topic 2 "The lethal trifecta".
- Hints: TODO 1 push to a `Leg[]`; TODO 2 `openLegs(a).length`; TODO 3 reuse `risk()` and `openLegs()`.

```bash
node 07-guardrails-security/labs/03-trifecta-audit.ts
```
