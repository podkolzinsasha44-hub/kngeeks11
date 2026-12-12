import { create } from 'zustand';
import type { Game, League } from '../engine/types';
import type { WorldJson, NewCareerOpts } from '../engine/world';
import { upgradeSave, newCareer } from '../engine/world';
import { advanceDay, lastUserBox } from '../engine/season';
import { addExtras } from '../engine/extras';
import { setNations } from '../engine/intl';
import { db, saveLeague, loadLeague, requestPersistence } from '../persistence/db';
import { useNav } from './nav';
import { afterSave, pullIfNewer, pushNow } from './cloud';

export type SimMode = 'day' | 'game' | 'week' | 'event' | 'window' | 'season' | 'date';

export interface SimResult { game: Game; res: 'W' | 'D' | 'L' }
export interface SimState {
  mode: SimMode;
  running: boolean;
  from: string;
  target?: string;
  days: number;
  last?: SimResult | null;
  results: SimResult[];
}

export interface Toast {
  id: number;
  text: string;
  kind?: 'good' | 'bad' | 'info';
}

interface GameState {
  L: League | null;
  ver: number;
  saveId: string | null;
  world: WorldJson | null;
  sim: SimState | null;
  toasts: Toast[];
  loading: boolean;
  touch: () => void;
  loadWorld: () => Promise<WorldJson>;
  start: (opts: NewCareerOpts) => Promise<void>;
  open: (id: string) => Promise<boolean>;
  /** `keepCloud`: the career came from its room, so it is not an unsynced change of this device. */
  setLeague: (L: League, id?: string, opts?: { keepCloud?: boolean }) => void;
  simulate: (mode: SimMode, target?: string, opts?: { watch?: boolean; manual?:boolean }) => Promise<void>;
  stopSim: () => void;
  act: <T>(fn: (L: League) => T) => T;
  save: () => Promise<void>;
  toast: (text: string, kind?: Toast['kind']) => void;
  quit: () => void;
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;
let toastId = 1;

/** Reasons that always stop the simulation, and those that stop the "until the next event" mode. */
const ALWAYS = new Set(['lineup', 'cup', 'ucl', 'season-end', 'rollover', 'intl', 'expiring']);
const EVENT = new Set([...ALWAYS, 'offer', 'injury', 'player']);

export function applyTheme(L: League | null) {
  const root = document.documentElement;
  const t = L ? L.teams[L.user] : null;
  // Very dark club colours would disappear on the dark interface: use the lighter of the two as accent.
  const lum = (hex: string) => { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
  const accent = t ? (lum(t.primary) > 0.16 && lum(t.primary) < 0.93 ? t.primary : lum(t.secondary) > 0.16 && lum(t.secondary) < 0.93 ? t.secondary : '#7fd3ff') : '#3ddc97';
  root.style.setProperty('--accent', accent);
  root.style.setProperty('--team', t?.primary ?? '#0b3d24');
  root.style.setProperty('--team2', t?.secondary ?? '#3ddc97');
}

export const resultOf = (L: League, g: Game): 'W' | 'D' | 'L' => {
  const mine = g.h === L.user ? g.hs ?? 0 : g.as ?? 0, their = g.h === L.user ? g.as ?? 0 : g.hs ?? 0;
  if (mine !== their) return mine > their ? 'W' : 'L';
  if (g.pen) return (g.h === L.user ? g.pen[0] > g.pen[1] : g.pen[1] > g.pen[0]) ? 'W' : 'L';
  return 'D';
};

export const useGame = create<GameState>((set, get) => ({
  L: null,
  ver: 0,
  saveId: null,
  world: null,
  sim: null,
  toasts: [],
  loading: false,
  touch: () => set((s) => ({ ver: s.ver + 1 })),
  loadWorld: async () => {
    const w = get().world;
    if (w) return w;
    const res = await fetch(`${import.meta.env.BASE_URL}data/world.json`);
    const json = (await res.json()) as WorldJson;
    setNations(json.nations);
    set({ world: json });
    return json;
  },
  start: async (opts) => {
    set({ loading: true });
    const w = await get().loadWorld();
    await new Promise((r) => setTimeout(r, 30));
    const L = newCareer(w, opts);
    addExtras(L);
    const id = `career-${Date.now()}`;
    applyTheme(L);
    useNav.getState().reset();
    set({ L, saveId: id, loading: false, ver: get().ver + 1 });
    requestPersistence();
    await saveLeague(id, L);
  },
  open: async (id) => {
    set({ loading: true });
    await get().loadWorld();
    const L = await loadLeague(id);
    if (!L) {
      set({ loading: false });
      return false;
    }
    upgradeSave(L, get().world!);
    addExtras(L);
    applyTheme(L);
    useNav.getState().reset();
    set({ L, saveId: id, loading: false, ver: get().ver + 1 });
    if(L.liveGame!=null&&L.games.some(g=>g.id===L.liveGame&&!g.played)){
      const saved=await db.matches.get(id);
      if(get().L===L)useNav.getState().openModal('match',{interactive:true,id:L.liveGame,restored:true,
        checkpoint:saved?.fixture===L.liveGame?saved.state:undefined});
    }else pullIfNewer();
    return true;
  },
  setLeague: (L, id, opts) => {
    const w = get().world;
    if (w) upgradeSave(L, w);
    addExtras(L);
    applyTheme(L);
    useNav.getState().reset();
    const saveId = id ?? `career-${Date.now()}`;
    set({ L, saveId, ver: get().ver + 1 });
    if (opts?.keepCloud) saveLeague(saveId, L).catch((e) => console.warn('save failed', e));
    else get().save();
  },
  simulate: async (mode, target, opts) => {
    const L = get().L;
    if (!L || get().sim?.running) return;
    if(L.liveGame!=null&&L.games.some(g=>g.id===L.liveGame&&!g.played)){
      useNav.getState().openModal('match',{interactive:true,id:L.liveGame,restored:true});
      return;
    }
    if (L.gm.fired) {
      useNav.getState().go('more', 'career');
      return;
    }
    const sim: SimState = { mode, running: true, from: L.date, target, days: 0, results: [], last: null };
    set({ sim });
    let budgetStart = performance.now();
    let shown = budgetStart;
    // "Watch the match" goes straight to the game: offers and injuries on the way wait in the inbox.
    const stopSet = opts?.watch ? ALWAYS : mode === 'event' || mode === 'week' || mode === 'game' || mode === 'day' ? EVENT : ALWAYS;
    let reason: string | null = null;
    let live: Game | null = null;
    while (get().sim?.running) {
      L.stops = [];
      // "Watch the match": the user's game is not simulated with the day, it is played live from the touchline.
      let rep: ReturnType<typeof advanceDay>;
      try {
        rep = advanceDay(L, { live: !!opts?.watch });
      } catch (e) {
        // An error in the engine must not leave the simulation spinning forever: stop and say so.
        console.error('advanceDay failed', e);
        // The half-played day is not saved: the last save stays as it was.
        set({ sim: null, ver: get().ver + 1 });
        get().toast(`Ошибка симуляции ${L.date}: ${e instanceof Error ? e.message : String(e)}. Перезапустите игру и сообщите разработчику.`, 'bad');
        return;
      }
      if (rep.blocked) { reason = 'lineup'; break; }
      if (rep.live) { live = rep.live; reason = L.stops.find((s) => ALWAYS.has(s)) ?? null; break; }
      sim.days++;
      if (rep.userGame) {
        const r = { game: rep.userGame.game, res: resultOf(L, rep.userGame.game) };
        sim.last = r;
        sim.results.push(r);
      }
      const hit = L.stops.find((s) => stopSet.has(s));
      if (hit) { reason = hit; break; }
      if (L.gm.fired) break;
      if (mode === 'day') break;
      if (mode === 'game' && rep.userGame) break;
      if (mode === 'week' && sim.days >= 7) break;
      if (mode === 'event' && (L.settings.stopOnUserGames || opts?.watch) && rep.userGame) break;
      if (mode === 'window' && !L.windows.some(([a, b]) => L.date >= a && L.date <= b)) break;
      if (mode === 'date' && target && L.date >= target) break;
      if (sim.days > 400) break;
      if (performance.now() - budgetStart > 13) {
        // Only the progress overlay needs intermediate days. Refresh the full career once at the end.
        if (performance.now() - shown > 150) {
          set({ sim: { ...sim } });
          shown = performance.now();
        }
        await new Promise((r) => setTimeout(r, 0));
        budgetStart = performance.now();
      }
    }
    if(live)L.liveMinutes=opts?.manual?(L.settings.matchMinutes??12):90;
    await get().save();
    if(get().L!==L)return;
    set({ sim: null, ver: get().ver + 1 });
    if (live) return useNav.getState().openModal('match', { interactive: true, manual:opts?.manual, id: live.id, after: reason });
    onStop(reason, mode, !!opts?.watch, !!sim.last);
  },
  stopSim: () => {
    const s = get().sim;
    if (s) set({ sim: { ...s, running: false } });
  },
  act: (fn) => {
    const L = get().L!;
    const r = fn(L);
    set({ ver: get().ver + 1 });
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => get().save(), 1200);
    return r;
  },
  save: async () => {
    const { L, saveId } = get();
    if (!L || !saveId) return;
    try {
      await saveLeague(saveId, L);
      afterSave(saveId);
    } catch (e) {
      console.warn('save failed', e);get().toast('Не удалось записать карьеру. Экспортируйте копию в настройках.', 'bad');
    }
  },
  toast: (text, kind = 'info') => {
    const id = toastId++;
    set({ toasts: [...get().toasts, { id, text, kind }] });
    setTimeout(() => set({ toasts: get().toasts.filter((t) => t.id !== id) }), 3400);
  },
  quit: () => {
    const { L, saveId } = get();
    // Closing changes nothing in the career: upload only what is still waiting from the last minutes of play.
    if (L && saveId) saveLeague(saveId, L).catch((e) => console.warn('save failed', e)).then(() => pushNow(false, { L, saveId }));
    applyTheme(null);
    set({ L: null, saveId: null });
  },
}));

function onStop(reason: string | null, mode: SimMode, watch: boolean, played: boolean) {
  const nav = useNav.getState();
  const L = useGame.getState().L!;
  // The match comes first: a trophy, the final table or the inbox would give the score away before the replay.
  if (played && lastUserBox && !L.gm.fired && reason !== 'lineup' && (mode === 'game' || watch) && (watch || L.settings.watchGames)) {
    return nav.openModal('match', { live: true, id: lastUserBox.game.id, after: reason });
  }
  afterStop(reason);
}

/** Where the game goes when the simulation stops for a reason (also after the replay of the match that caused it). */
export function afterStop(reason: string | null) {
  const nav = useNav.getState();
  const game = useGame.getState();
  const L = game.L!;
  if (L.gm.fired) return nav.go('more', 'career');
  if (reason === 'lineup') {
    game.toast('Состав на матч нужно поправить: игрок из старта не может выйти на поле', 'bad');
    return nav.go('roster', undefined, { tab: 'lineup' });
  }
  if (reason === 'cup' || reason === 'ucl') return nav.openModal('celebration', { what: reason });
  if (reason === 'season-end') {
    if (L.comps[L.teams[L.user].lg].champion === L.user) return nav.openModal('celebration', { what: 'title' });
    return nav.go('league');
  }
  if (reason === 'rollover') return nav.go('office', 'inbox');
  if (reason === 'intl') return nav.go('more', 'intl');
  if (reason === 'offer') return nav.go('market', undefined, { tab: 'offers' });
  if (reason === 'expiring') return nav.go('more', 'finance');
}

export function useL(): League {
  useGame((s) => s.ver);
  return useGame.getState().L!;
}
