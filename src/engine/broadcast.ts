// Coordinates in metres, origin at the centre spot. Reconstruct the approach to
// a recorded shot without consuming even one draw from the match RNG.
import { FORMATIONS, slotXY } from './lineup';
import type { Attempt, FieldSide } from './match';
import type { FormationId, Player } from './types';
import { clamp, hash } from './util';

type Point = { x:number; z:number };
export type Runner = Point & { p:Player; keeper:boolean; home:boolean; dx:number; dz:number };
export type Sequence = {
  minute:number; home:boolean; players:Runner[]; side:number;
  route:Runner[]; keeper?:Runner; target:Point; height:number; length:number;
  strike:number; impact:number; attempt?:Attempt; cross:boolean; passes:number; release:number; arrival:number;
};
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
const fraction=(t:number,a:number,b:number)=>clamp((t-a)/(b-a),0,1);
const reach=(r:Runner,t:number)=>({x:r.x+r.dx*Math.min(1,t),z:r.z+r.dz*Math.min(1,t)});

export function sequence(seed:number,minute:number,forms:[FormationId,FormationId],sides:[FieldSide,FieldSide],share:number,attempt?:Attempt):Sequence {
  let bits=hash([seed,minute,attempt?.shooter,attempt?.shot.x,attempt?.shot.y].join('/'));
  const rand=()=>{bits=(Math.imul(bits,1664525)+1013904223)>>>0;return bits/4294967296};
  const home=attempt?.home ?? rand()<share;
  const side=(home?1:-1)*(minute>45 && minute<=90 || minute>105?-1:1);
  const x=attempt ? (attempt.penalty?41.5:105*(attempt.shot.x-.5)) : 5+rand()*19;
  const z=attempt ? 68*(attempt.shot.y-.5) : rand()*42-21;
  const players:Runner[]=[];
  for(const [i,s] of sides.entries()){
    const form=s.form ?? forms[i],coords=slotXY(form);
    const attacking=(i===0)===home;
    const push=s.tactic==='attack'?4:s.tactic==='defense'?-4:0;
    for(const [j,o] of s.on.entries()){
      // Slot lookup survives dismissed players and substitutions.
      const [u,v]=coords[oIndex(s,j,form)] ?? [.5,.5];
      const keeper=o.slot==='GK', p=o.p;
      const speed=(p.pos==='G'?50:'pac' in p.r?p.r.pac:50)*o.cond;
      const run=keeper?0:(attempt?6:3)*(speed/65)*(.6+rand());
      let fx=attacking ? (u-.66)*76+x-6+push : x+13-(u-.2)*62-push;
      let fz=(v-.5)*53*(attacking?1:-1)+z*.28;
      if(keeper){fx=attacking?-48:50;fz=attacking?0:clamp(z*.13,-2.5,2.5)}
      else {
        fx=clamp(fx+rand()*7-3.5,-39,46);
        fz=clamp(fz+rand()*6-3,-31,31);
        if(attempt?.penalty) fx=Math.min(34,fx);
      }
      players.push({p,home:i===0,keeper,x:(fx-run)*side,z:fz*side,dx:run*side,dz:keeper?0:rand()*5-2.5});
    }
  }
  const team=players.filter(r=>r.home===home);
  const pick=(excluded:Runner[],targetX:number,targetZ:number)=>{
    const score=(r:Runner)=>Math.hypot(r.x*side-targetX,r.z*side-targetZ)+rand()*12-('pas' in r.p.r?r.p.r.pas*.19:0);
    return team.filter(r=>!excluded.includes(r)&&!r.keeper).map(r=>({r,n:score(r)})).sort((a,b)=>a.n-b.n)[0]?.r ?? team[0];
  };
  const finisher=team.find(r=>r.p.id===attempt?.shooter) ?? pick([],x,z);
  const flank=rand()<.5?1:-1;
  const skill='dri' in finisher.p.r?finisher.p.r.dri:45;
  const direct=sides[home?0:1].tactic==='attack';
  const solo=attempt && !attempt.passer && (attempt.penalty || attempt.outcome==='goal' || rand()<skill/280);
  const passes=solo?0:rand()<(direct?.68:.4)?1:2;
  const cross=!!attempt && passes>0 && x>30 && Math.abs(z)<12 && rand()<.36;
  const lane=cross?flank*(21+rand()*9):clamp(z+flank*(5+rand()*12),-28,28);
  const origin=cross?Math.min(x+5,48):x-9-rand()*12;
  const passer=team.find(r=>r.p.id===attempt?.passer) ?? pick([finisher],origin,lane);
  const starter=pick([finisher,passer],origin-12,lane*.5);
  const place=(r:Runner,a:number,b:number,run:number)=>{
    r.dx=run*side;r.dz=attempt?.penalty?0:rand()*3-1.5;
    r.x=(a-run)*side;r.z=b*side-r.dz;
  };
  const pace='pac' in finisher.p.r?finisher.p.r.pac:50;
  const drive=(.6+pace/165)*(solo?12:attempt?8:4)*(.85+rand()*.32);
  place(finisher,x,z,attempt?.penalty?3:drive);
  if(!attempt?.penalty){
    if(passes && !passer.keeper)place(passer,origin,lane,4+rand()*4);
    if(passes===2)place(starter,origin-9-rand()*8,lane*.5,4);
  }
  const rivals=players.filter(r=>r.home!==home&&!r.keeper);
  if(!attempt?.penalty){
    // Defensive pressure follows the nearest marker with pace and defending ability.
    const marker=rivals.sort((a,b)=>Math.hypot(a.x-finisher.x,a.z-finisher.z)-Math.hypot(b.x-finisher.x,b.z-finisher.z))[0];
    if(marker){
      const def='def' in marker.p.r?marker.p.r.def:50;
      place(marker,Math.min(x+1.6,50),z+flank*(5-def*.04),5+def*.04);
    }
  }
  const keeper=players.find(r=>r.home!==home && r.keeper);
  if(attempt?.penalty && keeper){keeper.x=52*side;keeper.z=0}
  const miss=attempt?.outcome==='miss',save=attempt?.outcome==='save';
  const target={x:side*(save?50.5:52.5),z:(rand()<.5?-1:1)*(miss?6+rand()*5:save?.5+rand()*1.7:1.75+rand()*1.55)};
  const height=0.25+rand()*(save?1.05:1.85);
  const release=passes===2?.44+rand()*.1:.14+rand()*.18;
  const arrival=cross?.89:release+.27+rand()*.12;
  const strike=attempt?.penalty?1.25:attempt?2.45+passes*.47+rand()*.55:2.1;
  const power='sho' in finisher.p.r?finisher.p.r.sho:55;
  const impact=strike+Math.hypot(target.x-x*side,target.z-z*side)/(17+power*.14);
  return {passes,release,arrival,minute,home,players,side,route:[starter,passer,finisher],keeper,target,height,cross,attempt,strike,impact,length:attempt?impact+(attempt.outcome==='goal'?1.25:.72):strike};
}

