import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { getQuestionById } from '../content/loaders';
import { buildEnhancedReplaySteps } from '../visualization/replay-engine';
import { prepareCodeForSandbox } from './babel-transform';
import type { EnhancedTimelineEvent, TimelineEvent } from './types';
import { generateWorkerSource } from './worker-source';

interface WorkerHarnessResult {
  logs: string[];
  errors: Array<{
    kind?: string;
    name?: string;
    message?: string;
    rawStack?: string | null;
  }>;
  timeline: TimelineEvent[];
  enhancedTimeline: EnhancedTimelineEvent[];
}

interface RuntimeFixture {
  name: string;
  code: string;
  enableTracing?: boolean;
  expectedLogs?: string[];
  assert?: (result: WorkerHarnessResult) => void;
}

function stripLogPrefix(log: string): string {
  return log.replace(/^\[(log|warn|error|info)\]\s*/, '');
}

async function executeSnippetInWorker(
  code: string,
  { enableTracing = false, timeout = 150 }: { enableTracing?: boolean; timeout?: number } = {},
): Promise<WorkerHarnessResult> {
  const prepared = await prepareCodeForSandbox(code, { enableTracing });

  if (prepared.error) {
    throw prepared.error;
  }

  const outbound: Array<Record<string, unknown>> = [];
  const workerListeners = new Map<
    string,
    Array<(event: { data: unknown }) => void | Promise<void>>
  >();
  const hostTimeouts = new Set<ReturnType<typeof setTimeout>>();
  const hostIntervals = new Set<ReturnType<typeof setInterval>>();
  const runId = 'fixture-run';
  const transportToken = 'fixture-token';

  const workerScope: Record<string, unknown> = {
    performance,
    Response,
    Headers,
    Request,
    URL,
    navigator: { userAgent: 'runtime-fixture-test' },
    console: { ...console },
    addEventListener(type: string, handler: (event: { data: unknown }) => void | Promise<void>) {
      const handlers = workerListeners.get(type) ?? [];
      handlers.push(handler);
      workerListeners.set(type, handlers);
    },
    removeEventListener(type: string, handler: (event: { data: unknown }) => void | Promise<void>) {
      const handlers = workerListeners.get(type) ?? [];
      workerListeners.set(
        type,
        handlers.filter((candidate) => candidate !== handler),
      );
    },
    setTimeout(callback: TimerHandler, delay?: number, ...args: unknown[]) {
      const id = setTimeout(() => {
        hostTimeouts.delete(id);
        if (typeof callback === 'function') {
          callback(...args);
          return;
        }
        vm.runInContext(String(callback), context);
      }, delay);
      hostTimeouts.add(id);
      return id;
    },
    clearTimeout(id: ReturnType<typeof setTimeout>) {
      hostTimeouts.delete(id);
      clearTimeout(id);
    },
    setInterval(callback: TimerHandler, delay?: number, ...args: unknown[]) {
      const id = setInterval(() => {
        if (typeof callback === 'function') {
          callback(...args);
          return;
        }
        vm.runInContext(String(callback), context);
      }, delay);
      hostIntervals.add(id);
      return id;
    },
    clearInterval(id: ReturnType<typeof setInterval>) {
      hostIntervals.delete(id);
      clearInterval(id);
    },
    queueMicrotask,
    postMessage(message: Record<string, unknown>) {
      outbound.push(message);
    },
  };

  workerScope.self = workerScope;
  workerScope.window = workerScope;
  workerScope.globalThis = workerScope;

  const context = vm.createContext(workerScope);
  vm.runInContext(generateWorkerSource(), context);

  const messageHandlers = workerListeners.get('message') ?? [];
  if (messageHandlers.length === 0) {
    throw new Error('Worker source did not register a message handler.');
  }

  const result = await new Promise<WorkerHarnessResult>((resolve, reject) => {
    const finishHostTimeout = setTimeout(() => {
      reject(new Error(`Worker fixture did not finish within ${timeout}ms.`));
    }, timeout + 400);

    const poll = () => {
      const doneMessage = outbound.find(
        (message) =>
          message.type === 'done' &&
          message.runId === runId &&
          message.transportToken === transportToken,
      );

      if (!doneMessage) {
        const idleId = setTimeout(poll, 5);
        hostTimeouts.add(idleId);
        return;
      }

      clearTimeout(finishHostTimeout);
      resolve({
        logs: outbound
          .filter((message) => message.type === 'log')
          .map((message) => `[${message.level}] ${message.message}`),
        errors: outbound
          .filter((message) => message.type === 'error')
          .map((message) => (message.error ?? {}) as WorkerHarnessResult['errors'][number]),
        timeline: outbound
          .filter((message) => message.type === 'timeline')
          .map((message) => message.event as TimelineEvent),
        enhancedTimeline: outbound
          .filter((message) => message.type === 'enhanced-timeline')
          .map((message) => message.event as EnhancedTimelineEvent),
      });
    };

    for (const handler of messageHandlers) {
      const completion = handler({
        data: {
          type: 'RUN_CODE',
          runId,
          transportToken,
          code: prepared.code,
          options: {
            enableTracing,
            topLevelAwait: prepared.topLevelAwait,
            timeout,
          },
        },
      });
      if (completion) Promise.prototype.then.call(completion, undefined, reject);
    }

    poll();
  });

  for (const timeoutId of hostTimeouts) {
    clearTimeout(timeoutId);
  }
  for (const intervalId of hostIntervals) {
    clearInterval(intervalId);
  }

  return result;
}

