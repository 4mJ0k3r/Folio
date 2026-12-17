import { z } from 'zod';
import type { GroupKind, SourceBlock, SourceLine } from '../parse/types.js';

export const GROUP_KINDS = [
  'project', 'experience', 'education', 'certification', 'achievement', 'skills', 'about',
] as const;
export const MAX_GROUPS = 20;
export const MAX_GROUP_LINES = 15;
const BlockId = /^B[1-9][0-9]*$/;
const LineId = /^L[1-9][0-9]*$/;

const Group = z.object({
  blockId: z.string().regex(BlockId),
  kind: z.enum(GROUP_KINDS),
  lineIds: z.array(z.string().regex(LineId)).min(1).max(MAX_GROUP_LINES)
    .refine((ids) => new Set(ids).size === ids.length),
}).strict();

export const GroupsSchema = z.object({ groups: z.array(Group).max(MAX_GROUPS) }).strict();
export type Groups = z.infer<typeof GroupsSchema>;

// The provider gets a portable structured-output schema. Stricter local checks above
// make the protocol independent of which JSON Schema features the model supports.
export const providerSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['groups'],
  properties: {
    groups: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['blockId', 'kind', 'lineIds'],
        properties: {
          blockId: { type: 'string' },
          kind: { type: 'string', enum: GROUP_KINDS },
          lineIds: { type: 'array', items: { type: 'string' } },
        },
      },
    },
  },
} as const;

type WireLine = Pick<SourceLine, 'id' | 'text'>;
type WireBlock = { blockId: string; heading: string; lines: WireLine[] };
export type GroupingInput = { wire: { blocks: WireBlock[] }; originals: SourceBlock[] };

