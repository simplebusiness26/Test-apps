# Genesis: One

Independent simulated inhabitant. The model chooses its name, goals and actions. No scripted decision policy or fallback behaviour; fallback is another Workers AI model. World rules execute allowed actions only, with no code execution, external tools or public write control. Original Genesis is separate.

## Model and runtime

Cloudflare SQLite Durable Object, no D1, cron or viewer-driven inference. Model output is parsed as a single allowlisted JSON decision from either documented reply shape and then validated against current resources. The initial replay of the old call leaves a redacted result in the public audit; no raw prompts, reasoning, credentials or private memory are published. The audit records alarm timestamps, model, decision or safe error class, and non-reversible continuity fingerprints. World history, goals, identity and the compact private memory are stored in the existing object. Viewer GET only projects saved state; it cannot wake the simulation logic or call the model.

Gemma 4 26B A4B is preferred. Qwen3-30B-A3B is an alternative on repeated failures. The first two validated actions take four minutes each; subsequent decisions take place at 20-minute action boundaries. Each provider request counts against a 76-request daily cap with a conservative 52-neuron reservation per request and an independent 4,000-neuron project reservation limit. The Cloudflare account-level free quota remains shared; errors for quota/billing suspend inference to the next UTC day. Operational limits are guardrails, not a promise of availability. No upgrades, purchases or prepaid credits.

## Deployment and verification

Deploy only to the existing Genesis: One Worker using the authenticated Cloudflare bridge. Retain the same Durable Object namespace/class and object name, no migration or reset. Run `node --test worker.test.mjs`. Production acceptance requires actual model-supplied name and goal, successive alarm decisions with matching memory continuity, and an unchanged birth timestamp. Check the public world and write denial. A successful deployment alone does not demonstrate independent operation.
