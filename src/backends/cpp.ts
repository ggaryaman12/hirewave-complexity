import type { StaticResult } from '../types';
import type { NodeTable, CstNode } from '../cst/types';
import { inferStatic } from '../cst/infer';
import { annotateCst } from '../cst/annotate';
import type { ComplexityBackend } from './types';
import type { Telemetry } from '../types';
import { instrumentCppAsync } from './cpp/instrument';
import { runCompiledTrace } from '../dynamic/executor';

export const CPP_TABLE: NodeTable = {
  loop: ['for_statement', 'while_statement', 'do_statement', 'for_range_loop'],
  func: ['function_definition'],
  call: ['call_expression'],
  ifStmt: ['if_statement'],
  compare: ['binary_expression'],
  isHalvingUpdate(n: CstNode): boolean { return /(\*=|\/=)\s*\d|=\s*\w+\s*[*/]\s*\d/.test(n.text); },
  funcName(n: CstNode): string | null {
    // function_definition -> declarator (function_declarator) -> declarator (identifier)
    const decl = n.childForFieldName('declarator');
    const id = decl?.childForFieldName?.('declarator') ?? decl;
    if (!id) return null;
    if (id.type === 'identifier') return id.text;
    // fallback: extract identifier from text
    const m = id.text.match(/([A-Za-z_]\w*)\s*\(/);
    return m ? m[1] : null;
  },
};

export async function analyzeStaticCpp(code: string): Promise<StaticResult> {
  return inferStatic('cpp', code, CPP_TABLE);
}

export const cppBackend: ComplexityBackend = {
  lang: 'cpp',
  supportsDynamic: true,
  analyzeStatic: (code) => inferStatic('cpp', code, CPP_TABLE),
  annotate: (code, base) => annotateCst('cpp', code, base, CPP_TABLE),
  instrument: instrumentCppAsync,
  run: (instrumented: string, stdin: string, userLines: number): Promise<Telemetry> =>
    runCompiledTrace('cpp', instrumented, stdin, userLines),
};
