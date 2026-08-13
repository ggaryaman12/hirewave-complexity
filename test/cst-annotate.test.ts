import { expect, test } from 'vitest';
import { inferStatic } from '../src/cst/infer';
import { annotateCst } from '../src/cst/annotate';

// Inline table — self-contained, no import from JS_TABLE (Task 4).
// NodeTable requires: loop, func, call, ifStmt, compare, isHalvingUpdate, funcName.
const JS_TABLE = {
  loop: ['for_statement', 'while_statement', 'do_statement', 'for_in_statement', 'for_of_statement'],
  func: ['function_declaration', 'function_expression', 'arrow_function', 'method_definition'],
  call: ['call_expression'],
  ifStmt: ['if_statement'],
  compare: ['binary_expression'],
  isHalvingUpdate(n: any): boolean {
    const txt = n?.text ?? '';
    return /\*=\s*\d|\/=\s*\d|=\s*\w+\s*[*/]\s*\d/.test(txt);
  },
  funcName(n: any): string | null {
    const id = n?.childForFieldName?.('name');
    return id?.text ?? null;
  },
};

test('inner loop line marked n^2 + inLoop (js)', async () => {
  const code =
    'function f(a){\n' +
    '  let c=0;\n' +
    '  for(let i=0;i<a.length;i++){\n' +
    '    for(let j=0;j<a.length;j++){\n' +
    '      c++;\n' +
    '    }\n' +
    '  }\n' +
    '  return c;\n' +
    '}';
  const base = await inferStatic('javascript', code, JS_TABLE);
  const { annotations } = await annotateCst('javascript', code, base, JS_TABLE);
  // Line 5 is "      c++;" — inside doubly-nested loop
  const inner = annotations.find((a) => a.line === 5)!;
  expect(inner.inLoop).toBe(true);
  expect(inner.timeFactor).toBe('O(n^2)');
});
