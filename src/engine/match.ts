import { Field } from './field';
import type { Frame } from './field';
import { finishBonus, intensity } from './style';
// Match engine: a game is played minute by minute by the eleven players named in each line-up.
// Chances, finishing, cards, injuries and substitutions all depend on the players on the pitch.
// Constants are calibrated against real league totals (scripts/calibrate.ts).
// The engine does not know which club a human manages: both sides go through exactly the same code.

import { next, normal, getState, seedState, useState_ } from './rng';
import { FORMATIONS, PHASE, adjust, condition, familiarity, slotRating, strengthOf, type OnPitch, type Strength } from './lineup';
import type { GameEvent, GameResult, KeeperAttrs, Lineup, OutfieldAttrs, Player, Role, Tactic } from './types';
import { clamp, keeperOvr } from './util';

export const K = {
  /** Shots per team per minute between equal sides. */
  SHOT: 0.132,
  /** Sensitivity of shot volume / chance quality to (attack − defence), per 10 rating points. */
  KS: 0.3,
  KQ: 0.11,
  /** Saturation of the gap, rating points. */
  SAT: 22,
  /** Finishing of the shooter and quality of the keeper, per 10 rating points. */
  KF: 0.12,
  KG: 0.14,
  HOME: 1.13,
  AWAY: 0.9,
  /** Shot quality mix: [share, xG]. */
  MIX: [[0.06, 0.38], [0.24, 0.16], [0.45, 0.07], [0.25, 0.03]] as [number, number][],
  PEN: 0.00145,
  PEN_P: 0.77,
  /** Cards per team per minute at the RPL rate (league multipliers in `LeagueCfg.cards`). */
  YELLOW: 0.0258,
  RED: 0.00092,
  /** Weight of a booked player for the next yellow card: booked players hold back, so a second yellow is rare. */
  Y2: 0.18,
  /** Injuries per player per minute (≈ 0.08 per team per match, most of them minor). */
  INJ: 0.00008,
  SO_P: 0.75,
};
export const MEAN_XG = K.MIX.reduce((s, [w, x]) => s + w * x, 0);

export interface MatchSide {
  links?:Record<string,number>;
  fans?:number;
  tempoPlan?: import('./types').Team['tempoPlan'];
  id: string;
  short: string;
  lineup: Lineup;
  tactic: Tactic;
  /** Coach rating. */
  coach: number;
}

export interface MatchOpts {
  /** Knock-out game: extra time and penalties when level. */
  knockout?: boolean;
  /** First-leg score [this home side, this away side] of a two-legged tie. */
  agg?: [number, number];
  neutral?: boolean;
  /** League playing style (same for both teams): shot volume and finishing multipliers. */
  style?: { shot: number; fin: number };
  /** Refereeing (same for both teams): yellow and red card multipliers. */
  cards?: { y: number; r: number };
  /** Injury rate multiplier (the "injuries and cards" setting, same for both teams). */
  inj?: number;
  fieldSeed?: number;
  durationMinutes?: 4|6|8|10|12|16|20|40|90;
  weather?:import('./football').Weather;
  manager?:string;
  background?:boolean;
  detail?: boolean;
  subs?: number;
}

export interface PStat {
  p: Player;
  id: number;
  home: boolean;
  slot: Role;
  started: boolean;
  /** Minute the player came on / went off. */
  on: number;
  off: number;
  min: number;
  g: number; a: number; sh: number; yc: number; rc: number; sv: number; ga: number;
  rt: number;
}

interface Side {
  in: MatchSide;
  home: boolean;
  on: (OnPitch & { st: PStat; base: number })[];
  bench: Player[];
  str: Strength;
  mul: number;
  goals: number;
  shots: number;
  onT: number;
  xg: number;
  subs: number;
  reds: number;
  stats: PStat[];
}

// Render data is transient. It never advances the career RNG or changes a match.
export type FieldSide = Pick<LiveSide,'tactic'> & {staff?:MatchSide; form?:Lineup['form']; on: Pick<OnPitch,'p'|'slot'|'cond'>[]};
export interface Attempt {
  weather?:MatchOpts["weather"];wear?:number;
  film?: Frame[];
  deflection?: string;
  minute: number;
  home: boolean;
  shooter: number;
  passer?: number;
  penalty: boolean;
  outcome: 'goal'|'save'|'miss';
  shot: GameResult['shotsMap'][number];
  sides: [FieldSide,FieldSide];
}

export interface MatchCheckpoint {
  version: 1;
  seed: number;
  minuteTicks: number;
  H: Side; A: Side;
  m: number; et: boolean; possH:number; possN:number;
  stream: ReturnType<typeof seedState>;
  field: ReturnType<Field['snapshot']>;
  events:GameEvent[]; attempts:Attempt[];
  shotsMap:GameResult['shotsMap']; injuries:GameResult['injuries']; momentum:number[];
}
export interface MatchBox {
  attempts: Attempt[];
  result: GameResult;
  players: PStat[];
  home: MatchSide;
  away: MatchSide;
}

