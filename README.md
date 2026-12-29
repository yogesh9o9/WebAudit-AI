# WebAudit AI

**[Run a live audit](https://webaudit-ai-yogesh.yogeshsingh99990.chatgpt.site/)** · [Python scoring engine](public/engine/audit.py) · [HTML analysis](lib/inspect.ts) · [Tests](tests)

WebAudit AI helps a developer decide what to fix on a public webpage. Enter a URL, inspect the evidence behind each score, then compare a second run after making changes. No account or API key is required.

## Try it

1. Open the [public app](https://webaudit-ai-yogesh.yogeshsingh99990.chatgpt.site/) and choose **iana.org** or enter a page you have permission to check.
2. Open **Needs work** in the findings filter. Expand a check for the observed value and a suggested fix.
3. Run a second audit. In **Compare**, select two reports to review score changes.
4. Use **JSON** to download the data, or **Save PDF** to open the browser print dialog and select a PDF destination.

## How it works

```mermaid
flowchart TD
  A[React URL form] --> B[Worker validates the address]
  B --> C[D1 request limits]
  C --> D[Fetch one public HTML document]
  D --> E[Extract page evidence with HTMLRewriter]
  E --> F[Browser worker running Python in WebAssembly]
  F --> G[Weighted checks and TextRank]
  G --> H[Report and local history]
  H --> I[Comparison and export]
```

| Area | Evidence |
| --- | --- |
| SEO | Title, heading, meta description, canonical link, indexing preference, sharing metadata and fragment links |
| Accessibility | Language, main landmark, image alt attributes, heading levels and encoding |
| Mobile | Device width, viewport, zoom settings and intrinsic image dimensions |
| Performance | Response headers timing, decoded HTML size, redirects, scripts and stylesheets |

The score is the percentage of applicable points earned. High, medium and low priority checks are worth 3, 2 and 1 points. Missing images, for instance, make image-specific checks inapplicable. A category with few checks may change substantially after one fix.

### Where Python and AI fit

A dedicated browser worker runs [audit.py](public/engine/audit.py) using MicroPython. The same Python functions run under CPython for testing. TextRank builds a sentence graph from shared words and propagates weights over 12 iterations. It selects an existing passage and ranks topics from up to 40 sentences. This is extractive NLP, with no hosted language model or external AI bill. Fixes come from explicit rules.

### Scope and privacy

This is a single-page HTML audit. It does not execute the target’s scripts, crawl external links, capture screenshots, measure Core Web Vitals or certify WCAG compliance. Timing reflects one request from the service. JavaScript-heavy sites may expose little content. A refused request produces an error without a score.

Only use public HTTP(S) URLs. Avoid private links and credentials. The service follows up to four redirects and limits decoded HTML to 2 MB. It uses temporary hashed counters in D1 for rate limiting. The last 20 reports are stored in the current browser and can be removed in History. Hosting and destination services may log requests.

## Run locally

Use Node.js 22.16+ (Node 24 recommended), npm and Python 3.10+ for the tests. Run these commands in the repository root.

```sh
npm ci
npm run dev
```

Open the local address printed by Wrangler. The dev command builds the React client with Vite, applies a local D1 migration, and runs the Worker locally. Repeat it after changing the frontend. Keep the local server private and use trusted target sites.

```sh
npm test
npx tsc --noEmit
npm run build
npx wrangler deploy --dry-run
```

On systems where Python is named `python3`, run `python3 -B tests/test_audit.py` and `node --experimental-strip-types --test tests/url.mjs` separately.

## Deploy your own instance

The public app runs on a managed Cloudflare deployment. This repository uses the same UI, extraction and scoring code with a portable Vite and Wrangler entry point. Pushing here does not change the hosted service automatically.

1. Authenticate with `npx wrangler login` and create a database with `npx wrangler d1 create webaudit-limits`.
2. Replace the local placeholder database ID in `wrangler.jsonc` with your own. Keep the binding named `DB`. Choose a unique Worker name.
3. Run `npx wrangler d1 migrations apply DB --remote`, then `npm run build` and `npx wrangler deploy`.
4. Test the public URL with a page you control. Review rate limits, outbound access controls and hosting quotas before opening it to heavy traffic.

The [MicroPython runtime](https://github.com/micropython/micropython) is installed from a pinned npm dependency during setup. Its [license notices](public/engine/LICENSE.txt) accompany the runtime. Icons are from [Lucide](https://lucide.dev/).

