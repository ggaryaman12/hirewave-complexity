import type { CstNode, NodeTable } from './types';
import { MAX_VARS } from '../dynamic/trace';

// Collect identifier names declared within a function body (params handled by caller
// passing the body; we also pick up identifiers that are the name in any
// *_declarator / variable_declarator / formal parameter). Does not descend into
// nested function scopes. Generic across grammars: we look for nodes whose type
// ends in 'declarator' or is 'identifier' directly under a declaration.
export function collectScopeVars(body: CstNode, table: NodeTable): string[] {
  const names = new Set<string>();
  const funcTypes = new Set(table.func);
  (function walk(n: CstNode, top: boolean) {
    if (!top && funcTypes.has(n.type)) return; // don't enter nested functions
    const t = n.type;
    if (t === 'identifier' || t === 'field_identifier') {
      const p = n.parent?.type ?? '';
      if (p.endsWith('declarator') || p === 'variable_declarator' || p === 'formal_parameter' || p === 'parameter_declaration' || p === 'init_declarator') {
        names.add(n.text);
      }
    }
    for (let i = 0; i < n.childCount; i++) walk(n.child(i)!, false);
  })(body, true);
  return [...names].slice(0, MAX_VARS);
}

// ── Helpers shared across language instrumenters ─────────────────────────────

// Extract the declared identifier name from a declarator subtree.
// Handles: init_declarator, pointer_declarator, reference_declarator,
// function_declarator, array_declarator, and plain identifier.
function extractDeclName(n: CstNode): string | null {
  if (n.type === 'identifier') return n.text;
  // JS variable_declarator uses a 'name' field for the identifier
  const nameField = n.childForFieldName?.('name');
  if (nameField?.type === 'identifier') return nameField.text;
  // For compound declarators, prefer the explicit 'declarator' field
  const decl = n.childForFieldName?.('declarator');
  if (decl) return extractDeclName(decl);
  // Walk named children for the innermost identifier
  for (let i = 0; i < n.namedChildCount; i++) {
    const c = n.namedChild(i)!;
    if (c.type === 'identifier') return c.text;
    const found = extractDeclName(c);
    if (found) return found;
  }
  return null;
}

/**
 * Collect variables that are in scope at the function level:
 *   (a) Parameter identifiers found by walking the params subtree at
 *       `funcNode.childForFieldName(paramFieldName)`.
 *   (b) Variable names declared as DIRECT children of `funcBodyNode`
 *       (the function's top-level compound/block) whose start position
 *       precedes `beforeIndex`. Nested blocks/loops are NOT descended
 *       into — those variables fall out of scope.
 *
 * Language-agnostic: only `paramFieldName` differs per language
 * ('parameters' for C++ function_declarator; appropriate field for
 * Java method_declaration — caller passes it).
 */
export function collectFunctionScopeVars(
  funcNode: CstNode,
  funcBodyNode: CstNode,
  paramFieldName: string,
  _table: NodeTable,
  beforeIndex?: number
): string[] {
  const names: string[] = [];
  const seen = new Set<string>();

  // (a) Parameters
  const params = funcNode.childForFieldName?.(paramFieldName);
  if (params) {
    for (let i = 0; i < params.namedChildCount; i++) {
      const param = params.namedChild(i)!;
      // parameter_declaration (C++) or formal_parameter (Java): has a 'declarator' field
      const decl = param.childForFieldName?.('declarator');
      if (decl) {
        const name = extractDeclName(decl);
        if (name && !seen.has(name)) { seen.add(name); names.push(name); }
      } else {
        // Walk identifiers under the param node as fallback
        (function walkParam(n: CstNode) {
          if (n.type === 'identifier') {
            if (!seen.has(n.text)) { seen.add(n.text); names.push(n.text); }
            return;
          }
          for (let j = 0; j < n.namedChildCount; j++) walkParam(n.namedChild(j)!);
        })(param);
      }
    }
  }

  // (b) Direct-child declarations in the function body before beforeIndex
  const limit = beforeIndex ?? Infinity;
  for (let i = 0; i < funcBodyNode.namedChildCount; i++) {
    const child = funcBodyNode.namedChild(i)!;
    if (child.startIndex >= limit) break;
    if (
      child.type === 'declaration' ||
      child.type === 'local_variable_declaration' ||
      child.type === 'lexical_declaration' ||   // JS: let/const
      child.type === 'variable_declaration'     // JS: var
    ) {
      for (let j = 0; j < child.namedChildCount; j++) {
        const dc = child.namedChild(j)!;
        if (dc.type === 'init_declarator' || dc.type === 'variable_declarator' || dc.type.endsWith('declarator')) {
          const name = extractDeclName(dc);
          if (name && !seen.has(name)) { seen.add(name); names.push(name); }
        } else if (dc.type === 'identifier') {
          if (!seen.has(dc.text)) { seen.add(dc.text); names.push(dc.text); }
        }
      }
    }
  }

  return names.slice(0, MAX_VARS);
}

/**
 * Extract the loop-index identifier from a for-statement's initializer field.
 * Returns null if the for-statement has no recognizable init variable.
 * Language-agnostic: tree-sitter grammars for C++, Java, and JS all use
 * a 'initializer' field on for_statement nodes.
 */
export function collectForInitVar(forNode: CstNode): string | null {
  const init = forNode.childForFieldName?.('initializer') ?? forNode.childForFieldName?.('init');
  if (!init) return null;
  if (
    init.type === 'declaration' ||
    init.type === 'local_variable_declaration' ||
    init.type === 'lexical_declaration' ||   // JS: let/const in for-init
    init.type === 'variable_declaration'     // JS: var in for-init
  ) {
    for (let i = 0; i < init.namedChildCount; i++) {
      const dc = init.namedChild(i)!;
      const name = extractDeclName(dc);
      if (name) return name;
    }
  }
  // Fallback: plain assignment expression (init may be an expression)
  if (init.type === 'assignment_expression') {
    const left = init.childForFieldName?.('left');
    if (left?.type === 'identifier') return left.text;
  }
  return null;
}
