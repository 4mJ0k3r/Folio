import {
  CapabilitiesSchema,
  ErrorResponseSchema,
  PortfolioResultSchema,
  type Capabilities,
  type ErrorResponse,
  type PortfolioResult,
} from '../shared/contracts.js';

export type NetworkPhase = 'sending' | 'waiting';
type OnProgress = (phase: NetworkPhase, percent?: number) => void;

export interface UploadFailure {
  code: ErrorResponse['error']['code'] | 'CONNECTION_LOST';
  message: string;
  retryable: boolean;
  retryUntil?: number;
}

export class PortfolioError extends Error {
  constructor(readonly issue: UploadFailure) {
    super(issue.message);
    this.name = 'PortfolioError';
  }
}

const generationError: UploadFailure = {
  code: 'GENERATION_FAILED',
  message: 'We couldn’t build your page. Try again.',
  retryable: true,
};

const connectionError: UploadFailure = {
  code: 'CONNECTION_LOST',
  message: 'Check your connection and retry.',
  retryable: true,
};

const abortError = () => new DOMException('Upload cancelled.', 'AbortError');

export async function fetchCapabilities(signal: AbortSignal): Promise<Capabilities | null> {
  try {
    const response = await fetch('/api/capabilities', {
      signal,
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return null;
    const result = CapabilitiesSchema.safeParse(await response.json());
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export async function fetchSample(signal: AbortSignal): Promise<File> {
  try {
    const response = await fetch('/examples/mira.pdf', { signal, headers: { Accept: 'application/pdf' } });
    if (!response.ok) throw new PortfolioError(generationError);
    return new File([await response.blob()], 'mira.pdf', { type: 'application/pdf' });
  } catch (cause) {
    if (signal.aborted) throw abortError();
    if (cause instanceof PortfolioError) throw cause;
    throw new PortfolioError(connectionError);
  }
}

/** Keep the transport cancellable while reporting only browser-measured upload progress. */
export function uploadPortfolio(
  file: File,
  ai: boolean,
  signal: AbortSignal,
  onProgress: OnProgress,
): Promise<PortfolioResult> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(abortError());
      return;
    }

    const xhr = new XMLHttpRequest();
    const abort = () => xhr.abort();
    const form = new FormData();
    form.append('resume', file);
    form.append('ai', ai ? 'true' : 'false');

    xhr.upload.addEventListener('progress', (event) => {
      onProgress('sending', event.lengthComputable ? Math.round((event.loaded / event.total) * 100) : undefined);
    });
    xhr.upload.addEventListener('load', () => onProgress('waiting'));
    xhr.addEventListener('abort', () => reject(abortError()));
    xhr.addEventListener('error', () => reject(new PortfolioError(connectionError)));
    xhr.addEventListener('timeout', () => {
      reject(new PortfolioError({
        code: 'PROCESSING_TIMEOUT',
        message: 'Processing took too long. Retry or use a smaller PDF.',
        retryable: true,
      }));
    });
    xhr.addEventListener('loadend', () => signal.removeEventListener('abort', abort));
    xhr.addEventListener('load', () => {
      if (xhr.status === 200) {
        const result = PortfolioResultSchema.safeParse(xhr.response);
        if (result.success && completeDocument(result.data.html)) {
          resolve(result.data);
        } else {
          reject(new PortfolioError(generationError));
        }
        return;
      }
      const failure = ErrorResponseSchema.safeParse(xhr.response);
      if (!failure.success) {
        reject(new PortfolioError(generationError));
        return;
      }
      const header = xhr.getResponseHeader('Retry-After')?.trim();
      const retryUntil = xhr.status === 429 && header && /^[0-9]{1,6}$/.test(header)
        ? Date.now() + Number(header) * 1000 : undefined;
      const { code, message, retryable } = failure.data.error;
      reject(new PortfolioError({ code, message, retryable, ...(retryUntil ? { retryUntil } : {}) }));
    });

    xhr.open('POST', '/api/portfolio');
    xhr.setRequestHeader('Accept', 'application/json');
    xhr.responseType = 'json';
    xhr.timeout = 30_000;
    signal.addEventListener('abort', abort, { once: true });
    try {
      xhr.send(form);
    } catch {
      signal.removeEventListener('abort', abort);
      reject(new PortfolioError(connectionError));
    }
  });
}

/** Validate the document envelope without parsing untrusted markup in the parent page. */
function completeDocument(html: string): boolean {
  return /^\s*<!doctype\s+html>\s*<html(?:\s[^>]*)?>\s*<head(?:\s[^>]*)?>[\s\S]*<\/head>\s*<body(?:\s[^>]*)?>[\s\S]*<\/body>\s*<\/html>\s*$/i.test(html)
    && !/<\s*script(?:\s|\/?>)/i.test(html);
}

export async function fetchRenderedPortfolio(
  profile: import('../shared/contracts.js').Profile,
  options: import('../shared/contracts.js').PortfolioOptions,
  signal: AbortSignal,
): Promise<string> {
  const response = await fetch('/api/render', {
    method: 'POST', signal, cache: 'no-store',
    headers: { 'Content-Type': 'application/json', Accept: 'text/plain' },
    body: JSON.stringify({ profile, options }),
  });
  if (!response.ok) throw new PortfolioError(generationError);
  const html = await response.text();
  if (!completeDocument(html)) throw new PortfolioError(generationError);
  return html;
}
