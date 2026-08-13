import type { BigO, StaticResult } from '../types';
import type { CstLang } from './parser';
import { parse } from './parser';
import type { CstNode, NodeTable } from './types';

export async function inferStatic(lang: CstLang, code: string, table: NodeTable): Promise<StaticResult> {
  let root: CstNode;
  try { root = (await parse(lang, code)).rootNode; }
  catch { return { guessTime: 'unknown', guessSpace: 'unknown', lowConfidence: true, annotations: [], recursive: false, maxLoopDepth: 0 }; }

  const loop = new Set(table.loop), func = new Set(table.func), call = new Set(table.call), compare = new Set(table.compare);
  const fnNames = new Set<string>();
  walk(root, (n) => { if (func.has(n.type)) { const nm = table.funcName(n); if (nm) fnNames.add(nm); } });

  let maxLoopDepth = 0, hasLog = false, recursive = false, nestedCompare = false;
  (function rec(n: CstNode, depth: number) {
    let d = depth;
    if (loop.has(n.type)) { d = depth + 1; maxLoopDepth = Math.max(maxLoopDepth, d); if (table.isHalvingUpdate(n)) hasLog = true; }
    if (call.has(n.type)) { const callee = calleeName(n); if (callee && fnNames.has(callee)) recursive = true; }
    if (d >= 2 && compare.has(n.type) && /===|==/.test(n.text)) nestedCompare = true;
    for (let i = 0; i < n.childCount; i++) rec(n.child(i)!, d);
  })(root, 0);

  let guessTime: BigO = 'O(1)';
  if (recursive) guessTime = 'unknown';
  else if (maxLoopDepth >= 3) guessTime = 'O(n^3)';
  else if (maxLoopDepth === 2) guessTime = 'O(n^2)';
  else if (maxLoopDepth === 1) guessTime = hasLog ? 'O(log n)' : 'O(n)';
  else if (hasLog) guessTime = 'O(log n)';

  const result: StaticResult = { guessTime, guessSpace: 'unknown', lowConfidence: recursive, annotations: [], recursive, maxLoopDepth };
  if (nestedCompare) result.suggestion = 'Nested loops doing element comparisons — a hash map can often drop this to O(n).';
  return result;
}

function walk(n: CstNode, fn: (n: CstNode) => void) { fn(n); for (let i = 0; i < n.childCount; i++) walk(n.child(i)!, fn); }

function calleeName(call: CstNode): string | null {
  const fn = call.childForFieldName('function') ?? call.child(0);
  if (!fn) return null;
  if (fn.type === 'identifier') return fn.text;
  const nm = fn.childForFieldName?.('field') ?? fn.childForFieldName?.('name');
  return nm?.text ?? null;
}
