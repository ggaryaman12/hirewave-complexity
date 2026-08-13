import { expect, test } from 'vitest';
import { inferStatic } from '../src/cst/infer';

// Inline table — Task 4 will create lib/complexity/backends/js.ts with JS_TABLE;
// this test defines it locally so it is self-contained.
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
    const id = n?.childForFieldName?.('name'); return id?.text ?? null;
  },
};

test('nested loop -> O(n^2) depth 2 (js table)', async () => {
  const r = await inferStatic('javascript',
    'function f(a){let c=0;for(let i=0;i<a.length;i++){for(let j=0;j<a.length;j++){c++;}}return c;}', JS_TABLE);
  expect(r.maxLoopDepth).toBe(2);
  expect(r.guessTime).toBe('O(n^2)');
});

test('recursion flagged (js table)', async () => {
  const r = await inferStatic('javascript', 'function fib(n){if(n<2)return n;return fib(n-1)+fib(n-2);}', JS_TABLE);
  expect(r.recursive).toBe(true);
  expect(r.guessTime).toBe('unknown');
});

test('halving loop -> O(log n) (js table)', async () => {
  const r = await inferStatic('javascript', 'function f(n){let k=0;for(let i=1;i<n;i*=2){k++;}return k;}', JS_TABLE);
  expect(r.guessTime).toBe('O(log n)');
});
