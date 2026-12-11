import { useState, type ReactNode } from 'react';
import { Icon, Sheet } from './shell';
import { Ovr } from './kit';
import { PlayerPhoto } from './media';
import type { League, Player } from '../../engine/types';
import { age, dispName } from '../../engine/util';
import { ROLE_RU } from '../format';
import type { Scenario } from '../../engine/legacy';

type Entry<T> = { value: T; title: string; detail: string; icon: ReactNode; rating?: number };

function Choice<T extends string | number>({ title, entries, value, choose, search }: {
  title: string; entries: Entry<T>[]; value: T; choose: (v:T) => void; search?: boolean;
}) {
  const [open, show] = useState(false);
  const [query, set] = useState('');
  const current = entries.find(x => x.value === value);
  const normalized = (s:string) => s.trim().toLowerCase().replaceAll('ё','е');
  const results = entries.filter(x => normalized(x.title).includes(normalized(query)));
  const face = (entry: Entry<T>) => <>
    {entry.icon}
    <span className="min-w-0 flex-1">
      <strong className="block">{entry.title}</strong>
      <span className="block text-muted text-[13px]">{entry.detail}</span>
    </span>
    {entry.rating !== undefined && <Ovr v={entry.rating} size={34} />}
  </>;
  return <>
    <button className="choice-trigger press" aria-label={title + ', ' + current?.title} aria-haspopup="dialog" aria-expanded={open} onClick={() => { set(''); show(true); }}>
      {current && face(current)}<Icon name="back" className="-rotate-90" size={18}/>
    </button>
    <Sheet title={title} open={open} onClose={() => show(false)}>
      {search && <div className="choice-search"><Icon name="search" size={19}/>
        <input type="text" placeholder="Поиск по имени" aria-label="Поиск по имени" value={query} onChange={e=>set(e.target.value)} />
        {query && <button aria-label="Очистить" onClick={()=>set('')}><Icon name="close" size={16}/></button>}
      </div>}
      <div className="choice-list">
        {results.map(x => <button key={x.value} className="press" aria-pressed={x.value===value} onClick={()=>{choose(x.value); show(false)}}>
          {face(x)}<span className="choice-check">{x.value===value && <Icon name="check" size={15}/>}</span>
        </button>)}
        {!results.length && <p className="py-5 text-center text-muted">Игроки не найдены</p>}
      </div>
    </Sheet>
  </>;
}

export function PlayerChoice({ title, L, players, current, choose }: {title:string; L:League; players:Player[]; current:Player; choose:(id:number)=>void}) {
  return <div><div className="text-muted text-[13px] mb-1">{title}</div>
    <Choice title={title} search value={current.id} choose={choose} entries={players.map(p=>({
      value:p.id, title:dispName(p), detail:ROLE_RU[p.role] + ' · ' + age(p,L) + ' г.', rating:p.ovr, icon:<PlayerPhoto key={p.id} p={p} L={L} size={40} />
    }))}/>
  </div>;
}

const scenarios: Entry<Scenario>[] = [
  {value:'classic',title:'Классическая карьера',detail:'Обычные условия клуба',icon:<Icon name="cup"/>},
  {value:'crisis',title:'Кризис',detail:'Бюджет 0 · доверие 35',icon:<Icon name="finance"/>},
  {value:'school',title:'Академия',detail:'Академия 5 · половина бюджета · цель U22',icon:<Icon name="roster"/>},
  {value:'investor',title:'Инвестор',detail:'Бюджет ×2 · доверие 45 · цель 12 голов',icon:<Icon name="star"/>},
];
export function ScenarioChoice({ mode, choose }: {mode:Scenario; choose:(v:Scenario)=>void}) {
  return <div className="mb-2"><Choice title="Сценарий карьеры" entries={scenarios} value={mode} choose={choose}/></div>;
}
