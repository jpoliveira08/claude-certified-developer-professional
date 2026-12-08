# Topic 3 · Production MCP

Module: [02 Production integration](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **MCP** (Model Context Protocol) is the standard way a model reaches outside tools and data. An **MCP server** supplies tools; an **MCP client** (the app running the model) offers them to the model.
- A **remote MCP server** runs over HTTP on a central machine, not on each user's laptop. Because many users reach it, it needs **authentication**: proof of who is calling.
- **OAuth** (a standard way to grant an app scoped access without sharing a password) is the usual choice: each user gets a token limited to what they may do.
- **Breaking change**: renaming a tool, or changing its arguments or meaning, breaks every caller that still uses the old shape. Changing a unit (dollars to cents) under the same name is also breaking.
- Example: renaming `search_orders` to `find_orders` breaks every agent still calling `search_orders`. Keep the old tool during migration, then retire it.
- A **gateway** (a central proxy in front of several servers) can apply auth, routing and logging in one place.

## How to spot it in a scenario
- The server is **hosted centrally** and **many users or agents** call it. Signal: authentication is required, and per-user scope matters.
- The stem says a tool was **renamed, had an argument changed, or changed what it returns**, and "deployed agents started failing". Signal: it is a breaking change, even if the team calls it small.
- **Several remote servers** each have their own login, or logs are missing for some. Signal: a gateway, with one policy for auth, routing and logging.
- A **shared password or API key** sits in every client config. Signal: a security gap; use per-user OAuth.

## How to solve it
1. **Find out where the server runs and who calls it.** Why: a server on the internet with many users needs authentication; a single user on their own machine does not need the same setup.
2. **Decide whether the change breaks any caller.** Check the name, the arguments, and what the result means. Why: a caller depends on all three, and a change to any one breaks it.
3. **If it breaks: version it.** Publish the new tool alongside the old one, migrate callers one at a time, retire the old tool last. Why: callers you don't control keep working while they move.
4. **Test the change with evals before the old tool goes away.** Evals are fixed test cases with scored results, here checking that the agent still picks the right tool and gets the right answer. Why: a tool can run fine and still be called wrongly by the model.
5. **Several servers with shared needs: put a gateway in front.** Why: one place for auth, routing and logs beats copies of the same logic in each server.

**Rule:** remote and shared means authenticated (OAuth, scoped per user); any change to a tool's name, arguments or meaning means a new version with a migration; many servers with shared needs means a gateway.

## Worked scenario
A billing team's remote MCP tool `get_invoice(id)` returned `amount` in dollars. They change it to return `amount` in cents, same name, same arguments, and ship it on Monday. On Tuesday, agents report invoices 100 times too large. Which change should the team have made?

- **A. Keep the change; the tool name and arguments are the same, so it isn't breaking.** Wrong: the meaning changed, and callers that read `amount` as dollars now misreport totals.
- **B. Add `get_invoice_v2` that returns `amount_cents`, keep `get_invoice` for existing callers, migrate them, then retire the old tool after evals pass.** Correct: old callers keep receiving dollars while they move; the expected result is that nothing changes for callers until they switch.
- **C. Give each team member a local copy of the server with the new behavior.** Wrong: copies drift apart and do not solve versioning for remote callers.
- **D. Put one shared API key in every client config so all callers get the new tool.** Wrong: it breaks the old callers at once, and a shared key removes per-user scope.

## Wrong answers the exam uses
- **"The name is the same, so it's not breaking."** Tempting because nothing visible changed in the name. Wrong: a changed meaning or unit breaks callers just as much.
- **"Internal server, so skip authentication."** Tempting because it feels safe. Wrong for a central HTTP server with many callers: any caller that reaches it can act as anyone.
- **"Replace the old tool on the same day."** Tempting for a clean cut. Wrong: callers you don't control fail until they update.
- **"A shared API key for everyone."** Tempting because it is the fastest setup. Wrong: no per-user scope and no way to revoke one user.

## In the barbershop
- Look at `toolsParam` in [agent.ts](../../barbershop/agent.ts): the tool names and input schemas are what every caller depends on. Renaming one, or changing its input meaning, is a breaking change.
- The barbershop does not run a remote MCP server, so there is no S-number for this topic. Use the code check above as the exercise.

## Check yourself
**Q1.** Your team hosts an MCP server on a central HTTP endpoint. Many users' agents will call it. Which requirement matters most for production?

A. No authentication, since the server is internal.
B. One shared API key in every client config, with no per-user scope.
C. Run a copy of the server on each user's laptop instead.
D. Authentication, typically OAuth, so each user gets scoped access without sharing passwords.

**Q2.** A team renames the tool `search_orders` to `find_orders` and changes its `limit` argument to `page_size`. Deployed agents start failing. What should the team have done?

A. Nothing, since renames are non-breaking if the description is updated.
B. Treat it as a breaking change: version the tool, keep the old one during migration, and test with evals.
C. Rename the tool and tell users to reconfigure their agents.
D. Add the new name and remove the old one the same day, so only one name exists.

**Q3.** Your company runs three remote MCP servers and wants the same auth, routing and logging for all of them. Which design fits best?

A. Each server implements its own auth, with logging turned off to save cost.
B. Each client keeps its own copy of credentials for each server.
C. Put a gateway (central proxy) in front of the servers to handle auth, routing and logging.
D. Move all three servers onto users' machines so no shared layer is needed.
