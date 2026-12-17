// Dedicated isolate: never send a URL or write uploaded bytes to disk.
import { parentPort, workerData } from 'node:worker_threads';
import { dirname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDocument, Util } from 'pdfjs-dist/legacy/build/pdf.mjs';

const pdfRoot = dirname(fileURLToPath(import.meta.resolve('pdfjs-dist/package.json')));
async function read() {
  if (!workerData || !(workerData.data instanceof Uint8Array)) throw new Error('Invalid data');
  const { data, maxPages, maxChars } = workerData;
  // Redirect PDF.js console diagnostics, which can contain source text.
  console.warn = () => {};
  console.log = () => {};
  const task = getDocument({
    data, verbosity: 0, isEvalSupported: false, disableFontFace: true,
    enableXfa: false, isImageDecoderSupported: false, useWasm: false,
    useWorkerFetch: false, stopAtErrors: true,
    standardFontDataUrl: join(pdfRoot, 'standard_fonts') + sep,
    cMapUrl: join(pdfRoot, 'cmaps') + sep, cMapPacked: true,
    maxImageSize: 1,
  });
  try {
    const document = await task.promise;
    if (document.numPages > maxPages) return {ok: false, code: 'DOCUMENT_LIMIT'};
    const pages = [];
    let chars = 0;
    let hasText = false;
    let partial = false;
    for (let i = 1; i <= document.numPages; i++) {
      try {
        const page = await document.getPage(i);
        const v = page.getViewport({scale: 1});
        const words = [];
        const {items, styles} = await page.getTextContent();
        for (const item of items) {
          if (!('str' in item) || !/\S/u.test(item.str)) continue;
          chars += item.str.length;
          if (chars > maxChars || words.length >= 20_000) return {ok: false, code: 'DOCUMENT_LIMIT'};
          const text = item.str.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/gu, '');
          const m = Util.transform(v.transform, item.transform);
          const height = Math.max(1, Math.hypot(m[2], m[3]) || item.height);
          const font = styles[item.fontName]?.fontFamily ?? '';
          words.push({text, x:m[4], y:m[5], height, width:Math.max(1, item.width),
            bold:/bold|black|semibold|demi/iu.test(font)});
        }
        let links = [];
        try {
          links = (await page.getAnnotations({intent:'display'})).slice(0, 1000).flatMap(a => {
            if (a.subtype !== 'Link' || !Array.isArray(a.rect) || !/^https?:\/\//iu.test(a.url ?? '')) return [];
            const [x1,y1] = v.convertToViewportPoint(a.rect[0],a.rect[1]);
            const [x2,y2] = v.convertToViewportPoint(a.rect[2],a.rect[3]);
            const url = /^https?:\/\//iu.test(a.unsafeUrl ?? '') ? a.unsafeUrl : a.url;
            return [{url,left:Math.min(x1,x2),right:Math.max(x1,x2),top:Math.min(y1,y2),bottom:Math.max(y1,y2)}];
          });
        } catch { partial = true; }
        if (words.length) hasText = true;
        else partial = true;
        pages.push({width:v.width,height:v.height,words,links});
      } catch { partial = true; }
    }
    if (!hasText) return {ok:false,code:pages.length ? 'NO_TEXT' : 'PDF_CORRUPT'};
    return {ok:true,content:{pages,partial}};
  } catch (e) {
    return {ok:false,code:(e?.name === 'PasswordException' || e?.code === 1 || e?.code === 2) ? 'PDF_LOCKED' : 'PDF_CORRUPT'};
  } finally { await task.destroy().catch(() => {}); }
}
read().then(
  value => parentPort?.postMessage(value),
  () => parentPort?.postMessage({ok:false,code:'PDF_CORRUPT'}),
);
