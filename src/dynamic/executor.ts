import { parseTrace, DEFAULT_LIMITS, type RunLimits } from './trace';
import type { Telemetry } from '../types';

/**
 * Compiling and running untrusted C++/Java is a policy decision, not a library
 * decision: a laptop wants a local toolchain, CI wants a container, and a
 * hosted product wants a sandbox with real isolation. So the package does not
 * ship an executor — it takes one.
 *
 * JavaScript needs no executor: it runs through `runInstrumented`, which spawns
 * node directly.
 */
export type CompiledRunRequest = {
  language: 'cpp' | 'java';
  /** Already-instrumented source. Emits the trace this package parses. */
  source: string;
  stdin: string;
  timeLimitMs: number;
  memoryLimitMb: number;
};

export type CompiledRunResult = {
  status: 'ok' | 'compile_error' | 'runtime_error' | 'tle' | 'mle' | 'error';
  stdout: string;
  stderr?: string;
};

export interface CompiledExecutor {
  run(request: CompiledRunRequest): Promise<CompiledRunResult>;
}

const EMPTY: Telemetry = { ops: 0, hits: {}, steps: [], truncated: false, ok: false };

let executor: CompiledExecutor | null = null;

/**
 * Register the executor used for compiled languages. Call once at startup.
 * Without it, C++ and Java analysis returns `ok: false` rather than throwing —
 * a missing toolchain is a degraded result, not a crash.
 */
export function setCompiledExecutor(next: CompiledExecutor | null): void {
  executor = next;
}

export function getCompiledExecutor(): CompiledExecutor | null {
  return executor;
}

export async function runCompiledTrace(
  lang: 'cpp' | 'java',
  instrumented: string,
  stdin: string,
  userLines: number,
  limits: RunLimits = DEFAULT_LIMITS,
): Promise<Telemetry> {
  if (!executor) return EMPTY;

  let res: CompiledRunResult;
  try {
    res = await executor.run({
      language: lang,
      source: instrumented,
      stdin,
      timeLimitMs: limits.wallMs,
      memoryLimitMb: 256,
    });
  } catch {
    return EMPTY;
  }

  if (res.status === 'compile_error') return EMPTY;

  // tle / runtime_error can still carry partial stdout containing a summary
  // line; parseTrace returns ok:false when no summary is present.
  return parseTrace(res.stdout || '', userLines);
}
