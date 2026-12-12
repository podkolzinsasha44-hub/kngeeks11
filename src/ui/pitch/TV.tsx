import type { Field, Frame } from '../../engine/field';
import { useEffect, useRef, useState } from 'react';
import { sample, sequence, type Sequence } from '../../engine/broadcast';
import type { Attempt } from '../../engine/match';
import type { Team } from '../../engine/types';
import { dispName } from '../../engine/util';
import { useEffects } from '../effects';
import { Sheet } from '../components/shell';
import './tv.css';

export function kits(h:string,a:string){
  const rgb=(s:string)=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
  const dist=(x:string,y:string)=>Math.hypot(...rgb(x).map((n,i)=>n-rgb(y)[i]));
  const home=dist(h,'#258456')<90?'#fefaff':h;
  const away=dist(home,a)<125 || dist(a,'#258456')<90 ? (dist(home,'#ffffff')>210?'#ffffff':'#182864'):a;
  return [home,away];
}

export function drawRadar(el:HTMLCanvasElement,frame:Frame,colors:string[]){
  const ctx=el.getContext('2d');
  if(!ctx)return;
  ctx.clearRect(0,0,210,136);
  ctx.strokeStyle='#ffffff75';ctx.lineWidth=1.5;
  ctx.strokeRect(1,1,208,134);ctx.strokeRect(0,28,33,80);ctx.strokeRect(177,28,33,80);
  ctx.beginPath();ctx.moveTo(105,0);ctx.lineTo(105,136);ctx.stroke();
  ctx.beginPath();ctx.arc(105,68,18,0,Math.PI*2);ctx.stroke();
  for(const a of frame.team){
    ctx.fillStyle=colors[a.home?0:1];ctx.strokeStyle=frame.focus===a.p.id?'#ffed60':'#fffd';ctx.lineWidth=frame.focus===a.p.id?4:1.5;
    ctx.beginPath();ctx.arc(105+a.x*2,68+a.z*2,3.8,0,Math.PI*2);ctx.fill();ctx.stroke();
  }
  ctx.fillStyle='#ffed60';ctx.fillRect(101+frame.ball.x*2,64+frame.ball.z*2,8,8);
}

// The match stores 15 samples per second. Interpolate between them for display,
// preserving contact frames and avoiding a blend through a restart or substitution.
function replayFrame(film:Frame[],time:number){
  const i=Math.floor(time),a=film[i],b=film[i+1],u=time-i;
  if(!b||!u||a.team.length!==b.team.length||Math.hypot(a.ball.x-b.ball.x,a.ball.z-b.ball.z)>4)return a;
  const mix=(l:number,r:number)=>l+(r-l)*u;
  const ball={x:mix(a.ball.x,b.ball.x),y:mix(a.ball.y,b.ball.y),z:mix(a.ball.z,b.ball.z)};
  const team=a.team.map((p,j)=>{
    const q=b.team[j];
    if(p.p.id!==q.p.id)return p;
    const turn=q.angle-p.angle;
    return {...p,x:mix(p.x,q.x),z:mix(p.z,q.z),angle:p.angle+u*Math.atan2(Math.sin(turn),Math.cos(turn)),
      kick:mix(p.kick,q.kick),speed:mix(p.speed,q.speed),stride:mix(p.stride,q.stride),dive:mix(p.dive,q.dive),fall:mix(p.fall,q.fall)};
  });
  return {...a,team,ball,time:mix(a.time,b.time)};
}

