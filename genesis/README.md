# Genesis — The Living World

A separate experiment in autonomous simulated civilisation. No predetermined winner, government or currency. Citizens have distinct initial preferences, bounded memories, resource constraints and adaptive decision policies. They may form voluntary associations and move between three territories.

## Current implementation
- Deterministic simulation, 32 citizens, resource production and consumption, barter, migration, skill accumulation and associations.
- Read-only mobile-friendly world observatory and event chronicle.
- Isolated Cloudflare SQLite-backed Durable Object storage; no D1 dependency, no external network access for citizens.
- Hourly scheduled ticks, with replay protection and transactional persistence.
- No GitHub Actions, no paid services, no modifications to other applications.
- Initial version used rules alone. LLM-directed decisions, citizen births, human contributions, governance, and genuinely novel discoveries are future work. The current discovery vocabulary is preauthored.

## Verification
Run `node engine.test.mjs` from this folder. The engine was exercised for 500 deterministic ticks before committing. The Worker and cron have not been deployed or integration-tested yet.

## Deployment
Use the existing authorised Cloudflare bridge, with this directory as project root and wrangler.toml as config. Confirm Workers Free plan and quota headroom before deployment; do not enable paid services. Verify /health, /api/world, transaction persistence across successive hourly scheduled invocations, duplicate slot replay, and denial of public writes. If any verification fails, do not describe Genesis as live.

## Next experiment
Use a bounded, independently budgeted AI decision policy with validated structured actions. Keep the world autonomous within the simulation; no model access to credentials, external tools, finances or deployment permissions. Never expose a public endpoint that directly triggers inference or scheduled ticks.

## Revision 2 · December 2026

Run `node build.mjs && node engine.test.mjs && node integration.test.mjs` here with Node 24. Commit the generated page.mjs and Genesis.html alongside changes. Genesis.html is an independent replay starting at day 30. The Worker serves a read-only view of the shared world. The integration suite uses mock storage and a minimal DOM, so live scheduler and persistence checks remain necessary.

Each citizen learns action values in four combinations of hunger and fatigue. The contextual bandit uses bounded rewards, 7% exploration and feasibility checks. A learned choice indicates a different winner from the same rule scores and random draws without learned values. This is local machine learning without an LLM, external calls, real money or extra bindings. The original action vocabulary and discovery list remain finite. Existing states initialise missing value tables on demand.

Deploy only the genesis folder to a new genesis-living-world Worker from genesis/living-world using the direct Cloudflare build connection. Leave the build command empty with generated assets committed. Use npx wrangler deploy as the deploy command. No preview branches. Check the account plan, hourly trigger capacity, SQLite migration and isolated binding first. Compare day and lastSlot at /api/world across two different UTC hourly triggers. A null lastSlot means no persisted tick yet. A public GET must never advance the world.

## 3D snapshot

Run `node snapshot.mjs > /tmp/sites.json` then `blender -b -t 6 -P island.py -- /tmp/sites.json /tmp` with Blender 4.3. The still and editable scene show simulated day 30. Resident counts and plots come from the engine. Tree density represents wood reserves. Coastlines, shelters and individual locations are illustrative.

## Revision 3 · Active clock (supersedes cron setup above)

The scheduled clock is a SQLite Durable Object alarm. No cron slot is required. A read arms a missing alarm without advancing the world. The first tick is due after 30 seconds and the second after another minute. Subsequent ticks are hourly from the previous execution. lastSlot now contains epoch milliseconds. A pre-armed recovery alarm and a persisted nextDue guard cover a failed reschedule and duplicate delivery. Verify /api/world shows alarm-v1 and advancing days with future nextDue. The map updates on Refresh. Do not install a second trigger.
