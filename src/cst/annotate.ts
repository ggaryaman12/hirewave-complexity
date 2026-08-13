import type { BigO, LineAnnotation, StaticResult } from '../types';
import type { CstLang } from './parser';
import { parse } from './parser';
import type { CstNode, NodeTable } from './types';

const TIME_BY_DEPTH: BigO[] = ['O(1)', 'O(n)', 'O(n^2)', 'O(n^3)'];

export async function annotateCst(
  lang: CstLang,
  code: string,
  base: StaticResult,
  table: NodeTable,
): Promise<{ annotations: LineAnnotation[]; guessSpace: BigO }> {
  let root: CstNode;
  try {
    root = (await parse(lang, code)).rootNode;
  } catch {
    return { annotations: [], guessSpace: 'unknown' };
  }

  const loop = new Set(table.loop);
  const byLine = new Map<number, { depth: number; alloc: boolean }>();
  let growthAlloc = false;

  (function rec(n: CstNode, depth: number) {
    let d = depth;
    if (loop.has(n.type)) d = depth + 1;
    const line = n.startPosition.row + 1; // 1-based
    const alloc =
      n.type.includes('array') ||
      n.type.includes('initializer_list') ||
      n.type === 'object' ||
      n.type === 'new_expression' ||
      n.type === 'object_creation_expression';
    if (/(\.push|\.add|\.push_back|\.insert|\.emplace)/.test(n.text) && d >= 1)
      growthAlloc = true;
    const prev = byLine.get(line) ?? { depth: 0, alloc: false };
    byLine.set(line, { depth: Math.max(prev.depth, d), alloc: prev.alloc || alloc });
    for (let i = 0; i < n.childCount; i++) rec(n.child(i)!, d);
  })(root, 0);

  const annotations: LineAnnotation[] = [...byLine.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([line, info]) => ({
      line,
      executed:
        info.depth === 0
          ? '~1 time'
          : info.depth === 1
            ? '~n times'
            : `~n^${info.depth} times`,
      timeFactor: base.recursive
        ? 'unknown'
        : TIME_BY_DEPTH[Math.min(info.depth, 3)],
      spaceImpact: info.alloc ? (info.depth >= 1 ? 'O(n)' : 'O(1)') : 'none',
      note:
        info.depth >= 2
          ? 'inside nested loop'
          : info.depth === 1
            ? 'inside loop'
            : '',
      inLoop: info.depth >= 1,
      inRecursion: base.recursive,
    }));

  return { annotations, guessSpace: growthAlloc ? 'O(n)' : 'O(1)' };
}
