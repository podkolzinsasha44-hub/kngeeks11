import { expect, it } from 'vitest';
import fs from 'node:fs';
import { newCareer } from '../src/engine/world';
import { gameOdds, seasonOdds } from '../src/engine/projection';
import { compact, pack, kernel, fixture, predict } from '../src/workers/forecast';
import { nextUserGame } from '../src/engine/season';
const world = JSON.parse(fs.readFileSync('public/data/world.json', 'utf8'));
it('matches every club and fixture probability with the original RNG', async () => {
  const wasm = await kernel(Uint8Array.from(fs.readFileSync('src/workers/forecast.wasm')).buffer);
  for (const seed of [42, 314]) {
    const L = newCareer(world, { team: 'SPA', gmName: 'QA', seed });
    for (const lg of ['RPL', 'EPL', 'L2A', 'U17'] as const) {
      const target = seasonOdds(L, lg, 100),
        p = pack(L, lg, 100);
      expect(compact(p)).toEqual(target);
      expect(wasm(p)).toEqual(target);
    }
    const g = nextUserGame(L)!;
    expect(predict(fixture(L, g))).toEqual(gameOdds(L, g.h, g.a, g.comp, 400));
  }
}, 30000);
