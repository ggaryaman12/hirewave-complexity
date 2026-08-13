/**
 * Public API for @hirewave/complexity.
 *
 * The package answers one question: what is the ACTUAL time and space
 * complexity of this code? Not what the author claimed, and not what a
 * pattern-matcher guessed from the syntax — what an instrumented run measured,
 * reconciled against a static reading of the same source.
 */

// ── High level ───────────────────────────────────────────────────────────────
/** Full pipeline: instrument, run across growing inputs, fit, reconcile. */
export { analyzeComplexity } from './analyze';

// ── Stages, usable on their own ──────────────────────────────────────────────
/** Fit an operation-count curve to a complexity class. */
export { fitCurve } from './fit';
/** Combine a static reading with the empirical fit into one verdict. */
export { reconcile } from './reconcile';
/** Static pass over JavaScript source. */
export { analyzeStaticJs } from './static/parse-js';
/** Per-line annotations plus a space-complexity guess. */
export { annotateLines } from './static/annotate';
/** Rewrite JS to emit an operation-count trace. */
export { instrumentJs } from './dynamic/instrument-js';
/** Execute instrumented JS and collect telemetry. */
export { runInstrumented } from './dynamic/run';

// ── Compiled-language executor ───────────────────────────────────────────────
/**
 * C++ and Java need a compile-and-run step. Running untrusted code is a policy
 * decision, so the package takes an executor rather than shipping one.
 */
export { setCompiledExecutor, getCompiledExecutor } from './dynamic/executor';
export type { CompiledExecutor, CompiledRunRequest, CompiledRunResult } from './dynamic/executor';

// ── Language support ─────────────────────────────────────────────────────────
export { getBackend } from './backends';
export { isSupportedLanguage, SUPPORTED_LANGUAGES } from './languages';

// ── Types ────────────────────────────────────────────────────────────────────
export type {
  BigO,
  ComplexitySummary,
  EmpiricalFit,
  LineAnnotation,
  SimStep,
  StaticResult,
  Telemetry,
} from './types';
export type { ComplexityBackend } from './backends';
