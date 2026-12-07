# Topic 4 · Organization-wide configuration

Module: [08 Agent fleet operations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Managed settings**: central, admin-enforced settings and policies (permissions, hooks) that users cannot override.
- **MCP allowlist**: the list of approved MCP servers (add-on tool servers an agent can connect to). Only servers on the list may be used.
- **Telemetry**: org-wide usage and cost, exported through OpenTelemetry (a standard way to export metrics) and the analytics API.
- **Gateway routing**: a central proxy for auth, logging, routing and consistency across platforms.
- **Governance**: shared prompts, Skills and MCP servers run with each user's permissions, so review them for quality and safety before sharing, the same as code.
- Example: security allows only 3 MCP servers. Admins push managed settings with that allowlist; a developer cannot add a 4th, even in their own settings.
- **Common confusion**: guidelines, emails and "the model will refuse" are not enforcement. Managed settings are.

## In the barbershop
- `tooLateToChange` in [agent.ts](../../barbershop/agent.ts) enforces the 2-hour rule in code; the `POLICIES` text in the same file only tells the model about it.
- The `/barber` toggle bar sets one value that applies to every chat, which is the shop-wide version of a managed setting.

## Check yourself
**Q1.** A security team needs every developer's Claude Code to use only three approved MCP servers, even when a developer edits their own settings. Which mechanism fits?
A. Email the approved list and ask developers to comply.
B. Managed settings with an MCP allowlist, pushed centrally.
C. Each developer sets the allowlist in their own settings file.
D. Rely on the model to refuse unapproved servers.

**Q2.** A developer shares a Skill with the whole organization without anyone reviewing it. What is the main risk?
A. Little, since a Skill only affects the author's own account.
B. Skills are plain text, so they cannot run commands or call tools.
C. The model checks each shared Skill automatically, so review is unnecessary.
D. A shared Skill runs with each user's permissions, so a bad one can act with their access.

**Q3.** An admin wants an org rule that no developer can override. Which choice is enforcement rather than guidance?
A. A written policy page that developers are asked to read.
B. An onboarding email reminding developers to use only approved servers.
C. A managed settings policy that users cannot override.
D. A CLAUDE.md note that says "never add unapproved MCP servers."
