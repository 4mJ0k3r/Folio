# Folio v2: template studio

Photographs of the running application are captured with synthetic test resumes.

## What changed

- Five standalone documents: Minimal (editorial), Developer (terminal and side navigation), Creative (poster), Professional (experience-led), Bento (grid).
- Product landing page with live style selectors, upload, before/after, sample PDF, process, features, FAQs and a final CTA.
- Studio with five style selectors, desktop/mobile/full-screen previews, a schema-validated editor, field and section visibility controls, ordering and accent color.
- PDF rules now cover more source-visible schemeless links, embedded project stacks, position and school variants, compact credentials, and duplicate overlay text runs. Guarded extraction does not invent details.

## Data and rendering

The old multipart upload contract remains compatible. The studio uses its structured profile, and sends that profile plus validated template options to a same-origin render endpoint. The selected layout is generated first; the other layouts warm after the user pauses, so switching between ready styles neither uploads a PDF again nor recreates the editor. Superseded preview requests are aborted; stale HTML is never downloadable after an edit. Draft state remains in-memory only and survives switching back to the homepage, not a reload. Download saves the exact selected render response; the sandboxed preview adds only its internal anchor base. Templates are script-free and embed fonts. Clicking an external link still needs connectivity.

## Verification

- Production build and typecheck passed. 38 Node tests passed, including integration coverage for all template IDs, validated order and accent, same-origin, unsafe URLs and contact privacy.
- Ten Chromium scenarios passed on the running production server: full, sparse, unusual and corrupt PDFs, upload cancellation, validation and retry, AI consent/fallback (mocked), mobile navigation, keyboard focus, zoom, reduced motion, five styles, editing, order, privacy, full-screen mode, draft preservation, and exact offline download.
- Separate offline Chromium check passed all five templates at 320, 390, 768 and 1440 pixels. A 320px editor check covered invalid draft links, incomplete entries, keyboard controls and no horizontal overflow.
- Held-out assessment pack repeated using the standard parser: 88/102 matching expected facts, zero unsupported extras; difficult subset 33/46, two-column subset 26/26. The overall score did not change. Six focused real-PDF regressions exercise the new parsing rules.

## Limits

Scans still need OCR before upload. Dense PDFs may omit information rather than invent facts. Verify the draft and export before sharing. Contact controls suppress recognized fields and matching duplicates, not every possible obfuscated form typed into free text. No authorized live AI key was used; the optional provider path was verified with mocks. Firefox, Safari and screen-reader behavior were not independently verified for this release. Folio does not host the resulting portfolio.
