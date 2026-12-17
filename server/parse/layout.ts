import { safeWebUrl } from '../../shared/contracts.js';
import type { PdfPage,PdfWord,SourceLine } from './types.js';

type Row = { y: number; words: PdfWord[] };
type Line = Omit<SourceLine,'id'|'page'>;
const tidy = (value: string) => value.replace(/\s+/gu,' ').trim();
const folded = (value: string) => tidy(value).toLocaleLowerCase();
const median = (values: number[]) => [...values].sort((a,b) => a-b)[Math.floor(values.length / 2)] ?? 10;

function rowWords(page: PdfPage): Row[] {
  const rows: Row[] = [];
  for (const word of [...page.words].sort((a,b) => a.y-b.y || a.x-b.x)) {
    const prev = rows.at(-1);
    const threshold = Math.max(1.8,Math.min(5,word.height * .33));
    if (prev && word.y-prev.y <= threshold) {
      // Some PDFs overlay coincident text runs (for example faux weight or
      // accessibility text). Adjacent natural repetitions sit at different
      // coordinates and must be retained.
      const last=prev.words.at(-1);
      if(last && tidy(last.text)===tidy(word.text) && Math.abs(last.x-word.x)<.25
        && Math.abs(last.y-word.y)<.25 && Math.abs(last.width-word.width)<.25) {
        if (word.bold&&!last.bold) prev.words[prev.words.length-1]=word;
      } else prev.words.push(word);
    } else rows.push({y:word.y,words:[word]});
  }
  return rows;
}

function makeLine(words: PdfWord[], y: number): Line {
  const sorted = [...words].sort((a,b) => a.x-b.x);
  let text = '';
  let right = sorted[0].x;
  for (const word of sorted) {
    const gap = word.x-right;
    // PDF.js typically gives multi-word runs; close adjacent runs can be a single
    // word broken by a style change. Preserve explicit and geometrical spaces.
    if (text && gap > Math.max(.5,word.height * .08) && !/\s$/u.test(text) && !/^\s/u.test(word.text)) text += ' ';
    text += word.text;
    right = Math.max(right,word.x+word.width);
  }
  return { x:sorted[0].x, y, width:right-sorted[0].x, text:tidy(text),
    height:Math.max(...sorted.map(w => w.height)), bold:sorted.some(w => w.bold),links:[] };
}

function segments(rows: Row[]): Line[][] {
  return rows.map(({words,y}) => {
    const chunks: PdfWord[][] = [];
    let right = -Infinity;
    for (const word of [...words].sort((a,b) => a.x-b.x)) {
      const last=chunks.at(-1)?.at(-1);
      const gap=word.x-right;
      // An aligned date can sit less than the ordinary gutter width from an
      // independent sidebar. Keep it separate until the columns are inferred.
      const afterAlignedDate=last && gap>=Math.max(12,word.height*.9)
        && isDateMarker(tidy(last.text)) && !isDateMarker(tidy(word.text));
      if (!chunks.length || gap > Math.max(35,word.height*2.6) || afterAlignedDate) chunks.push([word]);
      else chunks.at(-1)!.push(word);
      right = Math.max(right,word.x+word.width);
    }
    return chunks.map(c => makeLine(c,y));
  });
}

function inferColumns(rows: Line[][], width: number) {
  const all = rows.flat();
  if (all.length < 8) return null;
  const left = Math.min(...all.map(l => l.x));
  const font = median(all.map(l => l.height));
  const minGap = Math.max(80,width*.15);
  // Repeated right-side starts distinguish independent columns from a single
  // distant date. Cross-row vertical overlap handles staggered columns.
  const candidates: number[] = [];
  for (const line of all) {
    if (line.x-left > minGap && line.x < width*.81 && !candidates.some(x=> Math.abs(x-line.x)<font)) candidates.push(line.x);
  }
  let best: {split:number;start:number;end:number;score:number} | null = null;
  for (const x of candidates) {
    const margin = Math.max(8,font*.9);
    const right = all.filter(l=>Math.abs(l.x-x)<margin && !isDateMarker(l.text));
    if (right.length < 3 || right.every(l => l.text.length < 8)) continue;
    const start0 = Math.min(...right.map(l=>l.y));
    const end0 = Math.max(...right.map(l=>l.y));
    const start = start0 - font*2.1;
    const end = end0 + font*2.1;
    const leftLines = all.filter(l=>l.x < x-minGap*.38 && l.x+l.width <= x+margin*.35 && l.y >= start && l.y <= end);
    const spanning = all.filter(l=>l.x < x-minGap*.38 && l.x+l.width > x+margin*.35 && l.y >= start0 && l.y <= end0);
    if (leftLines.length < 3 || spanning.length > Math.max(1,right.length/4) || end0-start0 < font*2) continue;
    const sameRows = rows.filter(row=>row.some(l=>Math.abs(l.x-x)<margin) && row.some(l=>l.x<x-minGap*.38 && l.x+l.width <= x+margin*.35)).length;
    const overlapStart=Math.max(start0,Math.min(...leftLines.map(l=>l.y)));
    const overlapEnd=Math.min(end0,Math.max(...leftLines.map(l=>l.y)));
    if (sameRows < 2 && overlapEnd-overlapStart < font*2.5) continue;
    const score = sameRows*3+right.length+Math.min(leftLines.length,right.length)-spanning.length*4;
    if (!best || score>best.score) best={split:x-margin*.6,start,end,score};
  }
  return best;
}

