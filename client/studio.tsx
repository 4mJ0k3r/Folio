import { useEffect, useId, useRef, useState } from 'react';
import { PORTFOLIO_TEMPLATES, defaultPortfolioOptions, type PortfolioResult, type Profile, type PortfolioOptions, type TemplateId } from '../shared/contracts.js';
import { fetchRenderedPortfolio } from './api.js';
import { Editor } from './editor.js';
import './studio.css';

const labels: Record<TemplateId, [string,string]> = {
  minimal: ['Minimal', 'Quiet and editorial'],
  developer: ['Developer', 'Technical and dark'],
  creative: ['Creative', 'Bold and expressive'],
  professional: ['Professional', 'Polished and structured'],
  bento: ['Bento', 'Playful modular grid'],
};
const warnings: Record<PortfolioResult['meta']['warnings'][number],string> = {
  PARTIAL_TEXT: 'Some pages had no selectable text and were skipped.',
  UNCERTAIN_FIELDS: 'Some details were uncertain and left out. Review your content before downloading.',
  AI_UNAVAILABLE: 'AI was unavailable. Standard parsing was used.',
  AI_TIMEOUT: 'AI took too long. Standard parsing was used.',
  AI_REJECTED: 'AI suggestions that couldn’t be verified were left out.',
  AI_SKIPPED_LIMIT: 'The selected excerpts were too long for AI. Standard parsing was used.',
};

function PreviewFrame({ html, mode }: { html:string; mode:'desktop'|'mobile' }) {
  const preview = html.replace(/<head(?=[\s>])[^>]*>/i, (head) => `${head}<base href="about:srcdoc">`);
  return <iframe className={`studio-frame studio-frame--${mode}`} title="Generated portfolio preview" sandbox="allow-popups allow-popups-to-escape-sandbox" referrerPolicy="no-referrer" srcDoc={preview} />;
}

