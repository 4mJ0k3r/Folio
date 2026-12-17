# Folio

Folio turns a text-based PDF resume into a polished, single-file portfolio. Choose or drop a PDF, pick from five page layouts, edit what was extracted, and save the finished portfolio as standalone HTML. No account, database, or API credentials are needed for standard parsing.

## Run locally

Use **Node.js 24.24.0** and **npm 11.21.3** (see `.nvmrc` and `package.json`).

```sh
npm ci
npm run build
npm start
```

Open **http://localhost:3000**. Choose a PDF or click **Try a sample**. The sample is a synthetic resume and goes through the same API as any other PDF. Choose a template, then use **Customize portfolio** to correct fields, reorder or hide sections, change the accent, or remove contact information. Desktop, mobile and full-screen previews use the same generated document. Use the Folio wordmark to return home without clearing the draft; **Start over** clears it after confirmation. **Download HTML** saves `folio-<template>.html`, which opens directly in a browser, offline.

For development, stop the production server and run `npm run dev`. Vite serves the UI on port 3000 and proxies the API to a separate local process on port 3001. The browser still uses one origin. The production server serves both the built UI and API.

```sh
npm run typecheck
npm test
# With the production server running:
npx playwright install chromium
npm run test:browser
```

Use `FOLIO_CHROMIUM_PATH` to point browser tests to an existing Chromium executable. See [v2 test evidence](docs/V2-RELEASE.md) for the current build and [original test evidence](docs/TEST-RESULTS.md) for baseline coverage and how to run the optional evaluator on the separate assessment pack.

## Screenshots

Screenshots are captured from the running application using synthetic input.

| | Upload | Generated portfolio |
|---|---|---|
| Desktop | [Upload](docs/screenshots/desktop-upload.png) | [Mira](docs/screenshots/desktop-portfolio.png) |
| Mobile | [Upload](docs/screenshots/mobile-upload.png) | [Mira](docs/screenshots/mobile-portfolio.png) |
| Tablet | N/A | [Editor and preview](docs/screenshots/studio-tablet.png) |

See [all five templates](docs/screenshots/template-gallery.jpg).

## Architecture

| Area | Implementation |
|---|---|
| Upload and preview | React, TypeScript, Vite, accessible native file input and drag-and-drop, request cancellation, preview iframe |
| Service | Node.js, Express, Busboy, bounded in-memory upload, same-origin JSON API |
| Extraction | PDF.js in a disposable Node worker, positioned text, line and column reconstruction, deterministic section rules |
| Validation | Shared Zod profile and response contracts; missing scalars are null, missing sections are empty arrays |
| Output | React server rendering, semantic HTML, inline CSS and decorative SVG, no scripts or remote assets |
| Optional recovery | Server-only OpenAI Responses API adapter, opt-in per PDF, local evidence verification and fallback |

`GET /api/capabilities` reports limits and optional AI availability. `POST /api/portfolio` accepts one multipart `resume` file and optional literal `ai=true` or `ai=false`. Success contains a structured profile, complete HTML and a request ID, rendering mode and warning codes. Failures return stable JSON codes and conservative recovery instructions. `POST /api/render` validates edited profile/options and returns one complete template as plain text. API responses set `Cache-Control: no-store`. Template switches reuse the extracted data without another PDF upload.

```sh
curl -sS http://localhost:3000/api/portfolio \
  -F 'resume=@examples/mira.pdf;type=application/pdf' \
  -F 'ai=false' -o result.json
```

The parser uses page position and section headings to keep facts under the proper item. It preserves source link associations when evidence is clear. The renderer builds navigation and buttons only from visible sections and validated destinations, so a sparse resume does not inherit dummy sections, contacts or project links. See [architecture](docs/ARCHITECTURE.md) and [interview prep](docs/INTERVIEW.md).

## Optional AI recovery

Standard is the default. To enable the optional feature, copy `.env.example` to `.env`, set `AI_ENABLED=true`, `AI_PROVIDER=openai`, an authorised server-side `AI_API_KEY`, and a Responses API model supporting strict structured output (for example, `gpt-4.1-mini` if available to your project). Restart the server. `AI_TIMEOUT_MS` defaults to 6000 and is capped at 6000. Never expose the key to the browser or commit it.

AI is used only after consent and only if there are recoverable unresolved blocks. The adapter sends bounded, masked snippets, not the PDF, identity block, contact block or extracted link annotations. It accepts proposed section kinds and original IDs, and rebuilds facts from the local source. Invalid or unavailable AI results cannot replace a verified baseline. The provider still receives the selected excerpts: redaction is best-effort, and `store:false` is not a guarantee of zero provider retention. Review your organisation’s data-handling policy and the provider’s terms before enabling AI for real resumes.

No live provider request was made as part of verification. Provider behaviour is exercised with synthetic mocked HTTP responses only; no live improvement claim is made.

## Privacy and limits

- One PDF per request; at most 5 MiB, 10 pages, and 60,000 extracted characters. Use an unlocked PDF with selectable text. OCR is not included. Upload clients should declare the part as PDF (or generic binary); Busboy cannot distinguish an omitted part type from explicit plain text, so both are rejected.
- Uploaded bytes and intermediate data live in request memory. Folio has no resume store, user accounts, analytics or public share links. Draft state lives in the active tab. Edits are sent back to the server to render each preview, without saving them there; downloaded HTML is a local file the user controls.
- Standard rules focus on English section headings while preserving Unicode resume text. Dense layouts, unusual reading orders, ambiguous fields and scanned pages can omit information rather than guess. Review the generated site before sharing it.
- Only verified contact fields and safe web destinations become actions. External navigation is user-initiated. The exported site does not include the Folio toolbar. The iframe adds only a fixed internal base URL so section links scroll correctly in the sandbox; the export uses the API HTML unchanged.
- The official assessment PDF, design pack and held-out cases are not included in this repository. The checked-in examples and test fixtures are synthetic.

## Motion

The landing page uses a responsive preview demo, staggered entrances and progressive scroll reveals. A pointer-following upload highlight and short preview transition give direct feedback. The portfolio adds small, CSS-only entrances and project-art interactions. The motion is inspired by [React Bits' Blur Text and Spotlight Card](https://reactbits.dev/get-started/index) and implemented locally, without an animation package. Reduced-motion settings disable these effects. The exported HTML still needs no scripts or remote assets.
