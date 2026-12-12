import { newCareer } from '../engine/world';
import { advanceDay } from '../engine/season';
self.onmessage = async ({ data: { url, long } }) => {
  try {
    const L = newCareer(await (await fetch(url)).json(), { seed: 42, team: 'SPA', gmName: 'Test' });
    L.teams.SPA.lineup.auto = true;
    const start = performance.now(),
      season = L.season;
    let days = 0,
      weekMs = 0;
    while (days < 7 || (long && L.season === season)) {
      advanceDay(L);
      days++;
      L.stops.length = 0;
      if (days === 7) weekMs = performance.now() - start;
      if (L.gm.fired) {
        L.gm.fired = false;
        L.owner.trust = 50;
      }
      if (days > 380) throw Error('Season stalled');
    }
    self.postMessage({ weekMs, days, season: L.season, date: L.date, wallMs: performance.now() - start });
  } catch (e) {
    self.postMessage({ error: String(e) });
  }
};
