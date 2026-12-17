import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ReactNode } from 'react';
import { safeWebUrl, type Profile, type PortfolioOptions } from '../shared/contracts.js';
import { styles } from './styles.js';
import { TemplateDocument } from './templates.js';

type WebLink = Profile['contact']['links'][number];
type SectionId = 'about' | 'projects' | 'experience' | 'skills' | 'education' | 'credentials' | 'contact';
type Section = { id: SectionId; label: string; action?: string };
const require = createRequire(import.meta.url);

function fontFace(family: string, file: string, style = 'normal', license = true): string {
  try {
    const path = require.resolve(file);
    const bytes = readFileSync(path).toString('base64');
    const notice = license ? readFileSync(resolve(dirname(path), '../LICENSE'), 'utf8')
      .replaceAll('*/', '* /').replaceAll('<', '&lt;') : '';
    return `@font-face{font-family:"${family}";src:url(data:font/woff2;base64,${bytes}) format("woff2");font-style:${style};font-weight:100 900;font-display:swap;}
${notice ? `/* ${notice} */` : ''}`;
  } catch {
    // Exports remain readable with their documented system fallbacks.
    return '';
  }
}

const embeddedFonts = [
  fontFace('Folio DM Sans', '@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2'),
  fontFace('Folio Fraunces', '@fontsource-variable/fraunces/files/fraunces-latin-wght-normal.woff2'),
  fontFace('Folio Fraunces', '@fontsource-variable/fraunces/files/fraunces-latin-wght-italic.woff2', 'italic', false),
].join('');

const csp = "default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data:; base-uri 'none'; form-action 'none'";
const validLink = (link: WebLink) => !!link.label.trim() && safeWebUrl(link.url);
const listText = (values: string[]) => values.filter((value) => value.trim());

function mailTo(email: string | null): string | undefined {
  if (!email || /[\s<>]/u.test(email)) return undefined;
  const parts = email.split('@');
  if (parts.length !== 2 || !parts[0] || !/^[a-z0-9][a-z0-9.-]*\.[a-z0-9-]+$/iu.test(parts[1])) return undefined;
  return `mailto:${encodeURIComponent(parts[0])}@${parts[1]}`;
}

function telTo(phone: string | null): string | undefined {
  if (!phone || !/^\+?[0-9(). \-]+$/u.test(phone)) return undefined;
  const digits = phone.replace(/[^+0-9]/g, '');
  return /^\+?[0-9]{7,15}$/.test(digits) ? `tel:${digits}` : undefined;
}

function initials(name: string | null): string {
  return (name?.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu) ?? [])
    .slice(0, 2)
    .map((word) => (word.match(/^.\p{M}*/u)?.[0] ?? '').toLocaleUpperCase())
    .join('');
}

function Arrow({ diagonal = false }: { diagonal?: boolean }) {
  return <svg className="arrow" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false">
    <path d={diagonal ? 'M3.5 12.5 12.5 3.5m-7 0h7v7' : 'M2.5 8h10.25M8.5 3.75 12.75 8 8.5 12.25'} stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}

function Orbit() {
  return <div className="hero-art" aria-hidden="true">
    <svg viewBox="0 0 340 306" focusable="false" preserveAspectRatio="xMidYMid meet">
      <g fill="none" stroke="#2349D8" strokeWidth="1.37">
        {Array.from({ length: 29 }, (_, i) => {
          const angle = -58 + (116 * i) / 28;
          const radius = 151 - 10 * Math.cos((Math.PI * angle) / 180);
          return <ellipse key={i} cx="170" cy="153" rx={radius} ry={86 + (i % 2) * 1.4} transform={`rotate(${angle} 170 153)`} />;
        })}
      </g>
      <circle cx="270" cy="52" r="18" fill="#DBF593" />
      <circle cx="53" cy="232" r="7" fill="#142039" />
    </svg>
  </div>;
}

function Banner({ index }: { index: number }) {
  const striped = index % 2 === 1;
  return <div className="project-art" aria-hidden="true">
    <svg viewBox="0 0 552 132" preserveAspectRatio="xMidYMid slice" focusable="false">
      <rect width="552" height="132" fill={striped ? '#142039' : '#2349D8'} />
      {striped ? <>
        <g stroke="#DBF593" strokeWidth="9">
          {Array.from({ length: 15 }, (_, i) => <path key={i} d={`M${i * 56 - 104} 151l104-170`} />)}
        </g>
        <circle cx="157" cy="66" r="39" fill="#FAFAF6" />
        <circle cx="157" cy="66" r="24" fill="#2349D8" />
      </> : <>
        <g stroke="#E8EEFF" opacity=".88" fill="none" strokeWidth="1.25">
          {Array.from({ length: 22 }, (_, i) => {
            const delta = i * 3.7;
            return <path key={i} d={`M-10 ${27 + delta} C95 ${-71 + delta} 158 ${37 + delta * .82} 265 ${91 + delta * .82} S449 ${145 + delta * .65} 562 ${63 + delta * .80}`} />;
          })}
        </g>
        <circle className="banner-accent" cx="408" cy="39" r="13.5" fill="#DBF593" />
      </>}
    </svg>
  </div>;
}

