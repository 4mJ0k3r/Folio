# Verification report

This is verification of the implementation, not a claim that every PDF is accurately parseable. All browser screenshots were captured from a running production build or the downloaded HTML in Playwright Chromium. Every displayed resume is synthetic. No live model call, public deployment, external repository push, or assessment submission was made.

## Reproduce the tests

Node **24.24.0**, npm **11.21.3**, Linux x86_64 cloud workspace (AMD EPYC 9V74, 9 CPUs visible), and Chromium **158.0.8127.0** were used. Run the browser tests against a local production server with AI disabled.

```sh
npm ci
npm run typecheck
npm test
npm run build
npm start
```

From a second terminal:

```sh
npx playwright install chromium
npm run test:browser
# Optional: regenerate the actual app images
FOLIO_SCREENSHOTS=docs/screenshots npm run test:browser
```

If the Playwright browser download is not available, use an installed Chromium executable through `FOLIO_CHROMIUM_PATH`. `FOLIO_TEST_URL` overrides the default origin (`http://localhost:3000`). The Node integration suite starts an isolated API automatically by default. The held-out evaluation requires the original developer pack and does not ship with the fixture corpus:

```sh
node tests/integration-benchmark.mjs /path/to/developer-pack
```

The benchmark defaults to standard plus **keyless fallback**, refuses an active provider unless explicitly requested, and preserves both sets of responses and timings. The scored fixtures were kept separate from the development fixtures.

## Observed results

- **31/31 Node tests passed**: shared contract, multipart and PDF boundaries, exact Mira/Ravi profiles, new synthetic data, PDF faults and recovery, source link ownership, HTTP status mapping, timeout recovery, and optional AI boundary/merge.
- **9/9 browser scenarios passed**: actual uploads, picker cancellation and multi-drop, invalid PDF recovery, mobile/desktop rendering, long names, no horizontal overflow across the required viewport widths, CSS 200% zoom, cancel/stale-result rejection, offline export, and one-upload-only AI consent in a deliberately stubbed capability state. No remote AI request was made.
- A separate **clean-copy** pass ran `npm ci`, type check, tests, production build and start, a standard Mira upload, and a development-proxy smoke test. Final test counts above include additional integration boundary tests.
- **Offline export** was byte-for-byte equal to the API HTML. Chromium opened the file with JavaScript disabled; navigation to Projects worked and no HTTP requests or app toolbar appeared.
- **Standard timing**: 20 sequential warm loopback uploads alternating Mira and Ravi. Median **296 ms**, p95 **364 ms**, range **251–446 ms**. Client-side HTTP round trip including upload and response, not an isolated backend stopwatch or a laptop benchmark. Live assisted timing was not measured.

### Ten held-out PDFs

Evaluated with the supplied scorer after its self-test passed. “Matched facts” refers to normalized non-empty scalars in their correct item, section and field.

| Set | Standard correct / expected | Unsupported extras | Exact-fact recall |
|---|---:|---:|---:|
| All ten | 88 / 102 | 0 | 86.27% |
| Difficult (unusual + columns) | 33 / 46 | 0 | 71.74% |
| Two-column cases | 26 / 26 | 0 | 100% |

Standard precision was **100% on these fixtures only**. Six profiles matched their expected facts exactly. The three unusual layouts account for 13 omissions; one had no usable baseline and returned `NO_PROFILE`. A conventional case accounts for the remaining omitted About fact. Manual comparison of both two-column profiles found the skills, dates and records in their correct sections.

With AI requested but no credential, nine cases returned a baseline with `AI_UNAVAILABLE`; the same one returned `NO_PROFILE`. Correct facts, extras and omissions were unchanged; **no live assisted recall or numerical improvement is established**. Mocked AI tests show codepath behavior; they are not benchmark evidence.

The motion revision re-ran the production build and both suites. Its added Chromium check verifies the title entrance, pointer spotlight coordinates, and reduced-motion opt-out in both the uploader and the generated preview. The same offline-export check still passes. The parser and its held-out scores did not change.

## Visual comparison

Compared actual desktop and 390 px mobile renders to all six design-reference pages. The uploader keeps the split editorial header, cobalt control, paper surface and three-step row on desktop, stacking the full-width file control on phones. The output keeps the serif identity, independent preview toolbar, original line art, contrasting paired banners, and contact footer. Placement and artwork are recreated in markup/SVG rather than traced screenshots. The keyless uploader omits the inactive AI switch and its reserved space intentionally. The sparse layout omits empty links, contact and section headings.

An early Chromium run exposed a broken preview-only fragment: `#projects` inside a sandboxed `srcdoc` resolved to the parent application. The preview now inserts a constant local `about:srcdoc` base; the downloaded HTML remains unmodified. Reverification checked that the preview keeps the candidate heading, moves to the fragment without a new network request, and the downloaded file still navigates its own anchors offline.

