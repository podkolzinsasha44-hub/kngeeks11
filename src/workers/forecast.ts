/// <reference lib="dom" />
import { poissonCdf, ratingOf, sideOf, matchOdds, type SeasonOdds } from '../engine/projection';
import { expectedGoals } from '../engine/match';
import { LEAGUES, rulesOf, styleOf } from '../engine/leagues';
import { sortedTeams } from '../engine/standings';
import type { Game, League, LeagueId, Player } from '../engine/types';

export function fixture(L: League, g: Game) {
  const sides = [g.h, g.a].map((id) => sideOf(L.teams[id] ?? L.ext![id]));
  const players: Record<number, Player> = {};
  for (const { lineup } of sides)
    for (const id of [...lineup.xi, ...lineup.bench]) {
      if (id != null && L.players[id]) players[id] = { ...L.players[id], img: null };
    }
  return { players, sides, opts: { style: styleOf(g), ...rulesOf(L, g) } };
}
export function predict({ players, sides, opts }: ReturnType<typeof fixture>) {
  return matchOdds(players, sides[0], sides[1], opts, 400);
}
// ABI v1. Output: title, top, down, points, place totals. Inputs: standings and game CDFs.
export function pack(L: League, lg: LeagueId, reps = 250) {
  const teams = sortedTeams(L, lg),
    ids = teams.map((t) => t.id),
    n = ids.length,
    cfg = LEAGUES[lg];
  const games = L.games.filter((g) => g.comp === lg && !g.played),
    m = games.length;
  const data = new Float64Array(7 * n + 20 * m);
  const ratings = teams.map((t, i) => {
    data.set([t.rec.pts, t.rec.gf - t.rec.ga], 5 * n + 2 * i);
    return ratingOf(L, t);
  });
  games.forEach((g, i) => {
    const a = ids.indexOf(g.h),
      b = ids.indexOf(g.a);
    const [x, y] = expectedGoals(ratings[a], ratings[b], { style: cfg.style });
    data.set([a, b, ...poissonCdf(x), ...poissonCdf(y)], 7 * n + 20 * i);
  });
  return {
    ids,
    n,
    m,
    reps,
    seed: (Date.parse(L.date) / 86400000) | 0 || 99,
    top: cfg.top,
    down: n - cfg.relegate - cfg.playoff,
    data,
  };
}
export type Packet = ReturnType<typeof pack>;
export function decode({ ids, data, reps }: Packet) {
  const out: Record<string, SeasonOdds> = {};
  ids.forEach((id, i) => {
    const [title, top, down, pts, place] = data.slice(i * 5, i * 5 + 5).map((x) => x / reps);
    out[id] = { title, top, down, pts, place };
  });
  return out;
}
export function compact(packet: Packet) {
  let { seed } = packet;
  const { n, reps, data: v, top, down } = packet;
  const r = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
  const draw = (offset: number) => {
    let k = 0;
    const u = r();
    while (k < 9 && v[offset + k] < u) k++;
    return k;
  };
  const p = new Float64Array(n),
    d = new Float64Array(n);
  v.fill(0, 0, n * 5);
  for (let s = 0; s < reps; s++) {
    for (let i = 0; i < n; i++) {
      p[i] = v[5 * n + 2 * i];
      d[i] = v[5 * n + 2 * i + 1] + r() * 0.5;
    }
    for (let k = n * 7; k < v.length; k += 20) {
      const a = v[k],
        b = v[k + 1],
        diff = draw(k + 2) - draw(k + 11);
      d[a] += diff;
      d[b] -= diff;
      if (diff > 0) p[a] += 3;
      else if (diff < 0) p[b] += 3;
      else {
        p[a]++;
        p[b]++;
      }
    }
    for (let i = 0; i < n; i++) {
      let rank = 0;
      for (let j = 0; j < n; j++)
        if (p[j] > p[i] || (p[j] === p[i] && (d[j] > d[i] || (d[j] === d[i] && j < i)))) rank++;
      const k = i * 5;
      v[k] += +(rank === 0);
      v[k + 1] += +(rank < top);
      v[k + 2] += +(rank >= down);
      v[k + 3] += p[i];
      v[k + 4] += rank + 1;
    }
  }
  return decode(packet);
}
export async function kernel(bytes: ArrayBuffer) {
  const { instance } = await WebAssembly.instantiate(bytes);
  const api = instance.exports as unknown as {
    memory: WebAssembly.Memory;
    buffer(): number;
    forecast(...params: number[]): number;
  };
  return (packet: Packet) => {
    const { n, m, reps, seed, top, down, data } = packet;
    if (n > 32 || m > 1024 || data.length !== 7 * n + 20 * m) throw Error('ABI v1 size');
    const v = new Float64Array(api.memory.buffer, api.buffer(), data.length);
    v.set(data);
    if (api.forecast(n, m, reps, seed, top, down)) throw Error('ABI v1 input');
    data.set(v.subarray(0, n * 5));
    return decode(packet);
  };
}