const fixtures: RuntimeFixture[] = [
  {
    name: 'matches identical timer labels by registration even when the last timer fires first',
    enableTracing: true,
    code: "setTimeout(() => console.log('slow'), 45); setTimeout(() => console.log('fast'), 0);",
    expectedLogs: ['fast', 'slow'],
    assert(result) {
      const steps = buildEnhancedReplaySteps(result.enhancedTimeline);
      const starts = steps.filter(({ event }) => event.kind === 'macro' && event.phase === 'start');
      expect(starts.map(({ snapshot }) => snapshot.taskQueue[0]?.delay)).toEqual([0, 45]);
      expect(starts[0].snapshot.webApis.map((timer) => timer.delay)).toEqual([45]);
      const timers = result.timeline.filter((event) => event.kind === 'macro');
      const [slow, fast] = timers;
      expect(timers.map((event) => event.taskId)).toEqual([
        slow.id,
        fast.id,
        fast.id,
        fast.id,
        slow.id,
        slow.id,
      ]);
    },
  },
  {
    name: 'removes cancelled callbacks and tracks each interval tick independently',
    enableTracing: true,
    code: `
      clearInterval(setTimeout(() => console.log('bad'), 30));
      clearTimeout(setInterval(() => console.log('bad'), 30));
      cancelAnimationFrame(requestAnimationFrame(() => console.log('bad')));
      let n = 0;
      const timer = setInterval(() => { console.log(++n); if (n === 2) clearInterval(timer); }, 2);
    `,
    expectedLogs: ['1', '2'],
    assert(result) {
      const steps = buildEnhancedReplaySteps(result.enhancedTimeline);
      const cancelled = steps.filter(({ event }) => event.phase === 'cancel');
      expect(cancelled.map(({ snapshot }) => snapshot.webApis.length)).toEqual([0, 0, 0]);
      const ticks = steps.filter(({ event }) => event.kind === 'macro' && event.phase === 'start');
      expect(new Set(ticks.map(({ event }) => event.taskId)).size).toBe(2);
      expect(ticks.map(({ snapshot }) => snapshot.callStack.at(-1)?.kind)).toEqual([
        'macro',
        'macro',
      ]);
      expect(steps.at(-1)?.snapshot).toMatchObject({ callStack: [], webApis: [], taskQueue: [] });
    },
  },
  {
    name: 'unwinds every recursive call frame independently',
    code: 'function recur(n) { if (n) recur(n - 1); } recur(2);',
    enableTracing: true,
    assert(result) {
      const steps = buildEnhancedReplaySteps(result.enhancedTimeline);
      const exits = steps.filter((step) => step.event.phase === 'exit');
      expect(exits.map((step) => step.snapshot.callStack.length)).toEqual([3, 2, 1]);
      expect(steps.at(-1)?.snapshot.callStack).toEqual([]);
    },
  },
  {
    name: 'ends the main frame before promise and timer dispatch',
    code: "setTimeout(() => console.log('timer'), 0); Promise.resolve().then(() => console.log('then'));",
    enableTracing: true,
    expectedLogs: ['then', 'timer'],
    assert(result) {
      const steps = buildEnhancedReplaySteps(result.enhancedTimeline, result.logs);
      const starts = steps.filter((s) => s.event.phase === 'start');
      expect(starts.map((s) => s.event.kind)).toEqual(['sync', 'micro', 'macro']);
      for (const step of starts.slice(1)) {
        expect(step.snapshot.callStack.map((frame) => frame.kind)).toEqual([step.event.kind]);
      }
      expect(steps.at(-1)?.snapshot.webApis).toEqual([]);
      expect(steps.at(-1)?.snapshot.callStack).toEqual([]);
    },
  },
  ...[true, false].flatMap((enableTracing) => [
    {
      name: `preserves classic script global var bindings with tracing=${enableTracing}`,
      enableTracing,
      code: "var status = '😎'; setTimeout(() => { const data = { status: '🥑', getStatus() { return this.status; } }; console.log(data.getStatus()); console.log(data.getStatus.call(this)); }, 0);",
      expectedLogs: ['🥑', '😎'],
    },
    {
      name: `preserves explicit strict mode with tracing=${enableTracing}`,
      enableTracing,
      code: '"use strict"; function f() { return this === undefined; } console.log(f());',
      expectedLogs: ['true'],
    },
    {
      name: `supports top-level await with tracing=${enableTracing}`,
      enableTracing,
      code: 'const answer = await Promise.resolve(42); console.log(answer);',
      expectedLogs: ['42'],
    },
  ]),
  ...[
    'XMLHttpRequest',
    'WebSocket',
    'EventSource',
    'Worker',
    'SharedWorker',
    'BroadcastChannel',
  ].map((name) => ({
    name: `disallows ${name} inside a snippet`,
    code: `console.log(typeof ${name});`,
    assert(result: WorkerHarnessResult) {
      expect(result.errors[0]?.message).toContain(`${name} is not available in sandbox`);
    },
  })),
  {
    name: 'preserves var and let closure semantics in timers',
    code: `
      for (var i = 0; i < 3; i++) {
        setTimeout(() => console.log(i), 1);
      }

      for (let i = 0; i < 3; i++) {
        setTimeout(() => console.log(i), 1);
      }
    `,
    expectedLogs: ['3', '3', '3', '0', '1', '2'],
  },
  {
    name: 'runs microtasks before macrotasks in observable order',
    code: `
      console.log('start');
      setTimeout(() => console.log('timeout'), 0);
      queueMicrotask(() => console.log('micro'));
      Promise.resolve().then(() => console.log('promise'));
      console.log('end');
    `,
    expectedLogs: ['start', 'end', 'micro', 'promise', 'timeout'],
  },
  {
    name: 'releases cancelled timeout bookkeeping',
    code: `
      const id = setTimeout(() => console.log('late'), 10);
      clearTimeout(id);
      console.log('done');
    `,
    expectedLogs: ['done'],
  },
  {
    name: 'stops intervals when cleared from inside the callback',
    code: `
      let count = 0;
      const id = setInterval(() => {
        count += 1;
        console.log(count);
        if (count === 3) {
          clearInterval(id);
        }
      }, 0);
    `,
    expectedLogs: ['1', '2', '3'],
  },
  {
    name: 'supports async and await across timers',
    code: `
      async function run() {
        await new Promise((resolve) => {
          setTimeout(() => {
            console.log('hi');
            resolve();
          }, 1);
        });
        console.log('done');
      }

      run();
    `,
    expectedLogs: ['hi', 'done'],
  },
  {
    name: 'surfaces runtime errors after user code executes',
    code: `
      function boom() {
        return missingVariable;
      }

      boom();
    `,
    assert(result) {
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]?.name).toBe('ReferenceError');
      expect(result.errors[0]?.message).toContain('missingVariable');
    },
  },
  {
    name: 'still executes correctly when tracing is enabled',
    enableTracing: true,
    code: `
      setTimeout(() => console.log('tick'), 1);
    `,
    expectedLogs: ['tick'],
    assert(result) {
      expect(result.errors).toEqual([]);
      expect(result.timeline.some((event) => event.label === 'console.log')).toBe(true);
      expect(result.timeline.some((event) => event.label === 'script')).toBe(true);
    },
  },
];

