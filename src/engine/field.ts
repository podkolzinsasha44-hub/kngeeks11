import { FORMATIONS,slotXY } from './lineup';
import type { FieldSide } from './match';
import type { Player } from './types';
import { clamp } from './util';

export const HZ=30;
const dt=1/HZ;
type XY={x:number;z:number};
const sq=(a:XY,b:XY)=>(a.x-b.x)**2+(a.z-b.z)**2;
export type Pose=XY & {p:Player;home:boolean;keeper:boolean;angle:number;stride:number;speed:number;kick:number;fall:number;dive:number};
type Man=Pose & {vx:number;vz:number;tx:number;tz:number;u:number;v:number;cond:number;shift:number;run:number};
export interface Frame {
  time:number; team:Pose[]; ball:XY & {y:number}; focus:number; label:string; celebrate?:boolean;
}
export interface Finish {
  home:boolean; shooter:number; passer?:number; outcome:'goal'|'save'|'miss';
  x:number; z:number; xg:number; film:Frame[];
}
type Strike=Omit<Finish,'outcome'|'film'> & {dir:number;reaction:number;reach:number};
const attr=(a:Man,k:'dri'|'def'|'pas'|'pac'|'sho'|'phy'|'att')=>{
  const r=a.p.r;
  return ('pac' in r?r[k]:k==='pas'?r.kic:45)*a.cond;
};

