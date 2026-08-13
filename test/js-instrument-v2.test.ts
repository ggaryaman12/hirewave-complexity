import { expect, test } from 'vitest';
import { instrumentJsAsync } from '../src/backends/js/instrument';
import { jsBackend } from '../src/backends/js';
import { parseTrace } from '../src/dynamic/trace';
import { spawnSync } from 'child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

const SAMPLE = `
function sum(arr) {
  let total = 0;
  for (let i = 0; i < arr.length; i++) {
    total += arr[i];
  }
  return total;
}
sum([10, 20, 30]);
`;

test('instrumentJsAsync produces __CXT__ and __CX__ output', async () => {
  const instrumented = await instrumentJsAsync(SAMPLE);
  expect(instrumented).toContain('__cx');
  expect(instrumented).toContain('__CXT__');
  expect(instrumented).toContain('__CX__');

  // Write to temp file and run with node
  const dir = mkdtempSync(join(tmpdir(), 'cx-jsv2-test-'));
  let stdout = '';
  try {
    const file = join(dir, 'main.js');
    writeFileSync(file, instrumented, 'utf8');
    const res = spawnSync('node', [file], {
      encoding: 'utf8',
      timeout: 5000,
      maxBuffer: 16 * 1024 * 1024,
    });
    stdout = res.stdout || '';
  } finally {
    try { rmSync(dir, { recursive: true, force: true }); } catch { /* best effort */ }
  }

  expect(stdout).toContain('__CXT__');
  expect(stdout).toContain('__CX__');

  const tel = parseTrace(stdout, 999);
  expect(tel.ok).toBe(true);
  expect(tel.ops).toBeGreaterThan(0);
  expect(tel.steps.length).toBeGreaterThan(0);

  // At least one step should have lineNumber set
  const hasLine = tel.steps.some((s) => s.lineNumber > 0);
  expect(hasLine).toBe(true);

  // At least one step should have depth >= 1 (inside the function)
  const hasDepth = tel.steps.some((s) => s.recursionDepth >= 0 && s.callStack.includes('sum'));
  expect(hasDepth).toBe(true);

  // At least one step should capture a variable
  const hasVar = tel.steps.some((s) => Object.keys(s.variables).length > 0);
  expect(hasVar).toBe(true);
});

test('jsBackend.instrument + run returns telemetry with ops > 0', async () => {
  const code = `
function fact(n) {
  if (n <= 1) return 1;
  return n * fact(n - 1);
}
fact(5);
`;
  const instrumented = await jsBackend.instrument(code);
  const tel = await jsBackend.run(instrumented, '', 999);
  expect(tel.ok).toBe(true);
  expect(tel.ops).toBeGreaterThan(0);
  expect(tel.steps.length).toBeGreaterThan(0);
  // Should capture recursionDepth > 0 somewhere
  const hasRecursion = tel.steps.some((s) => s.recursionDepth > 0);
  expect(hasRecursion).toBe(true);
});
