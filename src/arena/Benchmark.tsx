import {interpolate} from './interpolate';
import { useRef, useState } from 'react';
import { newCareer } from '../engine/world';
import { nextUserGame } from '../engine/season';
import { createMatch } from '../engine/match';
import { sideOf, seasonOdds, gameOdds } from '../engine/projection';
import { pack, fixture } from '../workers/forecast';
declare const __BUILD__: string;
const now = () => performance.now();
const raf = () => new Promise<number>((r) => requestAnimationFrame(r));
function stats(values: number[]) {
  const a = values.slice().sort((x, y) => x - y),
    q = (x: number) => a[Math.ceil(a.length * x) - 1] ?? null;
  return { n: a.length, min: a[0], median: q(0.5), p95: q(0.95), p99: q(0.99), max: a.at(-1) };
}
function frames(a: number[], budget: number, interval=budget) {
  const elapsed = a.reduce((s, x) => s + x, 0);
  return {
    ...stats(a),
    elapsed,
    fps: (a.length * 1000) / elapsed,
    overBudget: a.filter((x) => x > budget + 0.5).length / a.length,
    missedEstimate: a.reduce((s, x) => s + Math.max(0, Math.round(x / interval) - 1), 0),
  };
}
function request(w: Worker, data: unknown, signal: AbortSignal, transfer: Transferable[] = []) {
  return new Promise<any>((resolve, reject) => {
    const end = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
    };
    const cancel = () => {
      end();
      reject(Error('Тест прерван'));
    };
    const timer = setTimeout(cancel, 180000);
    signal.addEventListener('abort', cancel);
    w.onmessage = (e) => {
      end();
      resolve(e.data);
    };
    w.onerror = (e) => {
      end();
      reject(Error(e.message || 'Worker'));
    };
    w.postMessage(data, transfer);
  });
}
export default function Benchmark() {
  const [step, status] = useState(''),
    [json, report] = useState(''),
    [note, setNote] = useState(''),
    [target, fps] = useState(60),
    [result, summary] = useState(''),
    [lite, quality] = useState(false);
  const stop = useRef<AbortController | null>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  async function run(long: boolean) {
    if (stop.current) return;
    const ctrl = new AbortController(),
      signal = ctrl.signal;
    stop.current = ctrl;
    const cancel = () => ctrl.abort();
    const lost = () => {
      output.contextLost = true;
      cancel();
    };
    const start = now(),
      budget = 1000 / target;
    const output: Record<string, any> = {
      version: 2,
      build: __BUILD__,
      note,
      viewport: [innerWidth, innerHeight],
      seed: 42,
      requestedFPS: target,
      long,
      profile: lite ? 'Performance' : 'Beauty',
      backend: 'WebGL2',
      camera: 'TV',
      weather: 'clear',
      contextLost: false,
      isolated: crossOriginIsolated,
      shared: typeof SharedArrayBuffer !== 'undefined',
      simd: WebAssembly.validate(
        new Uint8Array([
          0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11,
        ]),
      ),
      gpuMs: null,
      memory: null,
      reason: 'GPU timing and retained memory not instrumented',
      errors: [],
      scenes: [],
      runs: [],
    };
    const check = () => {
      if (signal.aborted) throw Error('Прервано. Оставьте вкладку открытой.');
    };
    const el = canvas.current!;
    document.addEventListener('visibilitychange', cancel);
    el.addEventListener('webglcontextlost', lost);
    let observer: PerformanceObserver | undefined,
      count = 0;
    status('Частота браузера');
    report('');
    summary('');
    try {
      if (typeof PerformanceObserver !== 'undefined' && PerformanceObserver.supportedEntryTypes?.includes('longtask')) {
        observer = new PerformanceObserver((l) => (count += l.getEntries().length));
        observer.observe({ entryTypes: ['longtask'] });
      }
      await raf();
      let prev = await raf(),
        base = prev;
      const cadence: number[] = [];
      while (prev - base < 2000) {
        check();
        const t = await raf();
        cadence.push(t - prev);
        prev = t;
      }
      const interval=stats(cadence).median||budget;
      output.raf = frames(cadence, budget,interval);
      output.frameIntervalMs=interval;
      output.interpolated=true;
      const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
      try {
        output.webGPUAdapter = !!(await gpu?.requestAdapter());
      } catch {
        output.webGPUAdapter = false;
      }
      status('Прогнозы · 400 матчей');
      const url = new URL('./data/world.json', location.href).href;
      const L = newCareer(await (await fetch(url)).json(), { team: 'SPA', seed: 42, gmName: 'Test' });
      const g = nextUserGame(L)!;
      const worker = new Worker(new URL('../workers/office.worker.ts', import.meta.url), { type: 'module' });
      try {
        for (let i = 0; i < 4; i++) {
          check();
          await raf();
          const t0 = now(),
            so = seasonOdds(L, 'RPL', 400),
            seasonMs = now() - t0;
          const odds = gameOdds(L, g.h, g.a, g.comp, 400);
          output.runs.push({ backend: 'inline', iteration: i, seasonMs, wallMs: now() - t0 });
          for (const rust of i % 2 ? [true, false] : [false, true]) {
            check();
            const t = now(),
              season = pack(L, 'RPL', 400),
              bytes = season.data.byteLength;
            const answer = await request(worker, { id: i, v: 1, season, rust, game: fixture(L, g) }, signal, [
              season.data.buffer,
            ]);
            const wallMs = now() - t;
            const equal =
              JSON.stringify(answer.odds) === JSON.stringify(odds) && JSON.stringify(answer.so) === JSON.stringify(so);
            const { initMs, backend, computeMs, error } = answer;
            output.runs.push({
              backend,
              iteration: i,
              rust,
              wallMs,
              initMs,
              computeMs,
              seasonMs: answer.seasonMs,
              seasonBytes: bytes,
              equal,
              error,
            });
            if (!equal) throw Error('Результаты прогнозов расходятся');
          }
        }
      } finally {
        worker.terminate();
      }
      status(long ? 'Симуляция сезона' : 'Симуляция недели');
      const days = new Worker(new URL('../workers/days.worker.ts', import.meta.url), { type: 'module' });
      try {
        check();
        output.days = await request(days, { url, long }, signal);
      } finally {
        days.terminate();
      }
      status('Загрузка стадиона');
      const { stadium } = await import('../ui/pitch/stadium');
      for (let i = 0; i < (long ? 10 : 2); i++) {
        check();
        status((i % 2 ? 'Управление' : 'Трансляция') + ' · ' + (i + 1) + ' / ' + (long ? 10 : 2));
        const init = now(),
          live = createMatch(L.players, sideOf(L.teams.SPA), sideOf(L.teams.ZEN), {
            detail: true,
            fieldSeed: 42,
            weather: 'clear',
          }),
          f = live.field!;
        const scene = stadium(el, [L.teams.SPA.primary, L.teams.ZEN.primary], lite,undefined,undefined,[L.teams.SPA,L.teams.ZEN]);
        try {
          scene.renderFrame(f.frame(), false);
          const initMs = now() - init,
            intervals: number[] = [],
            submit: number[] = [],
            physics: number[] = [];
          let prevPose=f.frame(),current=f.frame(),out=f.frame();
          let last = await raf(),
            begin = last,
            debt = 0;
          while (last - begin < (long ? 90000 : 5000)) {
            const t = await raf();
            check();
            intervals.push(t - last);
            debt += Math.min(t - last, 150) * 0.03;
            last = t;
            const a = now();
            while (debt >= 1) {
              if (i % 2 && f.ticks % 60 === 0)
                f.control =
                  f.ticks % 120 === 0
                    ? {
                        home: true,
                        x: 0.8,
                        z: 0.3,
                        sprint: true,
                        switch: true,
                        command: { type: 'pass', power: 0.6, expires: f.ticks + 7 },
                      }
                    : undefined;
              live.step();
              prevPose=current;current=f.frame();
              if(out.team.length!==current.team.length)out=f.frame();
              debt--;
            }
            const b = now();
            physics.push(b - a);
            scene.renderFrame(interpolate(prevPose,current,debt,out), false);
            submit.push(now() - b);
          }
          output.scenes.push({
            mode: i % 2 ? 'commands' : 'watch',
            initMs,
            ...frames(intervals, budget,interval),
            submitMs: stats(submit),
            stepBatchMs: stats(physics),
            ticks: f.ticks,
            players: f.men.length,
            ...scene.diagnostics(),
          });
        } finally {
          scene.dispose();
        }
      }
      output.warm = Object.fromEntries(
        ['inline', 'ts', 'wasm'].map((backend) => [
          backend,
          stats(
            output.runs
              .filter(
                (r: { backend: string; iteration: number; rust?: boolean }) =>
                  r.backend === backend && r.iteration > 0 && !(r.rust && backend === 'ts'),
              )
              .map((r: { wallMs: number }) => r.wallMs),
          ),
        ]),
      );
      summary(
        'Браузер ' +
          output.raf.fps.toFixed(1) +
          ' Гц · 3D ' +
          output.scenes[0].fps.toFixed(1) +
          ' FPS · p95 ' +
          output.scenes[0].p95.toFixed(1) +
          ' мс',
      );
    } catch (e) {
      output.errors.push(String(e));
      summary(String(e));
    } finally {
      document.removeEventListener('visibilitychange', cancel);
      el.removeEventListener('webglcontextlost', lost);
      output.longTasks = observer ? count : null;
      observer?.disconnect();
      output.wallMs = now() - start;
      output.resources = performance
        .getEntriesByType('resource')
        .filter((x) => /\.(js|wasm|json)$/.test(x.name))
        .map((x) => [x.name.split('/').pop(), (x as PerformanceResourceTiming).encodedBodySize]);
      report(JSON.stringify(output, null, 2));
      status('');
      stop.current = null;
    }
  }
  return (
    <div className="lab">
      <canvas ref={canvas} hidden={!step} />
      {step ? (
        <div className="running">
          {step}　<button onClick={() => stop.current?.abort()}>Остановить</button>
        </div>
      ) : (
        <>
          <small>FOOTBALL GM 27　 /　 PREVIEW　{__BUILD__}</small>
          <h1>Тест производительности</h1>
          <p>Поверните телефон горизонтально. Оставьте Safari открытым. Результат останется на устройстве.</p>
          <nav>
            <select aria-label="Бюджет кадров" value={target} onChange={(e) => fps(+e.target.value)}>
              {[30, 60, 120].map((v) => (
                <option key={v} value={v}>
                  Цель {v} FPS
                </option>
              ))}
            </select>
            <select aria-label="Качество" value={+lite} onChange={(e) => quality(!!+e.target.value)}>
              <option value="1">Performance</option>
              <option value="0">Beauty</option>
            </select>
            <input placeholder="iOS, режим питания" value={note} onChange={(e) => setNote(e.target.value)} />
          </nav>
          <nav>
            <button className="lime" onClick={() => run(false)}>
              Запустить тест
            </button>
            <button onClick={() => run(true)}>15 минут + сезон</button>
            <a href="?arena=1">К составу</a>
          </nav>
          <p>
            Цель задаёт бюджет кадра. Тест использует доступную частоту браузера. Быстрый прогон включает неделю,
            прогнозы и два фрагмента 11×11.
          </p>
          {json && (
            <>
              <h2>{result}</h2>
              <nav>
                <button
                  onClick={async (e) => {
                    const b = e.currentTarget;
                    try {
                      await navigator.clipboard.writeText(json);
                      b.textContent = 'Скопировано';
                    } catch {
                      document.querySelector('textarea')?.select();
                      b.textContent = 'Скопируйте выделенный текст';
                    }
                  }}
                >
                  Скопировать отчёт
                </button>
                <button
                  onClick={() => {
                    const a = document.createElement('a');
                    a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
                    a.download = 'fgm27-' + __BUILD__ + '.json';
                    a.click();
                    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
                  }}
                >
                  Скачать JSON
                </button>
              </nav>
              <textarea readOnly value={json} />
            </>
          )}
        </>
      )}
    </div>
  );
}
