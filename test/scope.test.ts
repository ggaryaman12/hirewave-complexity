import { expect, test } from 'vitest';
import { parse } from '../src/cst/parser';
import { collectScopeVars } from '../src/cst/scope';
import { CPP_TABLE } from '../src/backends/cpp';

test('collects cpp params + locals', async () => {
  const root = (await parse('cpp', 'int f(vector<int>& a){int s=0;for(int i=0;i<a.size();i++){s+=a[i];}return s;}')).rootNode;
  // find the function_definition body
  let body: any = null;
  (function w(n: any){ if (n.type==='compound_statement' && !body) body=n; for(let i=0;i<n.childCount;i++) w(n.child(i)); })(root);
  const vars = collectScopeVars(body, CPP_TABLE);
  expect(vars).toContain('s');
  expect(vars).toContain('i');
});
