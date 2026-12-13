import { Finder, Schedule } from '../components/Desk';
import { Director } from './Director';
import { motion } from 'motion/react';
import { club, gameLabel, UCL, uclOrder, uclStage } from '../../engine/ucl';
import { openUcl } from './Ucl';
import { MATCH_LENGTHS,type MatchLength } from '../../engine/types';
import { SimSheet } from './SimOverlay';
import { useMemo,useState,useEffect } from 'react';
import { useGame, useL } from '../../store/game';
import { useNav } from '../../store/nav';
import { LEAGUES, foreignLimit, isLeague, windowOpen } from '../../engine/leagues';
import { lineupValid, teamPower } from '../../engine/lineup';
import { useForecast } from '../../workers/useForecast';
import { nextUserGame, teamGames } from '../../engine/season';
import { placeOf } from '../../engine/standings';
import { unreadCount } from '../../engine/news';
import { wageBill } from '../../engine/contracts';
import { foreignOnPitch } from '../../engine/ai';
import { resultOf } from '../../store/game';
import { Button, Card, cx, Meter, SectionTitle, Chevron, Pill } from '../components/kit';
import { Screen, Icon } from '../components/shell';
import { TeamBadge } from '../components/media';
import { Ring } from '../components/charts';
import { dateLong, dateShort, dowRu, money, phaseLabel, recordStr, ROLE_RU, seasonLabel } from '../format';
import { SimDock } from './SimOverlay';
import { transferAdvice } from '../../engine/advice';
import { staffLineup } from '../../engine/bestxi';
import { keepFor } from '../keep';
import { surname } from '../components/PlayerCard';
import { PlayerPhoto } from '../components/media';
import { MedicalCard } from '../components/Medical';
import { useReport } from '../calm';

