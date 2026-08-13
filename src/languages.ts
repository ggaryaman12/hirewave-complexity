// Client-safe language metadata. NO parser/backend imports here so this module
// can be bundled into the browser without pulling in web-tree-sitter (which
// needs Node's `fs`). The actual analysis runs server-side via the API route.
export const SUPPORTED_LANGUAGES = ['javascript', 'js', 'node', 'cpp', 'c++', 'java'];

export function isSupportedLanguage(lang: string): boolean {
  return SUPPORTED_LANGUAGES.includes(lang.toLowerCase());
}
