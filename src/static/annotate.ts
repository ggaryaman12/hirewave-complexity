import type { BigO, LineAnnotation, StaticResult } from '../types';
import { annotateCst } from '../cst/annotate';
import { JS_TABLE } from '../backends/js';

export async function annotateLines(code: string, base: StaticResult): Promise<{ annotations: LineAnnotation[]; guessSpace: BigO }> {
  return annotateCst('javascript', code, base, JS_TABLE);
}
