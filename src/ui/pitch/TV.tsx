import { useEffect, useRef, useState } from 'react';
import { sample, sequence, type Sequence } from '../../engine/broadcast';
import type { Attempt } from '../../engine/match';
import type { Team } from '../../engine/types';
import { dispName } from '../../engine/util';
import { useEffects } from '../effects';
import { Sheet } from '../components/shell';
import './tv.css';

function kits(h:string,a:string){
  const rgb=(s:string)=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
  const dist=(x:string,y:string)=>Math.hypot(...rgb(x).map((n,i)=>n-rgb(y)[i]));
  const home=dist(h,'#258456')<90?'#fefaff':h;
  const away=dist(home,a)<125 || dist(a,'#258456')<90 ? (dist(home,'#ffffff')>210?'#ffffff':'#182864'):a;
  return [home,away];
}

export function TV({clip,H,A,rate=1,paused=false,onEnd,replay=false}:{
  clip:Sequence|null;H:Team;A:Team;rate?:number;paused?:boolean;onEnd:()=>void;replay?:boolean;
}){
  const canvas=useRef<HTMLCanvasElement>(null);
  const title=useRef<HTMLSpanElement>(null);
  const [wide,setWide]=useState(false);
  const [error,setError]=useState(false);
  const lite=useEffects(s=>s.lite);
  const state=useRef({clip,rate,paused,onEnd,wide});
  const colors=kits(H.primary,A.primary);
  useEffect(()=>{state.current={clip,rate,paused,onEnd,wide}});
  useEffect(()=>{
    const el=canvas.current!;
    let disposed=false,frame=0,scene:ReturnType<typeof import('./stadium').stadium>|undefined;
    let active:Sequence|null=null,time=0,last=0,ended=false,dirty=true;
    let lastWide=false;
    const fail=()=>{cancelAnimationFrame(frame);setError(true)};
    const resize=new ResizeObserver(()=>{dirty=true});
    resize.observe(el);
    el.addEventListener('webglcontextlost',fail);
    const step=(ms:number)=>{
      if(disposed||!scene)return;
      const s=state.current,c=s.clip;
      frame=requestAnimationFrame(step);
      if(!c||document.hidden){last=0;return}
      if(active!==c){active=c;time=0;last=0;ended=false;dirty=true}
      if(s.wide!==lastWide){lastWide=s.wide;dirty=true}
      if((s.paused||ended)&&!dirty){last=0;return}
      if(last && ms-last<(lite?40:30) && !dirty)return;
      if(last&&!s.paused)time=Math.min(c.length,time+Math.min(120,ms-last)*s.rate/1000);
      last=ms;dirty=false;
      try{scene.draw(c,time,s.wide)}catch{fail();return}
      const b=sample(c,time);
      const outcome=c.attempt && time>=c.impact ? c.attempt.outcome : undefined;
      const text=outcome==='goal'?'ГОЛ!':outcome==='save'?'Сейв':outcome==='miss'?'Мимо':c.attempt?.penalty?'Пенальти':b.flight>0?'Удар':b.passing?(c.cross && b.owner===c.route[1]?'Навес':'Пас'):'В атаке';
      const label=text+'  ·  '+dispName(outcome==='save'&&c.keeper?c.keeper.p:b.owner.p);
      if(title.current && title.current.textContent!==label)title.current.textContent=label;
      if(!ended&&time>=c.length){ended=true;s.onEnd()}
    };
    import('./stadium').then(({stadium})=>{
      if(disposed)return;
      scene=stadium(el,kits(H.primary,A.primary),lite);frame=requestAnimationFrame(step);
    }).catch(()=>{if(!disposed)fail()});
    return ()=>{disposed=true;resize.disconnect();el.removeEventListener('webglcontextlost',fail);cancelAnimationFrame(frame);scene?.dispose()};
  },[H.primary,A.primary,lite]);
  useEffect(()=>{if(error && clip && !paused){
    const t=setTimeout(()=>state.current.onEnd(),450/rate);return ()=>clearTimeout(t);
  }},[error,clip,paused,rate]);

  return <div className="tv">
    <canvas ref={canvas} aria-label="Поле и игроки в 3D"/>
    <div className="tv-top"><span><i style={{background:colors[0]}}/>{H.short} · {A.short}<i style={{background:colors[1]}}/></span>
      <button onClick={()=>setWide(!wide)} aria-pressed={wide}>{wide?'Общий план':'ТВ-камера'}</button>
    </div>
    {error?<div className="tv-error">3D недоступно · матч идёт в ленте</div>:<>
      <div className="tv-info"><b>{replay?'ПОВТОР':paused?'ПАУЗА':'3D'} · {clip?.minute??1}′</b><span ref={title}>Выход на поле</span></div>
    </>}
  </div>;
}

export function Highlights({shots,H,A,seed}:{shots:Attempt[];H:Team;A:Team;seed:number}){
  const [clip,set]=useState<Sequence|null>(null);
  const [paused,pause]=useState(false);
  const [ended,end]=useState(false);
  function play(a:Attempt){
    set(sequence(seed,a.minute,[H.lineup.form,A.lineup.form],a.sides,.5,a));
    end(false);pause(false);
  }
  if(!shots.length)return null;
  return <>
    <div className="tv-shots hscroll">{shots.map((a,i)=><button key={i} className={'press glass '+a.outcome} onClick={()=>play(a)}>
      ▶ {a.minute}′ · {a.outcome==='goal'?'Гол':a.outcome==='save'?'Сейв':'Мимо'}
    </button>)}</div>
    <Sheet title="Повторы ударов" open={!!clip} onClose={()=>set(null)}>
      {clip && <><TV clip={clip} H={H} A={A} paused={paused} replay onEnd={()=>end(true)}/>
      <div className="tv-controls"><span>{dispName(clip.route[2].p)} · xG {clip.attempt!.shot.xg.toFixed(2)}</span>
        <button className="glass" onClick={()=>ended?play(clip.attempt!):pause(!paused)}>{ended?'Ещё раз':paused?'Играть':'Пауза'}</button></div>
      <div className="tv-shots hscroll">{shots.map((a,i)=><button key={i} className={'glass '+a.outcome} onClick={()=>play(a)}>{a.minute}′ · {a.home?H.short:A.short}</button>)}</div></>}
    </Sheet>
  </>;
}
