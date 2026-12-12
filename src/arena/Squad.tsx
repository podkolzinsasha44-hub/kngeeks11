import {useGame} from '../store/game';
import {useNav} from '../store/nav';
import {nextUserGame} from '../engine/season';
import {club,gameLabel} from '../engine/ucl';
import { kits } from '../ui/pitch/TV';
import { useKeep } from '../ui/keep';
import { lazy, Suspense, useRef, useState, type CSSProperties } from 'react';
import {
  lineupValid,
  available,
  FORMATIONS,
  FORMATION_IDS,
  slotRating,
  teamPower,
  squad,
  setCover,
} from '../engine/lineup';
import { foreignLimit } from '../engine/leagues';
import { foreignOnPitch } from '../engine/ai';
import type { FormationId, League, Player, Lineup } from '../engine/types';
import { createMatch, type LiveMatch } from '../engine/match';
import { sideOf } from '../engine/projection';
import { ATTR_SHORT, dispName, ROLE_RU, money } from '../ui/format';
import { ArenaFace, surname } from '../ui/components/PlayerCard';
import { PlayerPhoto, TeamBadge } from '../ui/components/media';
const Play = lazy(() => import('./Play').then((m) => ({ default: m.Play })));

export function places(form: FormationId) {
  const counts = [1, ...form.split('-').map(Number)];
  return counts.flatMap((count, row) =>
    Array.from({ length: count }, (_, i) => ({
      left: 50 + (count - 1 - 2 * i) * Math.min(16, 44 / count) * (1 - row * 0.034) + '%',
      top: 100 - ((row + 0.5) * 100) / counts.length + '%',
    })),
  );
}
export function Squad({
  L,
  commit,
  close,
  profile,
}: {
  L: League;
  commit?: (lineup: Lineup) => void;
  close?: () => void;
  profile?: (id: number) => void;
}) {
  const strip=useRef<HTMLDivElement>(null);
  const shiftBench=(direction:number)=>{
    const row=strip.current;
    if(row)row.scrollBy({left:direction*Math.max(92,row.clientWidth-105),behavior:'smooth'});
  };
  const t = L.teams[L.user],
    ln = t.lineup,
    roles = FORMATIONS[ln.form],
    positions = places(ln.form);
  const [id, select] = useKeep('arena.selected', ln.xi.at(-1)),
    [swapping, swap] = useState(false),
    [undo, save] = useState<Lineup>(),
    [reserve, toggle] = useState(false);
  const [match, play] = useState<LiveMatch>(),
    [msg, say] = useState('');
  const p = L.players[id ?? -1],
    bench = ln.bench,
    res = squad(L, t.id).filter((q) => !ln.xi.includes(q.id) && !bench.includes(q.id));
  const index = p ? ln.xi.indexOf(p.id) : -1;
  const change = (next: Lineup) => {
    const lim = foreignLimit(L, t.lg);
    if (lim && foreignOnPitch(L, { ...t, lineup: next }) > lim[1]) {
      say('Превышен лимит легионеров');
      return;
    }
    save(structuredClone(ln));
    say('');
    swap(false);
    if (commit) commit(next);
    else t.lineup = next;
  };
  const choose = (q: Player) => {
    if (!swapping || !p || q.id === id) {
      swap(false);
      select(q.id);
      say('');
      return;
    }
    const a = ln.xi.indexOf(p.id),
      b = ln.xi.indexOf(q.id);
    if (a < 0 && b < 0) {
      say('Выберите игрока на поле');
      return;
    }
    const incoming = a < 0 ? p : q,
      outgoing = a < 0 ? q : p;
    if (!available(incoming) || (a >= 0 && b >= 0 && !available(outgoing))) {
      say('Игрок травмирован или дисквалифицирован');
      return;
    }
    const next = structuredClone(ln);
    next.auto = false;
    next.xi = ln.xi.map((x) => (x === q.id ? p.id : x === p.id ? q.id : x));
    if (a < 0 || b < 0) {
      next.bench = bench.map((x) => (x === incoming.id ? outgoing.id : x));
      if (!available(outgoing)) setCover(next, incoming.id, outgoing.id);
      else next.pinned = next.pinned?.filter((x) => x !== outgoing.id);
    }
    change(next);
    select(incoming.id);
  };
  const shape = (form: FormationId) => {
    const left = ln.xi.map((i) => L.players[i]).filter(Boolean);
    if (left.length !== 11) {
      say('Заполните состав в редакторе');
      return;
    }
    const xi = FORMATIONS[form].map((r) => {
      left.sort((a, b) => slotRating(b, r) - slotRating(a, r));
      return left.shift()!.id;
    });
    change({ ...ln, form, xi, auto: false });
  };
  const color = t.primary;
  const fixture=commit?nextUserGame(L):undefined;
  const clubs=commit?[]:Object.values(L.teams).filter(q=>q.lg!=='U17'&&lineupValid(L,q));
  const [away,setAway]=useState(t.id==='ZEN'?'SPA':'ZEN');
  const opponent=fixture?club(L,fixture.h===t.id?fixture.a:fixture.h):L.teams[away];
  const options=clubs.map(q=><option key={q.id} value={q.id}>{q.ru}</option>);
  if (match)
    return (
      <Suspense fallback={<div>Загрузка поля…</div>}>
        <Play teams={[t.id,opponent.id]} quick live={match} home kits={kits(color, opponent.primary)} kitDetails={[t,opponent]} leave={() => play(undefined)} />
      </Suspense>
    );
  const card = (q: Player, i: number) => (
    <button
      key={q?.id ?? 'empty' + i}
      style={positions[i]}
      className="pitchSlot"
      aria-pressed={q?.id === id}
      aria-label={q ? dispName(q) : 'Пустая позиция'}
      disabled={!q}
      onClick={() => choose(q)}
    >
      {q ? <ArenaFace p={q} L={L} team={t} role={roles[i]} /> : '+'}
    </button>
  );
  return (
    <main className="arena27" style={{ '--club': color, '--rows': ln.form.split('-').length + 1 } as CSSProperties}>
      <header>
        <b>
          FGM <i>27</i>
        </b>
        <span>{commit ? 'СОСТАВ' : 'БЫСТРЫЙ МАТЧ'}</span>
        <select aria-label="Схема" value={ln.form} onChange={(e) => shape(e.target.value as FormationId)}>
          {FORMATION_IDS.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
        {undo && (
          <button
            onClick={() => {
              change(undo);
              save(undefined);
            }}
          >
            Отмена
          </button>
        )}
        <div style={{ flex: 1 }} />
        {close ? (
          <><button onClick={()=>useNav.getState().go('office')}>Офис</button><button onClick={close}>Редактор</button></>
        ) : (
          <>
            <a href="?">Карьера</a>
            <a href="?benchmark=1">Тест FPS</a>
          </>
        )}
        <button
          className="lime"
          disabled={!lineupValid(L,t)||!!commit&&!fixture}
          onClick={() =>
            commit?void useGame.getState().simulate('game',undefined,{watch:true,manual:true}):play(
              createMatch(L.players, sideOf(t), sideOf(opponent), { detail: true, fieldSeed: 42, durationMinutes: 6 }),
            )
          }
        >
          Матч 3D　›
        </button>
      </header>
      <section>
        <aside>
          <TeamBadge team={t} size={56} />
          {commit?<h2>{t.ru}</h2>:<select aria-label="Хозяева" value={t.id} onChange={e=>{location.search='?arena=1&team='+encodeURIComponent(e.target.value)}}>{options}</select>}
          <small>СИЛА XI</small>
          <h1>{teamPower(L, t).toFixed(1)}</h1>
          <small>БЮДЖЕТ</small>
          <b>{money(t.budget)}</b>
          <small>
            {commit?(fixture?<>{gameLabel(fixture)}<br/>vs {opponent.ru} · 2×{(L.settings.matchMinutes??12)/2} мин</>:'Нет встречи'):<><label>Соперник · 2×3 мин<select aria-label="Соперник" value={away} onChange={e=>setAway(e.target.value)}>{options.filter(o=>o.key!==t.id)}</select></label></>}
          </small>
        </aside>
        <div className="turf">
          <svg viewBox="0 0 600 400" preserveAspectRatio="none">
            <g fill="none" stroke="#bcead5" strokeOpacity=".47" strokeWidth="2">
              <path d="M70 12H530L593 388H7ZM38 190H562M187 12L181 75H419L413 12M160 388L170 308H430L440 388M246 12V34H354V12M235 388V356H365V388" />
              <ellipse cx="300" cy="190" rx="66" ry="43" />
            </g>
          </svg>
          {roles.map((_, i) => card(L.players[ln.xi[i]], i))}
        </div>
        <article>
          {p && (
            <>
              <PlayerPhoto key={p.id} p={p} L={L} size={62} className="portrait27" />
              <small>
                {t.short}　/　{ROLE_RU[p.role]}　·　{p.ovr} OVR
              </small>
              <h2>{dispName(p)}</h2>
              <small>
                {!available(p)
                  ? 'Недоступен'
                  : index >= 0
                    ? 'На позиции ' + slotRating(p, roles[index]).toFixed(0)
                    : 'Вне старта'}
                　·　{Math.round(p.fit)}%
              </small>
              <div className="attributes">
                {Object.entries(p.r)
                  .filter(([k]) => !['att', 'dis', 'sta', 'hea'].includes(k))
                  .slice(0, 6)
                  .map(([k, v]) => (
                    <div key={k}>
                      {ATTR_SHORT[k]} <b>{v}</b>
                      <i style={{ width: v + '%' }} />
                    </div>
                  ))}
              </div>
              <button
                className="lime"
                onClick={() => {
                  say('');
                  swap(!swapping);
                }}
              >
                {swapping ? 'Выберите цель' : 'Заменить'}
              </button>
              {profile && <button onClick={() => profile(p.id)}>Профиль</button>}
            </>
          )}
          {msg && <div role="alert">{msg}</div>}
        </article>
      </section>
      <footer>
        <button onClick={() => {toggle(!reserve);strip.current?.scrollTo(0,0)}}>
          {reserve ? 'Резерв' : 'Запасные'} ({reserve ? res.length : bench.length}) ⇄
        </button>
        <button className="benchStep" aria-label="Назад по скамейке" onClick={()=>shiftBench(-1)}>‹</button>
        <div ref={strip}>
          {(reserve ? res : bench.map((i) => L.players[i])).filter(Boolean).map((q) => (
            <button key={q.id} aria-pressed={id === q.id} onClick={() => choose(q)}>
              <PlayerPhoto p={q} L={L} size={34} />
              <span>
                <b>{q.ovr}</b> {ROLE_RU[q.role]}
                <br />
                {available(q) ? '' : '× '}
                {surname(q)}
              </span>
            </button>
          ))}
        </div>
        <button className="benchStep" aria-label="Дальше по скамейке" onClick={()=>shiftBench(1)}>›</button>
      </footer>
    </main>
  );
}