export function Studio({ result, sample, onHome, onReset }: { result:PortfolioResult; sample:boolean; onHome:()=>void; onReset:()=>void }) {
  const [profile, setProfile] = useState<Profile>(result.profile);
  const [options, setOptions] = useState<PortfolioOptions>(defaultPortfolioOptions);
  const [rendered, setRendered] = useState<Partial<Record<TemplateId,string>>>({});
  const [failed, setFailed] = useState<Partial<Record<TemplateId,boolean>>>({});
  const [attempt, retry] = useState(0);
  const [mode, setMode] = useState<'desktop'|'mobile'>('desktop');
  const [editor, showEditor] = useState(false);
  const [notices, showNotices] = useState(true);
  const [full, setFull] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const resetModal = useRef<HTMLDialogElement>(null);
  const editorId = useId();
  const settings = useRef(options);
  const requestTemplate = useRef<((choice:TemplateId)=>void)|null>(null);
  settings.current = options;
  // Key deliberately excludes selected template: all five are warmed once for each edit.
  const { template, ...prefs } = options;
  const revision = JSON.stringify([profile,prefs]);
  const revisionRef = useRef(revision);
  revisionRef.current = revision;
  const lastValidRevision = useRef('');
  useEffect(() => { heading.current?.focus({preventScroll:true}); }, []);
  useEffect(() => {
    const current = new AbortController();
    lastValidRevision.current = '';
    setRendered({});
    setFailed({});
    const [model, style] = JSON.parse(revision) as [Profile,Omit<PortfolioOptions,'template'>];
    const requested = new Set<TemplateId>();
    const render = async (choice:TemplateId) => {
      if(requested.has(choice)||current.signal.aborted)return;
      requested.add(choice);
      try {
        const html = await fetchRenderedPortfolio(model,{...style,template:choice},current.signal);
        if (current.signal.aborted || revision !== revisionRef.current) return;
        lastValidRevision.current = revision;
        setRendered((cache) => ({...cache,[choice]:html}));
      } catch {
        if (!current.signal.aborted && revision === revisionRef.current) setFailed((errors)=>({...errors,[choice]:true}));
      }
    };
    requestTemplate.current=(choice)=>{void render(choice);};
    const delay=window.setTimeout(()=>{void render(settings.current.template);},180);
    // Warm other styles only after typing pauses. A direct click jumps the queue.
    const warm=window.setTimeout(()=>{for(const item of PORTFOLIO_TEMPLATES)void render(item);},600);
    return () => {
      window.clearTimeout(delay); window.clearTimeout(warm); current.abort();
      requestTemplate.current=null;
    };
  }, [revision,attempt]);
  useEffect(() => {
    if(full && modal.current && !modal.current.open) modal.current.showModal();
    if(!full && modal.current?.open) modal.current.close();
  },[full]);
  useEffect(() => {
    if(confirm && resetModal.current && !resetModal.current.open) resetModal.current.showModal();
    if(!confirm && resetModal.current?.open) resetModal.current.close();
  },[confirm]);
  const html = lastValidRevision.current === revision ? (rendered[template] ?? '') : '';
  function choose(choice:TemplateId) {
    if(choice===template)return;
    setOptions((prev) => ({...prev,template:choice}));
    requestTemplate.current?.(choice);
  }
  function download() {
    if(!html)return;
    const url = URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
    const link = document.createElement('a');
    link.href=url; link.download=`folio-${template}.html`;
    document.body.append(link); link.click(); link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url),1000);
  }
  const frame = html ? <PreviewFrame html={html} mode={mode} /> : failed[template]
    ? <div className="studio-placeholder" role="alert"><strong>Preview didn’t generate.</strong><span>Your edits are still here.</span><button className="button button--secondary" type="button" onClick={() => retry(n=>n+1)}>Retry preview</button></div>
    : <div className="studio-placeholder" role="status"><div className="studio-skeleton" aria-hidden="true"><i/><i/><i/></div><span>Preparing the {labels[template][0]} preview…</span></div>;
  return <main className="studio">
    <header className="studio-head">
      <div><button className="studio-wordmark" type="button" onClick={onHome} aria-label="Back to Folio home"><span aria-hidden="true">▥</span> Folio</button><span className="studio-head-sep" /><p>Portfolio studio</p>{sample&&<span className="badge">Sample</span>}</div>
      <div><button className="studio-text" type="button" onClick={() => setConfirm(true)}>Start over</button><button type="button" className="button button--primary" onClick={download} disabled={!html}>Download HTML <span aria-hidden="true">↓</span></button></div>
    </header>
    <section className="studio-intro">
      <div><p className="studio-kicker">01 / DESIGN STUDIO</p><h1 ref={heading} tabIndex={-1}>Make it yours.</h1><p>Choose a style, refine what we found, and take your portfolio with you.</p></div>
      <p className="studio-status"><span aria-hidden="true" />{result.meta.mode==='assisted'?'AI-assisted extraction':'Standard PDF extraction'} <span aria-hidden="true">·</span> No public link</p>
    </section>
    <section className="studio-templates" aria-label="Portfolio templates">
      <div className="studio-choose-head"><h2>Choose a template</h2><span>05 STYLES</span></div>
      <div className="studio-choices">
        {PORTFOLIO_TEMPLATES.map((choice)=><button className="studio-choice" type="button" aria-pressed={template===choice} key={choice} onClick={()=>choose(choice)}>
          <span className={`studio-swatch studio-swatch--${choice}`} aria-hidden="true"><i/><i/><i/><i/></span>
          <span><strong>{labels[choice][0]}</strong><small>{labels[choice][1]}</small></span>
          {template===choice&&<span className="studio-tick" aria-label="Selected">✓</span>}
        </button>)}
      </div>
    </section>
    <div className="studio-tools">
      <button className="button button--secondary" type="button" aria-expanded={editor} aria-controls={editorId} onClick={()=>showEditor(!editor)}>{editor?'Hide editor':'Customize portfolio'}</button>
      <div className="studio-modes" aria-label="Preview sizing">
        <button type="button" aria-pressed={mode==='desktop'} onClick={()=>setMode('desktop')}>Desktop</button>
        <button type="button" aria-pressed={mode==='mobile'} onClick={()=>setMode('mobile')}>Mobile</button>
        <button type="button" disabled={!html} onClick={()=>setFull(true)} aria-label="Open full-screen preview">Full screen <span aria-hidden="true">↗</span></button>
      </div>
    </div>
    {notices&&result.meta.warnings.length>0&&<aside className="studio-notice" aria-label="Parsing notices"><div>{result.meta.warnings.map(w=><p key={w}>{warnings[w]}</p>)}</div><button type="button" className="studio-text" onClick={()=>showNotices(false)}>Dismiss</button></aside>}
    <div className={`studio-work${editor?' studio-work--editing':''}`}>
      <aside id={editorId} className="studio-editor-panel" hidden={!editor}><Editor profile={profile} options={options} onProfile={setProfile} onOptions={setOptions} /></aside>
      <div className="studio-preview">
        <div className="studio-preview-bar"><span aria-hidden="true"><i/><i/><i/></span><span>{labels[template][0]} · {mode==='desktop'?'Desktop':'Mobile'} preview</span><span aria-hidden="true">LIVE</span></div>
        {!full&&frame}
      </div>
    </div>
    <dialog className="studio-full" ref={modal} aria-label="Full-screen portfolio preview" onCancel={()=>setFull(false)} onClose={()=>setFull(false)}>
      {full&&<><div className="studio-full-controls"><strong>{labels[template][0]} preview</strong><button className="button button--secondary" type="button" onClick={()=>setFull(false)}>Close full screen</button></div>{frame}</>}
    </dialog>
    <dialog className="studio-reset" ref={resetModal} aria-labelledby="studio-reset-title" onCancel={()=>setConfirm(false)} onClose={()=>setConfirm(false)}>
      <h2 id="studio-reset-title">Start a new portfolio?</h2><p>This clears your current resume and edits from this tab.</p>
      <div><button type="button" className="button button--secondary" onClick={()=>setConfirm(false)}>Keep editing</button><button type="button" className="button button--primary" onClick={onReset}>Clear and start over</button></div>
    </dialog>
  </main>;
}
