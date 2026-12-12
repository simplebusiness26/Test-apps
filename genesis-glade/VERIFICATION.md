# Original single-resident commissioning log

Historical snapshot. The [paired release](PAIRED-VERIFICATION.md) supersedes the operating limits and handover status below.

12 December 2026 · All times UTC. [World](https://genesis-glade.ai-seo.workers.dev/) · [Build](https://genesis-glade.ai-seo.workers.dev/health) · [Public life](https://genesis-glade.ai-seo.workers.dev/api/history) · [Recent inference receipts](https://genesis-glade.ai-seo.workers.dev/api/world)

## Production record

The new Worker is genesis-glade. The Life and Vault namespaces are separate from Genesis One. Its birth marker is 1797059929454, 07:18:49.454. Internal ID 0eb029b5-d07c-46ec-a042-747cf231358d remains fixed across all releases. Names and looks are editable.

| Time | Event | Evidence |
| --- | --- | --- |
| 07:18:55 | 2 | Alarm 1 selected Elowen, “A quiet architect of light and geometry.” The new goal was “To map the mathematical harmony between nature and structure.” First activity was observing the garden, with 15 minutes chosen. Workers AI reported 636 input and 106 output tokens. |
| 07:33:51 | 3 | Owner checkpoint. Authenticated browser backup later verified consecutive events 1 through 6. |
| 07:33:57–07:37:02 | 4–6 | Three rejected model responses. The state retained the preceding memory. The adapter now accepts a single explicit nested action and rejects ambiguity. |
| 07:39:29–07:39:34 | 7–8 | Owner requested and approved the calculator through the expansion mechanism. These were operator actions. |
| 07:41:04 | 9 | Successful decision after repair. First output memory fingerprint and subsequent input both e6cfec641e43e7849e7f. |
| 07:42:08 | 10 | Unclassified provider or tool failure. The next alarm succeeded at 07:43:10. |
| 07:45:19 | 13 | Garden to Cedar wood, 6,537 ms. The vertical video reconstructs this event using the current renderer. |
| 08:58:52 | 17 | Cedar wood to East meadow, 14,608 ms. The clock continued while the test viewer was closed. |
| 09:21 | 18 | Operator installed the notebook. An installation can bring forward one alarm a day outside a chosen rest. |
| 09:22:02 | 19 | Elowen sat in East meadow. The optional notebook page failed validation. Only the error survived. The repair retains future rejected drafts privately for recall. |
| 09:27:49 | 20 | Acknowledged repaired validation. The operator supplied no diary text or action. |
| 09:28:02 | 21 | New alarm decision to sit in East meadow. Prior output and next input memory fingerprint c44c0ad42f16c08cdb5c. No optional submission. |
| 09:29:00 | 22 | Checkpoint and encrypted export. The replica matched ID, birth, memory and sequence. All 22 records and the 11 decision memory handovers verified offline. Both a modified file and an incorrect key were rejected. |

At this checkpoint, 11 of 15 alarm calls led to accepted decisions. Token-based accounting estimated 153.678 of the 380-neuron overlap allowance used. No genuine creation or saved diary page had yet been observed. Self-directed appearance changes, long-running creative work and a request initiated by Elowen are still to be witnessed. No historical activity was seeded. Elias was left alone.

Each decision records the model identifier, alarm trigger, token receipt or conservative reservation, and predecessor memory fingerprint. The public API returns a rolling subset. Historical receipts are in the authenticated backup. The model is @cf/google/gemma-4-26b-a4b-it. These are application records, without an independent attestation from the provider. No viewer needs to be connected. Public views and camera replays cannot call the model.

## Release trail

| Source revision | Purpose |
| --- | --- |
| c63c19176952 | Original commissioning |
| 5f445746d142 | WebGL viewer |
| a48dac08b0f2 | Structured response compatibility |
| 8e691088dce7 | Scene observations, renderer and tool diagnostics |
| b966a059d8f4 | Pocket notebook, route replay and owner works |
| b556b5e19dac | Submission recovery and unobstructed camera path |
| e8036422c792 | First milestone indexing with independent private and public markers |

Each release used the existing private Cloudflare bridge. Source checks precede deployment. Update guards check the predecessor, object bindings, account headroom, life ID, birth, count and sequence. The live release can be compared to the SHA returned from /health. The deployment does not need access to private notes. No GitHub Actions, payment details, D1 or R2 are involved.

## Reproducible checks

- Run the commands in [README.md](README.md). Fifteen tests passed locally, plus two bridge tests. Synthetic tests cover the SQLite restart via workerd, rejected decisions, interrupted jobs, midnight budget reset, schema upgrade, reference checks, allowlisted research, numeric interpreter limits, optional notebook input, one-time recovery, extension installation, privacy and nine GLB clips. Synthetic records never enter production.
- Live owner diagnostics returned two Wikipedia extracts of 1,100 characters and the output 32 with a passing assertion for 2 raised to 5. These are operator diagnostics. Giving the model access to a tool does not prove it has independently used it.
- Anonymous POST to world and history returned 405. Anonymous creator and commissioning requests returned 404. The console verified the replica and exported a private archive. Protect the owner key like a password.
- Chromium at 390 × 844 with touch and 1366 × 800 with mouse rendered the world using software WebGL. Tests exercised camera switching, navigation and archive loading. A capture test produced 720 × 1280 video. Software capture was slow. The separate 540 × 960 replay uses fixed-rate offline rendering at 24 fps. On the latest production build, replay of event 13 and automatic return to live succeeded at both sizes. Software rendering reported about 8 fps on the small viewport and 4 fps on the large viewport. A physical iPhone frame-rate test remains outstanding.
- The secondary store shares the Cloudflare account. Preserve periodic private exports separately. There is no guarantee against simultaneous loss of both stores or service limits. The release process leaves the original life and its event suffix in place on code rollback.

## SHA-256

- Worker bundle — 50ec9044eb5aff246438a8421580875e1f6fda1a9ff03b4ed530092d55ce6da2
- Blender — 65f666108d0537a7fafdad3cb7cb68a73f643e308432cff34a91cb87084e383d
- glTF binary — 192f77773a694707edc88a04d77f70c94e7ff90d7a800d0086ca7279494c57db

## Handover decision

The owner chose archival followed by suspension of Genesis One inference only after successful Glade verification. The original Worker remains enabled. Its public world response deliberately removes private memory and the in-flight lease. A copy of that response is insufficient.

The offline [handover checks](tools/handover.mjs) compared the 22-event encrypted Glade export to the verified replica. The archive contained no diary, creative output, model-originated request, corresponding approval or style change. Tests exercise the tools separately from this evidence. The console indexes new voluntary firsts, including private activity dates, without exposing private text to site visitors. Life links to public milestones. No external reminder is required for these indexes to update.

Before any switch, review a fresh matching archive, real alarm-driven work, diary, independent choices, extensions and the remaining mobile evidence. A private Genesis One export needs a guarded bridge operation at a stable transaction boundary on the original ONE object one-001. Include the full world, memory, pending activity, account-quota state and alarm. Encrypt and verify a second copy. Recheck the head before suspension and abort if it advanced. Preserve the Durable Object and event data. Confirm inference is disabled and the call counter stays fixed before reallocating budget. No such operation was run in this release.
