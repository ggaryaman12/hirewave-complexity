<div align="center">

# @hirewave/complexity

**Stop guessing Big-O. Measure it.**

Instruments C++, Java, and JavaScript, runs it across growing inputs, fits the
operation-count curve, and reconciles the result against a static reading of the
same source.

[![tests](https://img.shields.io/badge/tests-46%20passing-3fb950)](#tests)
[![languages](https://img.shields.io/badge/languages-C%2B%2B%20·%20Java%20·%20JS-58a6ff)](#supported-languages)
[![license](https://img.shields.io/badge/license-MIT-8b949e)](./LICENSE)

</div>

---

## The problem

Everyone writes `// O(n log n)` in a comment. Almost nobody checks.

Static analysis alone can't check it either — nested loops don't imply
quadratic, a single loop can hide an accidental `O(n²)` behind
`array.indexOf`, and memoization changes everything without changing the shape
of the code.

The only honest answer comes from running the thing and counting.

```
Claimed:   O(n log n)
Measured:  O(n^2)   ·  confidence 0.94

  n=100    ops=10,420
  n=200    ops=41,180      x3.95
  n=400    ops=163,900     x3.98      <- doubling n quadruples the work
  n=800    ops=654,200     x3.99
```

That `indexOf` inside the loop was O(n).

## How it works

Three passes, and the third is the one that matters.

```
       ┌──────────────┐
       │  your source │
       └──────┬───────┘
              │
      ┌───────┴────────┐
      ▼                ▼
┌───────────┐   ┌──────────────┐
│  STATIC   │   │ INSTRUMENT   │  rewrite to count operations,
│ tree-     │   │              │  track recursion depth, record
│ sitter /  │   │              │  variables per step
│ acorn     │   └──────┬───────┘
│           │          │
│ loop nest │          ▼
│ depth,    │   ┌──────────────┐
│ recursion │   │     RUN      │  across n = 100, 200, 400, 800…
│ shape,    │   │              │  collecting ops(n) and peak size
│ per-line  │   └──────┬───────┘
│ notes     │          │
└─────┬─────┘          ▼
      │         ┌──────────────┐
      │         │     FIT      │  least-squares against O(1), O(log n),
      │         │              │  O(n), O(n log n), O(n²), O(n³), O(2ⁿ)
      │         └──────┬───────┘
      │                │
      └────────┬───────┘
               ▼
       ┌───────────────┐
       │  RECONCILE    │  agreement raises confidence;
       │               │  disagreement is reported, not hidden
       └───────────────┘
```

**Reconciliation is the interesting part.** When the static reading and the
measurement disagree, that disagreement is the finding — it usually means a
hidden cost (a linear scan inside a loop) or a hidden saving (memoization). The
package reports both readings and a confidence, rather than picking one and
pretending.

## Install

```bash
npm install @hirewave/complexity
```

Requires Node 18+. C++ and Java analysis additionally needs a toolchain — see
[Compiled languages](#compiled-languages).

## Usage

```ts
import { analyzeComplexity } from '@hirewave/complexity';

const { summary, steps, status } = await analyzeComplexity({
  lang: 'javascript',
  code: `
    function hasDuplicate(nums) {
      for (let i = 0; i < nums.length; i++) {
        if (nums.indexOf(nums[i]) !== i) return true;   // O(n) hiding here
      }
      return false;
    }
  `,
  // Each case is one run at a different input size.
  cases: [{ stdin: '100' }, { stdin: '200' }, { stdin: '400' }, { stdin: '800' }],
});

status;                 // 'done' | 'failed'

summary.bigOTime;       // 'O(n^2)'   <- measured
summary.bigOSpace;      // 'O(1)'
summary.confidence;     // 0.94
summary.staticGuess;    // { time: 'O(n)', space: 'O(1)' }  <- what the source LOOKS like
summary.explanation;    // why the two readings differ
summary.hotspots;       // [{ line: 4, share: 0.97 }]
summary.perLine;        // per-line annotations
summary.suggestion;     // optional improvement hint

steps;                  // execution trace, for a step-through visualiser
```

Note `staticGuess.time` reading `O(n)` while `bigOTime` measures `O(n^2)`. That
gap is the whole point: the loop really is linear, and `indexOf` inside it is
not.

### Stages on their own

Every stage is exported, so you can use one without the pipeline.

```ts
import {
  instrumentJs,      // rewrite JS to emit an operation trace
  runInstrumented,   // execute it and collect telemetry
  fitCurve,          // map ops(n) points to a complexity class
  analyzeStaticJs,   // static pass only — no execution
  annotateLines,     // per-line annotations + space guess
  reconcile,         // combine a static reading with an empirical fit
} from '@hirewave/complexity';

// Fit a curve to operation counts you collected anywhere at all.
fitCurve([
  { n: 100, ops: 10_420 },
  { n: 200, ops: 41_180 },
  { n: 400, ops: 163_900 },
]);
// -> { bigO: 'O(n^2)', confidence: 0.94, points: [...] }
//
// Needs at least 3 points; fewer returns bigO 'unknown' with confidence 0.
```

### Execution trace

The instrumented run records more than a total. Each step carries the line, the
recursion depth, the call stack, and the live variables — enough to drive a
step-through visualiser.

```ts
const telemetry = runInstrumented(code, '8');
telemetry.ops;              // 1_284
telemetry.hits;             // { '3': 512, '4': 511, ... }  per-line hit counts
telemetry.steps[0];         // { lineNumber, recursDepth, callStack, variables }
telemetry.truncated;        // true when the step buffer capped
```

## Supported languages

| Language | Static pass | Instrumentation | Needs a toolchain |
|---|---|---|---|
| JavaScript | acorn | ✅ | No — spawns `node` |
| C++ | tree-sitter | ✅ | `g++` |
| Java | tree-sitter | ✅ | `javac` + `java` |

## Compiled languages

JavaScript runs itself. C++ and Java need a compile-and-run step, and **running
untrusted code is a policy decision, not a library decision** — a laptop wants a
local toolchain, CI wants a container, a hosted product wants real isolation.

So this package does not ship an executor. It takes one:

```ts
import { setCompiledExecutor } from '@hirewave/complexity';

setCompiledExecutor({
  async run({ language, source, stdin, timeLimitMs, memoryLimitMb }) {
    // Compile and run however your environment requires — local toolchain,
    // Docker, Firecracker, a remote judge — and return stdout.
    return { status: 'ok', stdout: '...' };
  },
});
```

Without an executor, C++ and Java analysis returns `ok: false`. A missing
toolchain is a degraded result, not a crash.

## Honest limitations

Worth knowing before you rely on it:

- **The fit is only as good as the inputs.** Complexity is asymptotic; four
  small `n` values can look linear on a quadratic function. Give it a range
  wide enough for the curve to separate.
- **Constant factors are invisible.** `O(n)` with a huge constant and `O(n)`
  with a small one are indistinguishable here. This measures growth, not speed.
- **Space is measured as peak tracked allocation**, not true RSS. Good enough to
  separate `O(1)` from `O(n)`; not a memory profiler.
- **Best/worst/average are not separated.** You measure the case you feed it. A
  quicksort fed sorted input measures `O(n²)`, correctly.
- **Instrumentation has overhead** and changes absolute timing. Operation counts
  are the signal; wall-clock is not.
- **Amortised behaviour needs a wide range.** A doubling array looks superlinear
  until enough resizes have happened.

## Tests

46 tests, including real compile-and-run coverage for C++ and Java
instrumentation.

```bash
npm test
npm run typecheck
```

## Where this comes from

Extracted from [Hirewave](https://hirewave.dev), an AI-native technical
assessment platform. Hirewave runs this on every practice submission so an
engineer can see the measured complexity of the code they just wrote — the
question an interviewer is about to ask.

The rest of that platform is closed. This part is genuinely more useful in the
open, so here it is.

## Contributing

Issues and PRs welcome. Two rules:

1. **Write the failing test first.** Every complexity claim in this package is
   backed by an executable test, and that is the only reason to trust it.
2. **No silent behaviour changes.** If a fit threshold moves, an existing test
   should change and the diff should say why.

## License

MIT
