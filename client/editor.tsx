import { useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { LinkSchema, ProfileSchema, safeWebUrl } from '../shared/contracts.js';
import type { PortfolioOptions, Profile, SectionId } from '../shared/contracts.js';
import './editor.css';

type Link = Profile['contact']['links'][number];
type EditorProps = {
  profile: Profile;
  options: PortfolioOptions;
  onProfile: (profile: Profile) => void;
  onOptions: (options: PortfolioOptions) => void;
};
const sectionNames: Record<SectionId, string> = {
  about: 'About', projects: 'Projects', experience: 'Experience', skills: 'Skills',
  education: 'Education', certifications: 'Certifications', achievements: 'Achievements', contact: 'Contact',
};
const colors = [
  ['Cobalt', '#2349D8'], ['Teal', '#087C66'], ['Coral', '#C44837'], ['Orchid', '#923C9B'],
  ['Ochre', '#9B6017'], ['Slate', '#52617C'],
] as const;
const contactSchema = ProfileSchema.shape.contact;
const clean = (value: string | null): string | null => value?.trim() || null;
const lineList = (value: string): string[] => value.split('\n');
const cleanList = (values: string[]) => values.map((v) => v.trim()).filter(Boolean);
const validLinks = (links: Link[]) => links.flatMap(({ label, url }) => {
  if (!url.trim() || !label.trim()) return [];
  const parsed = LinkSchema.safeParse({ label: label.trim(), url: url.trim() });
  return parsed.success ? [parsed.data] : [];
});
function canonical(draft: Profile): Profile {
  const email = clean(draft.contact.email);
  const phone = clean(draft.contact.phone);
  return {
    name: clean(draft.name), headline: clean(draft.headline), about: clean(draft.about),
    projects: draft.projects.flatMap((p) => clean(p.title) ? [{
      title: p.title.trim(), description: clean(p.description), technologies: cleanList(p.technologies), links: validLinks(p.links),
    }] : []),
    experience: draft.experience.flatMap((e) => clean(e.role) || clean(e.organization) ? [{
      role: clean(e.role), organization: clean(e.organization), period: clean(e.period), highlights: cleanList(e.highlights),
    }] : []),
    skills: cleanList(draft.skills),
    education: draft.education.flatMap((e) => clean(e.qualification) || clean(e.institution) ? [{
      qualification: clean(e.qualification), institution: clean(e.institution), period: clean(e.period), detail: clean(e.detail),
    }] : []),
    certifications: draft.certifications.flatMap((c) => clean(c.title) ? [{
      title: c.title.trim(), issuer: clean(c.issuer), period: clean(c.period),
    }] : []),
    achievements: cleanList(draft.achievements),
    contact: {
      email: contactSchema.shape.email.safeParse(email).success ? email : null,
      phone: contactSchema.shape.phone.safeParse(phone).success ? phone : null,
      links: validLinks(draft.contact.links),
    },
  };
}

function Field({ label, value, onChange, multiline, max, perLine, problem, hint, type = 'text' }: {
  label: string;
  value: string | null;
  onChange: (value: string) => void;
  multiline?: boolean;
  max?: number;
  perLine?: number;
  problem?: string;
  hint?: string;
  type?: 'text' | 'email' | 'tel' | 'url';
}) {
  const id = useId();
  const description = problem || (perLine && (value ?? '').split('\n').some((line) => line.trim().length > perLine)
    ? `Keep each line under ${perLine + 1} characters. Longer lines are left out of your portfolio.` : undefined);
  return <div className="fe-field">
    <label htmlFor={id}>{label}</label>
    {multiline
      ? <textarea id={id} rows={3} value={value ?? ''} maxLength={max} onChange={(event) => onChange(event.target.value)}
          aria-invalid={!!description} aria-describedby={description || hint ? `${id}-hint` : undefined} />
      : <input id={id} type={type} autoComplete="off" spellCheck={type === 'text'} maxLength={max}
          value={value ?? ''} onChange={(event) => onChange(event.target.value)}
          aria-invalid={!!description} aria-describedby={description || hint ? `${id}-hint` : undefined} />}
    {description || hint ? <span id={`${id}-hint`} className={description ? 'fe-problem' : 'fe-hint'}>{description || hint}</span> : null}
  </div>;
}

function replaceAt<T>(values: T[], index: number, value: T): T[] {
  return values.map((entry, i) => i === index ? value : entry);
}

function Lines({ label, value, max, onChange }: { label: string; value: string[]; max: number; onChange: (values: string[]) => void }) {
  return <Field label={label} value={value.join('\n')} onChange={(text) => onChange(lineList(text))} multiline perLine={max}
    hint="One per line." />;
}

function Entry({ label, onRemove, children }: { label: string; onRemove: () => void; children: ReactNode }) {
  return <fieldset className="fe-entry">
    <legend>{label}</legend>
    {children}
    <button className="fe-remove" type="button" aria-label={`Remove ${label.toLowerCase()}`} onClick={(event) => {
      const group = event.currentTarget.parentElement?.parentElement;
      const entries = group ? Array.from(group.children) : [];
      const index = entries.indexOf(event.currentTarget.parentElement!);
      onRemove();
      requestAnimationFrame(() => {
        const next = group?.children[index];
        const target = next?.matches('button') ? next as HTMLButtonElement
          : next?.querySelector<HTMLElement>('input, textarea, button');
        target?.focus();
      });
    }}>Remove</button>
  </fieldset>;
}

function Add({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return <button type="button" className="fe-add" onClick={(event) => {
    const addButton = event.currentTarget;
    onClick();
    requestAnimationFrame(() => addButton.previousElementSibling?.querySelector<HTMLElement>('input, textarea')?.focus());
  }}><span aria-hidden="true">+</span> {children}</button>;
}

function Links({ links, onChange }: { links: Link[]; onChange: (links: Link[]) => void }) {
  return <div className="fe-links">
    {links.map((item, index) => {
      const hasUrl = !!item.url.trim();
      const hasLabel = !!item.label.trim();
      return <Entry key={index} label={`Link ${index + 1}`} onRemove={() => onChange(links.filter((_, i) => i !== index))}>
        <Field label="Link label" value={item.label} max={150}
          problem={hasUrl && !hasLabel ? 'Add a label to include this link.' : undefined}
          onChange={(label) => onChange(replaceAt(links, index, { ...item, label }))} />
        <Field label="Link URL" type="url" value={item.url} max={2048}
          problem={hasUrl && !safeWebUrl(item.url.trim()) ? 'Enter a full http:// or https:// link.' : hasLabel && !hasUrl ? 'Add a URL to include this link.' : undefined}
          onChange={(url) => onChange(replaceAt(links, index, { ...item, url }))} />
      </Entry>;
    })}
    <Add onClick={() => onChange([...links, { label: '', url: '' }])}>Add link</Add>
  </div>;
}

function Group({ title, number, children, open = false }: { title: string; number: string; children: ReactNode; open?: boolean }) {
  return <details className="fe-group" open={open}>
    <summary><span className="fe-counter" aria-hidden="true">{number}</span><span>{title}</span><span className="fe-disclosure-icon" aria-hidden="true" /></summary>
    <div className="fe-group-content">{children}</div>
  </details>;
}

export function Editor({ profile, options, onProfile, onOptions }: EditorProps) {
  const [draft, setDraft] = useState(profile);
  const [announcement, setAnnouncement] = useState('');
  const lastProfile = useRef(JSON.stringify(profile));
  const panelId = useId();
  const change = (next: Profile) => {
    setDraft(next);
    const normalized = canonical({
      ...next, skills: next.skills.filter((line) => line.trim().length <= 120),
      achievements: next.achievements.filter((line) => line.trim().length <= 1500),
      projects: next.projects.map((p) => ({ ...p, technologies: p.technologies.filter((line) => line.trim().length <= 120) })),
      experience: next.experience.map((e) => ({ ...e, highlights: e.highlights.filter((line) => line.trim().length <= 1500) })),
    });
    const result = ProfileSchema.safeParse(normalized);
    if (!result.success) return;
    const nextKey = JSON.stringify(result.data);
    if (nextKey !== lastProfile.current) {
      lastProfile.current = nextKey;
      onProfile(result.data);
    }
  };
  const move = (index: number, delta: -1 | 1) => {
    const order = options.order.slice();
    const [item] = order.splice(index, 1);
    if (!item) return;
    order.splice(index + delta, 0, item);
    onOptions({ ...options, order });
    setAnnouncement(`${sectionNames[item]} moved to position ${index + delta + 1} of ${order.length}.`);
  };
  const contact = (patch: Partial<Profile['contact']>) => change({ ...draft, contact: { ...draft.contact, ...patch } });

  return <section className="folio-editor" aria-labelledby={`${panelId}-title`}>
    <header className="fe-header">
      <p className="fe-eyebrow">MAKE IT YOURS</p>
      <h2 id={`${panelId}-title`}>Customize</h2>
      <p>Review what Folio found, then decide what goes on the page.</p>
    </header>
    <Group title="Style & layout" number="01" open>
      <fieldset className="fe-fieldset">
        <legend>Accent color</legend>
        <div className="fe-colors">
          <button type="button" className="fe-default" onClick={() => onOptions({ ...options, accent: null })}
            aria-pressed={options.accent === null}>Template default</button>
          {colors.map(([name, color]) => <button type="button" key={name} className="fe-swatch" style={{ backgroundColor: color }}
            title={name} aria-label={`${name} accent`} aria-pressed={options.accent?.toLowerCase() === color.toLowerCase()}
            onClick={() => onOptions({ ...options, accent: color })}><span aria-hidden="true">✓</span></button>)}
        </div>
        <label className="fe-color-input">Custom color<input type="color" aria-label="Custom color" value={options.accent ?? '#2349D8'}
          onChange={(event) => onOptions({ ...options, accent: event.target.value })} /></label>
      </fieldset>
      <fieldset className="fe-fieldset fe-order">
        <legend>Section order & visibility</legend>
        <p className="fe-hint">Empty sections stay hidden automatically.</p>
        <ol className="fe-section-list">
          {options.order.map((id, index) => <li key={id}>
            <label><input type="checkbox" checked={!options.hidden.includes(id)} onChange={(event) => {
              const visible = event.target.checked;
              onOptions({ ...options, hidden: visible ? options.hidden.filter((hidden) => hidden !== id) : [...options.hidden, id] });
              setAnnouncement(`${sectionNames[id]} ${visible ? 'shown' : 'hidden'}.`);
            }} aria-label={`Show ${sectionNames[id]}`} /><span>{sectionNames[id]}</span></label>
            <span className="fe-moves">
              <button type="button" disabled={index === 0} onClick={() => move(index, -1)} aria-label={`Move ${sectionNames[id]} up`} title="Move up">↑</button>
              <button type="button" disabled={index === options.order.length - 1} onClick={() => move(index, 1)} aria-label={`Move ${sectionNames[id]} down`} title="Move down">↓</button>
            </span>
          </li>)}
        </ol>
        <span className="sr-only" role="status">{announcement}</span>
      </fieldset>
    </Group>
    <Group title="Name & introduction" number="02">
      <Field label="Name" max={240} value={draft.name} onChange={(name) => change({ ...draft, name })} />
      <Field label="Headline" max={240} value={draft.headline} onChange={(headline) => change({ ...draft, headline })} />
      <Field label="About" max={4000} value={draft.about} onChange={(about) => change({ ...draft, about })} multiline />
    </Group>
    <Group title="Projects" number="03">
      {draft.projects.map((item, index) => {
        const update = (patch: Partial<typeof item>) => change({ ...draft, projects: replaceAt(draft.projects, index, { ...item, ...patch }) });
        return <Entry key={index} label={`Project ${index + 1}`} onRemove={() => change({ ...draft, projects: draft.projects.filter((_, i) => i !== index) })}>
          <Field label="Project title" max={240} value={item.title}
            problem={!item.title.trim() && (item.description?.trim() || cleanList(item.technologies).length || item.links.length) ? 'Add a title to include this project.' : undefined}
            onChange={(title) => update({ title })} />
          <Field label="Description" max={4000} value={item.description} onChange={(description) => update({ description })} multiline />
          <Lines label="Technologies" max={120} value={item.technologies} onChange={(technologies) => update({ technologies })} />
          <Links links={item.links} onChange={(links) => update({ links })} />
        </Entry>;
      })}
      <Add onClick={() => change({ ...draft, projects: [...draft.projects, { title: '', description: null, technologies: [], links: [] }] })}>Add project</Add>
    </Group>
    <Group title="Experience" number="04">
      {draft.experience.map((item, index) => {
        const update = (patch: Partial<typeof item>) => change({ ...draft, experience: replaceAt(draft.experience, index, { ...item, ...patch }) });
        return <Entry key={index} label={`Position ${index + 1}`} onRemove={() => change({ ...draft, experience: draft.experience.filter((_, i) => i !== index) })}>
          <Field label="Role" max={240} value={item.role}
            problem={!clean(item.role) && !clean(item.organization) && (clean(item.period) || cleanList(item.highlights).length) ? 'Add a role or organization to include this position.' : undefined}
            onChange={(role) => update({ role })} />
          <Field label="Organization" max={240} value={item.organization} onChange={(organization) => update({ organization })} />
          <Field label="Period" max={240} value={item.period} onChange={(period) => update({ period })} />
          <Lines label="Highlights" max={1500} value={item.highlights} onChange={(highlights) => update({ highlights })} />
        </Entry>;
      })}
      <Add onClick={() => change({ ...draft, experience: [...draft.experience, { role: null, organization: null, period: null, highlights: [] }] })}>Add position</Add>
    </Group>
    <Group title="Skills & achievements" number="05">
      <Lines label="Skills" max={120} value={draft.skills} onChange={(skills) => change({ ...draft, skills })} />
      <Lines label="Achievements" max={1500} value={draft.achievements} onChange={(achievements) => change({ ...draft, achievements })} />
    </Group>
    <Group title="Education & certifications" number="06">
      {draft.education.map((item, index) => {
        const update = (patch: Partial<typeof item>) => change({ ...draft, education: replaceAt(draft.education, index, { ...item, ...patch }) });
        return <Entry key={index} label={`Education ${index + 1}`} onRemove={() => change({ ...draft, education: draft.education.filter((_, i) => i !== index) })}>
          <Field label="Qualification" max={240} value={item.qualification}
            problem={!clean(item.qualification) && !clean(item.institution) && (clean(item.period) || clean(item.detail)) ? 'Add a qualification or institution to include this entry.' : undefined}
            onChange={(qualification) => update({ qualification })} />
          <Field label="Institution" max={240} value={item.institution} onChange={(institution) => update({ institution })} />
          <Field label="Period" max={240} value={item.period} onChange={(period) => update({ period })} />
          <Field label="Detail" max={4000} value={item.detail} onChange={(detail) => update({ detail })} multiline />
        </Entry>;
      })}
      <Add onClick={() => change({ ...draft, education: [...draft.education, { qualification: null, institution: null, period: null, detail: null }] })}>Add education</Add>
      {draft.certifications.map((item, index) => {
        const update = (patch: Partial<typeof item>) => change({ ...draft, certifications: replaceAt(draft.certifications, index, { ...item, ...patch }) });
        return <Entry key={index} label={`Certification ${index + 1}`} onRemove={() => change({ ...draft, certifications: draft.certifications.filter((_, i) => i !== index) })}>
          <Field label="Certificate title" max={240} value={item.title}
            problem={!clean(item.title) && (clean(item.issuer) || clean(item.period)) ? 'Add a title to include this certification.' : undefined}
            onChange={(title) => update({ title })} />
          <Field label="Issuer" max={240} value={item.issuer} onChange={(issuer) => update({ issuer })} />
          <Field label="Period" max={240} value={item.period} onChange={(period) => update({ period })} />
        </Entry>;
      })}
      <Add onClick={() => change({ ...draft, certifications: [...draft.certifications, { title: '', issuer: null, period: null }] })}>Add certification</Add>
    </Group>
    <Group title="Contact & privacy" number="07">
      <fieldset className="fe-fieldset">
        <legend>Leave out of preview and download</legend>
        {(['hideEmail', 'hidePhone', 'hideLinks'] as const).map((key, index) => <label className="fe-check" key={key}>
          <input type="checkbox" checked={options[key]} onChange={(event) => onOptions({ ...options, [key]: event.target.checked })} />
          {['Hide email address', 'Hide phone number', 'Hide contact links'][index]}</label>)}
      </fieldset>
      <Field label="Email address" type="email" value={draft.contact.email} max={254}
        problem={!contactSchema.shape.email.safeParse(clean(draft.contact.email)).success ? 'Enter a valid email address, or leave it blank.' : undefined}
        onChange={(email) => contact({ email })} />
      <Field label="Phone number" type="tel" value={draft.contact.phone} max={40}
        problem={!contactSchema.shape.phone.safeParse(clean(draft.contact.phone)).success ? 'Use a phone number with 7–15 digits, or leave it blank.' : undefined}
        onChange={(phone) => contact({ phone })} />
      <Links links={draft.contact.links} onChange={(links) => contact({ links })} />
    </Group>
  </section>;
}
