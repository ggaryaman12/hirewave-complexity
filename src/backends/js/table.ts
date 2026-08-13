import type { NodeTable, CstNode } from '../../cst/types';

export const JS_TABLE: NodeTable = {
  loop: ['for_statement', 'while_statement', 'do_statement', 'for_in_statement', 'for_of_statement'],
  func: ['function_declaration', 'function_expression', 'arrow_function', 'method_definition'],
  call: ['call_expression'],
  ifStmt: ['if_statement'],
  compare: ['binary_expression'],
  isHalvingUpdate(n: CstNode): boolean { return /(\*=|\/=)\s*\d|=\s*\w+\s*[*/]\s*\d/.test(n.text); },
  funcName(n: CstNode): string | null { return n.childForFieldName('name')?.text ?? null; },
};
