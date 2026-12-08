# Topic 4 · Organization-wide configuration

Module: [08 Agent fleet operations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **Managed settings**: Claude Code settings an admin sets centrally and users cannot override. They come from managed-settings.json or MDM (or are server-managed from the console), and outrank the command line, project local, shared project and user settings. They can hold permission rules and hooks (scripts that run at set points, such as before a tool runs).
- **MCP allowlist**: the list of approved MCP servers (add-on tool servers an agent can connect to). Managed keys: allowedMcpServers, deniedMcpServers and allowManagedMcpServersOnly. The denylist is checked first, and nothing overrides a denylist match.
- **Telemetry**: usage and cost data for the whole organization, exported through OpenTelemetry (a standard format for metrics and traces; OpenTelemetry export is a beta feature).
- **Governance**: shared prompts, Skills and MCP servers should be reviewed for quality and safety before sharing, the same as code.
- Example: security allows 3 MCP servers. The admin pushes managed settings with that allowlist, so a developer cannot add a 4th, even in their own settings.
- **Common confusion**: guidelines, emails and "the model will refuse" are guidance, not enforcement. Managed settings are enforcement.

## How to spot it in a scenario
- "Every developer", "must hold for everyone", "cannot be overridden": the rule needs enforcement at the org level, which means managed settings.
- "Developers set it in their own settings file" or "committed in each repo": a per-person or per-repo setting can be edited by the person it binds. It is the wrong layer for a mandatory rule.
- "Policy in a wiki, an onboarding email, or a CLAUDE.md note": guidance. It depends on people reading and obeying it.
- "A team wants to share a Skill or MCP server with the whole org": a governance question. Shared items run with each user's permissions, so review comes first.
- "Who used how much, and at what cost, per team": a telemetry question, a separate concern from enforcement.

## How to solve it
1. Identify who the rule binds: one developer, one team, or every developer. Why: the layer you choose decides who can override it.
2. Decide whether the rule must be enforced or only advised. Why: enforcement needs a control the user cannot edit (managed settings); advice works only if people follow it.
3. Put the rule into managed settings: permission rules, the MCP allowlist, hooks. Why: an admin-pushed policy applies to every user, and nothing in user or project settings overrides a managed key. Administrators can also restrict which hooks run with allowManagedHooksOnly.
4. Review shared Skills, prompts and MCP servers before publishing them. Why: a bad one reaches everyone who uses it.
5. Rule that picks the answer: a rule that must hold for everyone is enforced centrally through managed settings. Guidance, email, and per-developer or per-repo settings are wrong.

## Worked scenario
A company's security team needs every developer's Claude Code to use only three approved MCP servers. Last month a developer added an unapproved server to their own settings file, and it sent data outside the company. The team's CLAUDE.md already says "use only approved servers". What change stops this from happening again?
- A. Add a line to the onboarding email. Wrong: it is guidance, and the reminder already failed once.
- B. Push managed settings with an MCP allowlist of the three approved servers. Correct: the allowlist is set centrally, so a server not on it is not used, even if a developer adds it to their own settings. Expected result: the unapproved server cannot be used by any developer.
- C. Ask the model to refuse unapproved servers. Wrong: a refusal is not a control. The server is set up by configuration, not by the model's choice.
- D. Ask each developer to check their settings file every quarter. Wrong: it finds the problem after the data has left, and it depends on each person doing the check.

## Wrong answers the exam uses
- "Email or wiki guidelines": guidance, the same failure the scenario already had.
- "Per-developer or per-repo settings": the person bound by the rule can edit them, so nothing is enforced.
- "Trust the model to refuse": a refusal is not a control.
- "Share a Skill org-wide without review": one bad Skill then reaches everyone who uses it.

## In the barbershop
- `tooLateToChange` in [agent.ts](../../barbershop/agent.ts) enforces the 2-hour rule in code, so a late cancel is refused whatever the model says. The `POLICIES` text in the same file only tells the model the rule.
- The settings bar on `/barber` (S-numbers in [SCENARIOS](../../barbershop/SCENARIOS.md)) stores one value per setting that every chat reads. It is a simple stand-in for a shop-wide setting. Anyone who can open `/barber` can change it, so it is not a real admin control.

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
