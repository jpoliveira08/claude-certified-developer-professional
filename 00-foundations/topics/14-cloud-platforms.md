# Topic 14 · First-party vs cloud platforms

Module: [00 Foundations](../README.md) · Terms: [glossary](../../glossary.md)

## In short
- Claude is sold directly by Anthropic (the **first-party** API) and also through **Amazon Bedrock**, **Google Cloud** and **Microsoft Foundry**, which are cloud platforms.
- The models are the same, but not every feature is on every platform. **Beta** features (still being tested, enabled with a beta flag) are the most likely to be missing.
- Setup differs too: how you prove identity (auth) and the model names can change from platform to platform.
- Example: a primary on the first-party API uses a beta feature. A cloud fallback may lack it, so the fallback must work without it.
- Common confusion: "same model" does not mean "same features, same setup."

## How to spot it in a scenario
- The code moves from one platform to another. Check auth, model names, and each feature the code uses.
- A failover or fallback path relies on the same beta feature as the primary. It will fail on the platform that lacks it, which is exactly when it is needed.
- Code works on one platform and fails only on another. Suspect a missing feature or a different auth setup.
- Credentials are a stored API key on a cloud platform. The glossary's workload identity federation (a short-lived token from the platform instead of a stored key) is the usual alternative.

## How to solve it
1. Identify the target platform and the auth it uses. *Why:* each platform has its own way to prove identity, and a stored key may not be the right one.
2. List the features the code uses and check each one on the target platform. *Why:* beta features can be missing; a missing feature fails at runtime, not at compile time.
3. Check the model names on that platform. *Why:* the names can differ from the first-party ones.
4. Design the fallback to use only features both sides have. *Why:* a fallback that needs a missing feature fails when the primary is down.
- **Rule:** the models are the same. The features and the setup are not guaranteed to be the same.

## Worked scenario
A startup's agent uses a beta feature on the first-party API, and wants Amazon Bedrock as a failover. In a failover test, the Bedrock call fails with an unsupported-feature error. **Question:** what is the best fix?
- A. Keep the beta feature in the failover, since the models are the same. **Wrong:** the failover still uses a feature the platform does not offer.
- B. Make the failover work without the beta feature, and test it on Bedrock before relying on it. **Correct:** the failover test passes, and the team knows the reply quality on that path.
- C. Skip the failover, since cloud platforms cannot be fallbacks. **Wrong:** cloud platforms can serve as fallbacks; they need a plan that matches their features.
- D. Keep the first-party model names in the failover config. **Wrong:** names and setup can differ, and must be checked on the platform.

## Wrong answers the exam uses
- "Same models, so same features." Features are not guaranteed the same.
- "Only the URL changes." Auth and model names can change too.
- "Cloud platforms cannot be fallbacks." They can, if the fallback avoids what the platform lacks.

## In the barbershop
- The barbershop calls only the first-party API. `new Anthropic({ maxRetries: 0 })` in [`agent.ts`](../../barbershop/agent.ts) reads `ANTHROPIC_API_KEY` from the env file. The model is `MODEL` in [`config.ts`](../../barbershop/config.ts), currently `claude-haiku-5-5`.

## Check yourself
**Q1.** A team's primary uses the first-party API with a beta feature. It wants a cloud fallback. What must the fallback do?
A. Use the same beta feature, since the models are the same
B. Work without that beta feature, since not every feature is on every platform
C. Be skipped, since fallbacks cannot run on cloud platforms
D. Use the first-party model names unchanged, since they match everywhere

**Q2.** Which statement about where Claude is sold is correct?
A. Claude is only sold through Anthropic's first-party API
B. Bedrock, Google Cloud and Microsoft Foundry offer different models from the first-party API
C. Claude is sold first-party and also through Amazon Bedrock, Google Cloud and Microsoft Foundry
D. Cloud platforms and the first-party API always have identical feature sets

**Q3.** A team moves working code from the first-party API to Amazon Bedrock. What change is most likely needed?
A. Nothing, since the same models work with the same settings
B. Only the prompt text, since the API is the same
C. Replace the Messages API with Claude Managed Agents
D. Update auth and model names, and check that any beta feature in use exists there
