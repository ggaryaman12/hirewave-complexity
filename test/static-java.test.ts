import { expect, test } from 'vitest';
import { analyzeStaticJava } from '../src/backends/java';

test('nested java loop -> O(n^2)', async () => {
  const r = await analyzeStaticJava('class S{int f(int[] a){int c=0;for(int i=0;i<a.length;i++){for(int j=0;j<a.length;j++){c++;}}return c;}}');
  expect(r.maxLoopDepth).toBe(2);
  expect(r.guessTime).toBe('O(n^2)');
});
test('java recursion flagged', async () => {
  const r = await analyzeStaticJava('class S{int fib(int n){if(n<2)return n;return fib(n-1)+fib(n-2);}}');
  expect(r.recursive).toBe(true);
});
