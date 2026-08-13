import Parser from 'web-tree-sitter';
import { join } from 'path';

export type CstLang = 'javascript' | 'cpp' | 'java';
const WASM_DIR = join(process.cwd(), 'node_modules', 'tree-sitter-wasms', 'out');
const GRAMMARS: Record<CstLang, string> = {
  javascript: 'tree-sitter-javascript.wasm',
  cpp: 'tree-sitter-cpp.wasm',
  java: 'tree-sitter-java.wasm',
};

let initPromise: Promise<void> | null = null;
const langCache = new Map<CstLang, any>();

async function ensureInit(): Promise<void> {
  if (!initPromise) initPromise = Parser.init();
  await initPromise;
}

export async function getParser(lang: CstLang): Promise<Parser> {
  await ensureInit();
  let language = langCache.get(lang);
  if (!language) {
    language = await (Parser as any).Language.load(join(WASM_DIR, GRAMMARS[lang]));
    langCache.set(lang, language);
  }
  const p = new Parser();
  p.setLanguage(language);
  return p;
}

export async function parse(lang: CstLang, code: string): Promise<Parser.Tree> {
  const p = await getParser(lang);
  return p.parse(code);
}