export const MAX_AI_INPUT = 6000;
const MAX_WIRE_JSON = 32000;
const CONTACT_HEADING = /^(?:name|identity|contacts?|contact (?:me|details|info(?:rmation)?)|personal (?:profile|details|info(?:rmation)?)|profile header|address|references?)\s*:?$/iu;
const CREDENTIAL_MARKER = /(?:-----BEGIN [A-Z\s]*PRIVATE KEY-----|\b(?:api\s*key|secret(?:\s*key)?|access\s*token|password|passcode|client\s*secret|bearer|otp|pin)\s*[:=]|\b(?:sk-(?:proj-)?[a-z\d_-]{12,}|gh[pousr]_[a-z\d_]{12,}|AIza[A-Za-z0-9_-]{25,}|AKIA[A-Z\d]{16})\b)/iu;
const PRIVACY_LABEL = /^\s*(?:[•*–—-]\s*)?(?:current |permanent |home |mailing |postal )?(?:address|date\s*of\s*birth|birth\s*date|dob|aadhaa?r(?:\s*(?:number|no\.?))?|pan(?:\s*(?:number|no\.?))?|passport(?:\s*(?:number|no\.?))?|social\s*security(?:\s*number)?|ssn|national\s*id|personal\s*id|employee\s*id|student\s*id|government\s*id|zip\s*code|postal\s*code|citizenship\s*number)\s*[:=\s-]/iu;
const PRIVATE_CONTACT_LINE = /^\s*(?:[•*–—-]\s*)?(?:e[- ]?mail(?:\s+address)?|phone(?:\s*(?:number|no\.?))?|mobile|telephone|whatsapp|linkedin|github|website|portfolio)\s*[:=]/iu;
const PROMPT_MARKER = /(?:\bignore\s+(?:all\s+|any\s+|the\s+|these\s+)*(?:previous|prior|above|system|developer)\s+(?:messages?|prompts?|instructions?)\b|\b(?:system|developer)\s+prompt\s*:|\b(?:respond|return|output)\s+only\s+(?:the\s+)?(?:json|xml)\b)/iu;
const EMAIL = /[\p{L}\p{N}.!#$%&'*+/=?^_`{|}~-]+(?:\s+)?@(?:\s+)?[\p{L}\p{N}-]+(?:\s*\.\s*[\p{L}\p{N}-]+)+/giu;
const OBFUSCATED_EMAIL = /\b[a-z\d._%+-]+\s*(?:\[at\]|\(at\))\s*[a-z\d-]+\s*(?:\[dot\]|\(dot\)|\.)\s*[a-z]{2,}\b/giu;
const WEB_ADDRESS = /(?:[a-z][a-z\d+.-]*:\/\/|mailto:|tel:|www\.)[^\s<>"'\])]+|\b(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+(?:com|org|net|edu|gov|in|io|dev|me|co|app|ai|tech|info|xyz|uk|eng|site|page|cv|link|online|biz|test|cloud|network|museum|mil)(?:\/[^\s<>"'\])]+)?\b/giu;
const POSTAL_ADDRESS = /\b\d{1,6}\s+[\p{L}\p{N}.'’ -]{1,60}?\s+(?:street|st\.?|road|rd\.?|avenue|ave\.?|lane|ln\.?|boulevard|blvd\.?|drive|dr\.?|court|ct\.?|way|circle|plaza)\b[^\n]{0,35}/giu;
// Permit common employment date ranges; hide long digit sequences, formatted
// contact numbers, and common identifiers even when not preceded by a label.
const POSSIBLE_PHONE = /(?<![\p{L}\p{N}])(?:\+?\d|\(\d)[\d ().-]{6,23}\d(?![\p{L}\p{N}])/gu;
const PAN = /\b[A-Z]{5}\d{4}[A-Z]\b/giu;
const SSN = /\b\d{3}-\d{2}-\d{4}\b/gu;
const GUID = /\b[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}\b/giu;

function clean(text: string): string {
  return text.normalize('NFKC').replace(/[\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/gu, ' ').trim();
}

export function maskExcerpt(text: string): string {
  const value = clean(text);
  if (PRIVATE_CONTACT_LINE.test(value) || PRIVACY_LABEL.test(value)) return '[REDACTED]';
  return value
    .replace(EMAIL, '[EMAIL]')
    .replace(OBFUSCATED_EMAIL, '[EMAIL]')
    .replace(WEB_ADDRESS, '[URL]')
    .replace(POSTAL_ADDRESS, '[ADDRESS]')
    .replace(PAN, '[ID]')
    .replace(SSN, '[ID]')
    .replace(GUID, '[ID]')
    .replace(POSSIBLE_PHONE, (match) => {
      const digits = match.replace(/\D/gu, '');
      if (/^(?:19|20)\d{2}\s*[-–—]\s*(?:19|20)\d{2}$/u.test(match.trim())) return match;
      return digits.length >= 7 ? '[NUMBER]' : match;
    });
}

const resultHasSignal = (s: string) => /[\p{L}\p{N}]/u.test(s.replace(/\[[A-Z]+\]/gu, ''));
const restricted = (s: string) => CREDENTIAL_MARKER.test(s) || PROMPT_MARKER.test(s);

/** Send selected unresolved text only. Position, links and complete PDF stay local. */
export function buildGroupingInput(blocks: SourceBlock[]): GroupingInput | 'limit' {
  const originals: SourceBlock[] = [];
  const wire: WireBlock[] = [];
  const seenBlocks = new Set<string>();
  const seenLines = new Set<string>();
  let selectedChars = 0;
  for (const block of blocks) {
    const heading = clean(block.heading);
    if (!BlockId.test(block.blockId) || seenBlocks.has(block.blockId)
        || CONTACT_HEADING.test(heading) || PRIVACY_LABEL.test(heading)
        || PRIVATE_CONTACT_LINE.test(heading) || restricted(heading)) continue;
    // Labelled personal information can continue on following lines, and a
    // credential can span multiple lines. Never send that block piecemeal.
    if (block.lines.some(({ text }) => restricted(clean(text)) || PRIVACY_LABEL.test(clean(text)))) continue;
    const blockIds = new Set<string>();
    if (block.lines.some(({ id }) => {
      if (!LineId.test(id) || seenLines.has(id) || blockIds.has(id)) return true;
      blockIds.add(id);
      return false;
    })) continue;
    const lines = block.lines.map(({ id, text }) => ({ id, text: maskExcerpt(text) }));
    if (!lines.some(({ text }) => resultHasSignal(text))) continue;
    const safeHeading = maskExcerpt(heading);
    selectedChars += safeHeading.length + lines.reduce((sum, line) => sum + line.text.length, 0);
    if (selectedChars > MAX_AI_INPUT) return 'limit';
    seenBlocks.add(block.blockId);
    blockIds.forEach((id) => seenLines.add(id));
    originals.push(block);
    wire.push({ blockId: block.blockId, heading: safeHeading, lines });
  }
  const body = { blocks: wire };
  if (JSON.stringify(body).length > MAX_WIRE_JSON) return 'limit';
  return { wire: body, originals };
}

export type VerifiedGroup = { kind: GroupKind; lines: SourceLine[]; block: SourceBlock };

/** A structurally unverified instruction invalidates the response, not just one group. */
export function verifyGroups(value: unknown, originals: SourceBlock[]): VerifiedGroup[] | null {
  const parsed = GroupsSchema.safeParse(value);
  if (!parsed.success) return null;
  const blockById = new Map(originals.map((block, order) => [block.blockId, { block, order }]));
  const seen = new Set<string>();
  const output: VerifiedGroup[] = [];
  let previousBlock = -1;
  let previousEnd = -1;
  for (const { blockId, kind, lineIds } of parsed.data.groups) {
    const match = blockById.get(blockId);
    if (!match || match.order < previousBlock) return null;
    const at = match.block.lines.findIndex((line) => line.id === lineIds[0]);
    if (at < 0 || (match.order === previousBlock && at <= previousEnd)) return null;
    const lines = match.block.lines.slice(at, at + lineIds.length);
    if (lines.length !== lineIds.length) return null;
    for (let index = 0; index < lineIds.length; index++) {
      const id = lineIds[index];
      if (lines[index].id !== id || seen.has(id)) return null;
      seen.add(id);
    }
    previousBlock = match.order;
    previousEnd = at + lineIds.length - 1;
    output.push({ kind, block: match.block, lines });
  }
  return output;
}
