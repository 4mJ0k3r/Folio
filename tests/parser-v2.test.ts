import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { readPdf } from '../server/parse/pdf.js';
import { layoutPages } from '../server/parse/layout.js';
import { standardParse } from '../server/parse/profile.js';
import { at, makePdf } from './fixtures/make-pdf.mjs';

async function profileFrom(bytes: Uint8Array) {
  const pdf = await readPdf(bytes, Date.now()+10_000, new AbortController().signal);
  return standardParse(layoutPages(pdf.pages), pdf.partial).baseline;
}

test('PDF: printed developer links are recovered only where sourced and retain case-sensitive paths', async () => {
  const doc = makePdf([{lines: [
    at('Nora Vale',50,745,'name'),
    at('GitHub: github.com/NoraVale | github.com/noravale',50,714),
    at('LinkedIn: linkedin.com/in/nora-vale',50,692),
    at('Selected Projects',50,652,'bold'),
    at('- Night Signal | Stack: Svelte, CSS | Repo: github.com/NoraVale/NightSignal',50,625),
    at('Built an offline reader for commuters.',50,608),
    at('- Map Notes | Stack: SQLite | Repo: github.com/NoraVale/MapNotes',50,591),
    at('Built a searchable map journal.',50,574),
    at('Tools and Technologies',50,537,'bold'), at('Node.js, SQLite',50,511),
    at('Online Profiles',50,470,'bold'), at('Portfolio: www.noravale.example.org/work',50,444),
    at('nora@github.com',50,419), at('javascript:github.com/injected',50,399)
  ]}]);
  const p=await profileFrom(doc);
  assert.deepEqual(p.projects.map(({title,technologies,links}) => [title,technologies,links]), [
    ['Night Signal',['Svelte','CSS'],[{label:'Repo',url:'https://github.com/NoraVale/NightSignal'}]],
    ['Map Notes',['SQLite'],[{label:'Repo',url:'https://github.com/NoraVale/MapNotes'}]],
  ]);
  assert.deepEqual(p.skills,['Node.js','SQLite']);
  assert.equal(p.contact.email,'nora@github.com');
  assert.deepEqual(p.contact.links,[
    {label:'GitHub',url:'https://github.com/NoraVale'},
    {label:'github.com',url:'https://github.com/noravale'},
    {label:'LinkedIn',url:'https://linkedin.com/in/nora-vale'},
    {label:'Portfolio',url:'https://www.noravale.example.org/work'},
  ]);
});

test('PDF: school-first education and tightly spaced bullet credentials remain separate', async () => {
  const doc = makePdf([{lines: [
    at('Nora Vale',50,745,'name'),
    at('Academic Profile',50,701,'bold'),
    at('Riverbend Institute | B.Tech in Computer Science | 2023 - 2027',50,668),
    at('CGPA: 8.5',50,648),
    at('Certifications & Awards',50,610,'bold'),
    at('- Web Accessibility | Open Lab | 2026',50,583),
    at('- Responsive Layouts | Design Lab | 2025',50,570),
    at('- Winner, Campus Build Day 2025',50,557),
    at('- System Design | Riverbend Institute | 2024',50,544),
    at('Skills: TypeScript, SVG',50,508),
    at('Achievements: Selected for the accessible design showcase',50,472),
  ]}]);
  const p=await profileFrom(doc);
  assert.deepEqual(p.education,[{qualification:'B.Tech in Computer Science',institution:'Riverbend Institute',period:'2023 - 2027',detail:'CGPA: 8.5'}]);
  assert.deepEqual(p.certifications,[
    {title:'Web Accessibility',issuer:'Open Lab',period:'2026'},
    {title:'Responsive Layouts',issuer:'Design Lab',period:'2025'},
    {title:'System Design',issuer:'Riverbend Institute',period:'2024'},
  ]);
  assert.deepEqual(p.achievements,['Winner, Campus Build Day 2025','Selected for the accessible design showcase']);
});

for (const label of ['mira','ravi']) {
  test(`PDF: ${label} returns the original full expected profile`, async () => {
    const root = new URL('../examples/', import.meta.url);
    const p = await profileFrom(await readFile(new URL(label+'.pdf',root)));
    assert.deepEqual(p,JSON.parse(await readFile(new URL(label+'.expected.json',root),'utf8')));
  });
}

test('PDF: independent columns keep right-aligned employment dates and varied school records', async () => {
  const doc=makePdf([{lines:[
    at('Nora Vale',50,745,'name'),
    at('Employment History',50,678,'bold'), at('Academic Profile',415,678,'bold'),
    at('Design engineer, Aster Studio',50,648,'bold'), at('Riverbend Institute',415,648,'bold'),
    at('May 2023 - Present',285,648),
    at('- Built an accessible forms library.',50,630), at('B.Tech in Computer Science',415,630),
    at('Frontend intern, Design Lab',50,597,'bold'), at('2020 - 2024',415,610),
    at('Jan 2022 - Jun 2022',285,597),
    at('- Wrote contributor documentation.',50,578), at('Technical Proficiencies',415,578,'bold'),
    at('HTML, CSS, Node.js',415,553)
  ]}]);
  const p=await profileFrom(doc);
  assert.deepEqual(p.experience,[
    {role:'Design engineer',organization:'Aster Studio',period:'May 2023 - Present',highlights:['Built an accessible forms library.']},
    {role:'Frontend intern',organization:'Design Lab',period:'Jan 2022 - Jun 2022',highlights:['Wrote contributor documentation.']},
  ]);
  assert.deepEqual(p.education,[{qualification:'B.Tech in Computer Science',institution:'Riverbend Institute',period:'2020 - 2024',detail:null}]);
  assert.deepEqual(p.skills,['HTML','CSS','Node.js']);
});

test('PDF: coincident drawing layers are deduplicated without altering distinct skills', async () => {
  const header=at('Nora Vale',50,745,'name');
  const skills=at('SQL, SQL Server, SQL',50,664);
  const doc=makePdf([{lines:[header,header,at('Skills',50,697,'bold'),skills,skills]}]);
  const p=await profileFrom(doc);
  assert.equal(p.name,'Nora Vale');
  assert.deepEqual(p.skills,['SQL','SQL Server']);
});
