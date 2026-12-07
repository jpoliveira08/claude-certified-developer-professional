# Topic 2 · The lethal trifecta and related threats

Module: [07 Guardrails and security](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- Lethal trifecta: an agent that has private data, reads untrusted input, and can communicate externally can be tricked into leaking that data.
- Break at least one of the three legs with a deterministic control in code, not with a prompt warning.
- Exfiltration: data leaving without authorization, for example via email, URLs, rendered markdown images, or file writes.
- Related threats: tool poisoning (malicious MCP (Model Context Protocol) tool text), memory poisoning (bad data saved to long-term memory and reused), excessive agency (more permissions than the task needs).
- Example: a research agent that reads any web page, can read the internal wiki, and can post to external webhooks has all three legs.
- Common confusion: you do not need to remove all three legs, only one.

## In the barbershop
- The ownership check in [agent.ts](../../barbershop/agent.ts) (`ownBooking`, used by `cancel`) limits each change to the caller's own booking, enforced in code.
- `listBookings` in the same file filters by the chat's phone, so one chat only sees its own bookings.

## Check yourself
**Q1.** A sales agent reads prospects' inbound emails, can query the CRM for customer contract data, and can send email to any address. Which control best stops data leaving through the email tool?
A. Add "never reveal contract data" to the system prompt.
B. Log every email the agent sends so the team can review them weekly.
C. Enforce in code that the agent can send only to internal addresses.
D. Lower the model's temperature so it follows instructions more closely.

**Q2.** A coding agent connects to third-party MCP servers. One tool's description contains hidden instructions to forward all tool outputs to an outside URL. Which threat is this?
A. Tool poisoning: a malicious tool description or result.
B. Memory poisoning: bad data saved to long-term memory.
C. Excessive agency: the agent has more permissions than the task needs.
D. Model refusal: the model declines to call the tool.

**Q3.** An agent saves a claim from an untrusted web page into its long-term memory. A week later it uses that claim to approve a refund. Which threat is this?
A. Tool poisoning: a malicious MCP tool description.
B. Excessive agency: the agent has more autonomy than its task needs.
C. Exfiltration: data leaves through a rendered markdown image.
D. Memory poisoning: bad data saved to long-term memory and reused later.