type P = Record<number, Player>;

const fin = (p: Player) => {
  if (p.pos === 'G') return 40;
  const a = p.r as OutfieldAttrs;
  return 0.62 * a.sho + 0.26 * a.att + 0.12 * a.dri;
};
const vis = (p: Player) => {
  if (p.pos === 'G') return 45;
  const a = p.r as OutfieldAttrs;
  return 0.7 * a.pas + 0.2 * a.att + 0.1 * a.dri;
};
export const shooterWeight = (o: OnPitch) =>
  o.slot === 'GK' ? 0 : (PHASE[o.slot][0] * 0.9 + 0.06 + (o.slot === 'CB' ? ((o.p.r as OutfieldAttrs).hea - 60) / 700 : 0)) * Math.exp((fin(o.p) - 70) / 45);
const assistWeight = (o: OnPitch) =>
  o.slot === 'GK' ? 0.02 : (0.25 + PHASE[o.slot][0] * 0.5 + PHASE[o.slot][1] * 0.6) * Math.exp((vis(o.p) - 70) / 20);

/**
 * Attack-vs-defence gap that drives both the engine and the analytic expectation. Very large gaps
 * saturate: a mismatch of 25 rating points is not twice as lopsided as one of 12.
 */
export const gap = (a: Strength, d: Strength) => K.SAT * Math.tanh((0.6 * a.att + 0.4 * a.mid - (0.6 * d.def + 0.4 * d.mid)) / K.SAT);

/** Average finishing of a side weighted by who takes the shots. */
export function finishing(on: OnPitch[]) {
  let w = 0, s = 0;
  for (const o of on) { const x = shooterWeight(o); w += x; s += x * fin(o.p) * o.cond; }
  return w ? s / w : 60;
}

/**
 * Expected goals of both sides before kick-off, from the same formulas the engine plays with.
 * Used for projections; the engine adds what only happens inside a match (cards, fatigue, substitutions).
 */
export function expectedGoals(h: { str: Strength; fin: number }, a: { str: Strength; fin: number }, o: { neutral?: boolean; style?: { shot: number; fin: number } } = {}): [number, number] {
  const one = (x: typeof h, y: typeof h, loc: number) => {
    const g = gap(x.str, y.str) / 10;
    const vol = Math.exp(K.KS * g) * loc * (o.style?.shot ?? 1);
    const p = clamp(MEAN_XG * (o.style?.fin ?? 1) * Math.exp(K.KF * (x.fin - 70) / 10 - K.KG * (y.str.gk - 70) / 10 + K.KQ * g), 0.01, 0.6);
    return 90 * (K.SHOT * vol * p + K.PEN * vol * K.PEN_P);
  };
  return [one(h, a, o.neutral ? 1 : K.HOME), one(a, h, o.neutral ? 1 : K.AWAY)];
}

function mkSide(players: P, s: MatchSide, home: boolean): Side {
  const roles = FORMATIONS[s.lineup.form];
  const stats: PStat[] = [];
  const on: Side['on'] = [];
  s.lineup.xi.forEach((id, i) => {
    const p = players[id];
    if (!p) return;
    const st: PStat = { p, id, home, slot: roles[i], started: true, on: 0, off: 0, min: 0, g: 0, a: 0, sh: 0, yc: 0, rc: 0, sv: 0, ga: 0, rt: 6 };
    stats.push(st);
    const c = condition(p);
    on.push({ p, slot: roles[i], cond: c, base: c, st });
  });
  const side: Side = {
    // An injured or suspended substitute cannot come on, whoever named him.
    in: s, home, on, stats, bench: s.lineup.bench.map((id) => players[id]).filter((p) => p && !p.inj && !(p.susp && p.susp > 0) && p.st !== 'RET'),
    str: { att: 0, mid: 0, def: 0, gk: 0 }, mul: 1, goals: 0, shots: 0, onT: 0, xg: 0, subs: 0, reds: 0,
  };
  refresh(side, 0);
  return side;
}

/** Recomputes fatigue and team strength from the players on the pitch right now. */
function refresh(s: Side, minute: number) {
  for (const o of s.on) {
    const sta = o.p.pos === 'G' ? 95 : (o.p.r as OutfieldAttrs).sta;
    const played = minute - o.st.on;
    const tired = Math.max(0, played - 55) / 45;
    o.cond = o.base * (1 - tired * 0.12 * (1.25 - sta / 100));
  }
  s.str = adjust(strengthOf(s.on), s.in.coach, s.in.tactic);
}

