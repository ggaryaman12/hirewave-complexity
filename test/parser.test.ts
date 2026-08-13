import { expect, test } from 'vitest';
import { parse } from '../src/cst/parser';

test('parses cpp and finds a for loop + function', async () => {
  const tree = await parse('cpp', 'int f(int n){int s=0;for(int i=0;i<n;i++){s+=i;}return s;}');
  const types = new Set<string>();
  (function walk(n: any){ types.add(n.type); for (let i=0;i<n.childCount;i++) walk(n.child(i)); })(tree.rootNode);
  expect(types.has('for_statement')).toBe(true);
  expect(types.has('function_definition')).toBe(true);
});

test('parses java and finds a method + if', async () => {
  const tree = await parse('java', 'class S{int f(int n){if(n<2)return n;return f(n-1);}}');
  const types = new Set<string>();
  (function walk(n: any){ types.add(n.type); for (let i=0;i<n.childCount;i++) walk(n.child(i)); })(tree.rootNode);
  expect(types.has('method_declaration')).toBe(true);
  expect(types.has('if_statement')).toBe(true);
});
