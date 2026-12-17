import type { ReactNode } from 'react';
import { safeWebUrl, type Profile, type PortfolioOptions, type SectionId } from '../shared/contracts.js';
import { templateStyles } from './template-styles.js';

const titles: Record<SectionId,string> = { about:'About',projects:'Projects',experience:'Experience',skills:'Skills',education:'Education',certifications:'Certifications',achievements:'Achievements',contact:'Contact' };
const all = Object.keys(titles) as SectionId[];
const themes = {
  minimal: { color:'#355c54', tint:'#f7f8f4' },
  developer: { color:'#9ff1bc', tint:'#151d28' },
  creative: { color:'#c83726', tint:'#f8f1e8' },
  professional: { color:'#2b576c', tint:'#f3f6f8' },
  bento: { color:'#6a49b4', tint:'#e3dcf3' },
};
const rxEscape = (s:string) => s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const normalizeUrl = (s:string) => s.replace(/^https?:\/\//i,'').replace(/^www\./i,'').replace(/\/$/,'').toLowerCase();

function applyPrivacy(input: Profile, options: PortfolioOptions) {
  const suppressContact = options.hidden.includes('contact');
  const email = options.hideEmail || suppressContact ? input.contact.email : null;
  const phone = options.hidePhone || suppressContact ? input.contact.phone : null;
  const socialLinks = options.hideLinks || suppressContact ? input.contact.links : [];
  const hiddenLinks = new Set(socialLinks.map(x => normalizeUrl(x.url)));
  const exact = [email, ...hiddenLinks].filter((s): s is string => Boolean(s));
  const patterns = exact.map(s => new RegExp((s === email ? '' : '(?:https?://)?(?:www\\.)?')+rxEscape(s)+(s === email ? '' : '/?'), 'gi'));
  if(phone){
    const digits = phone.replace(/\D/g,'');
    if(digits.length >= 7 && digits.length <= 15)
      patterns.push(new RegExp('(?<![0-9])\\+?' + digits.split('').join('[ .()\\-]*') + '(?![0-9])','g'));
  }
  const redact = (s:string|null) => {
    if (!s || !patterns.length) return s;
    const original=s;
    for (const pattern of patterns) s = s.replace(pattern,'');
    if (s===original) return s;
    return s.replace(/ {2,}/g,' ').replace(/^[\s,;|·()—-]+|[\s,;|·()—-]+$/gu,'') || null;
  };
  const nonempty = <T,>(x:T|null):x is T => x!==null;
  const list = (xs:string[]) => xs.map(redact).filter(nonempty);
  const filterLinks = (links:Profile['contact']['links']) => links.filter(l => {
    if (!safeWebUrl(l.url) || hiddenLinks.has(normalizeUrl(l.url))) return false;
    return !patterns.some(p => { p.lastIndex=0; return p.test(l.url); });
  }).map(l => ({url:l.url,label:redact(l.label) || 'Website'}));

  return {
    name:redact(input.name), headline:redact(input.headline), about:redact(input.about),
    projects:input.projects.map(item => {
      const title=redact(item.title);
      return title ? {title,description:redact(item.description),technologies:list(item.technologies),links:filterLinks(item.links)} : null;
    }).filter(nonempty),
    experience:input.experience.map(item=>{
      const role=redact(item.role), organization=redact(item.organization);
      return role || organization ? {role,organization,period:redact(item.period),highlights:list(item.highlights)} : null;
    }).filter(nonempty),
    skills:list(input.skills),
    education:input.education.map(item=>{
      const qualification=redact(item.qualification), institution=redact(item.institution);
      return qualification || institution ? {qualification,institution,period:redact(item.period),detail:redact(item.detail)} : null;
    }).filter(nonempty),
    certifications:input.certifications.map(item => {
      const title=redact(item.title);
      return title ? {title,issuer:redact(item.issuer),period:redact(item.period)} : null;
    }).filter(nonempty),
    achievements:list(input.achievements),
    contact:{
      email:options.hideEmail || suppressContact ? null : input.contact.email,
      phone:options.hidePhone || suppressContact ? null : input.contact.phone,
      links:options.hideLinks || suppressContact ? [] : filterLinks(input.contact.links),
    },
  } satisfies Profile;
}

const Arrow = () => <svg className="external-arrow" aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M3 9l6-6M4.5 3H9v4.5" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round"/></svg>;
const Star = () => <svg viewBox="0 0 84 84" width="84" height="84" focusable="false" fill="none"><path d="M42 8v68M8 42h68M18 18l48 48m0-48L18 66" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round"/></svg>;
function Links({links}:{links:Profile['contact']['links']}) {
  return links.length>0 ? <ul className="links">{links.filter(l=>safeWebUrl(l.url)).map((l,i)=><li key={i}><a href={l.url} target="_blank" rel="noreferrer noopener">{l.label}<Arrow /></a></li>)}</ul>:null;
}
function List({items,className}:{items:string[];className?:string}){
  return items.length?<ul className={className}>{items.map((x,i)=><li key={i}>{x}</li>)}</ul>:null;
}
function mailHref(s:string|null){
  if(!s) return '';
  const parts=s.split('@');
  return parts.length===2 && /^[^<>\s@]+$/u.test(parts[0]) && /^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/iu.test(parts[1]) ? 'mailto:'+encodeURIComponent(parts[0])+'@'+parts[1] : '';
}
function phoneHref(s:string|null){
  return s && /^\+?[0-9(). -]+$/u.test(s) ? 'tel:'+s.replace(/[^+\d]/g,'') : '';
}
function ContactBody({p}:{p:Profile['contact']}){
  const mail=mailHref(p.email), tel=phoneHref(p.phone);
  return <div className="contact-details">
    {mail&&<a className="contact-email" href={mail} target="_blank" rel="noopener noreferrer">{p.email}<Arrow /></a>}
    {tel&&<a className="contact-phone" href={tel} target="_blank" rel="noopener noreferrer">{p.phone}<Arrow /></a>}
    <Links links={p.links}/>
  </div>;
}
function Work({p, theme}:{p:Profile;theme:PortfolioOptions['template']}){
  return <div className="work-list">{p.projects.map((x,i)=><article className="work-item" key={i}>
    {(theme==='creative'||theme==='bento')&&<div className="work-art" aria-hidden="true"><i/><b/>{String(i+1).padStart(2,'0')}</div>}
    <div className="work-copy">
      {(theme==='developer'||theme==='minimal')&&<span className="index" aria-hidden="true">{String(i+1).padStart(2,'0')}</span>}
      <h3>{x.title}</h3>{x.description&&<p>{x.description}</p>}
      <List className="pills" items={x.technologies}/><Links links={x.links}/>
    </div>
  </article>)}</div>;
}
function ExperienceList({items}:{items:Profile['experience']}){
  return <div className="history">{items.map((x,i)=><article className="history-item" key={i}><div className="period">{x.period}</div><div><h3>{x.role || x.organization}</h3>{x.role&&x.organization&&<p className="affiliation">{x.organization}</p>}<List className="details-list" items={x.highlights}/></div></article>)}</div>;
}
function EducationList({items}:{items:Profile['education']}){
  return <div className="history">{items.map((x,i)=><article className="history-item" key={i}><div className="period">{x.period}</div><div><h3>{x.qualification || x.institution}</h3>{x.qualification&&x.institution&&<p className="affiliation">{x.institution}</p>}{x.detail&&<p>{x.detail}</p>}</div></article>)}</div>;
}
function CertificationList({items}:{items:Profile['certifications']}){
  return <div className="history">{items.map((x,i)=><article className="history-item" key={i}><div className="period">{x.period}</div><div><h3>{x.title}</h3>{x.issuer&&<p className="affiliation">{x.issuer}</p>}</div></article>)}</div>;
}
function SectionBody({id,p,theme}:{id:SectionId;p:Profile;theme:PortfolioOptions['template']}):ReactNode {
  switch(id){
    case 'about': return <p className="about-text">{p.about}</p>;
    case 'projects': return <Work p={p} theme={theme}/>;
    case 'experience': return <ExperienceList items={p.experience}/>;
    case 'education': return <EducationList items={p.education}/>;
    case 'certifications': return <CertificationList items={p.certifications}/>;
    case 'skills': return <List className="pills skill-cloud" items={p.skills}/>;
    case 'achievements': return <List className="achievements" items={p.achievements}/>;
    case 'contact': return <ContactBody p={p.contact}/>;
  }
}

function luminosity(hex:string){
  return [1,3,5].map((start)=>parseInt(hex.slice(start,start+2),16)/255)
    .map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
    .reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
}
function contrast(a:string,b:string){
  const l1=luminosity(a),l2=luminosity(b);
  return (Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05);
}
function readable(raw:string, bg:string, dark:boolean){
  const target = dark ? 255 : 0;
  const rgb=[1,3,5].map(i=>parseInt(raw.slice(i,i+2),16));
  let hue=raw;
  for(let step=1; contrast(hue,bg)<4.8 && step<=20; step++){
    hue='#'+rgb.map(v=>Math.round(v+(target-v)*step/20).toString(16).padStart(2,'0')).join('');
  }
  return hue;
}

export function TemplateDocument({profile,options,fonts,csp}:{profile:Profile; options:PortfolioOptions; fonts:string; csp:string}){
  const p=applyPrivacy(profile,options);
  const theme=options.template;
  const design=themes[theme];
  const accent=options.accent && /^#[a-f\d]{6}$/iu.test(options.accent) ? options.accent : design.color;
  const dark=theme==='developer';
  const ink=readable(accent,design.tint,dark);
  const againstAccent=contrast(accent,'#111111') >= contrast(accent,'#ffffff')?'#111111':'#ffffff';
  const themeCss = ':root{--accent:'+accent+';--accent-ink:'+ink+';--accent-contrast:'+againstAccent+'}';
  const name=p.name || 'Portfolio';
  const initials=(p.name?.match(/[\p{L}\p{N}]+/gu) ?? []).slice(0,2).map(w=>Array.from(w)[0]?.toUpperCase()).join('');
  const presence:Record<SectionId,boolean>={
    about:!!p.about, projects:!!p.projects.length, experience:!!p.experience.length, skills:!!p.skills.length,
    education:!!p.education.length, certifications:!!p.certifications.length, achievements:!!p.achievements.length,
    contact:!!(mailHref(p.contact.email)||phoneHref(p.contact.phone)||p.contact.links.length),
  };
  const sectionIds=[...new Set([...options.order, ...all])].filter(x=>presence[x]&&!options.hidden.includes(x));
  const contactVisible=sectionIds.includes('contact');
  const github=contactVisible?p.contact.links.find(x => { try {return ['github.com','www.github.com'].includes(new URL(x.url).hostname.toLowerCase());}catch{return false;} }) : undefined;
  const nav=sectionIds.length?<nav className="section-nav" aria-label="Portfolio sections"><ul>{sectionIds.map((id,i)=><li key={id}><a href={'#'+id}>{(theme==='developer'||theme==='creative')&&<span className="nav-index" aria-hidden="true">{String(i+1).padStart(2,'0')}</span>}{titles[id]}</a></li>)}</ul></nav>:null;
  const mark=<a href="#top" className="monogram" aria-label="Top of portfolio">{initials||'F'}</a>;
  const header=<header className="top wrap">{mark}{theme!=='developer'&&theme!=='creative'?nav:null}{theme==='creative'?<span className="mast-label">Portfolio</span>:null}{theme==='developer'&&github?<a className="github-link" href={github.url} target="_blank" rel="noopener noreferrer">GitHub<Arrow /></a>:null}</header>;

  return <html lang="en">
    <head>
      <meta charSet="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>
      <meta httpEquiv="Content-Security-Policy" content={csp}/>
      <meta name="referrer" content="no-referrer"/>
      <title>{p.name?name+' | Portfolio':'Portfolio'}</title>
      <style dangerouslySetInnerHTML={{__html:fonts+themeCss+templateStyles}}/>
    </head>
    <body className={'template '+theme} data-template={theme} id="top">
      <a className="skip" href="#main">Skip to content</a>
      {header}
      <div className={'wrap layout layout-'+theme}>
        {theme==='developer'&&nav&&<aside className="rail"><p className="eyebrow">On this page</p>{nav}</aside>}
        <main id="main" tabIndex={-1}>
          <section className="intro" aria-labelledby="portfolio-name">
            {theme==='developer'&&<div aria-hidden="true" className="terminal-mark"><i/><i/><i/><span>portfolio</span></div>}
            <div className="intro-copy">
              <div className="eyebrow intro-tag">{theme==='developer'?'~/portfolio':'Portfolio'}</div>
              <h1 id="portfolio-name">{name}</h1>
              {p.headline&&<p className="headline">{p.headline}</p>}
              {theme!=='creative'&&sectionIds.length>0&&<div className="intro-actions">
                <a className="intro-link" href={'#'+sectionIds[0]}>Explore portfolio <span aria-hidden="true">↓</span></a>
                {theme==='professional'&&contactVisible&&sectionIds[0]!=='contact'&&<a className="quiet-link" href="#contact">Contact<Arrow/></a>}
              </div>}
            </div>
            {theme==='creative'&&<div aria-hidden="true" className="creative-art"><i/><i/><i/><span><Star/></span></div>}
            {theme==='bento'&&<div aria-hidden="true" className="bento-art"><i/><b/><span>{initials||'F'}</span></div>}
          </section>
          {theme==='creative'&&nav}
          <div className="sections">
            {sectionIds.map((id,i)=><section id={id} aria-labelledby={'heading-'+id} className={'folio-section area-'+id} key={id}>
              <div className="section-head"><span aria-hidden="true" className="section-number">{String(i+1).padStart(2,'0')}.</span><h2 id={'heading-'+id}>{titles[id]}</h2></div>
              <div className="section-body"><SectionBody id={id} p={p} theme={theme}/></div>
            </section>)}
          </div>
        </main>
      </div>
      <footer className="page-end wrap"><span>{p.name||'Portfolio'}</span><a href="#top">Back to top <span aria-hidden="true">↑</span></a></footer>
    </body>
  </html>;
}
