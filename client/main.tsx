import { StrictMode, useEffect, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent, ReactNode, RefObject } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/dm-sans';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/fraunces/wght-italic.css';
import {
  MAX_BYTES, MAX_PAGES,
  type Capabilities, type PortfolioResult,
} from '../shared/contracts.js';
import {
  fetchCapabilities, fetchSample, PortfolioError, uploadPortfolio,
  type NetworkPhase, type UploadFailure,
} from './api.js';
import './styles.css';
import { LandingHero, LandingSections } from './landing.js';
import { Studio } from './studio.js';

type State =
  | { stage: 'idle' }
  | { stage: 'pending'; phase: 'sample' | 'checking' | NetworkPhase; name: string; percent?: number }
  | { stage: 'error'; issue: UploadFailure; retry?: { file: File | null; sample: boolean } }
  | { stage: 'preview'; result: PortfolioResult; sample: boolean };

type IconName = 'up-right' | 'arrow' | 'upload' | 'download' | 'back' | 'close' | 'info';

function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, ReactNode> = {
    'up-right': <path d="M5 19 19 5M7 5h12v12" />,
    arrow: <path d="M4 12h15m-6-6 6 6-6 6" />,
    upload: <><path d="M12 16V3m-5 5 5-5 5 5M4 14v5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5" /><path d="M12 3v13" /></>,
    download: <path d="M12 3v13m-5-5 5 5 5-5M4 17v3h16v-3" />,
    back: <path d="M20 12H5m6-6-6 6 6 6" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5m0-8h.01" /></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

function Brand({ quiet = false }: { quiet?: boolean }) {
  return <span className={quiet ? 'brand brand--quiet' : 'brand'}>
    {!quiet && <svg viewBox="0 0 24 28" width="22" height="26" aria-hidden="true">
      <path fill="#6580ee" d="m0 14 7-3.5v14L0 28z" />
      <path fill="#395ce4" d="m8.5 9.5 7-3.5v14l-7 3.5z" />
      <path fill="#2349d8" d="m17 5 7-3.5v14l-7 3.5z" />
    </svg>}
    <span>Folio</span>
  </span>;
}

const copy: Partial<Record<UploadFailure['code'], string>> = {
  NO_TEXT: 'We couldn’t read the text',
  NO_PROFILE: 'We couldn’t find resume sections',
  FILE_TOO_LARGE: 'That PDF is too large',
  DOCUMENT_LIMIT: 'That resume is too long',
  NOT_PDF: 'This file isn’t a PDF',
  PDF_LOCKED: 'This PDF is locked',
  PDF_CORRUPT: 'We couldn’t open this PDF',
  INVALID_REQUEST: 'Choose one PDF',
  BUSY: 'The service is busy',
  PROCESSING_TIMEOUT: 'Processing took too long',
  CONNECTION_LOST: 'We lost the connection',
  GENERATION_FAILED: 'We couldn’t build the portfolio',
};

type DialogKind = 'ai' | 'privacy';

function Disclosure({ kind, provider, onClose, onConsent }: {
  kind: DialogKind; provider: string | null; onClose: () => void; onConsent: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    el.showModal();
    first.current?.focus();
    return () => { if (el.open) el.close(); };
  }, []);

  return (
    <dialog ref={dialog} className="disclosure" aria-labelledby="dialog-title" aria-describedby="dialog-description"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="disclosure__inner">
        <div className="disclosure__label">{kind === 'ai' ? 'Optional AI' : 'Your data'}</div>
        <h2 id="dialog-title">{kind === 'ai' ? 'Use AI for this resume?' : 'Your resume stays yours'}</h2>
        {kind === 'ai'
          ? <p id="dialog-description">Folio will send only selected resume excerpts to <strong>{provider}</strong> to identify missing sections. The text may contain personal details. This choice applies to one upload, and Folio never sends the PDF itself.</p>
          : <p id="dialog-description">Folio processes your PDF on the server and keeps your preview in this tab. It doesn’t store your upload or create a public link. Use Start over or refresh to clear your preview. When you edit details, Folio renders a fresh preview on the server without saving the changes. If you enable AI, selected excerpts go to the disclosed provider for that upload only. A downloaded HTML file stays wherever you save it.</p>}
        <div className="disclosure__actions">
          <button ref={first} className="button button--secondary" type="button" onClick={onClose}>
            {kind === 'ai' ? 'Keep standard' : 'Close'}
          </button>
          {kind === 'ai' && <button className="button button--primary" type="button" onClick={onConsent}>Use AI</button>}
        </div>
      </div>
    </dialog>
  );
}