function pickW<T>(arr: T[], w: (x: T) => number, exclude?: T): T | undefined {
  let total = 0;
  for (const x of arr) if (x !== exclude) total += w(x);
  if (total <= 0) return arr.find((x) => x !== exclude);
  let r = next() * total;
  for (const x of arr) {
    if (x === exclude) continue;
    r -= w(x);
    if (r <= 0) return x;
  }
  return arr.find((x) => x !== exclude);
}

const nm = (p: Player) => p.ru ? p.ru.split(' ').slice(-1)[0] : p.ln;
const INJ_TYPES: [string, number, number, number][] = [
  ['Ушиб', 0.26, 2, 10], ['Растяжение мышцы бедра', 0.2, 7, 28], ['Повреждение голеностопа', 0.13, 7, 35],
  ['Травма паха', 0.08, 7, 30], ['Повреждение икроножной мышцы', 0.08, 7, 25], ['Травма колена', 0.08, 14, 80],
  ['Сотрясение', 0.04, 6, 14], ['Травма спины', 0.04, 4, 25], ['Перелом плюсневой кости', 0.03, 40, 80],
  ['Разрыв крестообразных связок', 0.02, 180, 260], ['Болезнь', 0.04, 2, 6],
];
export function rollInjury(id: number) {
  let r = next() * INJ_TYPES.reduce((a, x) => a + x[1], 0);
  for (const [type, w, lo, hi] of INJ_TYPES) {
    r -= w;
    if (r <= 0) {
      const u = next();
      return { id, days: Math.round(lo + (hi - lo) * u * u), type };
    }
  }
  return { id, days: 4, type: 'Ушиб' };
}

