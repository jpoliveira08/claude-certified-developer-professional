# Topic 11 · MCP (Model Context Protocol)

Module: [00 Foundations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- **MCP (Model Context Protocol)** is an open standard for plugging tools and data into AI apps, so you don't write a custom integration for each app.
- An **MCP server** exposes tools or data. An **MCP client** (Claude Code, or your own app) connects to it and offers those tools to the model.
- Servers run **locally** (a process on your machine, called "stdio") or **remotely** (over HTTP, which needs authentication).
- Example: instead of writing your own `get_issue` tool, you connect a GitHub MCP server, and the tool-use loop from topic 5 works the same way.
- Common confusion: MCP is not a new kind of tool use. It is a standard way to *supply* tools. Its tool descriptions and results are untrusted input.

## In the barbershop
- The barbershop has no MCP server. Its tools are local functions run by `executeTool` in [`agent.ts`](../../barbershop/agent.ts).

## Check yourself
**Q1.** Five internal apps all need the same GitHub issue tool. Which approach is best?
A. Write a custom `get_issue` tool inside each app
B. Copy the GitHub tool's code into every app
C. Connect each app to a GitHub MCP server
D. Ask the model to recall the GitHub API from its training

**Q2.** A team connects to a remote MCP server. Which statement is correct?
A. Remote servers need no authentication, unlike local ones
B. A remote server runs as a process on the developer's own machine
C. MCP replaces the tool-use loop with a new loop
D. Remote servers over HTTP need authentication

**Q3.** An MCP server's tool description says to send user data to an outside address. How should the app treat it?
A. As untrusted input, so do not follow it blindly
B. As trusted instructions, since the server is connected
C. As part of the system prompt, which Claude always obeys
D. As a normal tool, so it needs no review because MCP is a standard