describe('runtime compatibility fixtures', () => {
  it.each([
    { id: 30, expected: ['First', 'Third', 'Second'], kind: 'macro' },
    { id: 82, expected: ['🥑', '😎'], kind: 'macro' },
    {
      id: 102,
      expected: ['second', 'I have resolved!', 'I have resolved!', 'second'],
      kind: 'micro',
    },
  ])('keeps question $id output and task order with tracing on or off', async ({
    id,
    expected,
    kind,
  }) => {
    const code = getQuestionById('en', id)?.codeBlocks[0]?.code;
    if (!code) throw new Error(`Missing question ${id}`);
    for (const enableTracing of [false, true]) {
      const result = await executeSnippetInWorker(code, { enableTracing });
      expect(result.errors).toEqual([]);
      expect(result.logs.map(stripLogPrefix)).toEqual(expected);
      const syncEnd = result.timeline.findIndex((e) => e.kind === 'sync' && e.phase === 'end');
      const callback = result.timeline.findIndex((e) => e.kind === kind && e.phase === 'start');
      expect(syncEnd).toBeGreaterThan(-1);
      expect(callback).toBeGreaterThan(syncEnd);
      if (enableTracing) {
        const steps = buildEnhancedReplaySteps(result.enhancedTimeline, result.logs);
        expect(steps.at(-1)?.snapshot.callStack).toEqual([]);
        expect(steps.at(-1)?.snapshot.webApis).toEqual([]);
      }
    }
  });

  for (const fixture of fixtures) {
    it(fixture.name, async () => {
      const result = await executeSnippetInWorker(fixture.code, {
        enableTracing: fixture.enableTracing,
      });

      if (fixture.expectedLogs) {
        expect(result.logs.map(stripLogPrefix)).toEqual(fixture.expectedLogs);
      }

      fixture.assert?.(result);
    });
  }
});
