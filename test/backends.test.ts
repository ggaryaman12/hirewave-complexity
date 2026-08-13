import { expect, test } from 'vitest';
import { getBackend } from '../src/backends';

test('registry returns a backend per language and null otherwise', () => {
  expect(getBackend('javascript')?.lang).toBe('javascript');
  expect(getBackend('cpp')?.lang).toBe('cpp');
  expect(getBackend('java')?.lang).toBe('java');
  expect(getBackend('python')).toBeNull();
});

test('cpp backend produces static annotations', async () => {
  const b = getBackend('cpp')!;
  const base = await b.analyzeStatic('int f(int n){int s=0;for(int i=0;i<n;i++){s+=i;}return s;}');
  expect(base.guessTime).toBe('O(n)');
  const { annotations } = await b.annotate('int f(int n){int s=0;for(int i=0;i<n;i++){s+=i;}return s;}', base);
  expect(annotations.length).toBeGreaterThan(0);
});
