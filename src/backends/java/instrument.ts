import { parse } from '../../cst/parser';
import type { CstNode } from '../../cst/types';
import { JAVA_TABLE } from '../java';
import { JAVA_CX_CLASS } from './runtime';
import { MAX_VARS } from '../../dynamic/trace';
import { collectFunctionScopeVars, collectForInitVar } from '../../cst/scope';

// Build a Java vars-JSON expression string (concatenated at runtime):
//   "\"x\":\""+__Cx.esc(__Cx.s(x))+"\""+","+"\"y\":\""+...
function varsExpr(names: string[]): string {
  if (!names.length) return '""';
  return names.map((n) => `"\\"${n}\\":\\""+__Cx.esc(__Cx.s(${n}))+"\\""`).join('+","+');
}

const STMT_TYPES = new Set([
  'expression_statement', 'return_statement', 'for_statement', 'enhanced_for_statement',
  'while_statement', 'do_statement', 'if_statement', 'throw_statement',
  'break_statement', 'continue_statement', 'local_variable_declaration',
]);

export async function instrumentJavaAsync(code: string): Promise<string> {
  const root = (await parse('java', code)).rootNode;
  const inserts: { pos: number; text: string }[] = [];
  const isFn = new Set(JAVA_TABLE.func);

  // Walk carrying: funcNode (nearest enclosing method_declaration),
  // funcBlockNode (the method's direct block body), forStack (enclosing for_statements).
  // Variable capture uses the SHARED scope helpers (collectFunctionScopeVars /
  // collectForInitVar) — no Java-specific scope logic lives here.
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
      const b = n.childForFieldName?.('body');
      if (b && b.type === 'block') {
        curFuncNode = n;
        curFuncBlockNode = b;
        curForStack = []; // new function scope resets for-loop tracking
        const nm = JAVA_TABLE.funcName(n) ?? 'fn';
        // wrap method body: { __Cx.enter("nm"); try { ... } finally { __Cx.exit(); } }
        inserts.push({ pos: b.startIndex + 1, text: ` __Cx.enter("${nm}"); try {` });
        inserts.push({ pos: b.endIndex - 1, text: ` } finally { __Cx.exit(); }` });
      }
    }

    if (n.type === 'for_statement') curForStack = [...curForStack, n];

    if (n.type === 'block' && curFuncNode && curFuncBlockNode) {
      for (let i = 0; i < n.namedChildCount; i++) {
        const stmt = n.namedChild(i)!;
        if (!STMT_TYPES.has(stmt.type)) continue;
        const line = stmt.startPosition.row + 1;
        // Shared: params + function-body locals declared before this statement.
        const scopeVars = collectFunctionScopeVars(curFuncNode, curFuncBlockNode, 'parameters', JAVA_TABLE, stmt.startIndex);
        // Shared: index var of every enclosing for-loop (nested loops included).
        const forVars = curForStack.map((f) => collectForInitVar(f)).filter((v): v is string => !!v);
        const allVars = [...new Set([...scopeVars, ...forVars])].slice(0, MAX_VARS);
        inserts.push({ pos: stmt.startIndex, text: `__Cx.t(${line}, ${varsExpr(allVars)}); ` });
      }
    }

    for (let i = 0; i < n.childCount; i++) {
      walk(n.child(i)!, curFuncNode, curFuncBlockNode, curForStack);
    }
  })(root, null, null, []);

  inserts.sort((a, b) => b.pos - a.pos);
  let out = code;
  for (const ins of inserts) out = out.slice(0, ins.pos) + ins.text + out.slice(ins.pos);

  // Append the __Cx helper class (static initializer installs shutdown hook for summary).
  return out + '\n' + JAVA_CX_CLASS;
}
