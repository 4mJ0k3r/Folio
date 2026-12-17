# Architecture

## Request flow
1. The client reads capabilities with a keyless default. File selection starts one request. It sends a multipart PDF and a per-upload opt-in flag; it aborts or discards stale work on cancel and reset.
2. Express validates the request and streams the file through bounded multipart handling. The PDF bytes are never used as a filename or saved to persistent storage.
3. A disposable PDF.js worker extracts positioned text and eligible link annotations. The layout layer reconstructs lines and columns before the section rules build the baseline profile.
4. Standard evidence is kept in memory. With consent and configuration the optional provider proposes groups of existing line IDs for unresolved material. The response is checked for shape, order, contiguity, ownership, non-overlap and conflicts. Local rules, not the provider, produce values.
5. Shared validation checks profile shape and safe links. The renderer derives the navigation and CTAs from visible sections and returns a full HTML document. The browser adds a fixed about:srcdoc base to the sandboxed preview so fragment links cannot resolve to the parent application. The download uses the original API HTML with no app wrapper.

## Boundaries and tradeoffs

The ID and warning fields are operational metadata, not resume data. The worker isolates heavy PDF parsing from the HTTP event loop. There is no DB or job queue for the single-request flow; adding one would create retention and lifecycle questions without helping the local assessment. Static rendering gives the same portfolio content and styling in the preview and offline export and removes hydration from the exported trust boundary. The deterministic path is predictable and private but intentionally declines uncertain associations; optional recovery is narrower than asking a model to invent an entire profile.

## Where to work

- `client/`: upload state and API transport, consent, reset, preview and download.
- `server/parse/`: positioned extraction, source reconstruction and deterministic rules.
- `server/ai/`: provider configuration, masking, structured reply verification and append-only merging.
- `shared/contracts.ts`: public runtime contracts, limits and stable codes.
- `portfolio/`: conditional composition, CSS and graphics for the offline page.
- `tests/`: synthetic fixture generator, contracts, provider, HTTP and browser regression coverage.

## V2 studio

After upload, the structured result becomes an in-memory draft. The editor validates individual fields before emitting a canonical profile; local incomplete drafts remain editable without appearing in an export. The shared options schema validates five template IDs, a permutation of section IDs, a hidden set, a six-digit accent and contact flags. The same-origin `POST /api/render` endpoint bounds JSON size and renders a single validated profile and layout. Relevant preferences are part of the preview cache key. The studio disables downloads until the browser has the current render. Other templates pre-render when editing pauses, and mismatched or aborted results cannot overwrite the active revision. The five variants share semantic section rendering where appropriate but use distinct layout structures. No edits or render results are stored on disk by the app.