| Desktop | Mobile |
|---|---|
| [Upload](screenshots/desktop-upload.png) | [Upload](screenshots/mobile-upload.png) |
| [Preview](screenshots/desktop-portfolio.png) | [Preview](screenshots/mobile-portfolio.png) |
| [Preview after Projects anchor](screenshots/desktop-portfolio-projects.png) | [Preview after Projects anchor](screenshots/mobile-portfolio-projects.png) |
| [Sparse preview](screenshots/desktop-sparse.png) | [Corrupt PDF recovery](screenshots/mobile-error.png) |
| [Full offline export](screenshots/desktop-export.png) | |

## Acceptance matrix

`PASS` means the scenario was exercised and its stated checks succeeded. `PARTIAL` means the evidence covers only the named portions; `NOT RUN` is not a pass.

| Case | Result | Evidence |
|---|---|---|
| T01a | PASS | Exact Mira expected JSON in standard mode; real browser renders the populated sections. |
| T01b | PASS | Actual chooser cancellation plus two-file DataTransfer; no POST. |
| T01c | PASS | Independently generated Nora with a different project, annotation and skills through API and browser. |
| T02a | PASS | Exact Ravi JSON; browser uploaded after Mira with no stale details or dead contact navigation. |
| T02b | PASS | Nora has one rendered project with a full row and no contact footer. |
| T02c | PASS | Education-only text source produces neutral Portfolio heading and no guessed name. |
| T03a | PASS | Both held-out columns cases matched all 26 scoped facts. |
| T03b | PASS | Two-page synthetic shows one job, a joined wrapped line and a second-page bullet retained under the job. |
| T03c | PASS | Project annotation over the source label “Demo” is attached only to Night Signal. |
| T04a | PASS | Empty/missing, multiple, duplicated and unexpected fields produce one safe 400. |
| T04b | PASS | Falsely renamed PDF and declared non-PDF MIME rejected; real generic MIME accepted. |
| T04c | PASS | AES-encrypted fixture gets PDF_LOCKED; corrupt PDF gets PDF_CORRUPT; replacement succeeds. |
| T04d | PASS | Blank and raster-image-only PDFs get NO_TEXT. |
| T04e | PASS | Text plus an image-only page returns skills and PARTIAL_TEXT. |
| T04f | PASS | Identity and contact without content returns NO_PROFILE. |
| T05a | PASS | 5,242,880 bytes succeeds; one more byte fails at upload. |
| T05b | PASS | Exact 10-page and 60,000-character boundaries accepted; one-over variants fail. |
| T06a | PASS | Live generated portfolio tested at 320, 390, 768, 1024 and 1440 px with a long name and source link; no horizontal overflow. |
| T06b | PARTIAL | Keyboard focus, Escape return, labelled iframe, alert roles, and 200% CSS zoom checked. Native screen-reader narration not run. |
| T06c | PARTIAL | Reduced-motion setting enabled throughout browser runs; no mandatory animation. Full OS high-contrast and WCAG audit not run. |
| T06d | PARTIAL | Chromium validated, including 390 px touch emulation; Firefox and physical mobile Safari not run. |
| T07a | PASS | Cancel a held request, submit Ravi, allow first network request to resume; no stale Mira preview. |
| T07b | PASS | Reset and reload clear the result, no localStorage or sessionStorage state. |
| T07c | PASS | Simulated dropped connection; exactly one user-triggered retry succeeds. |
| T07d | PASS | Configured rate limiter returns safe 429 and positive Retry-After. No automatic retry in client. |
| T08a | PASS | Offline HTML opens with JS disabled; project fragment remains functional. |
| T08b | PASS | Sample used real API, download matched exact HTML, offline produced zero remote requests. |
| T09a | PASS | Keyless API, no-consent HTTP test and browser consent state tested; switch hidden on keyless capability and consent resets per upload. |
| T09b | PASS (mocked) | Fixed groups recover the project from three local lines through codepath, not the provider. |
| T09c | PASS (mocked) | Unknown source ID, extra fields and bad schema are rejected; baseline survives. |
| T09d | PASS (mocked) | Overlaps, cross-block moves, reordered and skipped lines rejected; baseline retained. |
| T09e | PASS (mocked) | Timeout, quota/failure, invalid response and input cap tested with appropriate result or warning. No retries. |
| T09f | PASS (mocked) | Provider input assertion confirms no PDF, header/contact, identifiers or raw sensitive values carried through. |
| T09g | PARTIAL | All ten compared twice; second run was keyless fallback, not live AI. No assisted gate claim. |
| T10a | PASS | Injected stalled read hit 504 and abort signal; next real worker upload succeeded. |
| T10b | PARTIAL | Tests assert no source facts in captured log and no browser storage; Git ignores environment secrets and generated assets. No external-history review because there is no remote. |
| T10c | PASS | A synthetic markup example is escaped, unsupported URI omitted; offline browser observed no unsolicited HTTP. |
| T10d | PARTIAL | 20 warm ordinary loopback measurements reported above; no authorized live provider timing. |
| T11a | PASS | Clean copy install, tests, build, start and PDF smoke verified. |
| T11b | NOT RUN | No authorized reviewer-accessible repository. Review access after the user creates or authorizes one, before submitting. |
