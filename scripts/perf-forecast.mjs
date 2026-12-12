import fs from 'node:fs';
import { newCareer } from '../src/engine/world.ts';
import { gameOdds, seasonOdds } from '../src/engine/projection.ts';
import { nextUserGame } from '../src/engine/season.ts';
import { pack, compact, kernel } from '../src/workers/forecast.ts';
import assert from 'node:assert/strict';
const L = newCareer(JSON.parse(fs.readFileSync('public/data/world.json')), { team: 'SPA', seed: 42, gmName: 'QA' });
const g = nextUserGame(L);
const wasm = await kernel(fs.readFileSync('src/workers/forecast.wasm'));
const base = seasonOdds(L, 'RPL', 400);
for (const [name, fn] of Object.entries({
  original: () => seasonOdds(L, 'RPL', 400),
  packed: () => compact(pack(L, 'RPL', 400)),
  wasm: () => wasm(pack(L, 'RPL', 400)),
  fixture: () => gameOdds(L, g.h, g.a, g.comp, 400),
})) {
  const times = [];
  for (let i = 0; i < 12; i++) {
    const start = performance.now(),
      out = fn(),
      elapsed = performance.now() - start;
    if (name !== 'fixture') assert.deepEqual(out, base);
    if (i >= 3) times.push(+elapsed.toFixed(2));
  }
  console.log(name, times.sort((a, b) => a - b).join(' '), 'median', times[4]);
}
