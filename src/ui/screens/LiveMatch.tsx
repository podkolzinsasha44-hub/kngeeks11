import {lazy,Suspense} from 'react'
const Play=lazy(()=>import('../../arena/Play').then(m=>({default:m.Play})))
import { sky } from '../../engine/football';
import { TV,kits } from '../pitch/TV';
import { Playback,readMoments } from './Playback';
import { seekSlice } from '../../engine/moments';
import { HZ,type Frame } from '../../engine/field';

import { Pulse } from '../components/Pulse';
import { memo, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { applyLive, startLive } from '../../engine/season';
import { club, gameLabel } from '../../engine/ucl';
import { db } from '../../persistence/db';
import type { MatchCheckpoint, LiveMatch } from '../../engine/match';
import type { GameEvent, Tactic } from '../../engine/types';
import { useGame, useL } from '../../store/game';
import { Button, Card, cx, Segmented } from '../components/kit';
import { Icon, Sheet } from '../components/shell';
import { PlayerPhoto, TeamBadge } from '../components/media';
import { dateLong, dispName, ROLE_RU } from '../format';
import { horn } from '../sound';

export const EVENT_ICON: Partial<Record<GameEvent['type'], string>> = { corner:'🚩',offside:'⚑',free:'◉',foul:'⚠',goal: '⚽', pen: '⚽', yellow: '🟨', red: '🟥', sub: '🔁', injury: '✚', save: '🧤', chance: '💨', penmiss: '❌', half: '⏸', end: '🏁', shootout: '🎯', kickoff: '▶️', tactic: '📋' };

// One match per game id: a re-render (or React's double rendering in development) never starts it twice.
const running = new WeakMap<object, LiveMatch>();


/**
 * The user's match advances in fixed steps, even while seeking. The user can change the
 * tactic and make substitutions from his bench at any moment. Both teams go through the same engine.
 */
export function LiveMatchScreen({ id, onDone,manualStart=false,checkpoint,restored }: { manualStart?:boolean;checkpoint?:MatchCheckpoint;restored?:boolean;id: number; onDone: () => void }) {
  const L = useL();
  const act = useGame((s) => s.act);
  const toast = useGame((s) => s.toast);
  const g = L.games.find((x) => x.id === id)!;
  const live = useMemo(() => { let m = running.get(g); if (!m) { m = startLive(L, g); if(checkpoint){try{m.restore!(checkpoint)}catch{m=startLive(L,g)}} running.set(g, m); } return m; }, [g]); // eslint-disable-line react-hooks/exhaustive-deps
  const [, setV] = useState(0);
  const [manual,control]=useState(manualStart);
  const [speed,setSpeed]=useState(1);
  const [panel,setPanel]=useState<'speed'|'moments'>();
  const [selected,change]=useState(readMoments);
  const [finishing,complete]=useState(false);
  const [seeking,search]=useState(false);
  const [instant,replay]=useState<Frame[]>();
  const [found,mark]=useState<GameEvent>();
  const seek=()=>{
    setPanel(undefined);replay(undefined);mark(undefined);setPaused(true);search(true);
  };
  const [paused, setPaused] = useState(!!restored);
  const [subOpen, setSubOpen] = useState(false);
  const home = g.h === L.user;
  const H = club(L, g.h), A = club(L, g.a);
  const [field,setShow]=useState(true);
  const [full,expand]=useState(false);
  const [clean,hideControls]=useState(false);
  const [ready,setReady]=useState(false);
  const pitch=live.field!;
  const persist=()=>{
    const {saveId,L:current}=useGame.getState();
    if(current!==L||!saveId||live.done||!pitch.ticks||L.liveGame!==g.id)return;
    void db.matches.put({id:saveId,fixture:g.id,state:live.checkpoint!()}).catch(()=>toast('Не удалось сохранить ход матча','bad'));
  };
  useEffect(()=>{
    if(restored)toast(pitch.ticks?'Матч восстановлен · '+clock:'Нет контрольной точки. Матч начнётся заново');
    const timer=setInterval(persist,8000);
    window.addEventListener('pagehide',persist);
    document.addEventListener('visibilitychange',persist);
    return ()=>{clearInterval(timer);window.removeEventListener('pagehide',persist);document.removeEventListener('visibilitychange',persist)};
  },[live]);
  useEffect(()=>{if(paused&&!manual)persist()},[paused,manual]);
  const controls=live.view(home),me=controls;
  const seconds=Math.floor(pitch.ticks*60/pitch.minuteTicks);
  const clock=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  const interval=paused&&seconds===45*60;

  const finish = () => {
    if(!live.done){
      replay(undefined);setPanel(undefined);setPaused(true);complete(true);search(true);return;
    }
    running.delete(g);
    act((Lg) => applyLive(Lg, g, live.box!));
    void useGame.getState().save();
    onDone();
  };

  useEffect(()=>{
    if(!seeking)return;
    let frame=0;
    const advance=()=>{
      if(!document.hidden){
        const hit=seekSlice(live,finishing?[]:selected,5);
        if(live.done){finish();return}
        if(hit&&!finishing){
          search(false);mark(hit);
          if(field&&hit.type!=='half')replay(pitch.recentPlay());
          return;
        }
        setV(v=>v+1);
      }
      frame=requestAnimationFrame(advance);
    };
    frame=requestAnimationFrame(advance);
    return ()=>cancelAnimationFrame(frame);
  },[seeking,live,selected,field,finishing]);

  useEffect(()=>{
    if(manual||paused||panel||(field&&!ready))return;
    let last=0,frame=0,debt=0,lastPaint=0;
    let displayed=Math.floor(pitch.ticks*60/pitch.minuteTicks);
    let goals=live.score().join();
    const update=(now:number)=>{
      if(document.hidden){last=0;frame=requestAnimationFrame(update);return}
      if(last)debt+=Math.min(250,now-last)*Number(speed)*HZ/1000;
      last=now;
      debt=Math.min(debt,60);const deadline=performance.now()+5;
      while(debt>=1&&!live.done&&performance.now()<deadline){
        live.step();debt--;
        if(pitch.ticks===45*pitch.minuteTicks){setPaused(true);setV(n=>n+1);return}
      }
      if(live.done){finish();return}
      if(displayed!==Math.floor(pitch.ticks*60/pitch.minuteTicks)&&now-lastPaint>=90){
        displayed=Math.floor(pitch.ticks*60/pitch.minuteTicks);
        lastPaint=now;
        const result=live.score().join();
        if(goals!==result&&L.settings.sound)horn();
        goals=result;setV(n=>n+1);
      }
      frame=requestAnimationFrame(update);
    };
    frame=requestAnimationFrame(update);
    return ()=>cancelAnimationFrame(frame);
  },[manual,paused,field,ready,speed,live,panel]);

  const score=live.score();
  const mineGoals = home ? score[0] : score[1], theirGoals = home ? score[1] : score[0];
  const opp = live.view(!home);
  const poss = live.possession();
  const setTactic = (t: Tactic) => { live.setTactic(home, t); setV((v) => v + 1); };
  // The engine appends to one array. Keep the feed stable between events.
  const count=live.events.length;
  const shown=useMemo(()=>live.events.slice(0,count),[live,count]);
  const events = useMemo(() => [...shown].reverse(), [shown]);
  if(manual)return <Suspense fallback={<div>Загрузка поля…</div>}><Play teams={[g.h,g.a]} onPause={persist} onEnd={finish} live={live} home={home} kits={kits(H.primary,A.primary)} kitDetails={[H,A]} leave={()=>{control(false);setReady(false);setPaused(true);if(live.done)finish()}}/></Suspense>
  return (
    <div className={"match-room absolute inset-0 flex flex-col"+(full?" expanded":"")+(full&&clean&&!paused?" clean":"")}>
      <div className="absolute inset-0 opacity-70 pointer-events-none" style={{ background: `linear-gradient(100deg, color-mix(in oklab, ${H.primary} 45%, transparent), transparent 45%, transparent 55%, color-mix(in oklab, ${A.primary} 45%, transparent))` }} />
      <header className="relative pt-safe px-2 shrink-0">
        <div className="flex items-center h-12">
          <button disabled={seeking} onClick={finish} className="press h-11 px-3 flex items-center gap-1 text-[13px] text-muted" aria-label="Досыграть"><Icon name="ff" size={16} /> Итог</button>
          <div className="flex-1 text-center text-[12.5px] text-muted truncate">{gameLabel(g)} · {dateLong(g.day)}<div className="text-[11px] text-muted">{sky[pitch.stats.weather]} · {pitch.stats.strictness>1.12?"Строгий судья":pitch.stats.strictness<.89?"Судья даёт играть":"Обычное судейство"}</div></div>
          <button className="takeControl" disabled={seeking} onClick={()=>{replay(undefined);setPanel(undefined);control(true)}}>Управлять</button>
          <button className="press glass rounded-full px-3 h-11 text-sm" disabled={seeking} onClick={()=>{replay(undefined);setReady(false);setShow(!field)}}>{field?'Лента':'3D'}</button>
        </div>
        <div style={{"--home":H.primary,"--away":A.primary} as import("react").CSSProperties} className="scoreboard grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 pb-2">
          <div className="flex flex-col items-center gap-1 min-w-0"><TeamBadge team={H} size={48} /><div className="font-display uppercase text-[14px] truncate max-w-full">{H.ru}</div></div>
          <div className="text-center">
            <motion.div key={score.join('-')} initial={{ scale: 0.79, opacity: 0.6 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 465, damping: 17 }} className="score-glass num text-[46px] leading-none">{score[0]}:{score[1]}</motion.div>
            <div className="text-[12px] mt-1">{interval ? <span className="text-warn">перерыв</span> : <span className="text-good pulse-soft">{clock}</span>}</div>
          </div>
          <div className="flex flex-col items-center gap-1 min-w-0"><TeamBadge team={A} size={48} /><div className="font-display uppercase text-[14px] truncate max-w-full">{A.ru}</div></div>
        </div>
        <div className="px-3 pb-2">
          <Pulse events={shown} home={g.h} minute={live.minute}/>
          <div className="grid grid-cols-4 gap-1 mt-2 text-center text-[11px] text-muted tnum">
            <div><div className="num text-[14px] text-ink">{Math.round(poss * 100)}–{100 - Math.round(poss * 100)}</div>владение</div>
            <div><div className="num text-[14px] text-ink">{(home ? me : opp).shots}–{(home ? opp : me).shots}</div>удары</div>
            <div><div className="num text-[14px] text-ink">{(home ? me : opp).onT}–{(home ? opp : me).onT}</div>в створ</div>
            <div><div className="num text-[14px] text-ink">{(home ? me : opp).xg.toFixed(1)}–{(home ? opp : me).xg.toFixed(1)}</div>xG</div>
          </div>
        </div>
      </header>

      <div className={field?'tv-stage':'relative flex flex-col flex-1 min-h-0'}>
        {field && <TV H={H} A={A} clip={null} pitch={pitch} instant={instant} paused={!!panel||paused&&!instant} onEnd={()=>replay(undefined)} onReady={()=>setReady(true)} onFail={()=>{replay(undefined);setShow(false);expand(false);toast('3D недоступно · открыта лента','good')}} expand={()=>{expand(!full);hideControls(false)}} full={full} score={score.join(' – ')} clock={interval?'Перерыв':clock} onField={()=>hideControls(v=>!v)}/>}
      <div className="relative scroll flex-1 px-4">
        {interval && (
          <Card className="mt-1 mb-2 border-warn/40">
            <div className="text-[14.5px] font-semibold">Перерыв — время решений</div>
            <div className="text-[12.5px] text-muted mt-0.5 leading-snug">
              {mineGoals > theirGoals ? 'Ведём. Можно отойти в оборону и удержать счёт.' : mineGoals < theirGoals ? 'Проигрываем. Атака даст больше моментов — но и у соперника их станет больше.' : 'Ничья. Можно рискнуть и пойти вперёд.'} Посмотрите на свежесть игроков — уставших стоит заменить.
            </div>
          </Card>
        )}
        <EventFeed events={events} home={g.h}/>
        <div className="h-6" />
      </div>
      </div>

      <div className="relative shrink-0 px-3 pt-2 pb-safe glass-strong rounded-t-[24px]">
        {seeking?<div className="flex justify-between items-center pb-2" role="status">
          <span className="text-sm pulse-soft">{finishing?'Доигрываем':'Ищем момент'} · {clock}</span>
          <Button size="sm" onClick={()=>{search(false);complete(false)}}>Остановить</Button>
        </div>:<>
          {found&&<aside className="moment-found" role="status">
            <span>{EVENT_ICON[found.type]} {found.m}′ · {found.text}</span>
            {instant&&<button onClick={()=>replay(undefined)}>Пропустить</button>}
          </aside>}
          <div className="play-row">
            <Segmented<Tactic> className="flex-1" value={controls.tactic} onChange={setTactic} options={[{ v: 'defense', label: 'Оборона' }, { v: 'balanced', label: 'Баланс' }, { v: 'attack', label: 'Атака' }]} />
            <button className="match-rate glass" aria-label="Скорость матча" onClick={()=>setPanel('speed')}>×{speed} ⌄</button>
          </div>
          <div className="play-row mt-2 mb-2">
            <Button size="sm" onClick={()=>{replay(undefined);mark(undefined);setPaused(!paused)}} icon={<Icon name={paused?'play':'pause'} size={14}/>}>{paused?'Играть':'Пауза'}</Button>
            <Button size="sm" disabled={pitch.inFlight||controls.subs>=me.maxSubs} onClick={()=>{replay(undefined);setPaused(true);setSubOpen(true)}} icon={<Icon name="swap" size={14}/>}>Замена {controls.subs}/{me.maxSubs}</Button>
            <div className="moment-jump">
              <button onClick={seek} aria-label="К следующему моменту"><Icon name="ff" size={16}/>Момент</button>
              <button onClick={()=>setPanel('moments')} aria-label="Настроить моменты">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/></svg>
              </button>
            </div>
          </div>
        </>}
        {panel&&<Playback {...{panel,speed,setSpeed,selected,change,seek}} close={()=>setPanel(undefined)}/>}
      </div>
      {subOpen && <SubSheet live={live} home={home} onClose={() => { setSubOpen(false); setV((v) => v + 1); }} onDone={(text) => toast(text, 'good')} />}
    </div>
  );
}

/** Two taps: who leaves, who comes on. Freshness and the match rating so far help to choose. */
function SubSheet({ live, home, onClose, onDone }: { live: LiveMatch; home: boolean; onClose: () => void; onDone: (text: string) => void }) {
  const L = useL();
  const [out, setOut] = useState<number | null>(null);
  const v = live.view(home);
  // Condition without form and morale: match fitness and the fatigue of this game.
  const fresh = (c: number, p: { form: number; morale: number }) => Math.round(Math.min(100, (c / (1 + p.form * 0.02 + (p.morale - 65) / 3000)) * 100));
  return (
    <Sheet open onClose={onClose} title={out == null ? 'Кого заменить?' : 'Кто выходит?'} full>
      {out == null ? (
        <div className="flex flex-col">
          {v.on.map((x) => {
            const f = fresh(x.cond, x.p);
            return (
              <button key={x.p.id} onClick={() => setOut(x.p.id)} className="press flex items-center gap-3 py-2 border-b border-white/5 text-left">
                <span className="w-9 text-[12px] text-muted">{ROLE_RU[x.slot]}</span>
                <PlayerPhoto L={L} p={x.p} size={36} />
                <div className="flex-1 min-w-0">
                  <div className="truncate text-[14.5px]">{dispName(x.p)} {x.st.yc ? '🟨' : ''}{x.st.g ? ' ⚽'.repeat(Math.min(3, x.st.g)) : ''}</div>
                  <div className="text-[12px] text-muted">{x.p.ovr} · на поле с {x.st.on || 1}'</div>
                </div>
                <span className={cx('num text-[14px]', f < 90 ? 'text-bad' : f < 95 ? 'text-warn' : 'text-good')}>{f}%</span>
              </button>
            );
          })}
          <div className="text-[11.5px] text-muted mt-2">Процент — свежесть с учётом усталости по ходу матча. Если вы не делаете замен, штаб проведёт их сам.</div>
        </div>
      ) : (
        <div className="flex flex-col">
          {v.bench.length ? v.bench.map((p) => (
            <button key={p.id} onClick={() => { const o = live.view(home).on.find((x) => x.p.id === out)!.p; if (live.sub(home, out, p.id)) onDone(`${dispName(p)} вместо ${dispName(o)}`); onClose(); }} className="press flex items-center gap-3 py-2 border-b border-white/5 text-left">
              <PlayerPhoto L={L} p={p} size={36} />
              <div className="flex-1 min-w-0">
                <div className="truncate text-[14.5px]">{dispName(p)}</div>
                <div className="text-[12px] text-muted">{ROLE_RU[p.role]} · {p.ovr} · готовность {Math.round(p.fit)}%</div>
              </div>
            </button>
          )) : <div className="text-muted text-[14px]">На скамейке никого не осталось.</div>}
          <Button variant="ghost" className="mt-3" onClick={() => setOut(null)}>Назад</Button>
        </div>
      )}
    </Sheet>
  );
}

const EventFeed = memo(function EventFeed({events,home}:{events:GameEvent[];home:string}) {
  return (
        <div className="flex flex-col gap-1.5 mt-1">
          {events.map((e, i) => {
            const isHome = e.team === home, neutral = !e.team;
            const big = e.type === 'goal' || e.type === 'pen';
            return (
              <motion.div key={`${e.m}-${events.length - i}-${e.text}`} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className={cx('report-event flex items-center gap-2 rounded-2xl px-3 py-2 text-[14px]', neutral ? 'justify-center text-muted text-[12.5px]' : isHome ? 'glass mr-8' : 'glass ml-8 flex-row-reverse text-right', big && 'goal-row')}>
                {!neutral && <span className="num text-[13px] text-muted w-8 shrink-0">{e.m}'</span>}
                <span className="shrink-0">{EVENT_ICON[e.type] ?? '•'}</span>
                <span className={cx('min-w-0', big && 'font-semibold')}>{e.text}{e.score && big ? <span className="num ml-1.5 text-muted">{e.score[0]}:{e.score[1]}</span> : null}</span>
              </motion.div>
            );
          })}
        </div>
  );
});