export function Office() {
  const L = useL();
  const push = useNav((s) => s.push);
  const go = useNav((s) => s.go);
  const openModal = useNav((s) => s.openModal);
  const t = L.teams[L.user];
  const ng = nextUserGame(L);
  const lim = foreignLimit(L, t.lg);
  const opp = ng ? club(L, ng.h === L.user ? ng.a : ng.h) : null;
  const {odds,so}=useForecast(L,ng);
  const home = ng?.h === L.user;
  const unread = unreadCount(L);
  const recent = teamGames(L, L.user).filter((g) => g.played).sort((a, b) => (a.day < b.day ? 1 : -1)).slice(0, 5);
  const valid = lineupValid(L, t) && (!lim || foreignOnPitch(L, t) <= lim[1]);
  const cfg = LEAGUES[t.lg];
  const place = placeOf(L, t.id);
  const simulate = useGame((s) => s.simulate);
  const [detail,details]=useState(false),[sheet,show]=useState(false);
  const wide=useMemo(()=>matchMedia('(orientation: landscape)'),[]);
  const [landscape,rotate]=useState(wide.matches);
  useEffect(()=>{const update=()=>rotate(wide.matches);wide.addEventListener('change',update);return ()=>wide.removeEventListener('change',update)},[wide]);
  const start=()=>valid?simulate('game',undefined,{watch:true,manual:true}):go('roster');
  const duration=<select aria-label="Длительность матча" value={L.settings.matchMinutes??12}
    onChange={e=>{const value=Number(e.target.value) as MatchLength;useGame.getState().act(l=>{l.settings.matchMinutes=value})}}>
    {MATCH_LENGTHS.map(n=><option key={n} value={n}>2 × {n/2} мин</option>)}</select>;
  if(landscape&&!detail&&!L.gm.fired){
    const fixture=teamGames(L,L.user).filter(g=>!g.played).sort((a,b)=>a.day.localeCompare(b.day)).slice(1,4);
    return <main className="clubHub">
      <header><TeamBadge team={t} size={38}/><div><h2>{t.ru}</h2><small>{cfg.short} · {dateLong(L.date)}</small></div>
        <button onClick={()=>push('inbox')}>Почта {unread||''}</button>
        <button onClick={()=>details(true)}>Весь офис ›</button></header>
      <section className="fixture glass-strong" style={{backgroundImage:'radial-gradient(ellipse at 0% 40%, '+t.primary+'55, transparent 70%),radial-gradient(ellipse at 100% 30%, '+(opp?.primary??t.primary)+'44, transparent 70%)'}}>
      {ng&&opp?<><small>{gameLabel(ng)} · {dateShort(ng.day)} · {home?'Дома':'В гостях'}</small>
        <div className="duel">{[club(L,ng.h),club(L,ng.a)].map(q=><div key={q.id}><TeamBadge team={q} size={68}/><h2>{q.ru}</h2></div>)}
        <div><b>{odds?Math.round((home?odds.h:odds.a)*100)+'%':'…'}</b><small>Шанс победы</small></div></div>
        <div className="kickOff"><button onClick={start}>{valid?'Играть 3D':'Исправить состав'}</button>{duration}</div>
        <div className="secondary"><button onClick={()=>simulate('game',undefined,{watch:true})}>Смотреть матч</button>
        <button onClick={()=>show(true)}>Симуляция ›</button></div></>:<><h2>{phaseLabel(L)}</h2><button onClick={()=>simulate('event')}>Продолжить сезон ›</button></>}
      </section>
      <aside><button onClick={()=>go('roster')}><span>Состав · {t.lineup.form}</span><b>{teamPower(L,t).toFixed(1)}</b></button>
        <button onClick={()=>go('market')}>Трансферы <b>{money(t.budget)}</b></button>
        <button onClick={()=>go('league')}>{cfg.short} · {place} место <b>{t.rec.pts} оч.</b></button>
        {recent[0]&&<button onClick={()=>openModal('match',{id:recent[0].id})}>Последний матч <b>{recent[0].hs} : {recent[0].as}</b></button>}
        {fixture.map(g=>{
          const against=club(L,g.h===L.user?g.a:g.h);
          return <div key={g.id} className="nextFixture"><small>{dateShort(g.day)}</small>
            <TeamBadge team={against} size={22}/><span className="truncate">{against.ru}</span>
            <small>{g.h===L.user?'Дома':'В гостях'}</small>
          </div>;
        })}
      </aside>
      <SimSheet open={sheet} onClose={()=>show(false)}/>
    </main>
  }
  return (
    <Screen
      title="Офис"
      subtitle={`${L.gm.name} · ${dateLong(L.date)}`}
      right={
        <><Finder/><button onClick={() => push('inbox')} className="press relative w-11 h-11 flex items-center justify-center rounded-full glass" aria-label="Входящие">
          <Icon name="mail" size={21} />
          {!!unread && <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-bad text-white text-[11px] font-semibold flex items-center justify-center">{unread}</span>}
        </button></>
      }
    >
      <div className="lg:grid lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-8 lg:items-start">
      <div className="min-w-0">
      {landscape&&<Button full onClick={()=>details(false)}>‹ К матчу</Button>}
      {/* Hero */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="club-cover flex items-center gap-3">
        <div className="crest-case relative shrink-0">
          <div className="absolute inset-0 blur-2xl opacity-70 rounded-full scale-125" style={{ background: t.primary }} />
          <span className="relative block drop-shadow-[0_8px_16px_rgba(0,0,0,.55)]"><TeamBadge team={t} size={76} /></span>
        </div>
        <div className="min-w-0">
          <div className="club-phase">{cfg.short} · {seasonLabel(L.season)}</div>
          <div className="title-grad font-display uppercase text-[30px] leading-none mt-1 truncate">{t.ru}</div>
          <div className="text-[14px] text-muted mt-1.5">
            {t.rec.gp ? <><span className="num text-ink text-[16px]">{recordStr(t)}</span> · {t.rec.pts} оч. · {place}-е место</> : <>{phaseLabel(L)}</>}
          </div>
          <div className="text-[12.5px] text-faint mt-0.5">Сила старта <span className="num text-ink/80">{teamPower(L, t).toFixed(0)}</span></div>
        </div>
      </motion.div>
      <Director />

      {!valid && (
        <Card className="mb-3 border-bad/40" onClick={() => go('roster', undefined, { tab: 'lineup' })}>
          <div className="flex items-center gap-3">
            <div className="text-2xl">⚠️</div>
            <div className="flex-1 text-[14px]"><b>Состав на матч неполный.</b> Игрок из старта травмирован, дисквалифицирован или превышен лимит на легионеров. Нажмите, чтобы поправить.</div>
            <Chevron />
          </div>
        </Card>
      )}

      {ng && !odds && <div role="status">Расчёт прогноза…</div>}{ng && opp && odds && (
        <div className="match-rim relative rounded-[28px] overflow-hidden p-[1px] shadow-[0_24px_50px_-24px_rgba(0,0,0,.9)]">
          <div className="fixture relative rounded-[27px] p-4 overflow-hidden">
            <div className="flex items-center justify-between gap-2 text-[11.5px] uppercase tracking-[0.14em] text-white/70">
              <span className="truncate">{isLeague(ng.comp) ? `Следующий матч · ${ng.rd}-й тур` : gameLabel(ng)}</span>
              <span className="shrink-0">{dowRu(ng.day)}, {dateShort(ng.day)}</span>
            </div>
            <div className="flex items-center justify-between mt-3">
              <Side id={ng.h} />
              <div className="flex flex-col items-center min-w-0">
                <div className="font-display text-[13px] text-white/60 uppercase tracking-widest">{home ? 'дома' : 'в гостях'}</div>
                <div className="title-grad num text-[40px] leading-none mt-1 drop-shadow-[0_2px_12px_rgba(0,0,0,.5)]">{Math.round((home ? odds.h : odds.a) * 100)}%</div>
                <div className="text-[11px] text-white/60 mt-0.5">шанс победы</div>
                <div className="text-[11px] text-white/50 mt-1 whitespace-nowrap tnum">ничья {Math.round(odds.d * 100)}% · xG {odds.xgH.toFixed(1)}:{odds.xgA.toFixed(1)}</div>
              </div>
              <Side id={ng.a} />
            </div>
            {/* Home win, draw, away win. */}
            <div className="odds-line relative flex h-1.5 rounded-full overflow-hidden mt-3 bg-white/10 gap-[2px]">
              <div style={{ width: `${odds.h * 100}%`, background: `color-mix(in oklab, ${club(L, ng.h).primary} 70%, white 30%)` }} />
              <div style={{ width: `${odds.d * 100}%` }} className="bg-white/35" />
              <div style={{ width: `${odds.a * 100}%`, background: `color-mix(in oklab, ${club(L, ng.a).primary} 70%, white 30%)` }} />
            </div>
            <div className="text-[11.5px] text-white/55 mt-3 leading-snug text-center">Прогноз по текущим составам</div>
            <div className="flex gap-2 mt-3">
              <Button full onClick={start}>Играть 3D</Button>
              {duration}
            </div><div className="flex gap-2 mt-3">
              <Button full onClick={() => simulate('game', undefined, { watch: true })} icon={<Icon name="eye" size={16} />}>Смотреть матч</Button>
              <Button full onClick={() => go('roster', undefined, { tab: 'lineup' })} icon={<Icon name="roster" size={16} />}>Расстановка{t.lineup.auto ? ' · авто' : ''}</Button>
            </div>
          </div>
        </div>
      )}

      <Schedule />
      <BestLineupButton />
      <AdviceCard />
      <MedicalCard L={L} />

      {recent.length > 0 && (
        <div className="flex gap-2 mt-3">
          {recent.reverse().map((g) => {
            const r = resultOf(L, g);
            return (
              <button key={g.id} onClick={() => openModal('match', { id: g.id })} className="press flex-1 glass rounded-xl py-1.5 text-center">
                <div className={cx('text-[11px] font-semibold', r === 'W' ? 'text-good' : r === 'L' ? 'text-bad' : 'text-muted')}>{r === 'W' ? 'В' : r === 'L' ? 'П' : 'Н'}</div>
                <div className="num text-[14px] leading-tight">{g.hs}:{g.as}</div>
                <div className="text-[10px] text-faint">{club(L, g.h === L.user ? g.a : g.h).short}</div>
              </button>
            );
          })}
        </div>
      )}

      {so && (
        <>
          <SectionTitle>Прогноз сезона</SectionTitle>
          <Card onClick={() => go('league')} className="flex items-center justify-around">
            <Ring value={so.title} label={cfg.up ? '1-е место' : 'титул'} color="#e8c26a" />
            <Ring value={so.top} label={cfg.up ? 'выход' : `топ-${cfg.top}`} />
            {(cfg.relegate > 0 || cfg.playoff > 0) && <Ring value={so.down} label="зона вылета" color="#ff5a5f" />}
            <div className="text-center">
              <div className="num text-[24px] leading-none">{so.pts.toFixed(0)}</div>
              <div className="text-[9px] text-muted uppercase tracking-wider mt-1">очков · ~{so.place.toFixed(0)}-е</div>
            </div>
          </Card>
        </>
      )}

      {L.ucl?.table[L.user] ? <UclCard /> : L.ext && <UclWatch />}

      </div>
      <div className="min-w-0 lg:pt-1">
      <SectionTitle className="lg:!mt-0">Руководство</SectionTitle>
      <Card onClick={() => go('more', 'career')}>
        <div className="flex justify-between text-[13px] mb-1.5"><span className="text-muted">Доверие совета директоров</span><span className="num">{L.owner.trust}/100</span></div>
        <Meter value={L.owner.trust} color={L.owner.trust < 30 ? '#ff5a5f' : L.owner.trust < 55 ? '#ffb547' : '#3ddc97'} />
        <div className="text-[13.5px] mt-3"><span className="text-muted">Задача на сезон:</span> {L.owner.goalText}.</div>
      </Card>

      <SectionTitle>Финансы</SectionTitle>
      <Card onClick={() => go('more', 'finance')}>
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <div className="flex justify-between text-[14px]"><span className="text-muted">Бюджет на трансферы</span><span className="num text-[16px]">{money(t.budget)}</span></div>
            <div className="flex justify-between text-[14px] mt-1"><span className="text-muted">Зарплаты</span><span className="num text-[16px]">{money(wageBill(L, t.id))} / {money(t.wageBudget)}</span></div>
          </div>
          <Chevron />
        </div>
        <div className="mt-2 flex gap-1.5 flex-wrap">
          <Pill color={windowOpen(L) ? '#3ddc97' : '#8b98ae'}>{windowOpen(L) ? 'Трансферное окно открыто' : 'Окно закрыто'}</Pill>
          {lim && <Pill>{lim[0] ? `Легионеры: до ${lim[0]} в заявке, ${lim[1]} на поле` : 'Без легионеров'}</Pill>}
        </div>
      </Card>

      {L.inbox.filter((m) => !m.read).slice(0, 3).length > 0 && (
        <>
          <SectionTitle right={<button className="hit text-[13px] accent-text px-1" onClick={() => push('inbox')}>Все</button>}>Входящие</SectionTitle>
          <Card pad={false}>
            {L.inbox.filter((m) => !m.read).slice(0, 3).map((m) => (
              <div key={m.id} onClick={() => push('inbox', { open: m.id })} className="press px-4 py-3 border-b border-white/5 last:border-0">
                <div className="text-[12px] text-muted">{m.from} · {dateShort(m.date)}</div>
                <div className="text-[14.5px] font-medium truncate">{m.title}</div>
              </div>
            ))}
          </Card>
        </>
      )}
      </div>
      </div>
      <SimDock />
    </Screen>
  );
}

/** The club's Champions League at a glance; opens the tournament in the League tab. */
function UclCard() {
  const L = useL();
  const u = L.ucl!;
  const place = useMemo(() => uclOrder(L).indexOf(L.user) + 1, [L.date]); // eslint-disable-line react-hooks/exhaustive-deps
  const r = u.table[L.user];
  const stage = uclStage(L, L.user);
  const next = L.games.filter((g) => g.comp === UCL && !g.played && (g.h === L.user || g.a === L.user)).sort((a, b) => (a.day < b.day ? -1 : 1))[0];
  const opp = next ? club(L, next.h === L.user ? next.a : next.h) : null;
  return (
    <>
      <SectionTitle>Лига чемпионов</SectionTitle>
      <Card onClick={() => openUcl()} className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-2xl grid place-items-center bg-white/8 shrink-0">
          {!r.gp ? <span className="text-[22px]">⭐</span> : u.phase === 'league' || !stage || stage.round < 0 ? <span className="num text-[20px]">{place}</span> : <span className="text-[22px]">{u.champion === L.user ? '🏆' : '⭐'}</span>}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-[15px] font-medium truncate">{!r.gp ? 'Общий этап: 8 матчей' : u.phase === 'league' ? `${place}-е место · ${r.pts} очк. за ${r.gp} матч.` : stage?.round === -1 ? `Общий этап: ${place}-е место` : stage?.text ?? ''}</div>
          <div className="text-[12.5px] text-muted truncate">{next && opp ? `${next.h === L.user ? 'Дома' : 'В гостях'}: «${opp.ru}» · ${dateShort(next.day)}` : u.phase === 'league' ? 'Все матчи общего этапа сыграны' : u.champion ? `Победитель — «${club(L, u.champion).ru}»` : 'Турнир для клуба окончен'}</div>
        </div>
        <Chevron />
      </Card>
    </>
  );
}

/** The Champions League for a club that does not play in it: where it stands and why the club is not there. */
function UclWatch() {
  const L = useL();
  const u = L.ucl;
  const order = useMemo(() => (u ? uclOrder(L) : []), [L.date]); // eslint-disable-line react-hooks/exhaustive-deps
  const me = L.teams[L.user];
  const played = u ? L.games.some((g) => g.comp === UCL && g.played) : false;
  const first = u ? L.games.filter((g) => g.comp === UCL).reduce((m, g) => (g.day < m ? g.day : m), '9999') : '';
  const cup = L.cups[UCL];
  const lead = u && order[0] ? club(L, order[0]) : null;
  const status = !u ? 'Стартует в следующем сезоне'
    : u.champion ? `Победитель — «${club(L, u.champion).ru}»`
    : u.phase === 'ko' && cup ? `Идёт плей-офф: ${cup.rounds[cup.round].name}`
    : played && lead ? `Лидер общего этапа — «${lead.ru}», ${u.table[lead.id].pts} очк.`
    : `Старт ${dateShort(first)} · 36 клубов, жеребьёвка состоялась`;
  const why = me.country === 'RUS'
    ? (L.settings.intlRussia ? 'Чемпион РПЛ сыграет в следующем сезоне' : 'Российские клубы отстранены UEFA — можно вернуть в настройках')
    : 'Ваш клуб не попал в число участников';
  return (
    <>
      <SectionTitle>Лига чемпионов</SectionTitle>
      <Card onClick={() => openUcl()} className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-2xl grid place-items-center bg-white/8 shrink-0">{lead && played ? <TeamBadge team={lead} size={32} /> : <span className="text-[22px]">⭐</span>}</div>
        <div className="flex-1 min-w-0">
          <div className="text-[15px] font-medium truncate">{status}</div>
          <div className="text-[12.5px] text-muted truncate">{why}</div>
        </div>
        <Chevron />
      </Card>
    </>
  );
}

function Side({ id }: { id: string }) {
  const L = useL();
  const push = useNav((s) => s.push);
  const t = club(L, id);
  return (
    <button onClick={() => push('team', { id })} className="fixture-club press relative flex flex-col items-center w-24 min-w-0">
      <span className="relative block">
        <span className="absolute inset-0 blur-xl opacity-50 rounded-full scale-110" style={{ background: t.primary }} />
        <span className="relative block drop-shadow-[0_6px_12px_rgba(0,0,0,.5)]"><TeamBadge team={t} size={62} /></span>
      </span>
      <div className="font-display uppercase text-[14px] mt-1.5 truncate max-w-full">{t.ru}</div>
      <div className="text-[11.5px] text-white/60 tnum">{t.rec.gp ? recordStr(t) : `сила ${teamPower(L, t).toFixed(0)}`}</div>
    </button>
  );
}

/** The single best transfer idea of the moment, with a way into the full advice on the market. */
function AdviceCard() {
  const L = useL();
  const ver = useGame((s) => s.ver);
  const go = useNav((s) => s.go);
  const adv = useReport('staff', () => transferAdvice(L, 3), [L, ver]);
  const top = (adv.windowOpen ? adv.now[0] : adv.free[0]) ?? adv.free[0] ?? adv.now[0];
  if (!top) return null;
  const out = top.replaces != null ? L.players[top.replaces] : null;
  const open = () => { keepFor(useNav.getState().stacks.market[0].key, 'market.tab', 'advice'); go('market'); };
  return (
    <Card className="mt-3" onClick={open}>
      <div className="text-[11px] uppercase tracking-wider text-muted mb-2">Совет по трансферу</div>
      <div className="flex items-center gap-3">
        <PlayerPhoto p={top.p} L={L} size={44} />
        <div className="flex-1 min-w-0">
          <div className="font-semibold text-[15px] truncate">{surname(top.p)} · {top.p.ovr}</div>
          <div className="text-[12.5px] text-muted truncate">{ROLE_RU[top.role]} вместо {out ? surname(out) : 'пустого места'} · {top.fee ? money(top.fee) : 'бесплатно'}</div>
        </div>
        <div className="text-right shrink-0 leading-tight">
          <div className="num text-[17px] text-good">+{top.gain.toFixed(1)}</div>
          <div className="text-[12px] accent-text font-semibold">Все советы →</div>
        </div>
      </div>
    </Card>
  );
}

/** One tap: the staff puts out the strongest available eleven and bench in the current formation. */
function BestLineupButton() {
  const L = useL();
  const act = useGame((s) => s.act);
  const toast = useGame((s) => s.toast);
  const t = L.teams[L.user];
  const best = () => {
    const before = teamPower(L, t);
    act(() => staffLineup(L, t));
    const after = teamPower(L, t);
    toast(after > before + 0.05 ? `Лучший состав: сила ${before.toFixed(1)} → ${after.toFixed(1)}` : `Уже стоит лучший состав (сила ${after.toFixed(1)})`, 'good');
  };
  return (
    <Button full className="mt-3" onClick={best} icon={<Icon name="roster" size={17} />}>
      Лучший состав · сила {teamPower(L, t).toFixed(1)}
    </Button>
  );
}
