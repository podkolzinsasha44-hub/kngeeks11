import { compact, kernel, predict, type Packet, type fixture } from './forecast';
import url from './forecast.wasm?url&no-inline';
let wasm: Awaited<ReturnType<typeof kernel>> | undefined;
export type Job = { v: 1; id: number; season: Packet; game?: ReturnType<typeof fixture>; rust?: boolean };
self.onmessage = async ({ data: j }: MessageEvent<Job>) => {
  if (j.v !== 1) return;
  const start = performance.now();
  let initMs = 0,
    error: string | undefined;
  if (j.rust && !wasm) {
    try {
      wasm = await kernel(await (await fetch(url)).arrayBuffer());
    } catch (e) {
      error = String(e);
    }
    initMs = performance.now() - start;
  }
  const backend = j.rust && wasm ? 'wasm' : 'ts';
  const so = (backend === 'wasm' ? wasm! : compact)(j.season);
  const seasonMs = performance.now() - start - initMs;
  const odds = j.game ? predict(j.game) : null;
  self.postMessage({
    id: j.id,
    v: 1,
    backend,
    initMs,
    error,
    seasonMs,
    so,
    odds,
    computeMs: performance.now() - start,
  });
};
