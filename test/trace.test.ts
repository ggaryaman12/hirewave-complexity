import { expect, test } from 'vitest';
import { parseTrace } from '../src/dynamic/trace';

const sample = [
  '__CXT__{"l":3,"d":1,"fn":"f","ev":"step","v":{"i":"0","a":"[1,2,3]"}}',
  '__CXT__{"l":3,"d":1,"fn":"f","ev":"step","v":{"i":"1","a":"[1,2,3]"}}',
  'some user stdout that is ignored',
  '__CX__{"ops":2,"hits":{"3":2},"truncated":false}',
].join('\n');

test('parses trace into Telemetry with steps + ops', () => {
  const t = parseTrace(sample, 100);
  expect(t.ok).toBe(true);
  expect(t.ops).toBe(2);
  expect(t.steps.length).toBe(2);
  expect(t.steps[0].lineNumber).toBe(3);
  expect(t.steps[0].variables.a).toBe('[1,2,3]');
  expect(t.steps[0].callStack).toEqual(['f']);
});

test('clips steps beyond userLines', () => {
  const s = [
    '__CXT__{"l":2,"d":1,"fn":"f","ev":"step","v":{}}',
    '__CXT__{"l":999,"d":1,"fn":"f","ev":"step","v":{}}',
    '__CX__{"ops":2,"hits":{},"truncated":false}',
  ].join('\n');
  const t = parseTrace(s, 10);
  expect(t.steps.every((x) => x.lineNumber <= 10)).toBe(true);
});

test('no summary line -> ok false', () => {
  expect(parseTrace('garbage', 10).ok).toBe(false);
});
