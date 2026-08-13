import type { StaticResult } from '../types';
import type { NodeTable, CstNode } from '../cst/types';
import { inferStatic } from '../cst/infer';
import { annotateCst } from '../cst/annotate';
import type { ComplexityBackend } from './types';
import type { Telemetry } from '../types';
import { instrumentJavaAsync } from './java/instrument';
import { runCompiledTrace } from '../dynamic/executor';

export const JAVA_TABLE: NodeTable = {
  loop: ['for_statement', 'while_statement', 'do_statement', 'enhanced_for_statement'],
  func: ['method_declaration'],
  call: ['method_invocation'],
  ifStmt: ['if_statement'],
  compare: ['binary_expression'],
  isHalvingUpdate(n: CstNode): boolean { return /(\*=|\/=)\s*\d|=\s*\w+\s*[*/]\s*\d/.test(n.text); },
  funcName(n: CstNode): string | null { return n.childForFieldName('name')?.text ?? null; },
};

export async function analyzeStaticJava(code: string): Promise<StaticResult> {
  return inferStatic('java', code, JAVA_TABLE);
}

export const javaBackend: ComplexityBackend = {
  lang: 'java',
  supportsDynamic: true,
  analyzeStatic: (code) => inferStatic('java', code, JAVA_TABLE),
  annotate: (code, base) => annotateCst('java', code, base, JAVA_TABLE),
  instrument: instrumentJavaAsync,
  run: (instrumented: string, stdin: string, userLines: number): Promise<Telemetry> =>
    runCompiledTrace('java', instrumented, stdin, userLines),
};
