import type { Profile, Warning } from '../../shared/contracts.js';
import type { GroupKind, SourceBlock, SourceLine } from '../parse/types.js';
import { buildGroupingInput, verifyGroups } from './evidence.js';
import { mergeRecoveredGroup } from './merge.js';
import { askProvider, MAX_AI_TIMEOUT_MS, type AIConfig, type ProviderResult } from './provider.js';
export { AI_PROMPT_REVISION, getAIConfig, type AIConfig } from './provider.js';

type Rebuild = (kind: GroupKind, lines: SourceLine[], block: SourceBlock) => Partial<Profile> | null;
type AIResult = { profile: Profile; mode: 'standard' | 'assisted' | 'fallback'; warnings: Warning[] };
type AIFailure = Extract<Warning, 'AI_UNAVAILABLE' | 'AI_TIMEOUT' | 'AI_REJECTED' | 'AI_SKIPPED_LIMIT'>;

interface AssistOptions {
  baseline: Profile;
  blocks: SourceBlock[];
  /** Call this only on explicit per-upload opt-in and when a provider is configured. */
  config: AIConfig;
  /** Absolute timestamp for the provider boundary, already reserving render time. */
  deadline?: number;
  signal?: AbortSignal;
  rebuild: Rebuild;
  /** Unit-test seam; the HTTP route always uses the built-in fetch. */
  fetcher?: typeof fetch;
}

export async function assistProfile({
  baseline, blocks, config, deadline, signal, rebuild, fetcher = fetch,
}: AssistOptions): Promise<AIResult> {
  const unchanged: AIResult = { profile: baseline, mode: 'standard', warnings: [] };
  const fallback = (warning: AIFailure): AIResult => ({ ...unchanged, mode: 'fallback', warnings: [warning] });
  const input = buildGroupingInput(blocks);
  if (input === 'limit') return fallback('AI_SKIPPED_LIMIT');
  if (!input.originals.length) return unchanged;

  const remaining = deadline === undefined ? MAX_AI_TIMEOUT_MS : deadline - Date.now();
  const duration = Math.min(remaining, MAX_AI_TIMEOUT_MS, config.timeoutMs);
  if (duration <= 0 || signal?.aborted) return fallback('AI_TIMEOUT');

  const controller = new AbortController();
  const abortWithParent = () => controller.abort();
  signal?.addEventListener('abort', abortWithParent, { once: true });
  if (signal?.aborted) controller.abort();
  let onAborted: () => void = () => {};
  const cancelled = new Promise<'AI_TIMEOUT'>((resolve) => {
    onAborted = () => resolve('AI_TIMEOUT');
    if (controller.signal.aborted) onAborted();
    else controller.signal.addEventListener('abort', onAborted, { once: true });
  });
  const timer = setTimeout(() => controller.abort(), duration);

  let result: ProviderResult | 'AI_TIMEOUT';
  try {
    result = controller.signal.aborted
      ? 'AI_TIMEOUT'
      : await Promise.race([cancelled, askProvider(config, input.wire, controller.signal, fetcher)]);
    if (controller.signal.aborted) return fallback('AI_TIMEOUT');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abortWithParent);
    controller.signal.removeEventListener('abort', onAborted);
  }

  if (result === 'AI_TIMEOUT') return fallback(result);
  if (result.status !== 'ok') return fallback(result.status);

  const groups = verifyGroups(result.value, input.originals);
  if (groups === null) return fallback('AI_REJECTED');
  if (groups.length === 0) return unchanged;

  let profile = baseline;
  let rejected = false;
  for (const group of groups) {
    try {
      const candidate = rebuild(group.kind, group.lines, group.block);
      const merged = mergeRecoveredGroup(profile, group, candidate);
      if (merged) profile = merged;
      else rejected = true;
    } catch {
      rejected = true;
    }
  }
  return profile !== baseline
    ? { profile, mode: 'assisted', warnings: rejected ? ['AI_REJECTED'] : [] }
    : fallback('AI_REJECTED');
}