export function TV({instant,clip,H,A,rate=1,paused=false,onEnd,replay=false,pitch,onReady,onFail,expand,full,score,clock,onField}:{
  instant?:Frame[];pitch?:Field;onReady?:()=>void;onFail?:()=>void;expand?:()=>void;full?:boolean;score?:string;clock?:string;onField?:()=>void;
  clip:Sequence|null;H:Team;A:Team;rate?:number;paused?:boolean;onEnd:()=>void;replay?:boolean;
}){
  const weather=pitch?.stats.weather??clip?.attempt?.weather, wear=pitch?.stats.wear??clip?.attempt?.wear;
  const canvas=useRef<HTMLCanvasElement>(null);
  const radar=useRef<HTMLCanvasElement>(null);
  const title=useRef<HTMLSpanElement>(null);
  const [camera,setCamera]=useState(0);
  const wide=camera===1,close=camera===2;
  const [error,setError]=useState(false);
  const lite=useEffects(s=>s.lite);
  const state=useRef({instant,clip,rate,paused,onEnd,wide,close});
  const colors=kits(H.primary,A.primary);
  useEffect(()=>{state.current={instant,clip,rate,paused,onEnd,wide,close}});
  useEffect(()=>{
    const el=canvas.current!;
    let disposed=false,frame=0,scene:ReturnType<typeof import('./stadium').stadium>|undefined;
    let active:Sequence|Frame[]|null=null,time=0,last=0,ended=false,dirty=true;
    let lastPaused=false,lastWide=false,lastClose=false,previousMap=-Infinity,slow=0;
    const fail=()=>{cancelAnimationFrame(frame);setError(true);onFail?.()};
    const resize=new ResizeObserver(()=>{dirty=true});
    resize.observe(el);
    el.addEventListener('webglcontextlost',fail);
    const step=(ms:number)=>{
      if(disposed||!scene)return;
      const s=state.current,c=s.clip;
      frame=requestAnimationFrame(step);
      if((!c&&!pitch)||document.hidden){last=0;return}
      const source=s.instant??c;
      if(active!==source){active=source;time=0;last=0;ended=false;dirty=true}
      if(s.wide!==lastWide||s.close!==lastClose){lastClose=s.close;lastWide=s.wide;dirty=true}
      if(s.paused!==lastPaused){lastPaused=s.paused;dirty=true;last=0}
      if((s.paused||ended)&&!dirty){last=0;return}
      if(last && ms-last<(lite?30:7) && !dirty)return;
      // Reduce fill rate only after sustained missed frames, ignoring pauses.
      if(last&&!s.paused&&!dirty&&ms-last<250){
        slow=ms-last>56?slow+1:Math.max(0,slow-1);
        if(slow>=28){scene.reduceResolution();slow=0}
      }
      const film=s.instant??c?.attempt?.film;
      if(pitch||film){
        const length=film?film.length-1:0;
        if(last&&!s.paused&&film)time=Math.min(length,time+Math.min(120,ms-last)*.015);
        last=ms;dirty=false;
        const pose=film?replayFrame(film,time):pitch!.frame();
        try{scene.renderFrame(pose,s.wide,s.close)}catch{fail();return}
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
      try{scene.draw(c,time,s.wide,s.close)}catch{fail();return}
      const b=sample(c,time);
      const outcome=c.attempt && time>=c.impact ? c.attempt.outcome : undefined;
      const text=outcome==='goal'?'ГОЛ!':outcome==='save'?'Сейв':outcome==='miss'?'Мимо':c.attempt?.penalty?'Пенальти':b.flight>0?'Удар':b.passing?(c.cross && b.owner===c.route[1]?'Навес':'Пас'):'В атаке';
      const label=text+'  ·  '+dispName(outcome==='save'&&c.keeper?c.keeper.p:b.owner.p);
      if(title.current && title.current.textContent!==label)title.current.textContent=label;
      if(!ended&&time>=c.length){ended=true;s.onEnd()}
    };
    import('./stadium').then(({stadium})=>{
      if(disposed)return;
      scene=stadium(el,kits(H.primary,A.primary),lite,weather,wear,[H,A]);onReady?.();frame=requestAnimationFrame(step);
    }).catch(()=>{if(!disposed)fail()});
    return ()=>{disposed=true;resize.disconnect();el.removeEventListener('webglcontextlost',fail);cancelAnimationFrame(frame);scene?.dispose()};
  },[H.id,H.primary,H.secondary,A.id,A.primary,A.secondary,lite,weather,wear]);
  useEffect(()=>{if(error && clip && !paused){
    const t=setTimeout(()=>state.current.onEnd(),450/rate);return ()=>clearTimeout(t);
  }},[error,clip,paused,rate]);

  return <div className="tv">
    <canvas ref={canvas} aria-label="Поле и игроки в 3D"/>
    {full&&!paused&&<button className="hide-chrome" aria-label="Скрыть или показать управление" onClick={onField}/>}
    {full&&!wide&&<canvas className="radar" ref={radar} width={210} height={136} aria-label="Расположение команд"/>}
    <div className="tv-top">{full?<strong className="bug"><time>{clock}</time><em style={{borderColor:colors[0]}}>{H.short}</em><b>{score}</b><em style={{borderColor:colors[1]}}>{A.short}</em></strong>:<span><i style={{background:colors[0]}}/>{H.short} · {A.short}<i style={{background:colors[1]}}/></span>}
      {expand&&<button onClick={expand}>{full?"Свернуть":"На весь экран"}</button>}
      <button onClick={()=>setCamera((camera+1)%3)}>{wide?'Общий план':close?'У поля':'ТВ-камера'}</button>
    </div>
    {error?<div className="tv-error">3D недоступно · матч идёт в ленте</div>:<>
      <div className="tv-info"><b>{replay||instant?'ПОВТОР':paused?'ПАУЗА':full?'LIVE':'3D'}{clip?' · '+clip.minute+'′':''}</b><span ref={title}>Выход на поле</span></div>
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
      ▶ {a.minute}′ · {a.outcome==='goal'?'Гол':a.outcome==='save'?'Сейв':a.deflection??'Мимо'}
    </button>)}</div>
    <Sheet title="Повторы ударов" open={!!clip} onClose={()=>set(null)}>
      {clip && <><TV clip={clip} H={H} A={A} paused={paused} replay onEnd={()=>end(true)}/>
      <div className="tv-controls"><span>{dispName(clip.route[2].p)} · xG {clip.attempt!.shot.xg.toFixed(2)}</span>
        <button className="glass" onClick={()=>ended?play(clip.attempt!):pause(!paused)}>{ended?'Ещё раз':paused?'Играть':'Пауза'}</button></div>
      <div className="tv-shots hscroll">{shots.map((a,i)=><button key={i} className={'glass '+a.outcome} onClick={()=>play(a)}>{a.minute}′ · {a.home?H.short:A.short}</button>)}</div></>}
    </Sheet>
  </>;
}
