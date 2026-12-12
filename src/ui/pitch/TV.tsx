import type { Field, Frame } from '../../engine/field';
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

function drawRadar(el:HTMLCanvasElement,frame:Frame,colors:string[]){
  const ctx=el.getContext('2d');
  if(!ctx)return;
  ctx.clearRect(0,0,210,136);
  ctx.strokeStyle='#ffffff75';ctx.lineWidth=1.5;
  ctx.strokeRect(1,1,208,134);ctx.strokeRect(0,28,33,80);ctx.strokeRect(177,28,33,80);
  ctx.beginPath();ctx.moveTo(105,0);ctx.lineTo(105,136);ctx.stroke();
  ctx.beginPath();ctx.arc(105,68,18,0,Math.PI*2);ctx.stroke();
  for(const a of frame.team){
    ctx.fillStyle=colors[a.home?0:1];ctx.strokeStyle='#fffd';
    ctx.beginPath();ctx.arc(105+a.x*2,68+a.z*2,3.8,0,Math.PI*2);ctx.fill();ctx.stroke();
  }
  ctx.fillStyle='#ffed60';ctx.fillRect(101+frame.ball.x*2,64+frame.ball.z*2,8,8);
}

export function TV({clip,H,A,rate=1,paused=false,onEnd,replay=false,pitch,onReady,onFail,expand,full,score}:{
  pitch?:Field;onReady?:()=>void;onFail?:()=>void;expand?:()=>void;full?:boolean;score?:string;
  clip:Sequence|null;H:Team;A:Team;rate?:number;paused?:boolean;onEnd:()=>void;replay?:boolean;
}){
  const canvas=useRef<HTMLCanvasElement>(null);
  const radar=useRef<HTMLCanvasElement>(null);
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
    let lastWide=false,previousMap=-Infinity,slow=0;
    const fail=()=>{cancelAnimationFrame(frame);setError(true);onFail?.()};
    const resize=new ResizeObserver(()=>{dirty=true});
    resize.observe(el);
    el.addEventListener('webglcontextlost',fail);
    const step=(ms:number)=>{
      if(disposed||!scene)return;
      const s=state.current,c=s.clip;
      frame=requestAnimationFrame(step);
      if((!c&&!pitch)||document.hidden){last=0;return}
      if(active!==c){active=c;time=0;last=0;ended=false;dirty=true}
      if(s.wide!==lastWide){lastWide=s.wide;dirty=true}
      if((s.paused||ended)&&!dirty){last=0;return}
      if(last && ms-last<(lite?40:30) && !dirty)return;
      // Reduce fill rate only after sustained missed frames, ignoring pauses.
      if(last&&!s.paused&&!dirty&&ms-last<250){
        slow=ms-last>56?slow+1:Math.max(0,slow-1);
        if(slow>=28){scene.reduceResolution();slow=0}
      }
      const film=c?.attempt?.film;
      if(pitch||film){
        const length=film?film.length-1:0;
        if(last&&!s.paused&&film)time=Math.min(length,time+Math.min(120,ms-last)*.015);
        last=ms;dirty=false;
        const pose=pitch?pitch.frame():film![Math.floor(time)];
        try{scene.renderFrame(pose,s.wide)}catch{fail();return}
        if(radar.current&&ms-previousMap>90){
          previousMap=ms;drawRadar(radar.current,pose,colors);
        }
        const player=pose.team.find(a=>a.p.id===pose.focus);
        const titleText=pose.label+(player?'  ·  '+dispName(player.p):'');
        if(title.current&&title.current.textContent!==titleText)title.current.textContent=titleText;
        if(film&&!ended&&time>=length){ended=true;s.onEnd()}
        return;
      }
      if(!c)return;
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
      scene=stadium(el,kits(H.primary,A.primary),lite);onReady?.();frame=requestAnimationFrame(step);
    }).catch(()=>{if(!disposed)fail()});
    return ()=>{disposed=true;resize.disconnect();el.removeEventListener('webglcontextlost',fail);cancelAnimationFrame(frame);scene?.dispose()};
  },[H.primary,A.primary,lite]);
  useEffect(()=>{if(error && clip && !paused){
    const t=setTimeout(()=>state.current.onEnd(),450/rate);return ()=>clearTimeout(t);
  }},[error,clip,paused,rate]);

  return <div className="tv">
    <canvas ref={canvas} aria-label="Поле и игроки в 3D"/>
    {full&&!wide&&<canvas className="radar" ref={radar} width={210} height={136} aria-label="Расположение команд"/>}
    <div className="tv-top">{full?<strong>{score}</strong>:<span><i style={{background:colors[0]}}/>{H.short} · {A.short}<i style={{background:colors[1]}}/></span>}
      {expand&&<button onClick={expand}>{full?"Свернуть":"На весь экран"}</button>}
      <button onClick={()=>setWide(!wide)} aria-pressed={wide}>{wide?'Общий план':'ТВ-камера'}</button>
    </div>
    {error?<div className="tv-error">3D недоступно · матч идёт в ленте</div>:<>
      <div className="tv-info"><b>{replay?'ПОВТОР':paused?'ПАУЗА':'3D'}{clip?' · '+clip.minute+'′':''}</b><span ref={title}>Выход на поле</span></div>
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
