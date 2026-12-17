# Technical interview prep

**30-second overview.** “Folio turns a text PDF into a website without manual entry. The client uploads a PDF, the backend extracts positioned words and reconstructs resume sections, and the same validated profile generates an offline HTML page. AI is optional and can suggest only how to group existing lines; it cannot supply candidate facts.”

## Demo in three minutes

1. Start the app without a key. Upload `examples/mira.pdf` and show the project, experience, skills, education and contact areas. Follow an in-page project anchor.
2. Download `portfolio.html` and open it with the server stopped or the browser offline. The design and content still work.
3. Start over and upload `examples/ravi.pdf`. Explain why projects and contact do not appear. Upload a non-PDF and recover with a valid resume.

## Trace one real field

Use **Campus Atlas** in Mira’s synthetic resume. PDF.js reads the text and coordinates. Layout reconstruction groups those words into a source line within the Projects block. The project rule treats the title as the start of an item and associates the nearby description, technologies and Demo URL only with that item. The shared schema validates it. The renderer reads `profile.projects`, escapes the title, validates the URL, and emits a project card. No UI component is populated with a Mira-specific hardcoded portfolio.

## Likely questions

- **Why a worker?** Parsing untrusted PDFs can be CPU-heavy or stall. The request can time out and terminate the disposable worker without freezing the HTTP event loop.
- **How do you keep AI optional?** The key and provider configuration never go to the client. With no consent, no configured provider or no ambiguous input, there is no external inference. The provider returns only allowed groups of source IDs; verified local evidence and baseline precedence control the output.
- **What about suspicious PDFs or HTML?** Validate size, request shape and PDF type; bound the worker. In the renderer, resume text is text, not HTML, and only verified web/contact actions become links. The export is scriptless and the preview is sandboxed.
- **Why no database?** The assessment is a single request with no accounts or hosted portfolios. Keeping data in memory avoids unnecessary persistence.
- **Where would you add a section alias?** Change the alias mapping under `server/parse/`, add a new synthetic heading case, and check the structured API output before looking at the renderer. To move a visible section, update `portfolio/` and verify its associated anchors and phone layout.
- **What would you improve next?** Add opt-in OCR with a strict resource limit, then measure layout and association errors on a larger representative corpus. Do not claim that the ten supplied PDFs represent all resumes.

## How does switching templates avoid processing the resume again?

The PDF upload returns a validated profile once. The studio keeps that profile in the browser tab. The editor and template choices change validated data and presentation options, not the original PDF. A separate render endpoint produces self-contained HTML. It builds the selected style first and warms the other styles after edits pause. Preview and download use the same document, except for an internal anchor fix used only in the sandboxed preview. Section visibility and privacy are applied by the renderer, so hidden data is removed from the document rather than merely hidden by CSS.