export function createMatch(players: P, home: MatchSide, away: MatchSide, o: MatchOpts = {}): LiveMatch {
  const detail = !!o.detail;
  const H = mkSide(players, home, true), A = mkSide(players, away, false);
  const events: GameEvent[] = [];
  const attempts: Attempt[] = [];
  const snapshot = (side: Side): FieldSide => ({
    staff:side.in, form: side.in.lineup.form, tactic: side.in.tactic, on: side.on.map(({p,slot,cond})=>({p,slot,cond})),
  });
  const recordShot = (att: Side, minute: number, shooter: number, penalty: boolean) => {
    const shot = shotsMap[shotsMap.length-1];
    attempts.push({ minute, home: att.home, shooter, penalty, shot,
      outcome: shot.goal ? 'goal' : 'miss', sides: [snapshot(H),snapshot(A)] });
  };
  const shotsMap: GameResult['shotsMap'] = [];
  const injuries: GameResult['injuries'] = [];
  const momentum = new Array(18).fill(0);
  const ev = (e: GameEvent) => { if (detail) events.push(e); };
  const styleShot = o.style?.shot ?? 1, styleFin = o.style?.fin ?? 1;
  const maxSubs = o.subs ?? 5;
  const cardY = o.cards?.y ?? 1, cardR = o.cards?.r ?? 1, injRate = o.inj ?? 1;
  H.mul = o.neutral ? 1 : K.HOME;
  A.mul = o.neutral ? 1 : K.AWAY;
  let possH = 0, possN = 0;
  ev({ m: 0, type: 'kickoff', team: '', text: 'Стартовый свисток' });

  const substitute = (s: Side, out: Side['on'][number], minute: number, forced: boolean, chosen?: Player) => {
    if (s.subs >= maxSubs || !s.bench.length) return false;
    let best: Player | undefined = chosen, bv = chosen ? Infinity : -1;
    if (!chosen) for (const b of s.bench) {
      const v = slotRating(b, out.slot) * condition(b);
      if (v > bv) { bv = v; best = b; }
    }
    if (!best) return false;
    // A tactical change only happens when the reserve is not clearly worse than the tired starter.
    if (!forced && bv < slotRating(out.p, out.slot) * out.cond - 5) return false;
    s.bench = s.bench.filter((b) => b !== best);
    out.st.off = minute;
    out.st.min += minute - out.st.on;
    const st: PStat = { p: best, id: best.id, home: s.home, slot: out.slot, started: false, on: minute, off: 0, min: 0, g: 0, a: 0, sh: 0, yc: 0, rc: 0, sv: 0, ga: 0, rt: 6 };
    s.stats.push(st);
    const c = condition(best);
    s.on[s.on.indexOf(out)] = { p: best, slot: out.slot, cond: c, base: c, st };
    s.subs++;
    ev({ m: minute, type: 'sub', team: s.in.id, players: [best.id, out.p.id], text: `Замена: ${nm(best)} вместо ${nm(out.p)}` });
    return true;
  };

  const sendOff = (s: Side, x: Side['on'][number], minute: number) => {
    x.st.rc = 1;
    x.st.off = minute;
    x.st.min += minute - x.st.on;
    s.on = s.on.filter((y) => y !== x);
    s.reds++;
    // A sent-off keeper is replaced by the reserve keeper at the cost of an outfield player.
    if (x.slot === 'GK') {
      const gkB = s.bench.find((b) => b.pos === 'G');
      const victim = [...s.on].sort((a, b) => PHASE[b.slot][0] - PHASE[a.slot][0])[0];
      if (gkB && victim && s.subs < maxSubs) {
        s.bench = s.bench.filter((b) => b !== gkB);
        victim.st.off = minute; victim.st.min += minute - victim.st.on;
        const st: PStat = { p: gkB, id: gkB.id, home: s.home, slot: 'GK', started: false, on: minute, off: 0, min: 0, g: 0, a: 0, sh: 0, yc: 0, rc: 0, sv: 0, ga: 0, rt: 6 };
        s.stats.push(st);
        const c = condition(gkB);
        s.on[s.on.indexOf(victim)] = { p: gkB, slot: 'GK', cond: c, base: c, st };
        s.subs++;
      } else if (victim) victim.slot = 'GK';
    }
  };

  const goal = (att: Side, dfn: Side, shooter: Side['on'][number], minute: number, text: string, type: GameEvent['type'] = 'goal') => {
    att.goals++;
    shooter.st.g++;
    const keeper = dfn.on.find((x) => x.slot === 'GK');
    if (keeper) keeper.st.ga++;
    let assist: Side['on'][number] | undefined;
    if (type === 'goal' && next() < 0.72) {
      assist = pickW(att.on, assistWeight, shooter);
      if (assist) assist.st.a++;
      if (detail && assist) attempts[attempts.length-1].passer = assist.p.id;
    }
    ev({
      m: minute, type, team: att.in.id, players: assist ? [shooter.p.id, assist.p.id] : [shooter.p.id],
      score: [H.goals, A.goals], text: `${text} ${nm(shooter.p)}${assist ? ` (пас: ${nm(assist.p)})` : ''}`,
    });
  };

  const attack = (att: Side, dfn: Side, minute: number, pushMul: number) => {
    const g = gap(att.str, dfn.str) / 10;
    const vol = Math.exp(K.KS * g) * att.mul * pushMul * intensity(att.in.tempoPlan, minute) * Math.sqrt(intensity(dfn.in.tempoPlan, minute));
    // Penalty
    if (next() < K.PEN * vol * styleShot) {
      const taker = att.on.find((x) => x.p.id === att.in.lineup.pen) ?? [...att.on].sort((a, b) => fin(b.p) - fin(a.p))[0];
      if (taker) {
        att.shots++; taker.st.sh++;
        const p = clamp(K.PEN_P + (fin(taker.p) - 75) * 0.003 - (dfn.str.gk - 75) * 0.003, 0.6, 0.92);
        att.xg += K.PEN_P;
        momentum[Math.min(17, Math.floor((minute - 1) / 5))] += (att.home ? 1 : -1) * K.PEN_P;
        const scored = next() < p;
        if (detail) shotsMap.push({ team: att.in.id, x: 0.885, y: 0.5, goal: scored, xg: K.PEN_P });
        if (detail) recordShot(att,minute,taker.p.id,true);
        if (scored) { att.onT++; goal(att, dfn, taker, minute, 'Гол с пенальти!', 'pen'); return; }
        const keeper = dfn.on.find((x) => x.slot === 'GK');
        if (next() < 0.7) {
          att.onT++;
          if (keeper) keeper.st.sv++;
          if (detail) attempts[attempts.length-1].outcome = 'save';
        }
        ev({ m: minute, type: 'penmiss', team: att.in.id, players: [taker.p.id], text: `${nm(taker.p)} не забивает пенальти` });
      }
    }
    if (next() >= K.SHOT * vol * styleShot) return;
    const shooter = pickW(att.on, shooterWeight);
    if (!shooter) return;
    let r = next(), xg = K.MIX[K.MIX.length - 1][1], kind = K.MIX.length - 1;
    for (let i = 0; i < K.MIX.length; i++) {
      r -= K.MIX[i][0];
      if (r <= 0) { xg = K.MIX[i][1]; kind = i; break; }
    }
    const bonus = finishBonus(shooter.p, shooter.st.started, minute, att.goals === dfn.goals, xg);
    const save = minute > 75 && dfn.on.some(x => x.slot === "GK" && x.p.pos === "G") ? 0.96 : 1;
    const p = clamp(bonus * save * xg * styleFin * Math.exp(K.KF * (fin(shooter.p) * shooter.cond - 70) / 10 - K.KG * (dfn.str.gk - 70) / 10 + K.KQ * g), 0.005, 0.9);
    att.shots++; shooter.st.sh++; att.xg += p;
    momentum[Math.min(17, Math.floor((minute - 1) / 5))] += (att.home ? 1 : -1) * p;
    const scored = next() < p;
    if (detail) {
      const x = kind === 0 ? 0.9 + next() * 0.06 : kind === 1 ? 0.84 + next() * 0.1 : kind === 2 ? 0.76 + next() * 0.14 : 0.62 + next() * 0.14;
      const y = kind <= 1 ? 0.36 + next() * 0.28 : 0.2 + next() * 0.6;
      shotsMap.push({ team: att.in.id, x, y, goal: scored, xg: p });
      recordShot(att,minute,shooter.p.id,false);
    }
    if (scored) {
      att.onT++;
      goal(att, dfn, shooter, minute, kind === 0 ? 'Гол! Выход один на один —' : kind === 3 ? 'Гол дальним ударом!' : 'Гол!');
      return;
    }
    // Missed: on target (save) or off target / blocked.
    if (next() < 0.25 + kind * -0.02 + 0.1) {
      att.onT++;
      const keeper = dfn.on.find((x) => x.slot === 'GK');
      if (keeper) keeper.st.sv++;
      if (detail) attempts[attempts.length-1].outcome = 'save';
      if (kind <= 1) ev({ m: minute, type: 'save', team: dfn.in.id, players: keeper ? [keeper.p.id, shooter.p.id] : [shooter.p.id], text: `${keeper ? nm(keeper.p) : 'Вратарь'} спасает после удара ${nm(shooter.p)}` });
    } else if (kind === 0) {
      ev({ m: minute, type: 'chance', team: att.in.id, players: [shooter.p.id], text: `${nm(shooter.p)} упускает отличный момент` });
    }
  };

  const discipline = (s: Side, minute: number, heat: number) => {
    if (next() < K.YELLOW * cardY * heat) {
      const x = pickW(s.on, (y) => (y.slot === 'GK' ? 0.12 : (112 - (y.p.r as OutfieldAttrs).dis) * (0.6 + PHASE[y.slot][2] * 0.7 + PHASE[y.slot][1] * 0.3) * (y.st.yc ? K.Y2 * cardR : 1)));
      if (x) {
        if (x.st.yc) {
          x.st.yc = 2;
          sendOff(s, x, minute);
          ev({ m: minute, type: 'red', team: s.in.id, players: [x.p.id], text: `Вторая жёлтая — ${nm(x.p)} удалён` });
          return true;
        }
        x.st.yc = 1;
        ev({ m: minute, type: 'yellow', team: s.in.id, players: [x.p.id], text: `Жёлтая карточка: ${nm(x.p)}` });
      }
    }
    if (next() < K.RED * cardR * heat) {
      const x = pickW(s.on, (y) => (y.slot === 'GK' ? 0.25 : (112 - (y.p.r as OutfieldAttrs).dis) * (0.5 + PHASE[y.slot][2])));
      if (x) {
        sendOff(s, x, minute);
        ev({ m: minute, type: 'red', team: s.in.id, players: [x.p.id], text: `Прямая красная: ${nm(x.p)}` });
        return true;
      }
    }
    return false;
  };

  const knocks = (s: Side, minute: number) => {
    if (next() >= K.INJ * 11 * injRate) return false;
    const x = pickW(s.on, (y) => 1.7 - (y.p.pos === 'G' ? 95 : (y.p.r as OutfieldAttrs).sta) / 100 - y.p.fit / 400);
    if (!x) return false;
    injuries.push(rollInjury(x.p.id));
    ev({ m: minute, type: 'injury', team: s.in.id, players: [x.p.id], text: `${nm(x.p)} получает повреждение` });
    if (!substitute(s, x, minute, true)) {
      x.st.off = minute; x.st.min += minute - x.st.on;
      s.on = s.on.filter((y) => y !== x);
      if (x.slot === 'GK' && s.on[0]) s.on[0].slot = 'GK';
    }
    return true;
  };

  /** Planned changes: the most tired or weakest players make way at fixed windows. */
  const changes = (s: Side, opp: Side, minute: number) => {
    const n = minute === 60 ? (next() < 0.55 ? 1 : 2) : minute === 70 ? 1 : minute === 78 ? (next() < 0.5 ? 1 : 2) : minute === 86 ? (next() < 0.5 ? 1 : 0) : minute >= 100 ? 1 : 0;
    for (let i = 0; i < n; i++) {
      const cands = s.on.filter((x) => x.slot !== 'GK' && x.st.started);
      if (!cands.length) return;
      const trailing = s.goals < opp.goals;
      // Score to leave: tired, booked, or simply the weakest link; attackers stay on when chasing the game.
      const out = cands.sort((a, b) => {
        const sc = (y: typeof a) => slotRating(y.p, y.slot) * y.cond - (y.st.yc ? 3 : 0) + (trailing ? PHASE[y.slot][0] * 4 : PHASE[y.slot][2] * 2) + y.st.g * 4;
        return sc(a) - sc(b);
      })[0];
      substitute(s, out, minute, false);
    }
  };

  const minuteTick = (minute: number, extra: boolean) => {
    const diff = H.goals - A.goals;
    const late = minute > 60 ? 1 : 0.4;
    // Game state: the side behind pushes forward and leaves space; the side ahead sits deeper.
    const hPush = diff < 0 ? 1 + 0.13 * late : diff > 0 ? 1 - 0.07 * late : 1;
    const aPush = diff > 0 ? 1 + 0.13 * late : diff < 0 ? 1 - 0.07 * late : 1;
    const tempo = extra ? 0.85 : 1;
    if (!field) {
      const share = H.str.mid / (H.str.mid + A.str.mid);
      possH += clamp(0.5 + (share - 0.5) * 2.2 + (diff < 0 ? 0.03 : diff > 0 ? -0.03 : 0), 0.25, 0.75); possN++;
      if (next() < 0.5) { attack(H, A, minute, hPush * tempo); attack(A, H, minute, aPush * tempo); }
      else { attack(A, H, minute, aPush * tempo); attack(H, A, minute, hPush * tempo); }
    }
    if(field?.inFlight)return;
    const heat = (Math.abs(diff) <= 1 ? 1.05 : 0.85) * (minute > 75 ? 1.25 : minute < 20 ? 0.7 : 1);
    let dirty = false;
    if (!field && discipline(H, minute, heat * (o.neutral ? 1 : 0.94))) dirty = true;
    if (!field && discipline(A, minute, heat * (o.neutral ? 1 : 1.06))) dirty = true;
    if (knocks(H, minute)) dirty = true;
    if (knocks(A, minute)) dirty = true;
    if (minute === 60 || minute === 70 || minute === 78 || minute === 86 || minute === 100 || minute === 110) {
      changes(H, A, minute); changes(A, H, minute); dirty = true;
    }
    if (dirty || minute % 10 === 0) { refresh(H, minute); refresh(A, minute); }
  };

  let et = false, pen: [number, number] | null = null;
  const level = () => H.goals + (o.agg?.[0] ?? 0) === A.goals + (o.agg?.[1] ?? 0);
  const shootout = (): [number, number] => {
    const kick = (s: Side, d: Side, i: number) => {
      const order = [...s.on].filter((x) => x.slot !== 'GK').sort((a, b) => fin(b.p) - fin(a.p));
      const k = order[i % Math.max(1, order.length)] ?? s.on[0];
      const p = clamp(K.SO_P + (fin(k.p) - 72) * 0.004 - (d.str.gk - 72) * 0.005, 0.55, 0.9);
      const ok = next() < p;
      ev({ m: 120, type: 'shootout', team: s.in.id, players: [k.p.id], text: `Серия пенальти: ${nm(k.p)} ${ok ? '— гол' : '— мимо'}` });
      return ok;
    };
    let h = 0, a = 0;
    for (let i = 0; i < 5; i++) {
      if (kick(H, A, i)) h++;
      if (h > a + (5 - i) || a > h + (4 - i)) break;
      if (kick(A, H, i)) a++;
      if (h > a + (4 - i) || a > h + (4 - i)) break;
    }
    for (let i = 5; h === a && i < 40; i++) {
      const hk = kick(H, A, i), ak = kick(A, H, i);
      if (hk) h++;
      if (ak) a++;
    }
    if (h === a) (next() < 0.5 ? h++ : a++);
    return [h, a];
  };

  let box: MatchBox | null = null;
  const finish = () => {
    const total = et ? 120 : 90;
    ev({ m: total, type: 'end', team: '', score: [H.goals, A.goals], text: 'Финальный свисток' });

    // Minutes and ratings
    const all = [...H.stats, ...A.stats];
    for (const s of [H, A]) {
      const opp = s === H ? A : H;
      const won = s.goals > opp.goals, lost = s.goals < opp.goals;
      for (const st of s.stats) {
        if (!st.off && !st.rc) st.min += total - st.on;
        const share = Math.min(1, st.min / 90);
        const back = st.slot === 'GK' || PHASE[st.slot][2] >= 0.7;
        let r = 6 + st.g * 1.0 + st.a * 0.65 + st.sh * 0.05 - (st.yc === 1 ? 0.2 : 0) - (st.rc ? 1.6 : 0) + st.sv * 0.14;
        r += share * ((won ? 0.3 : lost ? -0.3 : 0) + (back ? (opp.goals === 0 ? 0.55 : -0.22 * Math.min(4, opp.goals)) : (s.goals - 1.3) * 0.08));
        r += share * ((st.p.ovr - 72) * 0.012 + normal(0, 0.32));
        st.rt = clamp(Math.round(r * 10) / 10, 3, 10);
      }
    }
    const eligible = all.filter((s) => s.min >= 30);
    const mom = (eligible.length ? eligible : all).sort((a, b) => b.rt - a.rt)[0]?.id ?? 0;

    const result: GameResult = {
      hs: H.goals, as: A.goals, et, pen,
      shH: H.shots, shA: A.shots, onH: H.onT, onA: A.onT,
      xgH: Math.round(H.xg * 100) / 100, xgA: Math.round(A.xg * 100) / 100,
      posH: possN ? possH / possN : 0.5,
      events, mom, shotsMap, injuries, momentum, facts:field?.stats,
    };
    box = { result, players: all, home, away, attempts };
  };

  // The match is played one minute per tick: 1..90, extra time 91..120 in a knock-out game when level, then penalties.
  let m = 1;
  const field = o.fieldSeed===undefined ? undefined : new Field(o.fieldSeed,[snapshot(H),snapshot(A)],s=>{
    const att=s.home?H:A,dfn=s.home?A:H;
    const shooter=att.on.find(r=>r.p.id===s.shooter)!;
    const keeper=dfn.on.find(r=>r.slot==='GK');
    const scorer=shooter.st;
    att.shots++;scorer.sh++;att.xg+=s.xg;
    momentum[Math.min(17,Math.floor((m-1)/5))]+=(s.home?1:-1)*s.xg;
    shotsMap.push({team:att.in.id,x:s.x/105+.5,y:s.z/68+.5,goal:s.outcome==='goal',xg:s.xg});
    if(detail)recordShot(att,m,s.shooter,!!s.penalty);
    const attempt=attempts[attempts.length-1];
    if(attempt){attempt.weather=o.weather;attempt.wear=field?.stats.wear;attempt.outcome=s.outcome;attempt.film=s.film;attempt.deflection=s.deflection;}
    if(s.outcome!=='miss')att.onT++;
    if(s.outcome==='goal'){
      const assist=att.on.find(r=>r.p.id===s.passer);
      if(assist){assist.st.a++;if(attempt)attempt.passer=s.passer}
      scorer.g++;att.goals++;if(keeper)keeper.st.ga++;
      ev({m,type:s.penalty?'pen':'goal',team:att.in.id,players:assist?[s.shooter,assist.p.id]:[s.shooter],score:[H.goals,A.goals],text:(s.penalty?'Гол с пенальти! ':'Гол! ')+nm(shooter.p)+(assist?' · пас '+nm(assist.p):'')});
    }else if(s.outcome==='save'&&keeper){
      keeper.st.sv++;
      ev({m,type:s.penalty?'penmiss':'save',team:dfn.in.id,players:[keeper.p.id,s.shooter],text:nm(keeper.p)+' отражает удар'});
    }else ev({m,type:s.penalty?'penmiss':'chance',team:att.in.id,players:[s.shooter],text:s.deflection?s.deflection+' · '+nm(shooter.p):nm(shooter.p)+' бьёт мимо'});
  }, o, (home,id,type,text,card)=>{
    const side=home?H:A;
    const player=side.on.find(r=>r.p.id===id);
    ev({m,type,text,team:side.in.id,players:player?[id]:[]});
    if(!player||!card||side.on.length<=7)return;
    const red=card==='red'||player.st.yc>0;
    if(card==='yellow')player.st.yc++;
    if(red){sendOff(side,player,m);refresh(side,m);sync()}
    ev({m,type:red?'red':'yellow',team:side.in.id,players:[id],text:(red?'Удалён: ':'Жёлтая карточка: ')+nm(player.p)});
  });
  const minuteEnd = () => {
    if (box) return;
    if (m <= 90) {
      minuteTick(m, false);
      if (m === 45) ev({ m: 45, type: 'half', team: '', score: [H.goals, A.goals], text: 'Перерыв' });
      if (m === 90) {
        if (o.knockout && level()) {
          et = true;
          ev({ m: 90, type: 'half', team: '', score: [H.goals, A.goals], text: 'Основное время — ничья. Дополнительное время' });
        } else { finish(); return; }
      }
    } else {
      minuteTick(m, true);
      if (m === 120) {
        if (level()) pen = shootout();
        finish();
        return;
      }
    }
    m++;
  };

  const sync=()=>field?.sync([snapshot(H),snapshot(A)]);
  // The world may advance between UI frames. Match-only draws must stay private.
  const stream=seedState((o.fieldSeed??0)^0x493aae);
  const closeMinute=()=>{
    const world=getState();
    useState_(stream);
    const refreshAt=m%10===0||m===78||m===86;
    const count=H.subs+A.subs+H.on.length+A.on.length;
    try{minuteEnd()}finally{useState_(world)}
    if(refreshAt||count!==H.subs+A.subs+H.on.length+A.on.length)sync();
    if(field&&!box&&(m===46||m===91||m===106))field.kickoff(m===91);
  };
  const step=()=>{
    if(!field||box)return;
    field.step();
    possH+=Number(field.owner.home);possN++;
    if(field.ticks%field.minuteTicks===0){
      closeMinute();
    }
  };
  const tick=()=>{
    if(!field){minuteEnd();return}
    if(o.background){
      const diff=gap(H.str,A.str);
      possH+=field.compressedMinute(m,diff,gap(A.str,H.str));possN++;
      closeMinute();return;
    }
    const minute=m;
    while(!box&&m===minute)step();
  };
  const sideOfMatch = (home: boolean) => (home ? H : A);
  return {
    get minute() { return box ? (et ? 120 : 90) : m - 1; },
    get done() { return !!box; },
    get box() { return box; },
    events, attempts, field, step,
    checkpoint(){
      if(!field||box||o.fieldSeed===undefined) throw Error('Нет активного матча');
      return structuredClone({version:1 as const,seed:o.fieldSeed,minuteTicks:field.minuteTicks,
        H,A,m,et,possH,possN,stream,field:field.snapshot(),events,shotsMap,injuries,momentum,
        attempts:attempts.map(({film,...a})=>a)});
    },
    restore(data){
      if(!field||field.ticks||data.version!==1||data.seed!==o.fieldSeed||
        data.minuteTicks!==field.minuteTicks||data.H.in.id!==H.in.id||data.A.in.id!==A.in.id||
        data.m!==Math.floor(data.field.ticks/field.minuteTicks)+1) throw Error('Несовместимая контрольная точка');
      const cp=structuredClone(data);
      for(const side of [cp.H,cp.A]){
        for(const row of [...side.stats,...side.on]){
          if(!players[row.p.id])throw Error('Игрок отсутствует в карьере');
          row.p=players[row.p.id];
        }
        side.bench=side.bench.map(p=>players[p.id]);
      }
      Object.assign(H,cp.H);Object.assign(A,cp.A);
      m=cp.m;et=cp.et;possH=cp.possH;possN=cp.possN;
      Object.assign(stream,cp.stream);
      events.splice(0,events.length,...cp.events);attempts.push(...cp.attempts);
      shotsMap.push(...cp.shotsMap);injuries.push(...cp.injuries);Object.assign(momentum,cp.momentum);
      field.restore(cp.field,players);
    },
    score: () => [H.goals, A.goals],
    tick,
    setTactic: (home: boolean, t: Tactic) => {
      const s = sideOfMatch(home);
      if (box || s.in.tactic === t) return;
      s.in = { ...s.in, tactic: t };
      ev({ m: Math.max(1, m - 1), type: 'tactic', team: s.in.id, text: `${s.in.short}: ${t === 'attack' ? 'все вперёд — атака' : t === 'defense' ? 'отходим в оборону' : 'играем в баланс'}` });
      refresh(s, m - 1);sync();
    },
    sub: (home: boolean, outId: number, inId: number) => {
      const s = sideOfMatch(home);
      const out = s.on.find((x) => x.p.id === outId), b = s.bench.find((x) => x.id === inId);
      if (box || field?.inFlight || !out || !b) return false;
      const ok = substitute(s, out, Math.max(1, m - 1), true, b);
      if (ok) { refresh(s, m - 1);sync(); }
      return ok;
    },
    view: (home: boolean) => {
      const s = sideOfMatch(home);
      return { on: s.on.map((x) => ({ p: x.p, slot: x.slot, cond: x.cond, st: x.st })), bench: s.bench, subs: s.subs, maxSubs, tactic: s.in.tactic, shots: s.shots, onT: s.onT, xg: s.xg, reds: s.reds };
    },
    possession: () => (possN ? possH / possN : 0.5),
  };
}

