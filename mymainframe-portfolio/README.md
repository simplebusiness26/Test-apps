# MyMainframe — personal portfolio

Static mobile-first portfolio for Craig Mitchell. The independent Worker is deliberately separate from Genesis Glade, its Durable Objects and its commercial state. No database, paid API, analytics tracker, external fonts, inference or GitHub Actions required.

## Release gate

- Use the existing authenticated AISO/Cloudflare bridge only. Verify the Cloudflare Free plan, account and the exact registered MyMainframe domain (spoken as ".uk"; do not assume DNS ownership from that).
- Inspect existing domain attachments, records, certificate state and current deployed revision. Do not overwrite or disrupt the autonomous application. If root currently hosts that application, preserve a verified public world route before attaching the new root; keep its private routes protected. Do not touch MX, SPF, DKIM or other mail records.
- Build from this directory and pinned commit, deploy the separate Worker `mymainframe-portfolio`, then attach the verified custom domain through the authorised bridge. Standard Wrangler configuration is supplied. No GitHub Actions or billing changes.
- Verify HTTP 200 on the Worker and custom domain, desktop/mobile layout, keyboard access, reduced motion, filters, every project destination and no console errors. Preserve rollback to any prior root attachment.
- The eight direct app URLs are previously documented public destinations, not currently live-verified. Check each without signing in; remove unavailable/private/test-mode destinations or clearly label an account-required public entry page. Inventory all Cloudflare custom domains, Worker routes and public deployments and add any verified missing projects. Do not expose owner consoles, internal tools, secret URLs, client data or credentials.
- The source list was drawn from GitHub public visibility at authoring time. Recheck before launch.

## Real homepage captures

The cards show project marks until screenshots actually exist. From an authorised browser environment capture only publicly viewable landing pages at 1440 × 900. Do not log in, capture private user data, or display screenshots of errors. Save each as a compressed WebP under `public/captures/<id>.webp` and add a manifest entry such as `{"forge":{"file":"forge.webp"}}` to `public/captures/manifest.json`. IDs appear in index.html. Confirm the capture matches the destination. For gated sites, use a public landing page only. The site falls back to marks on missing or invalid images. No paid screenshot service needed.

## Content notes

Employment details are based on Craig's prior CV statements, with approximate dates explicitly labelled. Independent projects are described as AI-assisted, not sole hand-coded work. No unconfirmed qualifications, personal address, private email, criminal history or commercial metrics are published. Contact uses the existing public GitHub profile until a verified public business email is available.

## Status

Source created. Live deployment, verified domain inventory, screenshots and browser QA remain to be completed through the authorised bridge. Do not claim a live release until receipts exist.
