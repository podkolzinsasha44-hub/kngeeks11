import { useState, useDeferredValue } from 'react';
import { useL } from '../../store/game';
import { useNav } from '../../store/nav';
import { squad } from '../../engine/lineup';
import { age } from '../../engine/util';
import { TeamBadge, PlayerRow } from './media';
import { Icon, Sheet } from './shell';
import { money, dateShort, dispName } from '../format';
import { teamGames } from '../../engine/season';
import { club } from '../../engine/ucl';

const normalize = (s:string) => s.toLowerCase().replaceAll('ё','е').trim();
export function Finder(){
  const [open,setOpen]=useState(false);
  return <>
    <button className="press glass rounded-full w-11 h-11 grid place-items-center" aria-label="Быстрый поиск" onClick={()=>setOpen(true)}><Icon name="search" size={20}/></button>
    <Sheet title="Быстрый поиск" open={open} onClose={()=>setOpen(false)}>
      {open && <Results close={()=>setOpen(false)}/>}
    </Sheet>
  </>;
}

function Results({close}:{close:()=>void}){
  const L=useL(), push=useNav(s=>s.push);
  const [query,set]=useState('');
  const q=useDeferredValue(normalize(query));
  const teams=Object.values(L.teams).filter(t=>q?normalize(t.ru+' '+t.name+' '+t.city).includes(q):t.id===L.user).slice(0,5);
  const people=q?Object.values(L.players).filter(p=>p.st!=='RET' && normalize(dispName(p)+' '+p.fn+' '+p.ln).includes(q)):squad(L,L.user);
  const visit=(name:string,id:number|string)=>{close();push(name,{id})};
  return <>
    <div className="choice-search"><Icon name="search" size={18}/><input aria-label="Игрок или клуб" placeholder="Игрок, клуб или город" value={query} onChange={e=>set(e.target.value)}/>
      {query && <button aria-label="Очистить" onClick={()=>set('')}><Icon name="close"/></button>}
    </div>
    {teams.map(t=><button key={t.id} className="finder-team glass press" onClick={()=>visit('team',t.id)}><TeamBadge team={t} size={36}/><b>{t.ru}</b><span>{t.city}</span></button>)}
    {!teams.length && !people.length && <p className="py-6 text-muted">Совпадений нет. Попробуйте часть фамилии.</p>}
    {!!people.length && <p className="desk-caption">{q?'Футболисты':'Мой состав'} · {people.length}</p>}
    {people.sort((a,b)=>b.ovr-a.ovr).slice(0,q?20:people.length).map(p=><PlayerRow key={p.id} p={p} showClub onClick={()=>visit('player',p.id)}/>)}
    {q && people.length>20 && <p className="text-muted text-sm">Первые 20 по рейтингу. Уточните запрос.</p>}
  </>;
}

export function Schedule(){
  const L=useL(), push=useNav(s=>s.push);
  const games=teamGames(L,L.user).filter(g=>!g.played).sort((a,b)=>a.day.localeCompare(b.day)).slice(0,4);
  if(!games.length)return null;
  return <section className="week-strip">{games.map(g=>{
    const home=g.h===L.user,t=club(L,home?g.a:g.h);
    return <button key={g.id} className="press glass" onClick={()=>push('team',{id:t.id})} aria-label={t.ru+' '+dateShort(g.day)}>
      <span>{dateShort(g.day)}</span><TeamBadge team={t} size={29}/><b>{t.short}</b><small>{home?'Дома':'Выезд'}</small>
    </button>
  })}</section>;
}

export function Brief({kind}:{kind:'club'|'finance'|'more'|'history'|'inbox'|'career'|'roster'}){
  const L=useL(),t=L.teams[L.user];
  const roster=kind==='roster'?squad(L,t.id):[];
  const items = {
    club:['Инфраструктура',t.stadium,t.cap.toLocaleString('ru-RU')+' мест','club'],
    finance:['Баланс трансферов',money(L.seasonLog.earned-L.seasonLog.spent),'Сделки текущего сезона','finance'],
    more:[t.ru,L.gm.name,'Репутация · '+L.gm.rep+' / 100','office'],
    history:['Архив клуба',t.ru,'Сезонов в архиве · '+L.history.length,'history'],
    inbox:['Почта клуба','Непрочитанных · '+L.inbox.filter(x=>!x.read).length,'Всего писем · '+L.inbox.length,'mail'],
    career:['Карьера',L.gm.name,'Чемпионств · '+L.gm.titles+'   /   Сезонов · '+L.gm.seasons,'cup'],
    roster:['Основная команда',t.ru,roster.length+' игроков · '+(roster.reduce((s,p)=>s+age(p,L),0)/Math.max(1,roster.length)).toFixed(1)+' года в среднем','roster'],
  }[kind];
  return <div className={'brief brief-'+kind}><div><small>{items[0]}</small><b>{items[1]}</b><span>{items[2]}</span></div>
    {kind==='roster'||kind==='club'||kind==='more'?<TeamBadge team={t} size={54}/>:<Icon name={items[3]} size={48}/>}
  </div>;
}