function Tags({ values, label }: { values: string[]; label?: string }) {
  return values.length
    ? <ul className="tags" aria-label={label}>{values.map((value, index) => <li key={index}>{value}</li>)}</ul>
    : null;
}

function External({ href, children, label, className = '' }: {
  href: string; children: ReactNode; label?: string; className?: string;
}) {
  return <a className={`action ${className}`} href={href} target="_blank" rel="noopener noreferrer" aria-label={label}>
    <span>{children}</span><Arrow diagonal />
  </a>;
}

const SectionHeading = ({ id, children }: { id: SectionId; children: ReactNode }) =>
  <h2 id={`heading-${id}`}>{children}</h2>;

function ProjectCards({ projects }: { projects: Profile['projects'] }) {
  return <section className="section" id="projects" aria-labelledby="heading-projects">
    <SectionHeading id="projects">Projects</SectionHeading>
    <div className="cards">
      {projects.map((project, index) => <article className="project" aria-labelledby={`project-${index}`} key={index}>
        <Banner index={index} />
        <div className="project-head">
          <h3 id={`project-${index}`}>{project.title}</h3>
          {project.links.length ? <div className="project-links">
            {project.links.map((link, i) => <External key={i} href={link.url} label={`${link.label}: ${project.title}`}>{link.label}</External>)}
          </div> : null}
        </div>
        {project.description?.trim() ? <p>{project.description}</p> : null}
        <Tags values={listText(project.technologies)} label="Project technologies" />
      </article>)}
    </div>
  </section>;
}

function Experience({ entries }: { entries: Profile['experience'] }) {
  return <section className="section split" id="experience" aria-labelledby="heading-experience">
    <SectionHeading id="experience">Experience</SectionHeading>
    <ul className="entries">
      {entries.map((entry, index) => {
        const highlights = listText(entry.highlights);
        return <li key={index}>
          <div className="experience-head">
            <div>
              <h3>{entry.role || entry.organization}</h3>
              {entry.role && entry.organization ? <p className="organisation">{entry.organization}</p> : null}
            </div>
            {entry.period ? <p className="period">{entry.period}</p> : null}
          </div>
          {highlights.length ? <ul className={`highlights${highlights.length === 1 ? ' single' : ''}`}>
            {highlights.map((highlight, i) => <li key={i}>{highlight}</li>)}
          </ul> : null}
        </li>;
      })}
    </ul>
  </section>;
}

function Details({ education, certifications, achievements, credentialTitle }: {
  education: Profile['education']; certifications: Profile['certifications']; achievements: string[]; credentialTitle: string;
}) {
  return <div className="details">
    {education.length ? <section id="education" aria-labelledby="heading-education">
      <SectionHeading id="education">Education</SectionHeading>
      <ul className="qualifications">
        {education.map((entry, i) => <li key={i}>
          <h3>{entry.qualification || entry.institution}</h3>
          {([entry.qualification && entry.institution, entry.period].filter(Boolean).length > 0)
            ? <p className="aux">{[entry.qualification && entry.institution, entry.period].filter(Boolean).join(', ')}</p> : null}
          {entry.detail ? <p className="aux">{entry.detail}</p> : null}
        </li>)}
      </ul>
    </section> : null}
    {certifications.length || achievements.length ? <section className={certifications.length ? 'certifications' : undefined} id="credentials" aria-labelledby="heading-credentials">
      <SectionHeading id="credentials">{credentialTitle}</SectionHeading>
      {certifications.length ? <ul className="qualifications">
        {certifications.map((entry, i) => <li key={i}><h3>{[entry.title, entry.issuer, entry.period].filter(Boolean).join(', ')}</h3></li>)}
      </ul> : null}
      {achievements.length ? <ul className="achievements">
        {achievements.map((achievement, i) => <li key={i}>{achievement}</li>)}
      </ul> : null}
    </section> : null}
  </div>;
}