const monthYear = '(?:(?:[a-z]{3,9}\\.? )?(?:19|20)\\d{2}|(?:0?[1-9]|1[0-2])[/.](?:19|20)\\d{2})';
const dateMarker = new RegExp('^(?:'+monthYear+'|present|current)(?:\\s*(?:[–—-]|to)\\s*(?:'+monthYear+'|present|current|ongoing))?$','iu');
const isDateMarker = (text: string) => dateMarker.test(text);

function columnOrder(rows: Line[][], width: number): Line[] {
  const cols = inferColumns(rows,width);
  if (!cols) return rows.map(row => row.length===1 ? row[0] : mergeRow(row)).filter(Boolean);
  const out: Line[] = [];
  const left: Line[] = [], right: Line[] = [];
  const flush = () => {out.push(...left,...right);left.length=right.length=0;};
  for (const row of rows) {
    const y = row[0].y;
    if (y<cols.start || y>cols.end || row.some(l=>l.x<cols.split-10 && l.x+l.width>cols.split+18)) {
      flush(); out.push(mergeRow(row)); continue;
    }
    const leftParts=row.filter(l=>l.x<cols.split);
    const rightParts=row.filter(l=>l.x>=cols.split);
    for (const [parts,destination] of [[leftParts,left],[rightParts,right]] as const) {
      // Same-row dates are metadata for the nearest item in their respective
      // column. Other chunks retain their original order and line identity.
      for (const item of parts) {
        const last=destination.at(-1);
        if (last && last.y===item.y && isDateMarker(item.text) && !isDateMarker(last.text)) {
          destination[destination.length-1]=mergeRow([last,item]);
        } else destination.push(item);
      }
    }
  }
  flush();
  return out;
}

function mergeRow(row: Line[]): Line {
  if (row.length===1) return row[0];
  const result = {...row[0],links:row.flatMap(l=>l.links)};
  for (const line of row.slice(1)) {
    const joiner = /\|$/u.test(result.text)||/^\|/u.test(line.text) ? ' ' : ' | ';
    result.text += joiner+line.text;
    result.width = line.x+line.width-result.x;
  }
  return result;
}

function labelLink(text: string, url: string) {
  const only = tidy(text.replace(/https?:\/\/\S+/giu,'').replace(/[|:\s]+$/u,''));
  const afterPipe = only.split('|').at(-1)?.trim() ?? '';
  if (afterPipe.length && afterPipe.length < 36 && !/@|\d{4}/u.test(afterPipe)) return afterPipe;
  return new URL(url).hostname.replace(/^www\./u,'');
}

function attachLinks(lines: Line[], page: PdfPage) {
  for (const link of page.links) {
    if (!safeWebUrl(link.url)) continue;
    const hits=lines.filter(l=>l.x<=link.right+4 && l.x+l.width>=link.left-4
      && l.y-l.height<=link.bottom+3 && l.y>=link.top-3);
    hits.sort((a,b)=>Math.abs(a.y-link.bottom)-Math.abs(b.y-link.bottom));
    const line=hits[0];
    if (line && !line.links.some(l=>l.url===link.url)) {
      line.links.push({label:labelLink(line.text,link.url),url:link.url});
    }
  }
}

export function layoutPages(pages: PdfPage[]): SourceLine[] {
  let id=0;
  const seenTop = new Set<string>();
  const out: SourceLine[]=[];
  pages.forEach((page,p) => {
    const ordered=columnOrder(segments(rowWords(page)),page.width);
    attachLinks(ordered,page);
    for (const line of ordered) {
      if (!line.text || /^(?:page\s*)?\d{1,2}\s*(?:(?:of|\/)\s*\d{1,2})?$/iu.test(line.text) && line.y>page.height*.83) continue;
      const isTop = line.y<page.height*.16;
      if (p>0 && isTop && seenTop.has(folded(line.text))) continue;
      if (p===0 && isTop) seenTop.add(folded(line.text));
      out.push({ ...line, page:p+1, id:'L'+ ++id });
    }
  });
  return out;
}
