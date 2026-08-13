import type Parser from 'web-tree-sitter';

export type CstNode = Parser.SyntaxNode;

export interface NodeTable {
  loop: string[];
  func: string[];
  call: string[];
  ifStmt: string[];
  compare: string[];
  isHalvingUpdate(node: CstNode): boolean;  // detects i*=2 / i/=2 style updates
  funcName(node: CstNode): string | null;
}
