import { expect, test } from 'vitest';
import { analyzeStaticCpp } from '../src/backends/cpp';

test('nested cpp loop -> O(n^2)', async () => {
  const r = await analyzeStaticCpp('int f(vector<int>& a){int c=0;for(int i=0;i<a.size();i++){for(int j=0;j<a.size();j++){c++;}}return c;}');
  expect(r.maxLoopDepth).toBe(2);
  expect(r.guessTime).toBe('O(n^2)');
});
test('cpp recursion flagged', async () => {
  const r = await analyzeStaticCpp('int fib(int n){if(n<2)return n;return fib(n-1)+fib(n-2);}');
  expect(r.recursive).toBe(true);
});
test('cpp halving loop -> O(log n)', async () => {
  const r = await analyzeStaticCpp('int f(int n){int k=0;for(int i=1;i<n;i*=2){k++;}return k;}');
  expect(r.guessTime).toBe('O(log n)');
});
