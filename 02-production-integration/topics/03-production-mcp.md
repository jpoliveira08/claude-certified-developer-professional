# Topic 3 · Production MCP

Module: [02 Production integration](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- A **remote MCP server** (a tool server reached over HTTP, not running on the user's machine) needs **authentication**, usually **OAuth** (a standard way to grant an app scoped access without sharing passwords).
- **Breaking change**: renaming a tool, or changing its arguments or meaning, breaks every caller that still uses the old shape.
- Example: renaming `search_orders` to `find_orders` breaks any agent still calling `search_orders`. Keep the old tool during migration, then retire it.
- Version the tool, and test the change with **evals** (scored test cases that check model and tool behavior) before cutover.
- A **gateway** (a central proxy in front of your servers) can handle auth, routing and logging in one place, so each platform is configured the same way.
- Common confusion: a tool change is not "just a small edit" when callers exist. Treat it as a breaking change.

## In the barbershop
- Look at `toolsParam` in [agent.ts](../../barbershop/agent.ts): the tool names and input schemas are what every caller depends on, so changing one is a breaking change.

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