export interface LiveSide {
  on: { p: Player; slot: Role; cond: number; st: PStat }[];
  bench: Player[];
  subs: number;
  maxSubs: number;
  tactic: Tactic;
  shots: number;
  onT: number;
  xg: number;
  reds: number;
}

/** A match in progress that can be played minute by minute and changed from the touchline. */
export interface LiveMatch {
  checkpoint?():MatchCheckpoint;
  restore?(data:MatchCheckpoint):void;
  readonly field?:Field;
  step():void;
  readonly minute: number;
  readonly done: boolean;
  readonly box: MatchBox | null;
  readonly events: GameEvent[];
  readonly attempts: Attempt[];
  score(): number[];
  /** Plays the next minute (extra time and penalties when they are due). */
  tick(): void;
  setTactic(home: boolean, t: Tactic): void;
  /** A substitution from the bench; false when it is not allowed (no changes left, player not there). */
  sub(home: boolean, outId: number, inId: number): boolean;
  view(home: boolean): LiveSide;
  possession(): number;
}

/** Plays a whole match at once. */
export function simulateMatch(players: P, home: MatchSide, away: MatchSide, o: MatchOpts = {}): MatchBox {
  const live = createMatch(players, home, away, o);
  while (!live.done) live.tick();
  return live.box!;
}

export const keeperQuality = (g: Player) => keeperOvr(g.r as KeeperAttrs);
export { familiarity };
