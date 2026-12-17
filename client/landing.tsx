import { useState, type ReactNode } from 'react';
import './landing.css';

const templates = [
  { id: 'minimal', name: 'Minimal', note: 'Quiet, confident, and easy to scan.', detail: 'Generous space and editorial typography let your projects speak for themselves.' },
  { id: 'developer', name: 'Developer', note: 'Made for people who build.', detail: 'A dark, code-inspired layout puts your projects, stack, and technical links up front.' },
  { id: 'creative', name: 'Creative', note: 'Make a bolder first impression.', detail: 'Oversized type and expressive compositions give each project its own moment.' },
  { id: 'professional', name: 'Professional', note: 'Give your career a clear narrative.', detail: 'An experience-led layout makes roles, dates, certifications, and achievements easy to follow.' },
  { id: 'bento', name: 'Bento', note: 'A quick read with plenty to explore.', detail: 'A flexible grid fits skills, work, and key details into cards of different sizes.' },
] as const;

type Template = (typeof templates)[number]['id'];
type DemoActions = { onSample: () => void; busy: boolean };
type GlyphName = 'arrow' | 'out' | 'upload' | 'sliders' | 'download' | 'lock' | 'layout' | 'check' | 'plus';
const glyphs: Record<GlyphName, ReactNode> = {
  arrow: <path d="M4 12h15m-6-6 6 6-6 6" />,
  out: <path d="M6 18 18 6M8 6h10v10" />,
  upload: <path d="M12 16V4m-5 5 5-5 5 5M5 15v5h14v-5" />,
  sliders: <><path d="M4 7h5m5 0h6M4 17h10m5 0h1"/><circle cx="11.5" cy="7" r="2.5"/><circle cx="16.5" cy="17" r="2.5"/></>,
  download: <path d="M12 4v12m-5-5 5 5 5-5M5 16v4h14v-4" />,
  lock: <><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V8a4 4 0 1 1 8 0v2m-4 4v2"/></>,
  layout: <><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18m-7 0v11"/></>,
  check: <path d="m5 12 4 4L19 6" />,
  plus: <path d="M5 12h14M12 5v14" />,
};
function Glyph({ name, size = 19 }: { name: GlyphName; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{glyphs[name]}</svg>;
}

function OrbitArt() {
  return <svg className="f-orbit" aria-hidden="true" viewBox="0 0 180 148" fill="none">
    {Array.from({ length: 14 }, (_, i) => (
      <ellipse key={i} cx="90" cy="76" rx="77" ry={32 + i * 1.3} transform={`rotate(${-54 + i * 8} 90 76)`} stroke="currentColor" strokeWidth="1"/>
    ))}
    <circle cx="139" cy="42" r="8" fill="#dbf593" />
    <circle cx="39" cy="112" r="3" fill="currentColor" />
  </svg>;
}

function ProfileMini({ template }: { template: Template }) {
  const n = 'Mira Sen';
  const title = 'Frontend engineer';
  if (template === 'developer') return <div className="f-mini f-mini--developer" aria-hidden="true">
    <div className="f-dev-head"><b>~/mira</b><span>Projects&nbsp; · &nbsp;Stack</span></div>
    <div className="f-dev-main"><code>$ whoami</code><strong>{n}<i>_</i></strong><span>{title}</span></div>
    <div className="f-dev-list"><b>01 / projects</b><div><span>↳ Campus Atlas</span><small>React · TypeScript</small></div><div><span>↳ Margin Notes</span><small>Node.js</small></div></div>
  </div>;
  if (template === 'creative') return <div className="f-mini f-mini--creative" aria-hidden="true">
    <div className="f-cre-head"><span>Portfolio / Selected work</span><b>MS.</b></div>
    <strong>Mira <em>Sen.</em></strong>
    <span className="f-cre-role">{title}</span>
    <div className="f-cre-feature"><span>01.</span><b>Campus<br/>Atlas</b><span>↗</span></div>
  </div>;
  if (template === 'professional') return <div className="f-mini f-mini--professional" aria-hidden="true">
    <div className="f-pro-head"><span>MS</span><div><strong>{n}</strong><small>{title}</small></div><b>CAREER PROFILE</b></div>
    <div className="f-pro-main"><aside>01 &nbsp; EXPERIENCE<br/>02 &nbsp; EDUCATION</aside><div><b>Experience</b><p>Frontend Intern</p><span>North Loop Studio</span><small>May 2026 – Jul 2026</small></div></div>
  </div>;
  if (template === 'bento') return <div className="f-mini f-mini--bento" aria-hidden="true">
    <div className="f-bento-name"><span>INTRODUCTION</span><strong>{n}</strong><small>{title}</small></div>
    <div className="f-bento-star">✳</div>
    <div className="f-bento-project"><span>01 / PROJECT</span><b>Campus Atlas</b><i>↗</i></div>
    <div className="f-bento-skills"><span>STACK</span><b>React</b><b>TS</b></div>
  </div>;
  return <div className="f-mini f-mini--minimal" aria-hidden="true">
    <div className="f-min-head"><b>MS.</b><span>Work&nbsp; · &nbsp;About&nbsp; · &nbsp;Contact</span></div>
    <div className="f-min-main"><div><span>{title}</span><strong>{n}</strong><small>Accessible tools for students.</small></div><OrbitArt /></div>
    <div className="f-min-foot"><b>Selected work</b><span>01 / Campus Atlas ↗</span></div>
  </div>;
}

function PortfolioWindow({ template }: { template: Template }) {
  const name = templates.find((item) => item.id === template)?.name;
  return <div className="f-window" role="img" aria-label={`${name} design preview for the fictional sample resume, Mira Sen`}>
    <div className="f-window-bar" aria-hidden="true">
      <span className="f-window-dots"><i/><i/><i/></span><span>folio / preview</span><Glyph name="out" size={13}/>
    </div>
    <ProfileMini key={template} template={template} />
  </div>;
}

export function LandingHero({ upload, onSample, busy }: DemoActions & { upload: ReactNode }) {
  const [template, setTemplate] = useState<Template>('minimal');
  const sampleButton = <button type="button" className="f-btn f-btn--plain" onClick={onSample} disabled={busy}>Explore the sample <Glyph name="out" size={16}/></button>;
  return <div className="f-landing f-landing-hero">
    <div className="f-hero">
      <div className="f-hero-intro">
        <p className="f-label"><i /> THE RESUME-TO-PORTFOLIO STUDIO</p>
        <h1>Your resume,<br/><em>as a portfolio.</em></h1>
        <p className="f-hero-copy">Turn a PDF into a portfolio that feels like you. Choose a design, edit what matters, and download a website you can keep.</p>
        <div className="f-actions"><a className="f-btn f-btn--primary" href="#upload">Build my portfolio <Glyph name="arrow"/></a>{sampleButton}</div>
        <p className="f-micro"><Glyph name="check" size={15}/> No account or public link required</p>
      </div>
      <div className="f-hero-demo">
        <div className="f-demo-grid" aria-hidden="true" />
        <div className="f-demo-cap"><span><i/> INTERACTIVE SAMPLE</span><span>01—05</span></div>
        <PortfolioWindow template={template}/>
        <div className="f-mini-selector" role="group" aria-label="Choose a design for the live demo">
          {templates.map((item) => <button key={item.id} type="button" aria-pressed={item.id === template} onClick={() => setTemplate(item.id)}>{item.name}</button>)}
        </div>
      </div>
      <div className="f-upload" id="upload">
        <div className="f-upload-text">
          <p className="f-label"><i /> START HERE</p>
          <h2>One PDF is all<br/>you need.</h2>
          <p>Folio pulls out the details, then puts you in charge of what the world sees.</p>
          <div className="f-upload-file" aria-hidden="true"><span>PDF</span><i/><i/><i/></div>
        </div>
        <div className="f-upload-slot">{upload}</div>
      </div>
    </div>
  </div>;
}

const journey = [
  { n: '01', icon: 'upload', title: 'Upload your PDF', detail: 'Start with a resume that has selectable text. Folio finds the projects, skills, and experience you’ve included.' },
  { n: '02', icon: 'sliders', title: 'Make it yours', detail: 'Pick a design, edit the details, and choose the sections or contact information you want to show.' },
  { n: '03', icon: 'download', title: 'Take it with you', detail: 'Download a standalone HTML website. Open it offline or host it wherever you prefer.' },
] as const;

const questions = [
  ['What kind of PDF should I upload?', 'Use a PDF with selectable text, at most 5 MiB and 10 pages. If you only have a scan or an image, export the original document to PDF before uploading.'],
  ['Can I change the design without uploading again?', 'Yes. The same extracted information can populate all five designs. Switch templates, edit sections, and preview the result without re-uploading.'],
  ['What happens to my resume?', 'Folio processes the PDF to generate your draft; it does not save your upload or publish it. If optional AI is available and you enable it, Folio discloses the provider before sending selected excerpts.'],
  ['Can I leave my email or phone out?', 'Yes. You can hide contact details before downloading. Always review the preview to check for any personal information elsewhere in the text.'],
  ['Does my downloaded portfolio need an internet connection?', 'No. The standalone HTML includes the styling and renders offline. External links still need a connection to reach their destinations.'],
] as const;

function PdfMini() {
  return <div className="f-pdf-paper" aria-hidden="true">
    <div className="f-pdf-title"><div><strong>Mira Sen</strong><span>Frontend Engineer</span></div><b>PDF</b></div>
    <b>ABOUT ME</b><p>I build accessible tools for students, from campus maps to shared reading lists.</p>
    <b>PROJECTS</b><p><strong>Campus Atlas</strong> · A keyboard-friendly map for finding rooms on campus.</p>
    <p><strong>Margin Notes</strong> · A shared reading list with searchable notes and tags.</p>
    <b>EXPERIENCE</b><p>Frontend intern | North Loop Studio</p>
    <b>SKILLS</b><p>React, TypeScript, Node.js, PostgreSQL</p>
  </div>;
}

export function LandingSections({ onSample, busy, onPrivacy }: DemoActions & { onPrivacy: () => void }) {
  const [template, setTemplate] = useState<Template>('minimal');
  const active = templates.find((item) => item.id === template) ?? templates[0];
  return <div className="f-landing f-sections">
    <section className="f-section" id="templates" aria-labelledby="f-template-title">
      <div className="f-section-head f-reveal">
        <div><p className="f-label"><i/> 01 / DESIGNS</p><h2 id="f-template-title">Five ways to<br/>show your work.</h2></div>
        <p>One set of resume details. Five distinct layouts. Pick the one that makes your work easiest to understand.</p>
      </div>
      <div className="f-showcase f-reveal">
        <div className="f-showcase-list" role="group" aria-label="Choose a template to showcase">
          {templates.map((item, index) => <button type="button" key={item.id} aria-pressed={item.id === template}
            onClick={() => setTemplate(item.id)}><span>0{index + 1}</span><strong>{item.name}</strong><Glyph name="out" size={18}/></button>)}
        </div>
        <div className="f-showcase-art">
          <PortfolioWindow template={template} />
          <div className="f-showcase-caption" aria-live="polite"><strong>{active.note}</strong><p>{active.detail}</p></div>
        </div>
      </div>
    </section>

    <section className="f-section f-transform" aria-labelledby="f-transform-title">
      <div className="f-section-head f-reveal">
        <div><p className="f-label"><i/> 02 / TRANSFORMATION</p><h2 id="f-transform-title">Same story.<br/>A better format.</h2></div>
        <p>Your resume lists the facts. A portfolio gives the reader room to explore them.</p>
      </div>
      <div className="f-transform-body f-reveal">
        <div className="f-transform-side f-transform-side--before"><div className="f-transform-label"><span>BEFORE</span><b>PDF resume</b></div><PdfMini/></div>
        <span className="f-transform-arrow"><Glyph name="arrow" size={25}/></span>
        <div className="f-transform-side f-transform-side--after"><div className="f-transform-label"><span>AFTER</span><b>Portfolio website</b></div><PortfolioWindow template="minimal"/></div>
      </div>
      <button type="button" className="f-btn f-btn--plain f-under-demo" disabled={busy} onClick={onSample}>Build with the sample PDF <Glyph name="out" size={17}/></button>
    </section>

    <section className="f-section f-how" id="how-it-works" aria-labelledby="f-how-title">
      <div className="f-section-head f-reveal"><div><p className="f-label"><i/> 03 / THE PROCESS</p><h2 id="f-how-title">From file to site.</h2></div><p>Three steps, with an editable preview between your resume and the finished website.</p></div>
      <ol className="f-journey f-reveal">{journey.map((step) => <li key={step.n}><div><span>{step.n} /</span><Glyph name={step.icon} size={24}/></div><h3>{step.title}</h3><p>{step.detail}</p></li>)}</ol>
    </section>

    <section className="f-section f-benefits f-reveal" aria-labelledby="f-benefits-title">
      <div><p className="f-label"><i/> 04 / BUILT FOR YOU</p><h2 id="f-benefits-title">Your work.<br/><em>Your call.</em></h2></div>
      <div className="f-benefit-list">
        <div><Glyph name="sliders" size={23}/><div><h3>Edit the draft</h3><p>Fix extracted details, move sections, or choose a new accent color before you export.</p></div></div>
        <div><Glyph name="lock" size={23}/><div><h3>Choose what you share</h3><p>Control which contact details appear. Nothing becomes public unless you share the file yourself.</p></div></div>
        <div><Glyph name="layout" size={23}/><div><h3>Fit any screen</h3><p>Compare desktop and mobile previews, then download one responsive HTML file.</p></div></div>
      </div>
    </section>

    <section className="f-section f-faq" id="faq" aria-labelledby="f-faq-title">
      <div><p className="f-label"><i/> 05 / FAQ</p><h2 id="f-faq-title">Good to know.</h2></div>
      <div className="f-questions">{questions.map(([question, answer]) => <details key={question}><summary>{question}<span><Glyph name="plus" size={19}/></span></summary><p>{answer}</p></details>)}</div>
    </section>

    <section className="f-last f-reveal" aria-labelledby="f-last-title">
      <div><p className="f-label"><i/> OVER TO YOU</p><h2 id="f-last-title">Give your work<br/><em>a home.</em></h2></div>
      <div><p>Your next portfolio starts with a PDF you already have.</p><div className="f-actions"><a href="#upload" className="f-btn f-btn--light">Upload a resume <Glyph name="arrow"/></a><button type="button" className="f-btn f-btn--outline" onClick={onSample} disabled={busy}>Open the sample <Glyph name="out" size={16}/></button></div></div>
    </section>

    <footer className="f-footer" role="contentinfo">
      <div><a href="#main" className="f-wordmark" aria-label="Folio, top of page"><svg viewBox="0 0 24 28" width="17" height="21" fill="currentColor" aria-hidden="true"><path d="m0 14 7-3.5v14L0 28zm8.5-4.5 7-3.5v14l-7 3.5zM17 5l7-3.5v14L17 19z"/></svg>Folio</a><p>A small studio for work worth showing.</p></div>
      <nav aria-label="Footer"><a href="#templates">Templates</a><a href="#how-it-works">How it works</a><a href="#faq">FAQ</a><button type="button" onClick={onPrivacy}>Privacy</button></nav>
    </footer>
  </div>;
}