function oIndex(s:FieldSide,j:number,form:FormationId){
  const role=s.on[j].slot;
  const index=s.on.slice(0,j).filter(x=>x.slot===role).length;
  return FORMATIONS[form].map((x,i)=>x===role?i:-1).filter(i=>i>=0)[index];
}

export function sample(c:Sequence,time:number){
  const t=time/c.strike;
  const [a,b,d]=c.route;
  const opening=c.passes===2 && t<.38;
  const first=opening?a:c.passes && t<c.arrival?b:d;
  const start=reach(first,t);
  let x=start.x+c.side*.55,z=start.z,y=.22;
  const passed=opening?b:d;
  const release=opening?.09:c.release,arrival=opening?.38:c.arrival;
  if(c.attempt?.penalty && t<1){x=41.5*c.side;z=0}
  else if(c.passes && t>=release && t<arrival){
    const from=reach(first,release),to=reach(passed,arrival),u=fraction(t,release,arrival);
    x=lerp(from.x,to.x,u)+c.side*.55;z=lerp(from.z,to.z,u);
    y+=4*u*(1-u)*(c.cross&&passed===d?4.7:.34);
  }
  const flight=fraction(time,c.strike,c.impact);
  if(c.attempt && t>=1){
    x=lerp(x,c.target.x,flight);z=lerp(z,c.target.z,flight);
    y=lerp(.22,c.height,flight)+4*flight*(1-flight)*Math.hypot(c.target.x-start.x,c.target.z-start.z)*.035;
    if(time>c.impact){
      const settle=fraction(time,c.impact,c.length);
      y=.22+(y-.22)*(1-settle)**2;
      // The target is on the goal line. Only travel into the net after crossing it.
      if(c.attempt.outcome==='goal')x+=c.side*(1.55*Math.min(1,settle*9)-.65*settle);
      if(c.attempt.outcome==='miss')x+=c.side*4*(1-(1-settle)**3);
    }
  }
  return {x,z,y,owner:first,t,flight,passing:!!c.passes && t>=release && t<arrival};
}
