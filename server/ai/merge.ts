import { ProfileSchema, type Profile } from '../../shared/contracts.js';
import { maskExcerpt, type VerifiedGroup } from './evidence.js';

const section = {
  project: 'projects',
  experience: 'experience',
  education: 'education',
  certification: 'certifications',
  achievement: 'achievements',
  skills: 'skills',
  about: 'about',
} as const;

const normal = (s: string) => s.normalize('NFKC').replace(/\s+/gu, ' ').trim();
const key = (s: string | null) => s === null ? '' : normal(s).toLowerCase();
const wordCharacter = /[\p{L}\p{N}]/u;

function containsEvidence(haystack: string, input: string, technicalToken = false): boolean {
  const value = normal(input);
  if (!value) return false;
  let offset = haystack.indexOf(value);
  while (offset >= 0) {
    const before = haystack[offset - 1];
    const after = haystack[offset + value.length];
    const adjoiningSkillPunctuation = technicalToken && (Boolean(before && /[+#]/u.test(before))
      || Boolean(after && /[+#]/u.test(after)) || Boolean(after === '.' && wordCharacter.test(haystack[offset + value.length + 1] ?? '')));
    if (!adjoiningSkillPunctuation && (!before || !wordCharacter.test(value[0]) || !wordCharacter.test(before))
        && (!after || !wordCharacter.test(value[value.length - 1]) || !wordCharacter.test(after))) return true;
    offset = haystack.indexOf(value, offset + 1);
  }
  return false;
}

function evidenceFor(group: VerifiedGroup) {
  const text = normal(group.lines.map((line) => line.text).join(' '));
  const allLinks = group.lines.flatMap((line) => line.links);
  const visibleUrls = new Set([...text.matchAll(/https?:\/\/[^\s<>"'\]})]+/giu)].map((match) => match[0].replace(/[,.!?;:]+$/u, '')));
  const scalar = (value: string | null): boolean =>
    value === null || (containsEvidence(text, value)
       && !/\[(?:EMAIL|ADDRESS|ID|NUMBER|REDACTED)\]/u.test(maskExcerpt(value)));
  return {
    scalar,
    sequence: (values: string[]) => values.every(scalar),
    technical: (values: string[]) => values.every((value) => scalar(value) && containsEvidence(text, value, true)),
    links: (links: Profile['contact']['links']) => links.every(({ label, url }) => {
      // Host labels and standard action labels may be derived locally. The
      // destination must be directly present in the source text or annotation.
      const urlExists = allLinks.some((link) => link.url === url) || visibleUrls.has(url);
      if (!urlExists) return false;
      const hostname = new URL(url).hostname.replace(/^www\./u, '');
      return scalar(label) || allLinks.some((link) => link.url === url && link.label === label)
        || key(label) === key(hostname) || /^(?:link|demo|live demo|view project|source|repo(?:sitory)?|github|code|website)$/iu.test(label);
    }),
  };
}

function conflictsByPair(a: [string | null, string | null], b: [string | null, string | null]): boolean {
  const [first, second] = a.map(key);
  const [otherFirst, otherSecond] = b.map(key);
  return Boolean((first && first === otherFirst && (!second || !otherSecond || second === otherSecond))
    || (second && second === otherSecond && (!first || !otherFirst)));
}

function appendWithoutConflicts<T>(
  baseline: T[], additions: T[], comparable: (a: T, b: T) => boolean,
): T[] | null {
  if (additions.length === 0) return null;
  const merged = [...baseline];
  for (const addition of additions) {
    if (merged.some((prior) => comparable(prior, addition))) return null;
    merged.push(addition);
  }
  return merged;
}

function appendScalars(baseline: string[], additions: string[]): string[] | null {
  const known = new Set(baseline.map(key));
  const merged = [...baseline];
  for (const item of additions) {
    const alias = key(item);
    if (!known.has(alias)) {
      known.add(alias);
      merged.push(item);
    }
  }
  return merged.length > baseline.length ? merged : null;
}

/** Rebuilt records can add a new section item; a verified baseline item is never patched. */
export function mergeRecoveredGroup(profile: Profile, group: VerifiedGroup, candidate: Partial<Profile> | null): Profile | null {
  const field = section[group.kind];
  if (!candidate || !Object.hasOwn(candidate, field) || Object.keys(candidate).some((k) => k !== field)) return null;
  const empty: Profile = {
    name: null, headline: null, about: null, projects: [], experience: [],
    skills: [], education: [], certifications: [], achievements: [],
    contact: { email: null, phone: null, links: [] },
  };
  const parsed = ProfileSchema.safeParse({ ...empty, ...candidate });
  if (!parsed.success) return null;
  const recovered = parsed.data;
  const evidence = evidenceFor(group);
  // Item-level literals are checked separately from classification plausibility.
  // Group ordering and partial-text associations remain a parser judgement.
  switch (group.kind) {
    case 'project': {
      const additions = recovered.projects;
      if (!additions.every((p) => evidence.scalar(p.title) && evidence.scalar(p.description)
          && evidence.technical(p.technologies) && evidence.links(p.links)
          && Boolean(p.description || p.technologies.length || p.links.length))) return null;
      const projects = appendWithoutConflicts(profile.projects, additions, (a, b) => key(a.title) === key(b.title));
      return projects && { ...profile, projects };
    }
    case 'experience': {
      const additions = recovered.experience;
      if (!additions.every((e) => evidence.scalar(e.role) && evidence.scalar(e.organization) && evidence.scalar(e.period)
          && evidence.sequence(e.highlights) && Boolean(e.role && e.organization || e.period || e.highlights.length))) return null;
      const experience = appendWithoutConflicts(profile.experience, additions,
        (a, b) => conflictsByPair([a.role, a.organization], [b.role, b.organization]));
      return experience && { ...profile, experience };
    }
    case 'education': {
      const additions = recovered.education;
      if (!additions.every((e) => evidence.scalar(e.qualification) && evidence.scalar(e.institution)
          && evidence.scalar(e.period) && evidence.scalar(e.detail)
          && Boolean(e.qualification && e.institution || e.period || e.detail
            || /\b(?:bachelor|master|degree|diploma|school|college|university|certificate|B\.?(?:Tech|Sc|E)|M\.?(?:Tech|Sc))\b/iu.test(e.qualification ?? e.institution ?? '')))) return null;
      const education = appendWithoutConflicts(profile.education, additions,
        (a, b) => conflictsByPair([a.qualification, a.institution], [b.qualification, b.institution]));
      return education && { ...profile, education };
    }
    case 'certification': {
      const additions = recovered.certifications;
      if (!additions.every((c) => evidence.scalar(c.title) && evidence.scalar(c.issuer) && evidence.scalar(c.period)
          && Boolean(c.issuer || c.period || /\b(?:certified|certificate|certification|credential)\b/iu.test(c.title)))) return null;
      const certifications = appendWithoutConflicts(profile.certifications, additions, (a, b) => key(a.title) === key(b.title));
      return certifications && { ...profile, certifications };
    }
    case 'achievement': {
      if (!evidence.sequence(recovered.achievements)) return null;
      const achievements = appendScalars(profile.achievements, recovered.achievements);
      return achievements && { ...profile, achievements };
    }
    case 'skills': {
      if (!evidence.technical(recovered.skills)) return null;
      const skills = appendScalars(profile.skills, recovered.skills);
      return skills && { ...profile, skills };
    }
    case 'about': {
      if (profile.about || !recovered.about || !evidence.scalar(recovered.about)) return null;
      return { ...profile, about: recovered.about };
    }
  }
}
