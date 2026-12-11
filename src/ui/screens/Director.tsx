import { useGame, useL } from '../../store/game';
import { useKeep } from '../keep';
import { available, squad } from '../../engine/lineup';
import { age, dispName } from '../../engine/util';
import { agency, mentor, missions, pledge, startMission } from '../../engine/legacy';
import type { Player } from '../../engine/types';
import { PlayerPhoto } from '../components/media';

export function Director() {
  const L = useL(), t = L.teams[L.user], d = L.legacy;
  const act = useGame(s => s.act);
  const [tab, switchTab] = useKeep('director', -1);
  const [target, choose] = useKeep('target', -1);
  const [old, teach] = useKeep('teacher', -1);
  const [young, learn] = useKeep('student', -1);
  const roster = squad(L,L.user).sort((a,b) => b.pers.lead-a.pers.lead);
  const morale = Math.round(roster.reduce((n,p) => n+p.morale,0)/Math.max(1,roster.length));
  const c = d?.challenge, a = d?.promise, b = d?.pair, best = d?.records[t.id];
  const options = roster.filter(available).sort((p,q) => p.morale-q.morale);
  const seniors = roster.filter(p => age(p,L)>=28);
  const juniors = roster.filter(p => age(p,L)<=21 && !d?.graduates.includes(p.id));
  const pick = (list: Player[], id: number) => list.find(p => p.id===id) ?? list[0];
  const player = pick(options,target), senior = pick(seniors,old), junior = pick(juniors,young);
  const select = (label:string, list:Player[], p:Player, set:(id:number)=>void) =>
    <label>{label}<select value={p.id} onChange={e=>set(Number(e.target.value))}>
      {list.map(x=><option key={x.id} value={x.id}>{dispName(x)} · {age(x,L)} г. · {x.ovr}</option>)}
    </select></label>;
  const name = (id:number) => L.players[id] ? dispName(L.players[id]) : 'Игрок покинул клуб';
  return <section className="director">
    <div className="dir-stats">
      {['Доверие','Мораль','Репутация'].map((x,i)=>{
        const value = Math.round([L.owner.trust,morale,L.gm.rep][i]);
        return <div key={x}>{x} <b>{value}</b><span><i style={{width:value+'%'}}/></span></div>;
      })}
    </div>
    <div className="dir-tabs">
      {['Цели','Команда','Темп','История'].map((x,i)=><button key={x} aria-expanded={tab===i} onClick={()=>switchTab(tab===i?-1:i)}>{x}</button>)}
    </div>
    {tab===-1 && (a || c || b) && <button className="dir-summary" onClick={()=>switchTab(a||b?1:0)}>
      {a ? name(a.id)+' · стартов '+a.starts+'/2' : b ? 'Наставничество · '+b.minutes+'/180 мин' : c && missions[c.id].title+' · '+c.count+'/'+missions[c.id].goal} ›</button>}
    {tab===0 && <article>
      <h3>{c?'Контракт с советом':'Выбери цель на 6 матчей'}</h3>
      <p>Все клубные турниры. Успех даёт +5 доверия и +2 репутации. Провал стоит 3 доверия и 1 репутации. До конца серии цель закреплена.</p>
      {missions.map((m,i)=>c ? c.id===i && <div key={i}><strong>{m.title} · {c.games}/6 матчей</strong><p>{c.count} из {m.goal} · {m.unit}</p></div> :
        <button key={i} onClick={()=>act(l=>startMission(l,i))}><strong>{m.title}</strong> · {m.goal} {m.unit} ›</button>)}
    </article>}
    {tab===1 && <article>
      <h3>Личное обещание</h3>
      {a ? <div>{name(a.id)} · {a.starts}/2 старта · {a.games}/4 матча</div> : player && <>
        {select('Игрок',options,player,choose)}
        <div className="flex items-center gap-3"><PlayerPhoto L={L} p={player}/><div>Мораль {Math.round(player.morale)} · лидерство {player.pers.lead}/20<br/>Агентство «{agency(player)}»</div></div>
        <button className="commit" onClick={()=>act(l=>pledge(l,player))}>Обещать 2 старта за 4 матча</button>
      </>}
      <p>Травмы и дисквалификации ставят отсчёт на паузу. Слово влияет на мораль и зарплатные запросы всех клиентов агентства. Капитаны и лидеры сильнее влияют на партнёров.</p>
      <h3>Наставничество</h3>
      {b ? <div>{name(b.senior)} → {name(b.junior)}<br/>{b.minutes}/180 мин · {b.games}/8 матчей</div> : senior && junior ? <>
        {select('Наставник · 28+',seniors,senior,teach)}
        {select('Подопечный · до 22 лет',juniors,junior,learn)}
        <button className="commit" onClick={()=>act(l=>mentor(l,senior,junior))}>Создать пару</button>
      </> : <p>Нужны ветеран от 28 лет и игрок до 22 лет, ещё не прошедший программу.</p>}
      <p>За 8 матчей подопечному нужно сыграть 180 минут в играх с участием наставника. Награда один раз за карьеру — +2 к профессионализму и +1 к потенциалу до лимита.</p>
    </article>}
    {tab===2 && <article><h3>Когда ускоряемся?</h3>
      <p>В выбранные 30 минут частота атак растёт на 24%, в остальные минуты основного времени падает на 12%. При открытой игре соперник тоже получает больше шансов. План действует до смены.</p>
      {([undefined,'early','late'] as const).map((plan,i)=><button key={i} aria-pressed={t.tempoPlan===plan} onClick={()=>act(()=>{t.tempoPlan=plan})}>
        {['Ровный темп','Стартовый натиск · 1–30′','Штурм в концовке · 61–90′'][i]} {t.tempoPlan===plan && '✓'}</button>)}
    </article>}
    {tab===3 && <article><h3>Хроника карьеры</h3>
      {best && <strong>Крупнейшая победа · {best.score}</strong>}
      {!d?.log.length && <p>Здесь появятся рекорды, обещания и итоги заданий.</p>}
      <div className="max-h-72 overflow-auto">{d?.log.map((x,i)=><div className="chronicle" key={i}><small>{x.day.split('-').reverse().join('.')} · {x.club}</small>{x.text}</div>)}</div>
    </article>}
  </section>;
}
