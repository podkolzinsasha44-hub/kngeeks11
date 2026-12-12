import { useEffect, useState } from 'react';
import { useGame } from '../store/game';
import { fixture, pack, compact, predict } from './forecast';
import type { Odds, SeasonOdds } from '../engine/projection';
import type { League, Game } from '../engine/types';
type Answer = { league: League; ver: number; odds: Odds | null; so: SeasonOdds | null };
const cache = new WeakMap<League, Answer>();
export function useForecast(L: League, g?: Game | null) {
  const ver = useGame((s) => s.ver),
    running = useGame((s) => !!s.sim?.running);
  const [value, set] = useState(() => cache.get(L));
  useEffect(() => {
    if (running) return;
    const hit = cache.get(L);
    if (hit?.ver === ver) {
      set(hit);
      return;
    }
    const t = L.teams[L.user],
      game = g ? fixture(L, g) : undefined;
    let worker: Worker | undefined,
      done = false;
    const finish = (odds: Odds | null, so: SeasonOdds) => {
      if (done) return;
      done = true;
      worker?.terminate();
      clearTimeout(timer);
      const result = { league: L, ver, odds, so: L.comps[t.lg].phase === 'done' ? null : so };
      cache.set(L, result);
      set(result);
    };
    const fallback = () => {
      if (!done) finish(game ? predict(game) : null, compact(pack(L, t.lg))[t.id]);
    };
    const timer = setTimeout(fallback, 10000);
    try {
      worker = new Worker(new URL('./office.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => {
        if (data.v === 1 && data.id === ver) finish(data.odds, data.so[t.id]);
      };
      worker.onerror = fallback;
      const season = pack(L, t.lg);
      worker.postMessage({ v: 1, id: ver, game, season }, [season.data.buffer]);
    } catch {
      fallback();
    }
    return () => {
      done = true;
      clearTimeout(timer);
      worker?.terminate();
    };
  }, [L, ver, running, g?.id]);
  return value?.league === L && value.ver === ver ? value : { odds: null, so: null };
}
