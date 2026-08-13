import { expect, test } from 'vitest';
import { spawnSync } from 'child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { instrumentCpp } from '../src/backends/cpp/instrument';

const hasGpp = spawnSync('which', ['g++']).status === 0;

test.skipIf(!hasGpp)('instrumented cpp compiles, runs, traces with depth + vars', async () => {
  const user = `#include <vector>
using namespace std;
int f(vector<int>& a){ int s=0; for(int i=0;i<(int)a.size();i++){ s+=a[i]; } return s; }
int main(){ vector<int> a{10,20,30}; f(a); return 0; }`;
  const prog = await instrumentCpp(user);
  const dir = mkdtempSync(join(tmpdir(), 'cxi-'));
  try {
    writeFileSync(join(dir, 'm.cpp'), prog);
    const c = spawnSync('g++', ['-O2','-std=c++17','-o', join(dir,'m'), join(dir,'m.cpp')], { encoding: 'utf8' });
    if (c.status !== 0) {
      writeFileSync(join(dir, 'err.txt'), c.stderr ?? '');
      console.error('g++ stderr:', c.stderr);
    }
    expect(c.status).toBe(0); // instrumented code must compile
    const r = spawnSync(join(dir, 'm'), [], { encoding: 'utf8' });
    expect(r.stdout).toContain('__CXT__');
    expect(r.stdout).toMatch(/"d":[12]/);     // inside f, depth >= 1
    expect(r.stdout).toContain('__CX__');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test.skipIf(!hasGpp)('nested loops: both outer (i) and inner (j) vars are captured in trace', async () => {
  // Doubly-nested loop: for i { for j { c+=i+j; } }
  // The shared forStack fix must capture BOTH i and j for the innermost statement.
  const user = `
int f(int n){
  int c=0;
  for(int i=0;i<n;i++){
    for(int j=0;j<n;j++){
      c+=i+j;
    }
  }
  return c;
}
int main(){ f(3); return 0; }`;
  const prog = await instrumentCpp(user);
  const dir = mkdtempSync(join(tmpdir(), 'cxi-nested-'));
  try {
    writeFileSync(join(dir, 'm.cpp'), prog);
    const c = spawnSync('g++', ['-O2','-std=c++17','-o', join(dir,'m'), join(dir,'m.cpp')], { encoding: 'utf8' });
    if (c.status !== 0) {
      console.error('g++ stderr (nested):', c.stderr);
    }
    expect(c.status).toBe(0);
    const r = spawnSync(join(dir, 'm'), [], { encoding: 'utf8' });
    // The innermost statement trace must include BOTH "i" and "j" captures
    expect(r.stdout).toMatch(/"i":/);   // outer loop var captured
    expect(r.stdout).toMatch(/"j":/);   // inner loop var captured
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