// World coordinates are metres. Rendering and wall time never enter the integrator.
export class Field {
  ticks=0;
  men:Man[]=[];
  ball={x:0,z:0,y:.13,vx:0,vz:0,vy:0};
  owner!:Man;
  private receiver?:Man;
  private provider?:Man;
  private shot?:Strike;
  private free=false;
  private hold=0;
  private pause=0;
  private start?:boolean;
  private wait=0;
  private pickup?:XY;
  private random:number;
  private history:Frame[]=[];
  private tail?:Frame[];
  private tactics=[0,0];
  private direction=1;
  private carry=0;
  private action='Начало матча';
  private scoring=false;
  get inFlight(){return !!this.shot}
  passes=0;
  steals=0;
  falls=0;
  constructor(seed:number,sides:FieldSide[],private report:(s:Finish)=>void){
    this.random=seed;
    this.sync(sides);
    this.kickoff(true);
  }
  private rand(){
    this.random=(Math.imul(this.random,1664525)+1013904223)>>>0;
    return this.random/4294967296;
  }
  private sign(a:Man){return a.home?this.direction:-this.direction}
  sync(sides:FieldSide[]){
    const old=this.men;
    this.men=sides.flatMap((s,i)=>{
      this.tactics[i]=s.tactic==='attack'?1:s.tactic==='defense'?-1:0;
      const form=s.form!,coords=slotXY(form),slots:(string|undefined)[]=[...FORMATIONS[form]];
      return s.on.map(({p,slot,cond},j)=>{
        const k=slots.indexOf(slot);
        if(k>=0)slots[k]=undefined;
        const [u,v]=coords[k>=0?k:j];
        const prior=old.find(a=>a.p.id===p.id);
        const a:Man=prior??{p,home:!i,keeper:false,x:0,z:0,tx:0,tz:0,vx:0,vz:0,angle:0,stride:0,speed:0,kick:0,fall:0,dive:0,u,v,cond,shift:0,run:0};
        Object.assign(a,{u,v,cond,keeper:slot==='GK'});
        if(!prior){
          const leaving=old.find(b=>b.home===a.home && !s.on.some(o=>o.p.id===b.p.id)&&b.u===u&&b.v===v);
          a.x=leaving?.x??(u-.95)*54*this.sign(a);a.z=leaving?.z??(v-.5)*53;
          a.tx=a.x;a.tz=a.z;
        }
        return a;
      });
    });
    if(this.owner&&!this.men.includes(this.owner)&&!this.shot){
      const next=this.closest(this.owner.home,this.ball);
      if(this.pause>0)this.owner=next;
      else this.give(next);
      this.provider=undefined;
    }
    if(this.receiver&&!this.men.includes(this.receiver))this.receiver=this.pause>0?this.closest(this.receiver.home,this.ball):undefined;
    if(this.provider&&!this.men.includes(this.provider))this.provider=undefined;
  }
  private closest(home:boolean,p:XY,skip?:Man){
    let best=this.men[0],cost=Infinity;
    for(const a of this.men)if(a.home===home&&a!==skip){
      const d=sq(a,p)+(a.keeper?900:0)+(a.fall?500:0);
      if(d<cost){best=a;cost=d}
    }
    return best;
  }
  private give(a:Man){
    this.provider=this.owner && this.owner.home===a.home && this.owner!==a?this.owner:undefined;
    this.owner=a;this.free=false;this.receiver=undefined;this.hold=0;
    this.wait=1.5+this.rand()*3.2;
    this.carry=(this.rand()-.5)*12;
    this.action='Владение';
  }
  kickoff(home:boolean){
    const minute=this.ticks/(HZ*60);
    this.direction=minute<45||minute>=90&&minute<105?1:-1;
    this.pickup=undefined;
    for(const a of this.men){
      const d=this.sign(a);
      a.x=a.tx=(a.u-.97)*58*d;a.z=a.tz=(a.v-.5)*52*d;
      if(Math.abs(a.x)<10&&Math.abs(a.z)<10)a.x=a.tx=-10*d;
      a.vx=a.vz=a.fall=a.dive=a.speed=0;a.angle=d*Math.PI/2;
    }
    this.give(this.closest(home,{x:0,z:0}));
    this.owner.x=-this.sign(this.owner)*.5;this.owner.z=0;
    Object.assign(this.ball,{x:0,z:0,y:.13,vx:0,vz:0,vy:0});
    this.provider=this.start=this.shot=undefined;this.scoring=false;
    this.pause=0;this.wait=.9;this.action='С центра поля';this.history=[];
  }
  private decide(){
    const a=this.owner,d=this.sign(a),tactic=this.tactics[+!a.home];
    const marker=this.closest(!a.home,a),pressure=sq(marker,a);
    const dist=Math.sqrt((52.5-d*a.x)**2+a.z*a.z);
    const untilBreak=(this.ticks<90*60*HZ?45:15)*60*HZ;
    if(this.ticks%untilBreak<untilBreak-3*HZ&&!a.keeper&&dist<27&&Math.abs(a.z)<16&&this.rand()<(.042+(27-dist)*.0022+tactic*.014)){
      this.shoot(dist,pressure);return;
    }
    if(!a.keeper&&pressure>21&&this.rand()<.27+tactic*.08){
      this.wait=this.hold+.9;this.carry=(this.rand()-.5)*16;return;
    }
    // Price space at receipt and opponents' time to reach the passing lane.
    let chosen:Man|undefined,score=-Infinity;
    let last=0,line=0;
    for(const q of this.men)if(q.home!==a.home){
      const x=q.x*d;
      if(x>last){line=last;last=x}else line=Math.max(line,x);
    }
    for(const r of this.men){
      if(r===a||r.home!==a.home||r.fall||r.keeper||r.x*d>Math.max(a.x*d,line)+.2)continue;
      const dx=r.x-a.x,dz=r.z-a.z,l=dx*dx+dz*dz;
      if(l<15||l>2304)continue;
      let space=100,risk=0;
      for(const q of this.men)if(q.home!==a.home&&!q.fall){
        space=Math.min(space,sq(q,r));
        const u=((q.x-a.x)*dx+(q.z-a.z)*dz)/l;
        if(u>.07&&u<.95)risk+=Math.max(0,4-Math.sqrt((a.x+dx*u-q.x)**2+(a.z+dz*u-q.z)**2));
      }
      const value=dx*d*(.17+.09*tactic)-l*.009+Math.sqrt(space)*.83-risk*1.95+this.rand()*12+attr(r,'att')*.045-Math.abs(r.z)*.09;
      if(value>score){score=value;chosen=r}
    }
    if(!chosen){this.wait+=.45;this.carry=-this.carry;return}
    const r=chosen,b=this.ball;
    const distance=Math.sqrt(sq(a,r)),duration=.27+distance/(15+attr(a,'pas')*.1);
    const error=(105-attr(a,'pas'))*.0018*distance*(pressure<6?1.6:1);
    const tx=clamp(r.x+r.vx*duration*.72,-51,51)+(this.rand()-.5)*error;
    const tz=clamp(r.z+r.vz*duration*.72,-33,33)+(this.rand()-.5)*error;
    const high=distance>22&&this.rand()<.6;
    b.vx=(tx-b.x)/duration;b.vz=(tz-b.z)/duration;b.vy=high?4.9*duration:0;
    a.angle=Math.atan2(b.vx,b.vz);a.kick=1;
    this.receiver=r;this.free=true;this.hold=0;this.passes++;
    this.action=high?'Верхом':'Пас';
  }
  private shoot(distance:number,pressure:number){
    const a=this.owner,d=this.sign(a),b=this.ball;
    const ability=attr(a,'sho'),keeper=this.men.find(q=>q.home!==a.home&&q.keeper);
    const ref=keeper&&'ref' in keeper.p.r?keeper.p.r.ref:45;
    const xg=clamp(.54*Math.exp(-distance*.091+(ability-ref)*.017-Math.abs(a.z)*.032)*(pressure<6?.65:1),.01,.8);
    const scatter=(3.6+distance*.38)*(114-ability)/45*(pressure<6?1.35:1);
    const aim=(this.rand()<.5?-1:1)*(1.2+this.rand()*1.9)+(this.rand()-.5)*scatter*2;
    const duration=Math.max(.16,distance/(15+ability*.13));
    b.vx=(52.5*d-b.x)/duration;b.vz=(aim-b.z)/duration;
    b.vy=(.18+this.rand()*(1.55+scatter*.22)-b.y)/duration+4.905*duration;
    this.shot={dir:d,x:a.x*d,z:a.z*d,xg,home:a.home,shooter:a.p.id,passer:this.provider?.p.id,
      reaction:.32-ref*.0025,reach:1.4+ref*.014+this.rand()*.55};
    a.kick=1;a.angle=Math.atan2(b.vx,b.vz);
    this.free=true;this.hold=0;this.action='Удар';
  }
  private finish(outcome:Finish['outcome']){
    const s=this.shot!;
    this.action=outcome==='goal'?'ГОЛ!':outcome==='save'?'Сейв':'Мимо';
    this.scoring=outcome==='goal';
    this.pause=this.scoring?3:1.45;
    this.tail=[...this.history,this.frame()];
    this.report({...s,outcome,film:this.tail});
    this.shot=undefined;
    if(this.scoring)this.start=!s.home;
    else this.receiver=this.men.find(q=>q.keeper&&q.home!==s.home)??this.closest(!s.home,this.ball);
  }
  private shape(){
    const b=this.ball,home=this.owner.home,press=this.closest(!home,b),cover=this.closest(!home,b,press);
    for(const a of this.men){
      const d=this.sign(a),attack=a.home===home,tactic=this.tactics[+!a.home];
      if(this.rand()<.055){a.shift=this.rand()*10-5;a.run=this.rand()*11-4}
      if(a===this.owner&&!this.free){
        a.tx=d*(a.keeper?-37:51);a.tz=a.keeper?0:clamp(a.z*.58+this.carry,-28,28);
      }else if(a===this.receiver){
        a.tx=b.x+b.vx*.18;a.tz=b.z+b.vz*.18;
      }else if(a.keeper){
        a.tx=d*(-50+clamp((b.x*d+41)*.115,0,10));a.tz=clamp(b.z*.19,-3.3,3.3);
      }else if(a===press||a===cover&&sq(a,b)<100){
        a.tx=b.x+(this.free?b.vx*.12:-d*1.2);a.tz=b.z+(a===cover?2:0);
      }else{
        const line=(a.u-.5)*57+(attack?2:-10)+tactic*5+a.run;
        a.tx=d*clamp(line+b.x*d*.68,-47,47);
        a.tz=(a.v-.5)*(attack?62:46)*d+b.z*.31+a.shift;
      }
    }
  }
  private move(){
    const team=this.men;
    for(const a of team){
      const dx=clamp(a.tx,-51.8,51.8)-a.x,dz=clamp(a.tz,-33.5,33.5)-a.z;
      const len=Math.sqrt(dx*dx+dz*dz)||.001;
      const top=(a===this.owner&&!this.free?1.1:4.7)+attr(a,'pac')*.041;
      const scale=a.fall||a.dive?0:Math.min(1.7,top/len);
      const ax=dx*scale-a.vx,az=dz*scale-a.vz;
      const f=Math.min(1,dt*9/(Math.sqrt(ax*ax+az*az)||1));
      a.vx+=ax*f;a.vz+=az*f;a.x+=a.vx*dt;a.z+=a.vz*dt;
      a.speed=Math.sqrt(a.vx*a.vx+a.vz*a.vz);
      if(a.kick<.4){
        const angle=a.speed>.6?Math.atan2(a.vx,a.vz):Math.atan2(this.ball.x-a.x,this.ball.z-a.z);
        a.angle+=clamp(Math.atan2(Math.sin(angle-a.angle),Math.cos(angle-a.angle)),-.24,.24);
      }
      a.stride+=a.speed*dt*2.35;a.kick=Math.max(0,a.kick-dt*3.7);a.fall=Math.max(0,a.fall-dt);
      if(!this.shot)a.dive*=.94;
    }
    for(let i=0;i<team.length;i++)for(let j=i+1;j<team.length;j++){
      const a=team[i],b=team[j],dx=a.x-b.x,dz=a.z-b.z,l=dx*dx+dz*dz;
      if(l<.65&&l>0){
        const f=(.81/Math.sqrt(l)-1)*.5;
        a.x+=dx*f;a.z+=dz*f;b.x-=dx*f;b.z-=dz*f;
      }
    }
  }
  private play(){
    const b=this.ball,a=this.owner;
    this.hold+=dt;
    if(!this.free){
      const lead=.46+.23*Math.abs(Math.sin(a.stride));
      b.x=a.x+Math.sin(a.angle)*lead;b.z=a.z+Math.cos(a.angle)*lead;b.y=.13+.04*Math.abs(Math.cos(a.stride));
      if(this.hold>1.16&&!a.keeper){
        const q=this.closest(!a.home,b);
        if(!q.fall&&sq(q,b)<2.7&&this.rand()<dt*clamp(.62+(attr(q,'def')-attr(a,'dri'))*.018,.19,2)){
          if(this.rand()<.083+(attr(q,'phy')-attr(a,'phy'))*.004){a.fall=1.6;this.falls++}
          this.give(q);this.steals++;this.action='Отбор';return;
        }
      }
      if(this.hold>=this.wait)this.decide();
      return;
    }
    b.x+=b.vx*dt;b.z+=b.vz*dt;b.y+=b.vy*dt-4.905*dt*dt;b.vy-=9.81*dt;
    if(b.y<.13){b.y=.13;b.vy=Math.abs(b.vy)*.39}
    if(this.shot){
      const s=this.shot,g=this.men.find(r=>r.home!==a.home&&r.keeper);
      if(g&&this.hold>s.reaction){
        const offset=b.z+b.vz*clamp((g.x-b.x)/b.vx,0,.4)-g.z;
        g.dive=clamp(offset,-1,1)*Math.min(1,(this.hold-s.reaction)*4);
        const lineTime=(52.5*s.dir-b.x)/b.vx;
        const onTarget=Math.abs(b.z+b.vz*lineTime)<3.54 && b.y+b.vy*lineTime-4.905*lineTime**2<2.32;
        if(onTarget&&Math.abs(g.x-b.x)<1.12&&Math.abs(g.z-b.z)<s.reach+Math.abs(g.dive)&&b.y<2.35&&b.x*s.dir<52.5){
          this.finish('save');return;
        }
      }
      if(b.x*s.dir>=52.5||this.hold>2.6){
        const over=(b.x-s.dir*52.5)/b.vx;
        const inside=Math.abs(b.z-b.vz*over)<3.54&&b.y-b.vy*over<2.32;
        this.finish(inside?'goal':'miss');
      }
      return;
    }
    if(b.y<1.6){
      let nearest:Man|undefined,best=Infinity;
      for(const r of this.men){
        if(r.fall||(a===r&&this.hold<.5))continue;
        const l=sq(r,b);
        if(l<best&&l<(r===this.receiver?2.45:.35+attr(r,'def')*.009)){nearest=r;best=l}
      }
      if(nearest){
        this.give(nearest);
        if(a.home!==nearest.home){this.steals++;this.action='Перехват'}
        return;
      }
    }
    if(Math.abs(b.x)>52.5||Math.abs(b.z)>34||this.hold>3.1){
      if(Math.abs(b.z)>34){
        this.pickup={x:clamp(b.x,-52,52),z:Math.sign(b.z)*33.5};
        this.receiver=this.closest(!a.home,b);this.action='Аут';
      }else if(Math.abs(b.x)>52.5){
        const corner=b.x*this.sign(a)<0;
        this.pickup={x:Math.sign(b.x)*(corner?52:47),z:Math.sign(b.z)*(corner?33.5:6)};
        this.receiver=(!corner&&this.men.find(r=>r.home!==a.home&&r.keeper))||this.closest(!a.home,this.pickup);
        this.action=corner?'Угловой':'От ворот';
      }else{
        const one=this.closest(true,b),two=this.closest(false,b);
        this.give(sq(one,b)<sq(two,b)?one:two);
        return;
      }
      this.pause=1.6;
    }
  }
  step(){
    this.ticks++;
    if(this.pause>0){
      this.pause-=dt;
      const b=this.ball;
      b.y=Math.max(.13,b.y-.07);
      if(this.scoring)b.x=this.sign(this.owner)*Math.min(53.88,Math.abs(b.x)+.16);
      if(this.pause<=0){
        this.tail=undefined;
        if(this.start!==undefined)this.kickoff(this.start);
        else{
          const r=this.receiver!;
          r.x=this.pickup?.x??clamp(b.x,-49,49);r.z=this.pickup?.z??clamp(b.z,-33,33);
          r.dive=r.fall=r.vx=r.vz=0;r.angle=this.sign(r)*Math.PI/2;
          this.pickup=undefined;
          this.give(r);this.provider=undefined;this.wait=.9;
        }
      }
    }else{
      if(this.ticks%6===1)this.shape();
      this.move();this.play();
    }
    if(this.ticks%2===0){
      const frame=this.frame();
      this.history.push(frame);if(this.history.length>72)this.history.shift();
      this.tail?.push(frame);
    }
  }
  frame():Frame{
    const {x,z,y}=this.ball;
    return {time:this.ticks/HZ,team:this.men.map(({x,z,p,home,keeper,angle,speed,stride,kick,fall,dive})=>({x,z,p,home,keeper,angle,speed,stride,kick,fall,dive})),
      ball:{x,z,y},focus:this.owner.p.id,label:this.action,celebrate:this.scoring};
  }
}
