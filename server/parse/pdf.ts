import { Worker } from 'node:worker_threads';
import { MAX_CHARS, MAX_PAGES } from '../../shared/contracts.js';
import { ServiceError } from '../service-error.js';
import type { ErrorCode } from '../../shared/contracts.js';
import type { PdfContent } from './types.js';

export type ReadPdf = (bytes: Uint8Array, deadline: number, signal: AbortSignal) => Promise<PdfContent>;
type WorkerReply = { ok: true; content: PdfContent } | { ok: false; code: ErrorCode };

export const readPdf: ReadPdf = (bytes, deadline, signal) => new Promise((resolve,reject) => {
  if (signal.aborted || deadline <= Date.now()) return reject(new ServiceError('PROCESSING_TIMEOUT'));
  const data = Uint8Array.from(bytes);
  const worker = new Worker(new URL('./pdf-worker.mjs', import.meta.url), {
    workerData:{data,maxPages:MAX_PAGES,maxChars:MAX_CHARS},
    transferList:[data.buffer],
    resourceLimits:{maxOldGenerationSizeMb:144,maxYoungGenerationSizeMb:24,stackSizeMb:4},
    // Prevent inheriting a test filter or a debug port from the server.
    execArgv:[],
  });
  let finished = false;
  const finish = (error?: ServiceError, content?: PdfContent) => {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    signal.removeEventListener('abort', abort);
    void worker.terminate().catch(() => {});
    if (error) reject(error);
    else if (content) resolve(content);
    else reject(new ServiceError('PDF_CORRUPT'));
  };
  const abort = () => finish(new ServiceError('PROCESSING_TIMEOUT'));
  const timer = setTimeout(abort, Math.max(1, deadline - Date.now()));
  timer.unref();
  signal.addEventListener('abort', abort, {once:true});
  worker.once('message', (message: WorkerReply) => {
    if (message.ok) finish(undefined,message.content);
    else finish(new ServiceError(message.code));
  });
  worker.once('error', () => finish(new ServiceError('PDF_CORRUPT')));
  worker.once('exit', () => finish(new ServiceError('PDF_CORRUPT')));
});
