# MyMainframe deployment and operations

This release keeps the existing Glade Worker, founder Durable Object names, schema 2 event history, replica keys, compiled QuickJS binding, budgets and operator key. The product name changes independently. Routes are / for approved services, /world for the 3D floor, /operations for public event summaries, /admin for private commercial records, /creator for founder approvals and archives and /portal for client access. Existing links with a resident or preview query remain supported.

## Launch gate

No new domain or DNS record is assumed. Confirm the exact registered apex and Cloudflare zone first. Inventory existing records and current mail provider. Only after resolving conflicts add HTTPS custom domains on this same Worker. Implement host-specific route restrictions and test the appropriate paths on the apex, world, portal and admin hosts before routing visitors. Keep the Workers URL for recovery. Do not overwrite existing MX, SPF, DKIM or DMARC records.

Keep intake off until identity, non-VAT status, terms, data processing, retention, customer verification, confidentiality and legal authority have been reviewed for each intended market. Only the owner approves offers, releases deliverables and commits to quotations. All AI case work is draft only. Prospect qualification records owner checks. It grants no external contact authority. Inbound correspondence uses the portal. No external email transport is enabled. Commercial launch requires a separate data retention process, rate and abuse controls and operational backups for the commercial namespace. Do not submit personal data to search or general founder correspondence.

## Workflow and boundaries

1. Review evidence for three proposals in the founder console. Reject false or irrelevant citations, validate price, delivery, permissions, risks and infrastructure. Authorise only necessary private draft scopes. Additional ventures have separate slots 4–8.
2. Configure the trader via the owner dashboard. An explicit switch enables intake. Publish each approved listing separately. Closing intake is independent from existing case access. Close a listing when its founder is replaced and review outstanding obligations manually.
3. A client receives one bearer code. Send it only via a verified private channel when rotating. Access expires on rotation. Verify client identity independently before quoting. No mailbox ownership check is automated.
4. Quotes are in GBP pence. Acceptance creates the order. Owner-sanitised assignment text alone enters a separate inference prompt. The case version must still match at commit. Founders cannot issue a quote, change bank details or mark payment. Review and release drafts manually. The current revision window closes at invoice issue. Downloads include plain Markdown, Word and a text-only tab-separated table exported to Excel. Print invoices to PDF using the device. Confirm bank statement entries with unique external transaction references. Expenses and refunds only record completed transfers. Stripe reconciliation remains separate. Cash surplus is receipts less refunds and recorded expenses.
5. The ledger records scoped events. Export its JSON privately. Store client content separately from founder backups. Current limits are 24 services, 60 cases total, ten inbound enquiries per UTC day, 12 KB client text files in the interface, 96 KB per case, 120 KB directory. Treat this as a small controlled pilot. No automatic erasure or unlimited storage. Case documents, invoice snapshots and transaction references are in a dedicated SQLite Durable Object. No D1 or R2.

## Recovery

Rollback uses the prior tested source at 2b206b6c8580f8b4158e027607cd08ab15d4ffb9 via the authenticated bridge with the current revision as the predecessor. Preserve all bindings. Never restore old state over new events. A prior binary cannot expose the new portal. Close intake and keep an owner record of open commitments before rollback. Prefer a forward fix after commercial onboarding. Compare stable identities, birth dates, replica sequence and every historical event prefix against encrypted backups after each release.

Run node tools/build.mjs and node --test test/*.test.mjs. All synthetic clients and payment data must remain in isolated test stores. No live business data is seeded.
