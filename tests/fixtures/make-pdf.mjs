// Tiny deterministic writer for synthetic tests. Not used by the app.
// Supports positioned WinAnsi text, simple non-text page contents and URI annotations.
const escape = (value) => String(value).replace(/[\\()]/g, '\\$&');
const bytes = (value) => Buffer.byteLength(value, 'latin1');
export const at = (text, x, y, style = '') => ({ text, x, y, bold: style === 'bold', size: style === 'name' ? 24 : style === 'bold' ? 14 : 11 });
export function makePdf(pages) {
  const objects = [null, null,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
  const add = (object) => (objects.push(object), objects.length);
  const pageIds = [];
  for (const { lines = [], links = [], illustration = false } of pages) {
    const image = illustration ? add('<< /Type /XObject /Subtype /Image /Width 1 /Height 1 /ColorSpace /DeviceGray /BitsPerComponent 8 /Length 1 >>\nstream\nE\nendstream') : null;
    const commands = illustration ? ['q 540 0 0 720 30 30 cm /Scan Do Q'] : [];
    for (const { text, x = 50, y = 700, bold = false, size = 11 } of lines) {
      commands.push(`BT /${bold ? 'FB' : 'FR'} ${size} Tf 1 0 0 1 ${x} ${y} Tm (${escape(text)}) Tj ET`);
    }
    const stream = commands.join('\n');
    const content = add(`<< /Length ${bytes(stream)} >>\nstream\n${stream}\nendstream`);
    const refs = links.map(({ x, y, w, url }) => add(`<< /Type /Annot /Subtype /Link /Rect [${x} ${y - 2} ${x + w} ${y + 12}] /Border [0 0 0] /A << /S /URI /URI (${escape(url)}) >> >>`));
    pageIds.push(add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /FR 3 0 R /FB 4 0 R >>${image ? " /XObject << /Scan " + image + " 0 R >>" : ""} >> /Contents ${content} 0 R${refs.length ? ' /Annots [' + refs.map(id => id + ' 0 R').join(' ') + ']' : ''} >>`));
  }
  objects[0] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[1] = `<< /Type /Pages /Count ${pageIds.length} /Kids [${pageIds.map(id => id + ' 0 R').join(' ')}] >>`;
  let result = '%PDF-1.7\n%\xe2\xe3\xcf\xd3\n';
  const offsets = [0];
  for (const [i, value] of objects.entries()) {
    offsets.push(bytes(result));
    result += `${i + 1} 0 obj\n${value}\nendobj\n`;
  }
  const xref = bytes(result);
  result += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) result += `${String(offset).padStart(10, '0')} 00000 n \n`;
  result += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(result, 'latin1');
}
export const fresh = () => makePdf([{ lines: [
  at('Nora Vale', 50, 745, 'name'), at('Design engineer', 50, 716),
  at('Projects', 50, 678, 'bold'), at('Night Signal', 50, 651, 'bold'),
  at('An offline reading tool for commuters.', 50, 630),
  at('Demo', 50, 611),
  at('Skills', 50, 574, 'bold'), at('Svelte, CSS, SQLite', 50, 548),
], links: [{ x: 50, y: 611, w: 30, url: 'https://night-signal.example.org' }] }]);
export const skillsOnly = (pageCount = 1) => makePdf(Array.from({ length: pageCount }, (_, index) => index === 0 ? { lines: [
  at('Nora Vale', 50, 745, 'name'), at('Skills', 50, 697, 'bold'), at('Svelte, CSS, SQLite', 50, 667),
] } : { illustration: true }));
export const educationOnly = () => makePdf([{ lines: [
  at('Education', 50, 745, 'bold'), at('B.Tech in Computer Science', 50, 714, 'bold'),
  at('Bracken Institute | 2022 - 2026', 50, 691),
] }]);
export const identityOnly = () => makePdf([{ lines: [
  at('Nora Vale', 50, 745, 'name'), at('Design engineer', 50, 716), at('nora@example.org', 50, 695),
] }]);
export const twoPage = () => makePdf([{ lines: [
  at('Nora Vale', 50, 745, 'name'), at('Design engineer', 50, 716),
  at('Experience', 50, 681, 'bold'), at('Design intern | Aster Studio | Jan 2026 - Jun 2026', 50, 654, 'bold'),
  at('- Built an accessible component library', 50, 630),
  at('for the studio dashboard.', 58, 615), at('1', 303, 32),
] }, { lines: [
  at('Nora Vale', 50, 745, 'name'), at('Design engineer', 50, 716),
  at('- Documented the library for new contributors.', 50, 681),
  at('Skills', 50, 648, 'bold'), at('Svelte, CSS, SQLite', 50, 621), at('2', 303, 32),
] }]);
export const longProfile = () => makePdf([{ lines: [
  { ...at('Araminta Josephine Alexandria Magdalena-Winterbourne Park', 50, 745, 'name'), size: 18 },
  at('Projects', 50, 670, 'bold'), at('Trail Ledger', 50, 640, 'bold'),
  at('A public trail condition log that can be read without a connection.', 50, 615), at('Open the trail log', 50, 589),
  at('Skills', 50, 554, 'bold'), at('Knowledge management, Technical documentation, Python', 50, 529),
], links: [{ x: 50, y: 589, w: 92, url: 'https://trail-ledger.example.org/' + 'b'.repeat(130) }] }]);
export const markup = () => makePdf([{ lines: [
  at('Nora Vale', 50, 745, 'name'), at('About', 50, 690, 'bold'),
  at('I document the literal <mark>sample</mark> markup.', 50, 665),
  at('Projects', 50, 631, 'bold'), at('Markup Notes', 50, 604, 'bold'), at('Unsafe link example', 50, 583),
  at('Skills', 50, 548, 'bold'), at('CSS, HTML', 50, 524),
], links: [{ x: 50, y: 583, w: 110, url: 'ftp://example.org/file' }] }]);
