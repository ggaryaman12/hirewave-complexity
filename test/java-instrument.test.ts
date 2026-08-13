import { expect, test } from 'vitest';
import { spawnSync } from 'child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { instrumentJavaAsync } from '../src/backends/java/instrument';

const hasJavac = spawnSync('which', ['javac']).status === 0 && spawnSync('which', ['java']).status === 0;

test.skipIf(!hasJavac)('instrumented java compiles, runs, traces', async () => {
  const user = `public class Main {
  static int f(int[] a){ int s=0; for(int i=0;i<a.length;i++){ s+=a[i]; } return s; }
  public static void main(String[] x){ f(new int[]{10,20,30}); }
}`;
  const prog = await instrumentJavaAsync(user);
  const dir = mkdtempSync(join(tmpdir(), 'cxj-'));
  try {
    writeFileSync(join(dir, 'Main.java'), prog);
    const c = spawnSync('javac', ['-d', dir, join(dir, 'Main.java')], { encoding: 'utf8' });
    expect(c.status).toBe(0);
    const r = spawnSync('java', ['-cp', dir, 'Main'], { encoding: 'utf8' });
    expect(r.stdout).toContain('__CXT__');
    expect(r.stdout).toContain('__CX__');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
