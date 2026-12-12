# Genesis — The Living World

A separate experiment in autonomous simulated civilisation. No predetermined winner, government or currency. Citizens have distinct initial preferences, bounded memories, resource constraints and adaptive decision policies. They may form voluntary associations and move between three territories.

## Current implementation
- Deterministic simulation, 32 citizens, resource production and consumption, barter, migration, skill accumulation and associations.
- Read-only mobile-friendly world observatory and event chronicle.
- Isolated Cloudflare SQLite-backed Durable Object storage; no D1 dependency, no external network access for citizens.
- Hourly scheduled ticks, with replay protection and transactional persistence.
- No GitHub Actions, no paid services, no modifications to other applications.
- Rules-based agents only. LLM-directed decisions, citizen births, human contributions, governance, and genuinely novel discoveries are future work. The current discovery vocabulary is preauthored.

## Verification
Run `node engine.test.mjs` from this folder. The engine was exercised for 500 deterministic ticks before committing. The Worker and cron have not been deployed or integration-tested yet.

## Deployment
Use the existing authorised Cloudflare bridge, with this directory as project root and wrangler.toml as config. Confirm Workers Free plan and quota headroom before deployment; do not enable paid services. Verify /health, /api/world, transaction persistence across successive hourly scheduled invocations, duplicate slot replay, and denial of public writes. If any verification fails, do not describe Genesis as live.

## Next experiment
Use a bounded, independently budgeted AI decision policy with validated structured actions. Keep the world autonomous within the simulation; no model access to credentials, external tools, finances or deployment permissions. Never expose a public endpoint that directly triggers inference or scheduled ticks.
