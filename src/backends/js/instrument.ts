import { parse } from '../../cst/parser';
import type { CstNode } from '../../cst/types';
import { JS_TABLE } from './table';
import { JS_TRACE_PRELUDE } from './runtime';
import { MAX_VARS } from '../../dynamic/trace';
import { collectFunctionScopeVars, collectForInitVar } from '../../cst/scope';

// Statement node types that are direct children of a statement_block.
const STMT_TYPES = new Set([
  'expression_statement',
  'return_statement',
  'for_statement',
  'for_in_statement',
  'for_of_statement',
  'while_statement',
  'do_statement',
  'if_statement',
  'throw_statement',
  'break_statement',
  'continue_statement',
  'lexical_declaration',
  'variable_declaration',
]);

// Build a JS vars-object expression string using __cx.g() for TDZ safety.
// Result: {name: __cx.s(__cx.g(()=>name)), ...}
function varsExpr(names: string[]): string {
  if (!names.length) return '{}';
  const fields = names
    .map((n) => `${JSON.stringify(n)}:__cx.s(__cx.g(function(){return ${n};}))`)
    .join(',');
  return '{' + fields + '}';
}

export async function instrumentJsAsync(code: string): Promise<string> {
  const root = (await parse('javascript', code)).rootNode;
  const inserts: { pos: number; text: string }[] = [];
  const isFn = new Set(JS_TABLE.func);

  // Walk carrying:
  //   funcNode      — nearest enclosing JS function node
  //   funcBlockNode — the function's direct statement_block body
  //   forStack      — stack of enclosing for_statement nodes
  (function walk(
    n: CstNode,
    funcNode: CstNode | null,
    funcBlockNode: CstNode | null,
    forStack: CstNode[],
  ) {
    let curFuncNode = funcNode;
    let curFuncBlockNode = funcBlockNode;
    let curForStack = forStack;

    if (isFn.has(n.type)) {
      // Arrow functions may have expression bodies — only wrap block bodies.
      const b = n.childForFieldName?.('body');
      if (b && b.type === 'statement_block') {
        curFuncNode = n;
        curFuncBlockNode = b;
        curForStack = []; // new function scope resets for-loop tracking
        const nm = JS_TABLE.funcName(n) ?? 'fn';
        // Wrap: { __cx.enter("nm"); try { ... } finally { __cx.exit(); } }
        inserts.push({ pos: b.startIndex + 1, text: ` __cx.enter(${JSON.stringify(nm)}); try {` });
        inserts.push({ pos: b.endIndex - 1, text: ` } finally { __cx.exit(); }` });
      }
    }

    if (n.type === 'for_statement') curForStack = [...curForStack, n];

    // Inject ticks for direct-child statements of any statement_block inside this function.
    if (n.type === 'statement_block' && curFuncNode && curFuncBlockNode) {
      for (let i = 0; i < n.namedChildCount; i++) {
        const stmt = n.namedChild(i)!;
        if (!STMT_TYPES.has(stmt.type)) continue;
        const line = stmt.startPosition.row + 1;

        // Function-scope vars: params + body locals declared before this statement.
        const scopeVars = collectFunctionScopeVars(
          curFuncNode,
          curFuncBlockNode,
          'parameters',
          JS_TABLE,
          stmt.startIndex,
        );

        // For-loop index vars from all enclosing for-loops.
        const seen = new Set<string>(scopeVars);
        const forVars: string[] = [];
        for (const forNode of curForStack) {
          const v = collectForInitVar(forNode);
          if (v && !seen.has(v)) { seen.add(v); forVars.push(v); }
        }

        const allVars = [...scopeVars, ...forVars].slice(0, MAX_VARS);
        inserts.push({ pos: stmt.startIndex, text: `__cx.t(${line}, ${varsExpr(allVars)}); ` });
      }
    }

    for (let i = 0; i < n.childCount; i++) {
      walk(n.child(i)!, curFuncNode, curFuncBlockNode, curForStack);
    }
  })(root, null, null, []);

  inserts.sort((a, b) => b.pos - a.pos);
  let out = code;
  for (const ins of inserts) out = out.slice(0, ins.pos) + ins.text + out.slice(ins.pos);

  return JS_TRACE_PRELUDE + out;
}