function Portfolio({ profile }: { profile: Profile }) {
  const name = profile.name?.trim() || null;
  const headline = profile.headline?.trim() || null;
  const about = profile.about?.trim() || null;
  const displayName = name || headline || 'Portfolio';
  const mark = initials(name);
  const longName = [...displayName].length > 22 || displayName.split(/\s+/u).some((word) => [...word].length > 13);
  const projects = profile.projects.filter((project) => project.title.trim()).map((project) => ({ ...project, links: project.links.filter(validLink) }));
  const experience = profile.experience.filter((entry) => entry.role?.trim() || entry.organization?.trim());
  const skills = listText(profile.skills);
  const education = profile.education.filter((entry) => entry.qualification?.trim() || entry.institution?.trim());
  const certifications = profile.certifications.filter((entry) => entry.title.trim());
  const achievements = listText(profile.achievements);
  const credentialTitle = certifications.length && achievements.length ? 'Certifications & achievements'
    : certifications.length ? 'Certifications' : 'Achievements';
  const websiteLinks = profile.contact.links.filter(validLink);
  const emailHref = mailTo(profile.contact.email);
  const phoneHref = telTo(profile.contact.phone);
  const contact = !!(websiteLinks.length || emailHref || phoneHref);

  const sections: Section[] = [];
  if (about) sections.push({ id: 'about', label: 'About' });
  if (projects.length) sections.push({ id: 'projects', label: 'Projects', action: 'View projects' });
  if (experience.length) sections.push({ id: 'experience', label: 'Experience', action: 'View experience' });
  if (skills.length) sections.push({ id: 'skills', label: 'Skills', action: 'View skills' });
  if (education.length) sections.push({ id: 'education', label: 'Education', action: 'View education' });
  if (certifications.length || achievements.length) sections.push({ id: 'credentials', label: credentialTitle, action: `View ${credentialTitle.toLowerCase()}` });
  if (contact) sections.push({ id: 'contact', label: 'Contact' });
  const primary = sections.find((section) => section.action);
  const mobileIds = new Set<SectionId>();
  if (primary) mobileIds.add(primary.id);
  if (contact) mobileIds.add('contact');
  for (const section of sections) {
    if (mobileIds.size >= 2) break;
    if (section.id !== 'about' || !primary) mobileIds.add(section.id);
  }

  const navSections = sections.length <= 5 ? sections : sections.filter(({ id }) => mobileIds.has(id) || (id !== 'education' && id !== 'credentials'));

  return <html lang="en">
    <head>
      <meta charSet="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <meta httpEquiv="Content-Security-Policy" content={csp} />
      <meta name="referrer" content="no-referrer" />
      <title>{displayName === 'Portfolio' ? displayName : `${displayName} | Portfolio`}</title>
      <style dangerouslySetInnerHTML={{ __html: embeddedFonts + styles }} />
    </head>
    <body>
      <a className="skip" href="#main">Skip to content</a>
      <header className="bar wrap" id="top">
        <a className={`mark${mark ? '' : ' neutral'}`} href="#top" aria-label={name ? `${name}, top of portfolio` : 'Top of portfolio'}>
          {mark ? `${mark}.` : 'Portfolio'}
        </a>
        {navSections.length ? <nav className="navigation" aria-label="Portfolio sections">
          <ul>{navSections.map((section) => <li key={section.id} className={mobileIds.has(section.id) ? 'priority' : undefined}>
            <a className="action" href={`#${section.id}`}>
              <span>{section.label}</span>{section.id === 'contact' ? <Arrow diagonal /> : null}
            </a>
          </li>)}</ul>
        </nav> : null}
      </header>
      <main className="wrap" id="main" tabIndex={-1}>
        <section className={`hero${longName ? ' long-name' : ''}`} id={about ? 'about' : undefined} aria-labelledby="portfolio-name">
          <div className="hero-head">
            {name && headline ? <p className="eyebrow">{headline}</p> : null}
            <h1 id="portfolio-name">{displayName}</h1>
          </div>
          <Orbit />
          {about ? <div className="about">
            <h2 className="visually-hidden">About me</h2><p>{about}</p>
          </div> : null}
          {primary || contact ? <div className="hero-actions">
            {primary ? <a className="action primary" href={`#${primary.id}`}><span>{primary.action}</span><Arrow /></a> : null}
            {emailHref ? <External href={emailHref}>Email me</External> :
              contact ? <a className="action" href="#contact"><span>Contact</span><Arrow /></a> : null}
          </div> : null}
        </section>
        {primary ? <div className="content">
          {projects.length ? <ProjectCards projects={projects} /> : null}
          {experience.length ? <Experience entries={experience} /> : null}
          {skills.length ? <section className="section split" id="skills" aria-labelledby="heading-skills">
            <SectionHeading id="skills">Skills</SectionHeading><Tags values={skills} />
          </section> : null}
          {education.length || certifications.length || achievements.length
            ? <Details education={education} certifications={certifications} achievements={achievements} credentialTitle={credentialTitle} /> : null}
        </div> : null}
      </main>
      {contact ? <footer className="footer" id="contact" aria-labelledby="heading-contact">
        <div className="wrap">
          <SectionHeading id="contact">Contact</SectionHeading>
          <div className="contact-body">
            {emailHref || phoneHref ? <ul className="contact-methods">
              {emailHref ? <li><a className="email" href={emailHref} target="_blank" rel="noopener noreferrer">{profile.contact.email}</a></li> : null}
              {phoneHref ? <li><External href={phoneHref}>{profile.contact.phone}</External></li> : null}
            </ul> : null}
            {websiteLinks.length ? <ul className="footer-links">
              {websiteLinks.map((link, i) => <li key={i}><External href={link.url}>{link.label}</External></li>)}
            </ul> : null}
          </div>
        </div>
      </footer> : null}
    </body>
  </html>;
}

/** The preview and download are the same static document. All supplied text is escaped by React. */
export function renderPortfolio(profile: Profile, options?: PortfolioOptions): string {
  return '<!doctype html>' + renderToStaticMarkup(options ? <TemplateDocument profile={profile} options={options} fonts={embeddedFonts} csp={csp} /> : <Portfolio profile={profile} />);
}
