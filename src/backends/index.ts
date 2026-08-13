import type { ComplexityBackend } from './types';
import { jsBackend } from './js';
import { cppBackend } from './cpp';
import { javaBackend } from './java';

const REGISTRY: Record<string, ComplexityBackend> = {
  javascript: jsBackend,
  js: jsBackend,
  node: jsBackend,
  cpp: cppBackend,
  'c++': cppBackend,
  java: javaBackend,
};

export function getBackend(lang: string): ComplexityBackend | null {
  return REGISTRY[lang.toLowerCase()] ?? null;
}

export { isSupportedLanguage } from '../languages';

export type { ComplexityBackend };