// The spotlight is decorative. Write CSS coordinates directly rather than re-rendering
// the upload form on each pointer move, and leave touch and reduced-motion users alone.
function moveSpotlight(event: React.PointerEvent<HTMLDivElement>) {
  if (event.pointerType !== 'mouse' || !window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) return;
  const zone = event.currentTarget;
  const rect = zone.getBoundingClientRect();
  zone.style.setProperty('--spot-x', `${event.clientX - rect.left}px`);
  zone.style.setProperty('--spot-y', `${event.clientY - rect.top}px`);
}

function PendingCard({ state, onCancel }: { state: Extract<State, { stage: 'pending' }>; onCancel: () => void }) {
  const label = {
    sample: 'Opening the sample…',
    checking: 'Checking your PDF…',
    sending: 'Uploading resume…',
    waiting: 'Building your portfolio…',
  }[state.phase];
  return (
    <section className="upload-card card-state" aria-labelledby="uploader-title">
      <p className="eyebrow">In progress</p>
      <h2 id="uploader-title">{label}</h2>
      <p className="file-name">{state.name}</p>
      <div className={state.percent === undefined ? 'meter meter--indeterminate' : 'meter'} role="progressbar"
        aria-label={state.phase === 'sending' ? 'Upload progress' : 'Portfolio processing'}
        aria-valuenow={state.percent} aria-valuemin={0} aria-valuemax={100}>
        <span style={state.percent === undefined ? undefined : { width: `${state.percent}%` }} />
      </div>
      <ol className="processing-steps" aria-label="Processing steps">
        <li aria-current={state.phase === 'sample' || state.phase === 'checking' ? 'step' : undefined}>Open PDF</li>
        <li aria-current={state.phase === 'sending' ? 'step' : undefined}>Upload</li>
        <li aria-current={state.phase === 'waiting' ? 'step' : undefined}>Extract details</li>
      </ol>
      <p className="card-help">You can cancel and choose another PDF.</p>
      <button type="button" className="button button--secondary" onClick={onCancel}>Cancel</button>
    </section>
  );
}

function ErrorCard({ state, onChoose, onRetry, chooseRef }: {
  state: Extract<State, { stage: 'error' }>; onChoose: () => void; onRetry: () => void;
  chooseRef: RefObject<HTMLButtonElement | null>;
}) {
  const { issue, retry } = state;
  const [now, setNow] = useState(() => Date.now());
  const seconds = Math.max(0, Math.ceil(((issue.retryUntil ?? 0) - now) / 1000));
  useEffect(() => {
    if (!issue.retryUntil || issue.retryUntil <= now) return;
    const timer = window.setTimeout(() => setNow(Date.now()), 1000);
    return () => window.clearTimeout(timer);
  }, [issue.retryUntil, now]);

  return (
    <section className="upload-card card-state card-state--error" aria-labelledby="uploader-title">
      <div role="alert">
        <p className="eyebrow">Upload needs attention</p>
        <h2 id="uploader-title">{copy[issue.code] ?? 'Upload failed'}</h2>
        <p className="card-help">{issue.code === 'NO_TEXT'
          ? 'This PDF may be a scan. Export a copy with selectable text, then upload it again.'
          : issue.message}</p>
      </div>
      <div className="error-actions">
        <button ref={chooseRef} type="button" className={retry ? 'button button--secondary' : 'button button--primary'}
          onClick={onChoose}>Choose another PDF</button>
        {retry && <button type="button" className="button button--primary" onClick={onRetry} disabled={seconds > 0}>
          {seconds > 0 ? `Retry in ${seconds}s` : 'Retry'}
        </button>}
      </div>
    </section>
  );
}

