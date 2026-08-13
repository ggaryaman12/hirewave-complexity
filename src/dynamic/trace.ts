import type { SimStep, Telemetry } from '../types';

export const MAX_STEPS = 5000;
export const OP_CEILING = 5_000_000;
export const MAX_VARS = 12;

export interface RunLimits {
  wallMs: number;
  opCeiling: number;
  maxSteps: number;
}

export const DEFAULT_LIMITS: RunLimits = {
  wallMs: 4000,
  opCeiling: OP_CEILING,
  maxSteps: MAX_STEPS,
};

export function parseTrace(stdout: string, userLines: number): Telemetry {
  const lines = stdout.split('\n');
  const steps: SimStep[] = [];
  let summary: { ops: number; hits: Record<number, number>; truncated: boolean } | null = null;
  let idx = 0;

  for (const ln of lines) {
    if (ln.startsWith('__CXT__')) {
      try {
        const o = JSON.parse(ln.slice(7));
        if (typeof o.l === 'number' && o.l <= userLines) {
          steps.push({
            idx: idx++,
            lineNumber: o.l,
            recursionDepth: Math.max(0, (o.d ?? 1) - 1),
            callStack: typeof o.fn === 'string' ? [o.fn] : [],
            variables: o.v && typeof o.v === 'object' ? o.v : {},
            note: o.ev && o.ev !== 'step' ? o.ev : undefined,
          });
        }
      } catch { /* skip malformed */ }
    } else if (ln.startsWith('__CX__')) {
      try { summary = JSON.parse(ln.slice(6)); } catch { /* ignore */ }
    }
  }

  if (!summary) return { ops: 0, hits: {}, steps: [], truncated: false, ok: false };
  return {
    ops: summary.ops ?? steps.length,
    hits: summary.hits ?? {},
    steps,
    truncated: !!summary.truncated,
    ok: true,
  };
}
