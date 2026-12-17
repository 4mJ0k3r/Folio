import { z } from 'zod';

export const MAX_BYTES = 5 * 1024 * 1024;
export const MAX_PAGES = 10;
export const MAX_CHARS = 60_000;

export const ERRORS = {
  INVALID_REQUEST: { status: 400, message: 'Choose one non-empty PDF and try again.', retryable: false },
  FILE_TOO_LARGE: { status: 413, message: 'Choose a PDF of 5 MiB or less.', retryable: false },
  DOCUMENT_LIMIT: { status: 413, message: 'This resume is too long. Upload a shorter version.', retryable: false },
  NOT_PDF: { status: 415, message: 'Choose a PDF. Renaming a file won’t convert it.', retryable: false },
  PDF_LOCKED: { status: 422, message: 'Upload an unlocked copy of your resume.', retryable: false },
  PDF_CORRUPT: { status: 422, message: 'Export a fresh PDF and upload it again.', retryable: false },
  NO_TEXT: { status: 422, message: 'Choose a PDF with selectable text.', retryable: false },
  NO_PROFILE: { status: 422, message: 'We couldn’t identify your resume sections. Try a PDF with clear headings.', retryable: false },
  BUSY: { status: 429, message: 'Too many attempts. Try again in a moment.', retryable: true },
  GENERATION_FAILED: { status: 500, message: 'We couldn’t build your page. Try again.', retryable: true },
  PROCESSING_TIMEOUT: { status: 504, message: 'Processing took too long. Retry or use a smaller PDF.', retryable: true }
} as const;
export type ErrorCode = keyof typeof ERRORS;
export const WarningSchema = z.enum(['AI_UNAVAILABLE', 'AI_TIMEOUT', 'AI_REJECTED', 'AI_SKIPPED_LIMIT', 'PARTIAL_TEXT', 'UNCERTAIN_FIELDS']);
export type Warning = z.infer<typeof WarningSchema>;

const text = (max: number) => z.string().min(1).max(max).regex(/\S/u);
const short = text(240).nullable();
const long = text(4000).nullable();
const list = (bound: number) => z.array(text(bound));

export function safeWebUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string' || raw.length > 2048 || !/^https?:\/\/[^/\s]/iu.test(raw)
    || /[\s\\\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(raw)) return false;
  try {
    const url = new URL(raw);
    return !!url.hostname && (url.protocol === 'https:' || url.protocol === 'http:')
      && !url.username && !url.password && !raw.split(/[/?#]/u)[2]?.includes('@');
  } catch {
    return false;
  }
}

export const LinkSchema = z.strictObject({ label: text(150), url: z.string().refine(safeWebUrl) });
export const ProfileSchema = z.strictObject({
  name: short, headline: short, about: long,
  projects: z.array(z.strictObject({ title: text(240), description: long, technologies: list(120), links: z.array(LinkSchema) })),
  experience: z.array(z.strictObject({ role: short, organization: short, period: short, highlights: list(1500) }).refine(x => x.role !== null || x.organization !== null)),
  skills: list(120),
  education: z.array(z.strictObject({ qualification: short, institution: short, period: short, detail: long }).refine(x => x.qualification !== null || x.institution !== null)),
  certifications: z.array(z.strictObject({ title: text(240), issuer: short, period: short })),
  achievements: list(1500),
  contact: z.strictObject({
    email: z.string().max(254).regex(/^[\w.!#$%&'*+/=?^`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/iu).nullable(),
    phone: z.string().max(40).regex(/^\+?[\d ().-]+$/u).refine(s => { const n = s.replace(/\D/g, '').length; return n >= 7 && n <= 15; }).nullable(),
    links: z.array(LinkSchema)
  })
});
export type Profile = z.infer<typeof ProfileSchema>;
export function hasUsefulProfile(p: Profile): boolean {
  return Boolean(p.about || p.projects.length || p.experience.length || p.skills.length || p.education.length || p.certifications.length || p.achievements.length);
}

export const CapabilitiesSchema = z.strictObject({ aiAvailable: z.boolean(), providerLabel: text(120).nullable(), maxBytes: z.literal(MAX_BYTES), maxPages: z.literal(MAX_PAGES) });
export type Capabilities = z.infer<typeof CapabilitiesSchema>;
export const ErrorResponseSchema = z.strictObject({ error: z.strictObject({ code: z.enum(Object.keys(ERRORS) as [ErrorCode, ...ErrorCode[]]), message: text(400), retryable: z.boolean(), requestId: text(100) }) });
export type ErrorResponse = z.infer<typeof ErrorResponseSchema>;
export const PortfolioResultSchema = z.strictObject({
  schemaVersion: z.literal('1.0'),
  profile: ProfileSchema,
  html: z.string().refine(s => /^<!doctype html>\s*<html[\s>]/iu.test(s) && /<head[\s>][\s\S]*?<\/head>\s*<body[\s>][\s\S]*?<\/body>\s*<\/html>\s*$/iu.test(s)),
  meta: z.strictObject({ requestId: text(100), mode: z.enum(['standard', 'assisted', 'fallback']), warnings: z.array(WarningSchema).refine(x => new Set(x).size === x.length) })
});
export type PortfolioResult = z.infer<typeof PortfolioResultSchema>;

export const PORTFOLIO_TEMPLATES = ['minimal', 'developer', 'creative', 'professional', 'bento'] as const;
export const PORTFOLIO_SECTIONS = ['about', 'projects', 'experience', 'skills', 'education', 'certifications', 'achievements', 'contact'] as const;
export const TemplateIdSchema = z.enum(PORTFOLIO_TEMPLATES);
export const SectionIdSchema = z.enum(PORTFOLIO_SECTIONS);
export type TemplateId = z.infer<typeof TemplateIdSchema>;
export type SectionId = z.infer<typeof SectionIdSchema>;
export const PortfolioOptionsSchema = z.strictObject({
  template: TemplateIdSchema,
  order: z.array(SectionIdSchema).length(PORTFOLIO_SECTIONS.length).refine(v => new Set(v).size === PORTFOLIO_SECTIONS.length),
  hidden: z.array(SectionIdSchema).max(PORTFOLIO_SECTIONS.length).refine(v => new Set(v).size === v.length),
  accent: z.string().regex(/^#[0-9a-f]{6}$/iu).nullable(),
  hideEmail: z.boolean(),
  hidePhone: z.boolean(),
  hideLinks: z.boolean(),
});
export type PortfolioOptions = z.infer<typeof PortfolioOptionsSchema>;
export const defaultPortfolioOptions: PortfolioOptions = {
  template: 'minimal', order: [...PORTFOLIO_SECTIONS], hidden: [], accent: null, hideEmail: false, hidePhone: false, hideLinks: false,
};
export const RenderRequestSchema = z.strictObject({profile: ProfileSchema, options: PortfolioOptionsSchema});
