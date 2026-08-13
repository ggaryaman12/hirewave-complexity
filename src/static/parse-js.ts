import type { StaticResult } from '../types';
import { inferStatic } from '../cst/infer';
import { JS_TABLE } from '../backends/js';

export async function analyzeStaticJs(code: string): Promise<StaticResult> {
  return inferStatic('javascript', code, JS_TABLE);
}
