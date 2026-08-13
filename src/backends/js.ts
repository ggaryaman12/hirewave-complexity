import { spawnSync } from 'child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import type { NodeTable, CstNode } from '../cst/types';
import { inferStatic } from '../cst/infer';
import { annotateCst } from '../cst/annotate';
import type { ComplexityBackend } from './types';
import type { Telemetry } from '../types';
import { parseTrace, DEFAULT_LIMITS } from '../dynamic/trace';
import { instrumentJsAsync } from './js/instrument';

export const JS_TABLE: NodeTable = {
  loop: ['for_statement', 'while_statement', 'do_statement', 'for_in_statement', 'for_of_statement'],
  func: ['function_declaration', 'function_expression', 'arrow_function', 'method_definition'],
  call: ['call_expression'],
  ifStmt: ['if_statement'],
  compare: ['binary_expression'],
  isHalvingUpdate(n: CstNode): boolean { return /(\*=|\/=)\s*\d|=\s*\w+\s*[*/]\s*\d/.test(n.text); },
  funcName(n: CstNode): string | null { return n.childForFieldName('name')?.text ?? null; },
};

function emptyTelemetry(): Telemetry {
  return { ops: 0, hits: {}, steps: [], truncated: false, ok: false };
}

async function runJs(instrumented: string, stdin: string, userLines: number): Promise<Telemetry> {
  const dir = mkdtempSync(join(tmpdir(), 'cx-jsv2-'));
  try {
    const file = join(dir, 'main.js');
    writeFileSync(file, instrumented, 'utf8');
    const res = spawnSync('node', [file], {
      input: stdin,
      cwd: dir,
      timeout: Math.max(500, DEFAULT_LIMITS.wallMs),
      maxBuffer: 32 * 1024 * 1024,
      encoding: 'utf8',
    });
    return parseTrace(res.stdout || '', userLines);
  } catch {
    return emptyTelemetry();
  } finally {
    try { rmSync(dir, { recursive: true, force: true }); } catch { /* best effort */ }
  }
}

export const jsBackend: ComplexityBackend = {
  lang: 'javascript',
  supportsDynamic: true,
  analyzeStatic: (code) => inferStatic('javascript', code, JS_TABLE),
  annotate: (code, base) => annotateCst('javascript', code, base, JS_TABLE),
  instrument: instrumentJsAsync,
  run: runJs,
};
