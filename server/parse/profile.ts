import { ProfileSchema, safeWebUrl, type Profile, type Warning } from '../../shared/contracts.js';
import type { GroupKind, Link, SourceBlock, SourceLine } from './types.js';

type Section = GroupKind | 'contact' | 'credentials' | 'unknown';
type RecordSection = 'project' | 'experience' | 'education' | 'certification';
const aliases: Record<Exclude<Section,'unknown'>,string[]> = {
  about:['about','about me','profile','professional profile','profile summary','personal profile','summary','professional summary','career profile','objective','career objective','professional objective','personal statement'],
  project:['projects','project','selected projects','featured projects','personal projects','academic projects','technical projects','project experience','academic and personal projects','portfolio projects','independent projects','project work','software projects','research projects','project portfolio','personal and academic projects','technical portfolio','projects and research','projects & research'],
  experience:['experience','work experience','employment','employment history','work history','professional experience','professional background','career history','internships','internship','industrial experience','relevant experience','industry experience','experience and internships','work experience and internships','work and internships','work experience & internships','employment experience','experience overview','positions held','professional history','employment and internships','employment & internships'],
  education:['education','education and training','academic background','academics','academic qualifications','educational qualifications','academic history','academic credentials','qualifications','formal education','degrees','academic profile'],
  skills:['skills','technical skills','technical and professional skills','core skills','professional skills','competencies','technologies','tech stack','technology stack','skills and tools','technical toolkit','computer skills','key skills','skills & tools','programming skills','core competencies','languages and tools','skills and technologies','skills & technologies','technical proficiencies','technical competencies','tools and technologies','tools & technologies'],
  certification:['certification','certifications','certificates','licenses and certifications','licenses & certifications','professional certifications','professional development','licences and certifications','training and certifications','training & certifications','certificates and licenses','certificates & licenses','licenses & credentials'],
  achievement:['achievements','achievement','honors','honours','awards','honors and awards','honours and awards','honors & awards','awards and achievements','accomplishments','awards & achievements','recognition','prizes','honors and distinctions','honours and distinctions','distinctions'],
  credentials:['certifications and achievements','certifications & achievements','certifications and awards','certifications & awards'],
  contact:['contact','contact information','contact details','links','professional links','social links','online profiles','online presence','social profiles','contact and links','contact & links'],
};
const ALIAS = new Map<string,Section>(Object.entries(aliases).flatMap(([k,list])=>list.map(a=>[a,k as Section])));
const clean = (s:string) => s.normalize('NFC').replace(/[\u00ad\ufeff]/gu,'').replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu,' ').replace(/\s+/gu,' ').trim();
const key = (s:string) => clean(s).toLocaleLowerCase();
const bullet = /^\s*(?:[•●‣▪◦·*]|[-–—]\s+|\d{1,2}[.)]\s+)/u;
const unbullet = (s:string) => clean(s.replace(bullet,''));
const bounded = (s:string|undefined,max=240):string|null => {
  const value = s && clean(s);
  return value && value.length<=max ? value : null;
};
const unique = <T>(items:T[],fn:(t:T)=>string):T[] => {
  const seen = new Set<string>();
  return items.filter(t=>{const k=key(fn(t));if(seen.has(k))return false;seen.add(k);return true;});
};
const urlRe = /https?:\/\/[^\s<>"|]+/giu;
// Recognize scheme-less links only when the PDF explicitly shows a www host
// or a supported social/developer domain with a concrete path. Do not turn
// an email suffix, arbitrary dotted skill (e.g. Node.js), or escaped URL into a link.
const bareUrlRe = /(?<![\p{L}\p{N}.@/:_-])(?:www\.[a-z0-9-]+(?:\.[a-z0-9-]+)+(?::\d{2,5})?(?:[/?#][^\s<>"|]*)?|(?:github\.com|gitlab\.com|linkedin\.com|bitbucket\.org|behance\.net|dribbble\.com|codepen\.io|kaggle\.com|leetcode\.com|medium\.com)\/[a-z0-9@][^\s<>"|]*)/giu;
const webPart = new RegExp(urlRe.source+'|'+bareUrlRe.source,'giu');
const bareUrlTest = new RegExp(bareUrlRe.source,'iu');
const containsWeb = (text:string) => /https?:/iu.test(text) || bareUrlTest.test(text);
function uniqueLinks(links:Link[]) {
  const seen=new Set<string>();
  return links.filter(link=>{
    const href=new URL(link.url).href;
    if(seen.has(href))return false;
    seen.add(href);
    return true;
  });
}
const emailRe = /[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+/giu;
const phoneRe = /(?:^|(?:^|\s)(?:phone|mobile|tel)(?:\s*:\s*|\s+)|(?:^|\s)\+)(\+?\d[\d ().-]{6,28}\d)(?![\d-])/iu;
const year = '(?:19|20)\\d{2}';
const date = '(?:(?:[A-Za-z]{3,9}\\.?\\s+)' + year + '|' + year + '|(?:0?[1-9]|1[0-2])[/.]' + year + ')';
const range = new RegExp('^'+date+'(?:\\s*(?:[–—-]|to)\\s*(?:'+date+'|present|current|ongoing))?$','iu');
const suffixDate = new RegExp('(?:\\s{2,}|\\s+[-–—,]\\s+|\\s*[(])(('+date+')(?:\\s*(?:[–—-]|to)\\s*(?:'+date+'|present|current|ongoing))?)[)]?$','iu');
const roleSignal = /\b(?:engineer|developer|designer|writer|scientist|student|intern|trainee|analyst|manager|consultant|researcher|assistant|lead|specialist|coordinator|architect|associate|technician|officer|freelance|founder|programmer|administrator|educator|instructor|research fellow)\b/iu;
const orgSignal = /\b(?:inc|ltd|llp|pvt|corp|company|studio|labs?|foundation|centre|center|solutions|systems|technologies|university|institute|college|group)\.?\b/iu;
const qualificationSignal = /\b(?:[bmd]\.?\s?(?:tech|sc|eng|phil|e|a|s|com|ca|ba)|ph\.?d|bachelor|master|diploma|degree|high school|secondary|class (?:10|12|x|xii))\b/iu;
const institutionSignal = /\b(?:university|college|institute|school|academy|polytechnic|iit|iiit|nit)\b/iu;
const achievementSignal = /^(?:winner|finalist|runner-up|first|second|third|awarded|ranked|selected|placed|won|received|award|gold|silver|bronze|honou?r)/iu;
const prose = /[.!?]$|^(?:i\s|built\b|created\b|developed\b|designed\b|implemented\b|worked\b|collaborated\b|led\b|helped\b|supported\b|contributed\b|managed\b|automated\b|maintained\b|analysed\b|analyzed\b|improved\b|delivered\b|integrated\b|wrote\b|reduced\b|increased\b|engineered\b|produced\b|a\s|an\s|the\s)/iu;
const techLabel = /^(?:(?:tech(?:nology)?\s*stack)|stack|technologies?(?: used)?|tools(?: used)?|built with|languages)\s*:\s*(.*)$/iu;
const inlineTech = (s:string) => s.includes(',') && s.split(',').every(word=>word.trim() && word.trim().split(/\s+/u).length<=4)
  && !containsWeb(s) && !prose.test(s) && !passive.test(s);
const linkLabel = /^(?:demo|live|live demo|website|portfolio|source|source code|repo(?:sitory)?|github|gitlab|linkedin|deployment|app|documentation|homepage|video|code|link|repo|play store|view (?:project|demo|code))(?:\s*:|\s+https?:\/\/|$)/iu;
const passive = /(?:^|\s)(?:javascript|vbscript|data|file|blob):\S|(?:^|\s)(?:<\/?(?:script|iframe|img|form)\b)/iu;

function urlsOn(line:SourceLine):Link[] {
  const result: Link[] = [];
  for (const m of line.text.matchAll(webPart)) {
    const source=m[0].replace(/[.,;:\])}]+$/u,'');
    const url=/^https?:/iu.test(source)?source:'https://'+source;
    if (!safeWebUrl(url)) continue;
    const before=line.text.slice(0,m.index).split(/[|•]/u).at(-1) ?? '';
    const raw=before.match(/(?:^|\s)([\p{L}\p{N}][\p{L}\p{N} ._-]{0,47}):\s*$/u)?.[1]?.trim();
    const label=raw && !raw.includes('@') && !passive.test(raw) ? raw : new URL(url).hostname.replace(/^www\./u,'');
    result.push({label,url});
  }
  for(const link of line.links) if (safeWebUrl(link.url)) result.push(link);
  return uniqueLinks(result);
}

function contactFrom(lines:SourceLine[]):Profile['contact'] {
  let email: string|null = null,phone:string|null = null;
  const links:Link[]=[];
  for(const line of lines) {
    email ??= bounded(line.text.match(emailRe)?.[0],254);
    if (!phone && !range.test(clean(line.text))) {
      const match=line.text.match(phoneRe);
      const v=match && clean(match[1]);
      const standalone=v && (v === clean(line.text) || /(?:phone|mobile|tel)\s*:|\+\d/iu.test(line.text) || /^[+\d ()-]+(?:\s*\|)/u.test(line.text));
      if (standalone && v.replace(/\D/gu,'').length>=7 && v.replace(/\D/gu,'').length<=15 && !v.includes('..')) {
        phone = bounded(match?.[0].trim().startsWith('+') && !v.startsWith('+') ? '+'+v : v,40);
      }
    }
    links.push(...urlsOn(line));
  }
  return {email,phone,links:uniqueLinks(links)};
}
export function emptyProfile():Profile {
  return {name:null,headline:null,about:null,projects:[],experience:[],skills:[],education:[],certifications:[],achievements:[],contact:{email:null,phone:null,links:[]}};
}
function sameColumn(a:SourceLine,b:SourceLine) {
  return a.page===b.page && b.y>=a.y && Math.abs(a.x-b.x) < Math.max(90,a.height*7);
}
function headingLabel(s:string):string {
  return key(s).replace(/[.:]+$/u,'').replace(/^\d{1,2}[.)]\s+/u,'').replace(/\s*[&/]\s*/gu,' & ');
}
function directHeading(text:string):{kind:Section;rest?:string;heading:string}|null {
  const value=clean(text);
  const plain=ALIAS.get(headingLabel(value));
  if (plain) {return {kind:plain,heading:value.replace(/:$/u,'')};}
  const m=value.match(/^([\p{L}][\p{L} /&-]{1,41}):\s*(\S.*)$/u);
  const first=m && ALIAS.get(headingLabel(m[1]));
  if (m && (first==='skills'||first==='about'||first==='contact'||first==='achievement')) return {kind:first,heading:m[1],rest:m[2]};
  return null;
}
function isName(s:string) {
  const value=clean(s);
  if (/\d|[@:|<>]|www\.|https?:|\.pdf|^[+-]|\b(?:resume|curriculum|vitae|portfolio|contact|email|phone|page|profile|objective|summary)\b/iu.test(value)) return false;
  if (orgSignal.test(value)||roleSignal.test(value)||qualificationSignal.test(value)) return false;
  const words=value.split(/\s+/u);
  if(words.length>8 || value.length>155 || !/^[\p{L}\p{M}][\p{L}\p{M} .’'-]*$/u.test(value)) return false;
  return words.length>=2 ? words.some(w=>/^\p{Lu}/u.test(w)) || !/[a-z]/u.test(value) : /^\p{Lu}/u.test(words[0])||!/^[a-z]/u.test(words[0]);
}
function identity(lines: SourceLine[]) {
  const p1=lines.filter(l=>l.page===1).slice(0,12);
  const options=p1.filter(l=>isName(l.text));
  const dominant = options.reduce<SourceLine|undefined>((best,l)=>!best||l.height>best.height*1.18?l:best,undefined);
  const name=dominant && p1.indexOf(dominant)<5 ? bounded(dominant.text) : null;
  const start=dominant ? p1.indexOf(dominant)+1 : 0;
  const headline=p1.slice(start,start+4).find(l=>{
    const v=clean(l.text);
    return roleSignal.test(v) && !/@|https?:|\d{5}|\b(?:at)\b|[|<>]/iu.test(v) && v.length<=140 && !prose.test(v);
  });
  return {name,headline:bounded(headline?.text)};
}

function unknownHeading(l:SourceLine, previous:SourceLine|undefined, next:SourceLine|undefined, refHeight:number, current?:Section) {
  const t=clean(l.text).replace(/:$/u,'');
  if (t.length<4||t.length>62||t.split(/\s+/u).length>7||range.test(t)||bullet.test(t)||/[|<>@+#!?;\d]/u.test(t)||/\.\w|https?:/iu.test(t)) return false;
  const allCaps=/\p{Lu}/u.test(t) && !/\p{Ll}/u.test(t);
  const roomy=previous && sameColumn(previous,l) && l.y-previous.y>l.height*1.42;
  const hasAfter=next && sameColumn(l,next) && next.y-l.y>l.height*.65;
  const large=l.height>=refHeight*.97 && l.height> (next?.height ?? l.height)*1.05;
  if (!current && !roomy) return false;
  if (current==='skills' && (t.split(/\s+/u).length===1 || /[,\/]/u.test(t)) && !large && !l.bold) return false;
  if (allCaps && (roomy || large || l.bold || /\s/u.test(t))) return !!hasAfter;
  return !!(roomy && hasAfter && (l.bold||large) && (l.text.endsWith(':')||/\b(?:work|things|tools|areas|training|writing|research|elsewhere|field|deployments|highlights|impact|memberships|interests|volunteering|outside)\b/iu.test(t)));
}

function blocksFor(lines:SourceLine[]) {
  const headings=lines.filter(l=>directHeading(l.text)).map(l=>l.height).sort((a,b)=>a-b);
  const refHeight=headings[Math.floor(headings.length/2)] ?? 12;
  const header:SourceLine[]=[];
  const blocks:(SourceBlock & {kind:Section})[]=[];
  let current:(SourceBlock & {kind:Section})|undefined;
  let lastBoundary=0;
  for (let i=0;i<lines.length;i++) {
    const l=lines[i];
    const explicit=directHeading(l.text);
    const possible=explicit || (i>0 && unknownHeading(l,lines[i-1],lines[i+1],refHeight,current?.kind) ? {kind:'unknown' as const,heading:l.text,rest:undefined}:null);
    if (possible) {
      current={blockId:'B'+ ++lastBoundary,heading:possible.heading,kind:possible.kind,lines:[]};
      blocks.push(current);
      if (possible.rest) current.lines.push({...l,text:possible.rest});
    } else if (current) current.lines.push(l);
    else header.push(l);
  }
  return {header,blocks};
}

function listSkills(lines:SourceLine[]) {
  const words:string[]=[];
  for(const l of lines) {
    const t=unbullet(l.text).replace(/^(?:languages|technical|professional|programming(?: languages)?|frameworks?(?: and libraries)?|databases?|developer tools|tools|platforms|libraries|concepts|cloud|soft skills|design|technologies|stack|tech stack)\s*:\s*/iu,'');
    if (!t || t.length>280 || (prose.test(t) && /\.\s*$/u.test(t)) || passive.test(t)||/@|https?:|\|\s*\d{4}/iu.test(t)) continue;
    for (const item of t.split(/\s*(?:[,;|•●▪]|\s+\/\s+)\s*/u)) {
      const v=bounded(item,120);
      if(v && /[\p{L}\p{N}]/u.test(v) && v.split(/\s+/u).length<=8 && !range.test(v)) words.push(v);
    }
  }
  return unique(words,s=>s);
}

function lineDescription(lines:SourceLine[],limit=4000) {
  return bounded(lines.map(l=>unbullet(l.text)).filter(Boolean).join(' '),limit);
}

function titleFits(l:SourceLine) {
  const t=clean(l.text);
  return !!bounded(t) && t.length<=130 && t.split(/\s+/u).length<=13
    && !bullet.test(t) && !range.test(t) && !prose.test(t) && !techLabel.test(t) && !linkLabel.test(t)
    && !passive.test(t) && !/@/iu.test(t) && !containsWeb(t);
}

function parsePeriod(t:string):{value:string;period:string|null} {
  const v=clean(t);
  if (range.test(v)) return {value:'',period:v};
  const match=v.match(suffixDate);
  return match && match.index!=null ? {value:v.slice(0,match.index).trim(),period:clean(match[1])} : {value:v,period:null};
}

function recordChunks(lines:SourceLine[],kind:RecordSection):SourceLine[][] {
  const records:SourceLine[][]=[];
  let record:SourceLine[]=[];
  const finish=()=>{if(record.length)records.push(record);record=[];};
  for (let i=0;i<lines.length;i++) {
    const l=lines[i], prev=record.at(-1);
    const certBullet=kind==='certification' && bullet.test(l.text) && titleFits({...l,text:unbullet(l.text)});
    const placement=unbullet(l.text).split(/\s*\|\s*/u);
    const labelledProject=kind==='project' && placement.length>1 && placement.slice(1).every(p=>techLabel.test(p)||linkLabel.test(p)||containsWeb(p)||inlineTech(p)||range.test(p))
      && titleFits({...l,text:placement[0]});
    if (prev && (certBullet||labelledProject)) finish();
    const before=record.at(-1);
    if (before && (titleFits(l)||kind==='education'&&institutionSignal.test(l.text)) && !certBullet && !labelledProject) {
      const title=record[0];
      const t=clean(l.text), p=clean(before.text);
      const gap=sameColumn(before,l) ? l.y-before.y : Infinity;
      const hasSpace=gap>Math.max(before.height,l.height)*1.46;
      const hasStrongSpace=gap>Math.max(before.height,l.height)*1.72;
      const titleStyle=l.bold||l.height>before.height*1.12;
      const separated=/\||\s+[–—]\s+/u.test(t);
      const next=lines[i+1];
      const nextProof=!!next && (techLabel.test(next.text)||prose.test(unbullet(next.text))||bullet.test(next.text)||range.test(clean(next.text)));
      const meta=range.test(t)||(kind==='project' && /[,|]/u.test(t) && !prose.test(t) && t.split(/[,|]/u).every(part=>part.trim().split(/\s+/u).length<=4))||((kind==='experience'||kind==='education')
        && (i===1||record.length===1) && ((kind==='experience'&&orgSignal.test(t)&&!roleSignal.test(t))||(kind==='education'&&institutionSignal.test(t)&&!qualificationSignal.test(t))));
      if (!meta && (
        kind==='project' && (techLabel.test(p)||linkLabel.test(p)||hasStrongSpace&&record.length>=2||record.length>=2&&titleStyle&&nextProof||record.length>=2&&hasSpace&&nextProof)
        || kind==='experience' && ((separated||/,/u.test(t)&&orgSignal.test(t))&&roleSignal.test(t) || record.length>=2&&roleSignal.test(t)&&(hasSpace||titleStyle)||record.length>=2&&hasStrongSpace&&nextProof)
        || kind==='education' && (separated&&(qualificationSignal.test(t)||institutionSignal.test(t)) || record.length>=2&&hasSpace&&(qualificationSignal.test(t)||institutionSignal.test(t)&&!!next&&qualificationSignal.test(next.text)))
        || kind==='certification' && (separated||record.length>=2&&hasSpace || range.test(p)||hasStrongSpace&&title.height<=l.height*1.1)
      )) finish();
    }
    record.push(l);
  }
  finish();
  return records;
}

function readProject(lines:SourceLine[]):Profile['projects'][number]|null {
  const first=lines[0];
  if (!first) return null;
  let titleText=clean(first.text);
  if (bullet.test(titleText) && titleText.includes('|')) titleText=unbullet(titleText);
  // Inline pipe-separated technology labels are evidence, not part of a title.
  const firstParts=titleText.split(/\s*\|\s*/u);
  if (firstParts.length>1 && firstParts.slice(1).every(p=>techLabel.test(p)||linkLabel.test(p)||containsWeb(p)||inlineTech(p)||range.test(p))) titleText=firstParts[0];
  if (!titleFits({...first,text:titleText})) return null;
  const title=bounded(titleText);
  if (!title) return null;
  const desc:SourceLine[]=[];
  const tech:SourceLine[]=[];
  const links:Link[]=[];
  links.push(...urlsOn(first));
  for (const p of firstParts.slice(1)) {
    const m=p.match(techLabel);
    if(m?.[1]) tech.push({...first,text:m[1]});
    else if(inlineTech(p)) tech.push({...first,text:p});
  }
  for (const [i,l] of lines.slice(1).entries()) {
    links.push(...urlsOn(l));
    const value=unbullet(l.text);
    const labelled=value.match(techLabel);
    if (labelled) {
      if (labelled[1]) tech.push({...l,text:labelled[1]});
    } else if (/^https?:/iu.test(value)||linkLabel.test(value)||passive.test(value)||value.replace(webPart,'').trim()==='') {
      // URLs attach to the current project and are never pulled into contact.
    } else if (i===lines.length-2 && /[,|]/u.test(value) && !prose.test(value) && value.split(/[,|]/u).every(t=>t.trim().split(/\s+/u).length<=4)) {
      tech.push(l);
    } else {
      const text=clean(value.replace(webPart,'').replace(/[|:]\s*$/u,''));
      if (text) desc.push({...l,text});
    }
  }
  return {title,description:lineDescription(desc),technologies:listSkills(tech),links:uniqueLinks(links)};
}

function pieces(text:string) {
  return text.includes('|') ? text.split(/\s*\|\s*/u) :
    text.split(/\s+[–—]\s+|\s{2,}/u).filter(Boolean);
}

function firstFields(l:SourceLine) {
  const meta:string[]=[];
  let period:string|null=null;
  for(const part of pieces(unbullet(l.text))) {
    const result=parsePeriod(part);
    if (result.value) meta.push(result.value);
    if (!period && result.period) period=result.period;
  }
  return {meta,period};
}

function readExperience(lines:SourceLine[]):Profile['experience'][number]|null {
  const first=lines[0];
  if(!first||bullet.test(first.text)||prose.test(first.text)&&!roleSignal.test(first.text))return null;
  const parsed=firstFields(first);
  let period=parsed.period;
  let [role,organization]=parsed.meta;
  if (role && !organization) {
    const at=role.match(/^(.+?)\s+at\s+(.+)$/iu);
    const comma=role.match(/^([^,]+),\s+(.+)$/u);
    if (at && roleSignal.test(at[1])) [,role,organization]=at;
    else if(comma && roleSignal.test(comma[1]) && orgSignal.test(comma[2]) && !roleSignal.test(comma[2])) [,role,organization]=comma;
    else if(comma && orgSignal.test(comma[1]) && !roleSignal.test(comma[1]) && roleSignal.test(comma[2])) [,organization,role]=comma;
    else if (!roleSignal.test(role)&&orgSignal.test(role)) [organization,role]=[role,''];
  } else if(role&&organization&&!roleSignal.test(role)&&roleSignal.test(organization)) [role,organization]=[organization,role];
  const highlights:string[]=[];
  let inBullet=false;
  for(const l of lines.slice(1)) {
    if (passive.test(l.text)||/@/u.test(l.text)||containsWeb(l.text)) continue;
    const v=unbullet(l.text);
    const d=parsePeriod(v);
    if(d.period&&!period)period=d.period;
    if(!d.value)continue;
    if(!highlights.length&&!bullet.test(l.text)&&!prose.test(d.value)) {
      if(!role&&roleSignal.test(d.value)){role=d.value;continue;}
      if(!organization&&(orgSignal.test(d.value)||!d.period&&titleFits(l))){organization=d.value;continue;}
    }
    if (!bullet.test(l.text) && highlights.length && inBullet &&
        (/^\p{Ll}/u.test(d.value)||!/[.!?]$/u.test(highlights.at(-1)!))) {
      highlights[highlights.length-1]+=' '+d.value;
    } else highlights.push(d.value);
    inBullet = bullet.test(l.text)||inBullet;
  }
  const r=bounded(role),o=bounded(organization);
  return r||o ? {role:r,organization:o,period:bounded(period??undefined),highlights:unique(highlights,s=>s).flatMap(s=>{const v=bounded(s,1500);return v?[v]:[];})}:null;
}

function readEducation(lines:SourceLine[]):Profile['education'][number]|null {
  const first=lines[0];
  if(!first||bullet.test(first.text)||(!titleFits(first)&&!qualificationSignal.test(first.text)&&!institutionSignal.test(first.text)))return null;
  const parsed=firstFields(first);
  let period=parsed.period;
  let [qualification,institution]=parsed.meta;
  const detail=parsed.meta.slice(2);
  if (qualification && !qualificationSignal.test(qualification) && institutionSignal.test(qualification)) {
    if (!institution) [institution,qualification]=[qualification,''];
    else if (qualificationSignal.test(institution)) [institution,qualification]=[qualification,institution];
  }
  for(const l of lines.slice(1)) {
    const d=parsePeriod(unbullet(l.text));
    if(d.period&&!period)period=d.period;
    if(!d.value||/@/u.test(d.value)||containsWeb(d.value)||passive.test(d.value))continue;
    if(!qualification&&qualificationSignal.test(d.value)){qualification=d.value;continue;}
    if(!institution&&!bullet.test(l.text)&&!prose.test(d.value)&&(institutionSignal.test(d.value)||titleFits(l)&&!/\b(?:grade|gpa|cgpa|score)\b/iu.test(d.value))){institution=d.value;continue;}
    detail.push(d.value);
  }
  const q=bounded(qualification),i=bounded(institution);
  return q||i ? {qualification:q,institution:i,period:bounded(period??undefined),detail:bounded(detail.join(' '),4000)}:null;
}

function readCertification(lines:SourceLine[]):Profile['certifications'][number]|null {
  const first=lines[0];
  if (!first || !titleFits({...first,text:unbullet(first.text)})) return null;
  const parsed=firstFields(first);
  let period=parsed.period;
  const title=bounded(parsed.meta[0]);
  let issuer=parsed.meta[1] ?? null;
  for(const l of lines.slice(1)) {
    const d=parsePeriod(unbullet(l.text));
    if(d.period&&!period)period=d.period;
    if(!issuer&&d.value&&titleFits(l)&&!achievementSignal.test(d.value)) issuer=d.value;
  }
  return title ? {title,issuer:bounded(issuer??undefined),period:bounded(period??undefined)}:null;
}

function readAchievements(lines:SourceLine[]) {
  const out:string[]=[];
  let prev:SourceLine|undefined;
  for (const l of lines) {
    const t=unbullet(l.text);
    if(!t||passive.test(t)||/@/u.test(t)||containsWeb(t)||range.test(t))continue;
    if (prev && out.length && sameColumn(prev,l) && !bullet.test(l.text) && l.y-prev.y<=prev.height*1.5 && /^\p{Ll}/u.test(t)) out[out.length-1]+=' '+t;
    else out.push(t);
    prev=l;
  }
  return unique(out,s=>s).flatMap(t=>{const v=bounded(t,1500);return v?[v]:[];});
}

export function rebuild(kind:GroupKind,lines:SourceLine[]):Partial<Profile>|null {
  switch(kind) {
    case 'about': { const about=lineDescription(lines.filter(l=>!passive.test(l.text)&&!/@/u.test(l.text)&&!containsWeb(l.text)));return about?{about}:null; }
    case 'skills': { const skills=listSkills(lines);return skills.length?{skills}:null; }
    case 'achievement': { const achievements=readAchievements(lines);return achievements.length?{achievements}:null; }
    case 'project': { const projects=recordChunks(lines,kind).map(readProject).filter(x=>x!==null);return projects.length?{projects}:null; }
    case 'experience': { const experience=recordChunks(lines,kind).map(readExperience).filter(x=>x!==null);return experience.length?{experience}:null; }
    case 'education': { const education=recordChunks(lines,kind).map(readEducation).filter(x=>x!==null);return education.length?{education}:null; }
    case 'certification': { const certifications=recordChunks(lines,kind).map(readCertification).filter(x=>x!==null);return certifications.length?{certifications}:null; }
  }
}

function append(profile:Profile,part:Partial<Profile>) {
  if(part.about&&!profile.about)profile.about=part.about;
  if(part.projects)profile.projects.push(...part.projects);
  if(part.experience)profile.experience.push(...part.experience);
  if(part.skills)profile.skills.push(...part.skills);
  if(part.education)profile.education.push(...part.education);
  if(part.certifications)profile.certifications.push(...part.certifications);
  if(part.achievements)profile.achievements.push(...part.achievements);
}

export function standardParse(lines:SourceLine[],partial=false):{baseline:Profile;blocks:SourceBlock[];warnings:Warning[]} {
  const {header,blocks}=blocksFor(lines);
  const baseline=emptyProfile();
  const warnings = new Set<Warning>();
  const unresolved:SourceBlock[]=[];
  Object.assign(baseline,identity(header));
  baseline.contact=contactFrom([...header,...blocks.filter(b=>b.kind==='contact').flatMap(b=>b.lines)]);
  if(partial) warnings.add('PARTIAL_TEXT');
  for(const block of blocks) {
    if(!block.lines.length||block.kind==='contact')continue;
    if(block.kind==='unknown') {
      unresolved.push({blockId:block.blockId,heading:block.heading,lines:block.lines});
      warnings.add('UNCERTAIN_FIELDS');
    } else if(block.kind==='credentials') {
      // Keep credentials in source order. Never let lines separated by an
      // award become one certification/title-and-issuer pair.
      let certs:SourceLine[]=[];
      const flush=()=>{append(baseline,rebuild('certification',certs)??{});certs=[];};
      const achievements:SourceLine[]=[];
      let awardStart:SourceLine|undefined;
      for (const line of block.lines) {
        if (achievementSignal.test(unbullet(line.text))) {
          flush(); achievements.push(line); awardStart=line;
        } else if (awardStart && sameColumn(awardStart,line) && line.y-awardStart.y<=awardStart.height*1.5
          && !bullet.test(line.text) && /^\p{Ll}/u.test(clean(line.text))) {
          achievements.push(line); awardStart=line;
        } else {
          certs.push(line); awardStart=undefined;
        }
      }
      flush();
      append(baseline,rebuild('achievement',achievements)??{});
    } else {
      const part=rebuild(block.kind,block.lines);
      if(part)append(baseline,part);
      else warnings.add('UNCERTAIN_FIELDS');
    }
  }
  baseline.projects=unique(baseline.projects,p=>p.title);
  baseline.experience=unique(baseline.experience,p=>[p.role,p.organization,p.period].join('|'));
  baseline.education=unique(baseline.education,p=>[p.qualification,p.institution,p.period].join('|'));
  baseline.skills=unique(baseline.skills,t=>t);
  baseline.certifications=unique(baseline.certifications,p=>[p.title,p.issuer,p.period].join('|'));
  baseline.achievements=unique(baseline.achievements,t=>t);
  // Do not let a single oversized or malformed record discard verifiable data.
  const invalid=ProfileSchema.safeParse(baseline);
  if (!invalid.success) {
    for(const e of invalid.error.issues) {
      const [field,index,child]=e.path;
      if(typeof field!=='string'||!(field in baseline)) continue;
      const value=baseline[field as keyof Profile];
      if(Array.isArray(value) && typeof index==='number') (value as unknown[])[index]=null;
      else if (field==='contact' && index==='links' && typeof child==='number') (baseline.contact.links as unknown[])[child]=null;
      else if (field==='contact' && (index==='email'||index==='phone')) baseline.contact[index]=null;
      else if (field==='about'||field==='headline'||field==='name') baseline[field]=null;
    }
    for (const key of ['projects','experience','skills','education','certifications','achievements'] as const) {
      const arr=baseline[key]; for(let i=arr.length-1;i>=0;i--)if(arr[i]===null) arr.splice(i,1);
    }
    baseline.contact.links=baseline.contact.links.filter(Boolean);
    warnings.add('UNCERTAIN_FIELDS');
  }
  return {baseline:ProfileSchema.parse(baseline),blocks:unresolved,warnings:[...warnings]};
}
