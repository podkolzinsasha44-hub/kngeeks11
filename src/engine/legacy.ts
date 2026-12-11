import type { Game, League, Player } from './types';
import type { MatchBox } from './match';
import { age, clamp, dispName } from './util';
import { squad, available } from './lineup';
import { pushNews } from './news';

export const missions = [
  { title: 'Своя школа', goal: 360, unit: 'минут игроков до 22 лет' },
  { title: 'На замке', goal: 3, unit: 'матча без пропущенных голов' },
  { title: 'Ва-банк', goal: 12, unit: 'голов' },
];
export interface Legacy {
  log: { day: string; club: string; text: string }[];
  agents: Record<string, number>;
  records: Record<string, { margin: number; score: string; date: string }>;
  challenge?: { id: number; games: number; count: number };
  promise?: { id: number; starts: number; games: number };
  pair?: { senior: number; junior: number; minutes: number; games: number };
  graduates: number[];
}
export function legacy(L: League): Legacy {
  return L.legacy ??= { log: [], agents: {}, records: {}, graduates: [] };
}

export const agencies = ['Север', 'Орбита', 'Олимп', 'Атлас', 'Пульс', 'Горизонт'];
export const agency = (p: Player) => agencies[Math.abs(p.id) % agencies.length];
export const standing = (L: League, p: Player) => L.legacy?.agents[agency(p)] ?? 0;

function story(L: League, text: string) {
  const d = legacy(L);
  d.log.unshift({ day: L.date, club: L.teams[L.user].ru, text });
  d.log.length = Math.min(d.log.length, 200);
  pushNews(L, { kind: 'milestone', team: L.user, title: text });
}

export function startMission(L: League, id: number) {
  const d = legacy(L);
  if (!missions[id] || d.challenge) return;
  d.challenge = { id, games: 0, count: 0 };
  story(L, 'Совет директоров принял план «' + missions[id].title + '» на шесть матчей');
}

function member(L: League, p?: Player): p is Player {
  return !!p && p.team === L.user && p.st === 'ACT';
}

export function pledge(L: League, p: Player) {
  if (!member(L,p) || !available(p) || legacy(L).promise) return;
  legacy(L).promise = { id: p.id, games: 0, starts: 0 };
  story(L, dispName(p) + ' получает гарантию двух стартов в четырёх доступных матчах');
}

function resolve(L: League, p: Player, kept: boolean) {
  const d = legacy(L);
  delete d.promise;
  d.agents[agency(p)] = clamp(standing(L,p) + (kept ? 1 : -2), -4, 4);
  if (member(L,p)) p.morale = clamp(p.morale + (kept ? 12 : -16), 0, 100);
  const influence = p.pers.lead >= 15 || L.teams[L.user].lineup.cap === p.id ? 4 : 1;
  for (const mate of squad(L,L.user)) {
    if (mate.id !== p.id) mate.morale = clamp(mate.morale + (kept ? influence : -influence), 0, 100);
  }
  story(L, dispName(p) + (kept ? ' получил обещанное место в старте' : ' остался без обещанного игрового времени') +
    '. Мораль партнёров ' + (kept ? '+' : '−') + influence + ' · агентство «' + agency(p) + '» ' + (kept ? '+1' : '−2'));
}

export function depart(L: League, p: Player) {
  const d = L.legacy;
  if (d?.promise?.id === p.id) resolve(L,p,false);
  if (d?.pair && [d.pair.junior,d.pair.senior].includes(p.id)) {
    delete d.pair;
    story(L, 'Наставничество завершено из-за ухода игрока');
  }
}

export function mentor(L: League, senior: Player, junior: Player) {
  const d = legacy(L);
  if (d.pair || !member(L,senior) || !member(L,junior) || age(senior,L)<28 || age(junior,L)>21 || d.graduates.includes(junior.id)) return;
  d.pair = { senior: senior.id, junior: junior.id, minutes: 0, games: 0 };
  story(L, dispName(senior) + ' берёт под опеку ' + dispName(junior));
}

