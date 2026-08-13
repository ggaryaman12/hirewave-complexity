import { parse } from '../../cst/parser';
import type { CstNode } from '../../cst/types';
import { CPP_TABLE } from '../cpp';
import { CPP_TRACE_HEADER } from './runtime';
import { MAX_VARS } from '../../dynamic/trace';
import {
  collectFunctionScopeVars,
  collectForInitVar,
} from '../../cst/scope';

// Build a C++ vars-JSON expression string from in-scope names:
//   std::string("{\"i\":\"") + __cx_str(i) + "\",\"a\":\"" + __cx_str(a) + "\"}"
function varsExpr(names: string[]): string {
  if (!names.length) return 'std::string("{}")';
  const parts = names.map((n) => `"\\"${n}\\":\\"" + __cx_str(${n}) + "\\""`);
  return 'std::string("{") + ' + parts.join(' + std::string(",") + ') + ' + std::string("}")';
}

export async function instrumentCppAsync(code: string): Promise<string> {
  const root = (await parse('cpp', code)).rootNode;
  const inserts: { pos: number; text: string }[] = [];
  const isFn = new Set(CPP_TABLE.func);

  // We walk the tree carrying:
  //   funcNode      — nearest enclosing function_definition
  //   compoundBody  — the function's direct compound_statement body (for outer-scope vars)
  //   forStack      — STACK of enclosing for_statement nodes (outermost first)
  //                   → fixes nested-loop bug: all loop indices are captured, not just
  //                     the innermost one.
  (function walk(
    n: CstNode,
    funcNode: CstNode | null,
    compoundBody: CstNode | null,
    forStack: CstNode[]
  ) {
    let curFuncNode = funcNode;
    let curCompoundBody = compoundBody;
    let curForStack = forStack;

    if (isFn.has(n.type)) {
      const b = n.childForFieldName('body');
      if (b && b.type === 'compound_statement') {
        curFuncNode = n;
        curCompoundBody = b;
        curForStack = []; // new function scope resets for-loop tracking
        const nm = CPP_TABLE.funcName(n) ?? 'fn';
        inserts.push({ pos: b.startIndex + 1, text: ` __CxFrame __cxf("${nm}");` });
      }
    }

    // When entering a for_statement, push it onto the stack
    if (n.type === 'for_statement') {
      curForStack = [...curForStack, n];
    }

    // Instrument statements that are direct children of a compound_statement
    if (n.type === 'compound_statement' && curFuncNode && curCompoundBody) {
      for (let i = 0; i < n.namedChildCount; i++) {
        const stmt = n.namedChild(i)!;
        if (stmt.type.endsWith('statement') && stmt.type !== 'compound_statement') {
          const line = stmt.startPosition.row + 1;

          // Function-scope vars (params + direct-child declarations before this stmt)
          const fnVars = collectFunctionScopeVars(
            curFuncNode,
            curCompoundBody,
            'parameters',
            CPP_TABLE,
            stmt.startIndex
          );

          // For-loop index vars: collect from ALL enclosing for-loops (the full stack)
          // This fixes the nested-loop bug — the outer loop's index is no longer dropped.
          const seen = new Set<string>(fnVars);
          const loopVars: string[] = [];
          if (n !== curCompoundBody) {
            // We're inside at least one for-loop body
            for (const forNode of curForStack) {
              const v = collectForInitVar(forNode);
              if (v && !seen.has(v)) { seen.add(v); loopVars.push(v); }
            }
          }

          const allVars = [...fnVars, ...loopVars].slice(0, MAX_VARS);
          inserts.push({ pos: stmt.startIndex, text: `__cxt(${line}, ${varsExpr(allVars)}); ` });
        }
      }
    }

    for (let i = 0; i < n.childCount; i++) {
      walk(n.child(i)!, curFuncNode, curCompoundBody, curForStack);
    }
  })(root, null, null, []);

  inserts.sort((a, b) => b.pos - a.pos);
  let out = code;
  for (const ins of inserts) out = out.slice(0, ins.pos) + ins.text + out.slice(ins.pos);

  // Inject __cx_summary() via atexit — path-independent (no need to find/modify main's return)
  const atexit = `\nnamespace { struct __CxAtExit { __CxAtExit(){ std::atexit(__cx_summary); } } __cx_atexit_inst; }\n`;
  return CPP_TRACE_HEADER + '\n' + out + atexit;
}

// Async export — all callers should await this.
export async function instrumentCpp(code: string): Promise<string> {
  return instrumentCppAsync(code);
}
