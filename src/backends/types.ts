import type { BigO, LineAnnotation, StaticResult, Telemetry } from '../types';

export interface ComplexityBackend {
  lang: 'javascript' | 'cpp' | 'java';
  supportsDynamic: boolean;
  analyzeStatic(code: string): Promise<StaticResult>;
  annotate(code: string, base: StaticResult): Promise<{ annotations: LineAnnotation[]; guessSpace: BigO }>;
  instrument(code: string): Promise<string>;
  run(instrumented: string, stdin: string, userLines: number): Promise<Telemetry>;
}