// Called before injuries and suspensions from this fixture are applied.
export function careerMatch(L: League, g: Game, box: MatchBox) {
  if (g.h !== L.user && g.a !== L.user) return;
  const d = legacy(L);
  const { hs, as } = box.result;
  const [gf,ga] = g.h === L.user ? [hs,as] : [as,hs];
  const rival = g.h === L.user ? g.a : g.h;
  if (gf-ga > (d.records[L.user]?.margin ?? 0)) {
    const score = gf + ' : ' + ga + ' · ' + (L.teams[rival] ?? L.ext?.[rival])?.ru;
    d.records[L.user] = { score, margin: gf-ga, date: g.day };
    story(L,'Новый рекорд победы при этом менеджере · ' + score);
  }
  const own = box.players.filter(s => s.p.team === L.user);
  const a = d.promise;
  if (a) {
    const p = L.players[a.id];
    const stat = own.find(s => s.p.id === a.id);
    if (!p) delete d.promise;
    else if (!member(L,p)) depart(L,p);
    else if (stat || available(p)) {
      a.games++;
      if (stat?.started) a.starts++;
      if (a.games === 4) resolve(L,p,a.starts >= 2);
    }
  }
  const b = d.pair;
  if (b) {
    const s = L.players[b.senior], j = L.players[b.junior];
    if (!member(L,s) || !member(L,j)) delete d.pair;
    else {
      b.games++;
      if (own.some(x => x.p.id === s.id)) b.minutes += own.find(x => x.p.id === j.id)?.min ?? 0;
      if (b.minutes >= 180) {
        j.pers.prof = Math.min(20,j.pers.prof+2);
        j.pot = Math.min(99,j.pot+1);
        d.graduates.push(j.id);
        story(L, dispName(j) + ' завершил программу наставничества · профессионализм +2, потенциал +1 (до лимита)');
        delete d.pair;
      } else if (b.games === 8) {
        story(L, dispName(j) + ' не набрал 180 минут с наставником');
        delete d.pair;
      }
    }
  }
  const c = d.challenge;
  if (!c) return;
  c.games++;
  c.count += c.id === 0 ? own.reduce((n,s) => n + (age(s.p,L)<22 ? s.min : 0),0) : c.id === 1 ? Number(!ga) : gf;
  if (c.games === 6) {
    const m = missions[c.id], ok = c.count >= m.goal;
    L.owner.trust = clamp(L.owner.trust + (ok ? 5 : -3),0,100);
    L.gm.rep = clamp(L.gm.rep + (ok ? 2 : -1),0,100);
    story(L,'«' + m.title + '» · ' + c.count + '/' + m.goal + (ok ? ' · доверие +5, репутация +2' : ' · доверие −3, репутация −1'));
    delete d.challenge;
  }
}

export function scoutDay(L: League) {
  const skill = L.teams[L.user].staff.scouting;
  for (const id of L.scouting.shortlist) {
    const p = L.players[id];
    if (!p || p.team === L.user || p.st === 'RET') continue;
    const prev = L.scouting.know[id] ?? 0;
    if (prev >= 1) continue;
    const progress = Math.min(1,prev + (1 + skill) / 60);
    L.scouting.know[id] = progress;
    if (progress === 1) pushNews(L,{kind:'milestone',title:'Готов отчёт скаутов · '+dispName(p),players:[id],team:L.user});
  }
}

export type Scenario = 'classic' | 'crisis' | 'school' | 'investor';
export function scenario(L: League, mode: Scenario) {
  const t = L.teams[L.user];
  if (mode === 'classic') return;
  if (mode === 'crisis') {
    t.budget = 0;
    L.owner.trust = 35;
    story(L,'Антикризисный менеджер · трансферный бюджет заморожен на старте, доверие 35');
  } else if (mode === 'school') {
    t.staff.academy = 5;
    t.budget = Math.round(t.budget/2);
    story(L,'Ставка на молодёжь · половина бюджета вложена в академию высшего уровня');
    startMission(L,0);
  } else {
    t.budget *= 2;
    L.owner.trust = 45;
    story(L,'Новый инвестор удвоил стартовый бюджет · доверие 45');
    startMission(L,2);
  }
}