function App() {
  const [state, setState] = useState<State>({ stage: 'idle' });
  const [draft, setDraft] = useState<Extract<State, {stage:'preview'}> | null>(null);
  const studioActive = state.stage === 'preview';
  const [capabilities, setCapabilities] = useState<Capabilities | null>(null);
  const [dialog, setDialog] = useState<DialogKind | null>(null);
  const [aiArmed, setAiArmed] = useState(false);
  const [dragging, setDragging] = useState(false);
  const active = useRef<AbortController | null>(null);
  const aiPermission = useRef(false);
  const dragDepth = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const chooseRef = useRef<HTMLButtonElement>(null);
  const dialogTrigger = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3500);
    void fetchCapabilities(controller.signal).then((value) => {
      window.clearTimeout(timer);
      if (!controller.signal.aborted) setCapabilities(value);
    });
    return () => {
      window.clearTimeout(timer);
      controller.abort();
      active.current?.abort();
      active.current = null;
    };
  }, []);

  const maxBytes = capabilities?.maxBytes ?? MAX_BYTES;
  const maxPages = capabilities?.maxPages ?? MAX_PAGES;
  const provider = capabilities?.aiAvailable ? capabilities.providerLabel : null;

  function setPermission(value: boolean) {
    aiPermission.current = value;
    setAiArmed(value);
  }

  function openDialog(kind: DialogKind, trigger: HTMLElement) {
    dialogTrigger.current = trigger;
    setDialog(kind);
  }

  function closeDialog() {
    const trigger = dialogTrigger.current;
    setDialog(null);
    dialogTrigger.current = null;
    requestAnimationFrame(() => trigger?.focus());
  }

  function reset() {
    const previous = active.current;
    active.current = null;
    previous?.abort();
    if (inputRef.current) inputRef.current.value = '';
    dragDepth.current = 0;
    setDragging(false);
    setPermission(false);
    setState({ stage: 'idle' });
    requestAnimationFrame(() => chooseRef.current?.focus());
  }

  function choose() {
    if (!active.current) inputRef.current?.click();
  }

  function validate(file: File): UploadFailure | undefined {
    if (file.size === 0) return { code: 'INVALID_REQUEST', message: 'Choose one non-empty PDF and try again.', retryable: false };
    if (file.size > maxBytes) return { code: 'FILE_TOO_LARGE', message: 'Choose a PDF of 5 MiB or less.', retryable: false };
    if (!/\.pdf$/i.test(file.name)) return { code: 'NOT_PDF', message: 'Choose a PDF. Renaming a file won’t convert it.', retryable: false };
  }

  async function start(file: File | null, sample: boolean, permitAi: boolean) {
    if (active.current) return;
    setPermission(false);
    if (file) {
      const issue = validate(file);
      if (issue) { setState({ stage: 'error', issue }); return; }
    }
    const controller = new AbortController();
    active.current = controller;
    let input = file;
    function update(phase: 'sample' | 'checking' | NetworkPhase, percent?: number) {
      if (active.current !== controller) return;
      setState({ stage: 'pending', phase, name: input?.name ?? 'Mira Sen · sample resume', ...(percent === undefined ? {} : { percent }) });
    }
    update(input ? 'checking' : 'sample');
    try {
      if (!input) input = await fetchSample(controller.signal);
      if (active.current !== controller) return;
      update('sending');
      const result = await uploadPortfolio(input, permitAi && !sample, controller.signal, update);
      if (active.current !== controller) return;
      const next = {stage: 'preview' as const, result, sample};
      setDraft(next);
      setState(next);
      window.scrollTo(0,0);
    } catch (cause) {
      if (active.current !== controller || controller.signal.aborted) return;
      const issue: UploadFailure = cause instanceof PortfolioError ? cause.issue
        : { code: 'GENERATION_FAILED', message: 'We couldn’t build your page. Try again.', retryable: true };
      setState({ stage: 'error', issue, ...(issue.retryable ? { retry: { file: input, sample } } : {}) });
    } finally {
      if (active.current === controller) active.current = null;
    }
  }

  function takeFiles(files: FileList | readonly File[]) {
    if (active.current || files.length === 0) return;
    const file = files[0];
    if (files.length !== 1 || !file) {
      setPermission(false);
      setState({ stage: 'error', issue: {
        code: 'INVALID_REQUEST', message: 'Drop or select one PDF at a time.', retryable: false,
      } });
      return;
    }
    void start(file, false, Boolean(provider && aiPermission.current));
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    if (event.currentTarget.files) takeFiles(event.currentTarget.files);
    // Reset the native selection so a same-file replacement can trigger change too.
    event.currentTarget.value = '';
  }

  function onDragEnter(event: DragEvent) {
    event.preventDefault();
    if (!event.dataTransfer.types.includes('Files')) return;
    dragDepth.current += 1;
    if (!active.current) setDragging(true);
  }

  function onDragLeave(event: DragEvent) {
    event.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (!dragDepth.current) setDragging(false);
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    takeFiles(event.dataTransfer.files);
  }

  const runSample = () => void start(null,true,false);
  const privacy = () => openDialog('privacy', document.activeElement instanceof HTMLElement ? document.activeElement : document.body);

  return (
    <>
    {draft && <div hidden={!studioActive}><Studio key={draft.result.meta.requestId} result={draft.result} sample={draft.sample}
      onHome={() => { setState({stage:'idle'}); window.scrollTo(0,0); }}
      onReset={() => { setDraft(null); reset(); window.scrollTo(0,0); }} /></div>}
    <div className="app-shell" hidden={studioActive}
      onDragOver={(event) => { if (event.dataTransfer.types.includes('Files')) event.preventDefault(); }}
      onDrop={(event) => { if (event.dataTransfer.types.includes('Files')) event.preventDefault(); }}>
      <a className="skip-link" href="#main">Skip to upload</a>
      <header className="site-header container">
        <Brand />
        <nav aria-label="Folio">
          <a className="nav-action nav-action--desktop" href="#templates">Templates</a>
          <a className="nav-action nav-action--desktop" href="#how-it-works">How it works</a>
          {draft && <button className="nav-action" type="button" onClick={() => { setState(draft); window.scrollTo(0,0); }}>Resume editing</button>}
          <button type="button" className="nav-action nav-action--desktop" onClick={(event) => openDialog('privacy', event.currentTarget)}>Privacy</button>
          <button className="nav-action nav-action--sample" type="button" disabled={state.stage === 'pending'}
            onClick={() => void start(null, true, false)}>Try a sample <Icon name="up-right" size={15} /></button>
        </nav>
      </header>

      <main id="main" tabIndex={-1}>
        <LandingHero onSample={runSample} busy={state.stage === 'pending'} upload={<div className="hero__card-area">
            <input className="sr-only" tabIndex={-1} aria-label="Choose a PDF resume" type="file" name="resume"
              accept=".pdf,application/pdf" ref={inputRef} onChange={onFileChange} />
            {state.stage === 'pending'
              ? <PendingCard state={state} onCancel={reset} />
              : state.stage === 'error'
                ? <ErrorCard key={state.issue.retryUntil ?? state.issue.message} state={state} chooseRef={chooseRef} onChoose={choose}
                  onRetry={() => { if (state.retry) void start(state.retry.file, state.retry.sample, false); }} />
                : <section className="upload-card" aria-labelledby="uploader-title">
                  <h2 id="uploader-title">Upload your resume</h2>
                  <div className={`drop-area${dragging ? ' drop-area--active' : ''}`}
                    onClick={choose} onPointerMove={moveSpotlight} onDragEnter={onDragEnter} onDragLeave={onDragLeave}
                    onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; }} onDrop={onDrop}>
                    <span className="asset-icon"><Icon name="upload" size={22} /></span>
                    <p className={dragging ? 'drop-title drop-title--active' : 'drop-title'}>{dragging ? 'Release to upload' : 'Drop one PDF here'}</p>
                    <p className="drop-meta" id="upload-limits">One PDF, up to {Math.round(maxBytes / 2 ** 20)} MiB and {maxPages} pages</p>
                    <button ref={chooseRef} className="button button--primary choose-button" type="button" aria-describedby="upload-limits"
                      onClick={(event) => { event.stopPropagation(); choose(); }}>Choose PDF</button>
                  </div>
                  {provider && <div className="ai-setting">
                    <div className="ai-setting__heading">
                      <label id="ai-switch-label" htmlFor="ai-switch">AI-assisted parsing</label>
                      <button id="ai-switch" type="button" className="switch" role="switch" aria-checked={aiArmed}
                        aria-labelledby="ai-switch-label" aria-describedby="ai-detail"
                        onClick={(event) => {
                          if (aiPermission.current) setPermission(false);
                          else openDialog('ai', event.currentTarget);
                        }}><span /></button>
                    </div>
                    <p id="ai-detail">{aiArmed ? 'Enabled for your next upload only.' : 'Optional. Review the provider details before enabling.'}</p>
                  </div>}
                  <p className="auto-open">Choose a design and review your details after upload.</p>
                </section>}
          </div>} />
        <LandingSections onSample={runSample} busy={state.stage === 'pending'} onPrivacy={privacy} />
      </main>
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {state.stage === 'pending' ? ({
          sample: 'Opening the sample.', checking: 'Checking your PDF.',
          sending: 'Uploading resume.', waiting: 'Building your portfolio.',
        })[state.phase] : dragging ? 'Drop one PDF here.' : ''}
      </div>
      {dialog && <Disclosure kind={dialog} provider={provider} onClose={closeDialog} onConsent={() => {
        setPermission(true);
        closeDialog();
      }} />}
    </div>
    </>
  );
}

const root = document.getElementById('root');
if (root) createRoot(root).render(<StrictMode><App /></StrictMode>);
