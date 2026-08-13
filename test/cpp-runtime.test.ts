import { expect, test } from 'vitest';
import { spawnSync } from 'child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { CPP_TRACE_HEADER } from '../src/backends/cpp/runtime';

const hasGpp = spawnSync('which', ['g++']).status === 0;

test.skipIf(!hasGpp)('cpp runtime compiles and emits trace', () => {
  const prog = CPP_TRACE_HEADER + `
int main(){ __CxFrame __f("main"); std::vector<int> a{1,2,3};
  __cxt(2, std::string("{\\"a\\":\\"")+__cx_str(a)+"\\"}");
  __cx_summary(); return 0; }`;
  const dir = mkdtempSync(join(tmpdir(), 'cxh-'));
  try {
    writeFileSync(join(dir, 'm.cpp'), prog);
    const c = spawnSync('g++', ['-O2', '-std=c++17', '-o', join(dir, 'm'), join(dir, 'm.cpp')], { encoding: 'utf8' });
    expect(c.status).toBe(0);
    const r = spawnSync(join(dir, 'm'), [], { encoding: 'utf8' });
    expect(r.stdout).toContain('__CXT__');
    expect(r.stdout).toContain('[1,2,3]');
    expect(r.stdout).toContain('__CX__');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
