# Genesis: One

Independent simulated inhabitant. The model chooses its name, goals and actions. No scripted decision policy or fallback behaviour; fallback is another Workers AI model. World rules execute allowed actions only, with no code execution, external tools or public write control. Original Genesis is separate.

## Model and runtime

Cloudflare SQLite Durable Object, no D1, cron or viewer-driven inference. Model output is parsed as a single allowlisted JSON decision from either documented reply shape and then validated against current resources. The initial replay of the old call leaves a redacted result in the public audit; no raw prompts, reasoning, credentials or private memory are published. The audit records alarm timestamps, model, decision or safe error class, and non-reversible continuity fingerprints. World history, goals, identity and the compact private memory are stored in the existing object. Viewer GET only projects saved state; it cannot wake the simulation logic or call the model.

Gemma 4 26B A4B is preferred; Qwen3-30B-A3B can take over after repeated failures. There is no fixed daily request cap or fixed activity duration. Genesis reserves worst-case compute before each call and reconciles it to the provider’s reported tokens using Cloudflare’s published neuron rates. If token usage is unavailable it keeps the reservation. A rolling cost estimate and time left in the UTC day determine the next interval, with a 90-second minimum. A 5,000-neuron project budget protects 4,500 for other apps and leaves a 500-neuron measurement buffer. A fresh authenticated account total, when available, reduces Genesis’s spend further. If account telemetry is unavailable, the project partition still applies; it never treats missing telemetry as zero usage. At the ceiling it pauses and wakes just after midnight UTC. No upgrades, purchases or prepaid credits.

## Deployment and verification

Deploy only to the existing Genesis: One Worker using the authenticated Cloudflare bridge. Retain the same Durable Object namespace/class and object name, no migration or reset. Run `node --test worker.test.mjs`. Production acceptance requires actual model-supplied name and goal, successive alarm decisions with matching memory continuity, and an unchanged birth timestamp. Check the public world and write denial. A successful deployment alone does not demonstrate independent operation.
