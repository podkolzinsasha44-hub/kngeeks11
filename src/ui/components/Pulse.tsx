import { useState } from 'react';
import type { GameEvent } from '../../engine/types';

export function Pulse({events,home,minute}:{events:GameEvent[];home:string;minute:number}){
  const [picked,set]=useState<number|null>(null);
  const duration=minute>90?120:90;
  const moments=events.filter(e=>['goal','pen','yellow','red','injury','penmiss'].includes(e.type));
  const selected=picked===null?undefined:moments[picked];
  return <div className="pulse-track">
    <div className="pulse-rail"><b style={{transform:'scaleX('+Math.min(1,minute/duration)+')'}}/>
      {moments.map((e,i)=><i key={i} data-type={e.type} style={{left:Math.min(100,e.m*100/duration)+'%',top:e.team===home?-6:5}}/>)}
    </div>
    {!!moments.length && <div className="pulse-strip hscroll">
      {moments.map((e,i)=><button key={i} className="press" aria-pressed={i===picked} onClick={()=>set(i===picked?null:i)}>
        <i data-type={e.type}/>{e.m}′ {e.score?e.score.join('–'):e.type==='injury'?'Травма':e.type==='penmiss'?'Промах':'Карточка'}
      </button>)}
    </div>}
    {selected && <div className="pulse-info">{selected.text}</div>}
  </div>;
}
