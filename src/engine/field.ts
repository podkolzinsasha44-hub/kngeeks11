import { FORMATIONS,slotXY,familiarity } from './lineup';
import { instincts, facts, pair, understanding, offsideAtPass, type MatchFacts } from './football';
import { intensity,finishBonus } from './style';
import type { FieldSide,MatchOpts } from './match';
import type { Player } from './types';
import { clamp,dispName } from './util';

export const HZ=30;
const dt=1/HZ;
type XY={x:number;z:number};
const sq=(a:XY,b:XY)=>(a.x-b.x)**2+(a.z-b.z)**2;
export type Pose=XY & {p:Player;home:boolean;keeper:boolean;angle:number;stride:number;speed:number;kick:number;fall:number;dive:number;feint?:number};
type Man=Pose & {base:number;confidence:number;load:number;starter:boolean;booked:boolean;traits:ReturnType<typeof instincts>;vx:number;vz:number;tx:number;tz:number;u:number;v:number;cond:number;shift:number;run:number};
export interface Frame {
  time:number; team:Pose[]; ball:XY & {y:number}; focus:number; label:string; celebrate?:boolean;
}
export interface Finish {
  penalty?:boolean; home:boolean; shooter:number; passer?:number; deflection?:string; outcome:'goal'|'save'|'miss';
  x:number; z:number; xg:number; film:Frame[];
}
type Strike=Omit<Finish,'outcome'|'film'> & {dir:number;reaction:number;reach:number};
const attr=(a:Man,k:'dri'|'def'|'pas'|'pac'|'sho'|'phy'|'att')=>{
  const r=a.p.r;
  return ('pac' in r?r[k]:k==='pas'?r.kic:45)*a.cond;
};

// World coordinates are metres. Rendering and wall time never enter the integrator.
export type Control={home:boolean;x:number;z:number;sprint:boolean;switch?:boolean;skill?:'left'|'right'|'auto'|'pull'|'push';command?:{type:'pass'|'shot';power:number;expires:number;through?:boolean;aim?:number}}
export class Field {
  get minuteTicks(){return Math.round((this.opts.durationMinutes??90)*HZ*60/90)}
  control?:Control
  selected?:number
  private manual?:Man
  private recovery=0;
  private moveEnd=0;
  private moveId?:number;
  private side=0;
  private burst=0;
  get defending(){return !!this.control&&this.owner.home!==this.control.home&&!this.free}
  get skillDelay(){return Math.max(0,this.recovery-this.ticks)/HZ}
  private trick(a:Man,c:Control){
    const kind=c.skill;
    c.skill=undefined;
    if(!kind||this.free||a.fall||a.keeper||this.ticks<this.recovery||this.pause>0)return;
    const b=this.ball;
    if(this.defending){
      const x=b.x-a.x,z=b.z-a.z,dist=Math.hypot(x,z)||.01;
      if(dist>3.1||b.y>1.1)return;
      this.recovery=this.ticks+31;
      const facing=(x*Math.sin(a.angle)+z*Math.cos(a.angle))/dist;
      a.angle=Math.atan2(x,z);a.kick=.72;
      a.vx=a.vx*.48+x/dist*2.7;a.vz=a.vz*.48+z/dist*2.7;
      const reach=clamp(.86+attr(a,'def')*.009+(facing-.5)*.24,.8,1.79);
      if(dist<reach&&facing>-.16&&sq(a,this.owner)<=4.7){
        this.give(a);this.steals++;this.action='Чистый отбор';
      }else this.action='Выпад';
      return;
    }
    if(this.owner!==a||sq(a,b)>1.65||b.y>.86||a.kick>.32)return;
    const dx=Math.sin(a.angle),dz=Math.cos(a.angle),marker=this.closest(!a.home,a);
    const stick=c.x*dz-c.z*dx;
    const away=(marker.x-a.x)*dz-(marker.z-a.z)*dx;
    const dir=kind==='left'?-1:kind==='right'?1:Math.abs(stick)>.3?Math.sign(stick):away>0?-1:1;
    this.moveId=a.p.id;
    this.moveEnd=this.ticks+13;
    this.recovery=this.ticks+Math.round(36-attr(a,'dri')*.13);
    this.side=dir;this.burst=kind==='pull'?-1:kind==='push'?1:0;
    this.touch=0;
    this.action=this.burst<0?'Уход назад':this.burst>0?'Проброс':'Переступ';
  }
  private select(){
    const c=this.control
    if(!c){this.manual=undefined;this.selected=undefined;return}
    const target={x:this.ball.x+this.ball.vx*.24,z:this.ball.z+this.ball.vz*.24}
    let a=this.men.find(q=>q.p.id===this.selected&&q.home===c.home)
    if(this.owner.home===c.home&&!this.free)a=this.owner
    else if(!a||c.switch||a.keeper||sq(a,target)>625){
      let best=Infinity
      for(const q of this.men)if(q.home===c.home&&!q.keeper&&(!c.switch||q!==this.manual)){
        const weight=sq(q,target)+(q.fall?200:0)
        if(weight<best){best=weight;a=q}
      }
    }
    c.switch=false;this.manual=a;this.selected=a?.p.id
    if(a&&c.skill)this.trick(a,c)
    if(c.command&&(c.command.expires<this.ticks||this.owner.home!==c.home&&!this.free))c.command=undefined
  }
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
  attacksRight(home:boolean){return home===(this.direction===1)}
  private carry=0;
  private touch=0;
  private curl=0;
  private reboundUntil=0;
  private diveTarget=0;
  private landing?:XY;
  blocks=0;
  rebounds=0;
  private action='Начало матча';
  private scoring=false;
  // IndexedDB preserves shared references, Maps and Sets. Exclude callbacks,
  // held input and the transient replay ring from the durable state.
  snapshot(){
    const {report,notify,opts,history,tail,manual,control,...data}=this;
    return data;
  }
  restore(data:ReturnType<Field['snapshot']>, players:Record<number,Player>){
    Object.assign(this,data);
    this.history=[];this.tail=undefined;this.manual=undefined;this.control=undefined;
    for(const man of this.men) man.p=players[man.p.id];
  }
  recentPlay(){
    const frames=this.history.slice();
    if(frames.at(-1)?.time!==this.ticks/HZ)frames.push(this.frame());
    return frames;
  }
  get inFlight(){return !!this.shot}
  passes=0;
  steals=0;
  falls=0;
  constructor(seed:number,sides:FieldSide[],private report:(s:Finish)=>void,private opts:MatchOpts={},
    private notify:(home:boolean,id:number,type:'foul'|'offside'|'corner'|'tactic'|'free',text:string,card?:'red'|'yellow')=>void=()=>{}){
    this.stats=facts(opts.weather??'clear',seed);
    this.random=seed;
    this.sync(sides);
    this.kickoff(true);
  }
  readonly stats:MatchFacts;
  private staff:FieldSide[]=[];
  private score=[0,0];
  private bond=new Map<number,Map<number,number>>();
  private lanes=[[0,0,0],[0,0,0]];
  private exploit=[0,0];
  private cover=[0,0];
  private changes=[0,0];
  private flags=new Set<number>();
  private restart?:'penalty'|'corner'|'throw'|'direct'|'indirect'|'goal';
  private passFrom?:Man;
  private get minute(){return Math.max(1,Math.ceil(this.ticks/this.minuteTicks))}
  private tactic(home:boolean){
    const i=+!home;
    return clamp(this.tactics[i]+this.changes[i]+(intensity(this.staff[i].staff?.tempoPlan,this.minute)-1)*1.75,-1.4,1.4);
  }
  private regroup(){
    const minute=this.minute;
    for(const i of [0,1]){
      const side=this.staff[i],staff=side.staff;
      const diff=this.score[i]-this.score[1-i];
      const leader=side.on.find(a=>a.p.id===staff?.lineup.cap)?.p.pers.lead??9;
      const awayPressure=(!this.opts.neutral&&i===1)?(this.staff[0].staff?.fans??50)/100:0;
      const pressure=awayPressure*.055+(minute>=75&&diff<=0?.08:.01);
      if(minute>=15&&minute!==90&&minute!==120&&minute%15===0&&staff&&staff.id!==this.opts.manager){
        const own=this.lanes[i],opp=this.lanes[1-i];
        const channel=Math.max(...own)?own.indexOf(Math.max(...own))-1:0;
        const danger=Math.max(...opp)?opp.indexOf(Math.max(...opp))-1:0;
        const read=clamp(staff.coach/90,.4,1);
        this.exploit[i]=channel*read;this.cover[i]=danger*read;
        this.changes[i]=clamp((diff<0?1:diff>0?-.75:0)*(minute>=60?1:.45)*read,-1,1);
        const plan=diff<0?'усиливает прессинг':diff>0?'опускает линию защиты':'меняет направление атак';
        const flank=channel===0?'центр':channel<0?'левый фланг':'правый фланг';
        const text=staff.short+' '+plan+' · '+flank;
        this.stats.adaptations.push(minute+'′ '+text);
        this.notify(!i,0,'tactic',text);
      }
      for(const a of this.men)if(+!a.home===i){
        a.confidence*=.93;
        const fatigue=clamp(a.load/(10500+a.p.r.sta*105),0,1);
        a.cond=a.base*clamp(1+a.confidence+(leader-10)*.0015-pressure*(1-a.traits.nerve)
          -fatigue*(this.stats.weather==='heat'?.15:.085),.72,1.1);
      }
    }
    if(minute%15===0)this.lanes=[[0,0,0],[0,0,0]];
  }
  private whistle(offender:Man,victim:Man,inside:boolean){
    const i=+!offender.home,r=offender.p.r;
    const dis='dis' in r?r.dis:70;
    this.stats.fouls[i]++;
    const severity=this.stats.strictness*(1+(65-dis)*.009);
    const card=this.rand();
    const sanction=card<.004*severity*(this.opts.cards?.r??1)?'red':
      card<.181*severity*(this.opts.cards?.y??1)*(offender.booked?.22:1)?'yellow':undefined;
    offender.booked ||= !!sanction;
    this.notify(offender.home,offender.p.id,'foul',dispName(offender.p)+' нарушает правила · '+(inside?'пенальти':'штрафной'),sanction);
    if(inside)this.stats.penalties[1-i]++;
    if(!this.opts.background){
      victim.fall=1.6;this.falls++;
      this.placeKick(victim.home,inside?'penalty':'direct',victim.x,victim.z);
    }
  }
  private taker(home:boolean,penalty:boolean){
    const named=this.staff[+!home].staff?.lineup.pen;
    let best=this.closest(home,this.ball),grade=-1;
    for(const a of this.men)if(a.home===home&&!a.keeper){
      const quality=penalty&&a.p.id===named?1000:attr(a,'sho')*.5+attr(a,penalty?'att':'pas')*.5+a.traits.nerve*7;
      if(quality>grade){best=a;grade=quality}
    }
    return best;
  }
  private placeKick(home:boolean,kind:NonNullable<Field['restart']>,x:number,z:number){
    const d=home?this.direction:-this.direction;
    this.restart=kind;this.pause=kind==='penalty'?3:1.75;
    this.flags.clear();this.passFrom=this.provider=undefined;this.free=false;
    const penalty=kind==='penalty',corner=kind==='corner';
    this.pickup=penalty?{x:d*41.5,z:0}:{x:clamp(x,-52,52),z:clamp(z,-33.5,33.5)};
    this.receiver=kind==='throw'?this.closest(home,this.pickup):kind==='goal'?
      this.men.find(a=>a.keeper&&a.home===home)??this.closest(home,this.pickup):this.taker(home,penalty);
    this.action=penalty?'Пенальти':corner?'Угловой':kind==='direct'?'Штрафной':kind==='throw'?'Аут':kind==='goal'?'От ворот':'Свободный удар';
    if(corner){
      this.stats.corners[+!home]++;
      this.notify(home,this.receiver.p.id,'corner','Угловой · '+dispName(this.receiver.p));
    }
    Object.assign(this.ball,this.pickup,{y:.13,vx:0,vz:0,vy:0});
  }
  private takeKick(a:Man){
    const kind=this.restart,d=this.sign(a),b=this.ball;
    this.restart=undefined;this.provider=this.passFrom=undefined;
    const range=Math.hypot(52.5-d*a.x,a.z);
    const direct=kind==='direct'&&range<29&&Math.abs(a.z)<17;
    let wall=0;
    for(const q of this.men){
      if(q===a)continue;
      if(q.keeper&&q.home!==a.home){
        q.x=d*(kind==='penalty'?52.2:50);q.z=0;q.dive=0;
      }else if(!q.keeper){
        if(kind==='penalty'){q.x=d*Math.min(32,q.x*d)}
        else if(direct&&q.home!==a.home&&wall<4){
          q.x=a.x+(52.5*d-a.x)*9.35/range;
          q.z=a.z*(1-9.35/range)+.73*(wall++-1.5);
        }else if(kind==='corner'&&q.u>.54&&q.home===a.home){
          q.x=d*(41+this.rand()*8);q.z=this.rand()*15-7.5;
        }else if(q.home!==a.home&&sq(q,a)<84){
          q.z=clamp(a.z+(a.z>0?-9.2:9.2),-33,33);
        }
      }
    }
    if(kind==='penalty'||direct&&this.rand()<.67){
      this.shoot(range,100,kind==='penalty');return;
    }
    if(kind==='corner'||kind==='throw'){
      const point=kind==='corner'?{x:d*45,z:0}:{x:a.x+d*5,z:a.z*.65};
      const r=this.closest(a.home,point,a);
      const duration=clamp(Math.sqrt(sq(a,r))/18,.6,2.4);
      b.y=kind==='throw'?1.85:.13;
      b.vx=(r.x-a.x)/duration;b.vz=(r.z-a.z)/duration;
      b.vy=4.905*duration-b.y/duration;
      this.receiver=r;this.passFrom=a;this.free=true;this.hold=0;
      this.landing={x:r.x,z:r.z};this.passes++;this.stats.passes[+!a.home]++;
      this.action=kind==='throw'?'Вбрасывание':'Подача';a.kick=kind==='throw'?0:1;
    }else this.wait=.45;
  }

  // For unattended fixtures sample the territorial phase, then resolve the
  // actual shooter, trajectory, blocks, frame and keeper with the same physics.
  compressedMinute(m:number,h:number,v:number){
    this.ticks=(m-1)*60*HZ+1;
    const p=clamp(.5+(h-v)*.006+(this.tactic(true)-this.tactic(false))*.025,.23,.77);
    const home=this.rand()<p,i=+!home,d=home?this.direction:-this.direction;
    const tactic=this.tactic(home);
    const gap=home?h:v;
    const lane=this.rand()<.36?this.exploit[i]:this.rand()*2-1;
    const x=(20+this.rand()*29)*d,z=lane*14*d;
    let attacker=this.owner,quality=-Infinity;
    for(const a of this.men){
      a.dive=0;
      if(a.keeper){a.x=this.sign(a)*-50;a.z=clamp(z*.18,-3,3);continue}
      const attack=a.home===home;
      a.x=d*clamp(x*d+(attack?(a.u-.78)*56-5:6-(a.u-.22)*60)+this.rand()*10-5,-48,48);
      a.z=clamp((a.v-.5)*47*this.sign(a)+z*.43+this.rand()*10-5,-32,32);
      a.load+=80+this.rand()*55;
      if(attack){
        const score=a.u*33+attr(a,'att')*.3+this.rand()*32;
        if(score>quality){attacker=a;quality=score}
      }
    }
    attacker.x=x;attacker.z=z;this.owner=attacker;
    const provider=this.closest(home,{x:x-10*d,z},attacker);
    const chemistry=this.bond.get(attacker.p.id)?.get(provider.p.id)??0;
    const marker=this.closest(!home,attacker);
    const foul=this.rand()<.255*this.stats.strictness;
    const penalty=foul&&x*d>36&&this.rand()<.018;
    if(foul)this.whistle(marker,attacker,penalty);
    const corner=this.rand()<.105;
    if(corner)this.stats.corners[i]++;
    const offside=!foul&&!corner&&this.rand()<.046*(1.3-attacker.traits.brain*.6-chemistry*.15);
    if(offside)this.stats.offsides[i]++;
    const passes=8+Math.floor(this.rand()*8);
    this.stats.passes[i]+=passes;this.stats.completed[i]+=Math.round(passes*clamp(.61+attr(provider,'pas')*.003+chemistry*.05,.48,.96));
    const rate=.263*Math.exp(gap*.021+tactic*.1)*(this.opts.style?.shot??1)*(1+this.urgency*6)*(1+chemistry*.09)*
      (this.opts.neutral?1:home?1.09:.93);
    if(penalty||!offside&&this.rand()<rate){
      if(penalty){attacker=this.taker(home,true);attacker.x=d*41.5;attacker.z=0}
      this.give(attacker);this.provider=penalty||foul?undefined:provider;
      Object.assign(this.ball,{x:attacker.x,z:attacker.z,y:.13});
      this.shoot(Math.hypot(52.5*d-attacker.x,attacker.z),sq(marker,attacker),penalty);
      for(let t=0;this.shot&&t<85;t++)this.play();
    }
    this.ticks=m*60*HZ;this.regroup();return Number(home);
  }
  private rand(){
    this.random=(Math.imul(this.random,1664525)+1013904223)>>>0;
    return this.random/4294967296;
  }
  private sign(a:Man){return a.home?this.direction:-this.direction}
  sync(sides:FieldSide[]){
    const old=this.men;this.staff=sides;
    this.men=sides.flatMap((s,i)=>{
      this.tactics[i]=s.tactic==='attack'?1:s.tactic==='defense'?-1:0;
      const form=s.form!,coords=slotXY(form),slots:(string|undefined)[]=[...FORMATIONS[form]];
      return s.on.map(({p,slot,cond},j)=>{
        const k=slots.indexOf(slot);
        if(k>=0)slots[k]=undefined;
        const [u,v]=coords[k>=0?k:j];
        const prior=old.find(a=>a.p.id===p.id);
        const a:Man=prior??{p,traits:instincts(p,slot),base:cond,confidence:0,load:0,starter:!old.length,booked:false,home:!i,keeper:false,x:0,z:0,tx:0,tz:0,vx:0,vz:0,angle:0,stride:0,speed:0,kick:0,fall:0,dive:0,u,v,cond,shift:0,run:0};
        const base=cond*familiarity(p,slot)*(1+((s.staff?.coach??70)-70)*.0011);
        Object.assign(a,{u,v,base,cond:base,keeper:slot==='GK'});
        if(!prior){
          const leaving=old.find(b=>b.home===a.home && !s.on.some(o=>o.p.id===b.p.id)&&b.u===u&&b.v===v);
          a.x=leaving?.x??(u-.95)*54*this.sign(a);a.z=leaving?.z??(v-.5)*53;
          a.tx=a.x;a.tz=a.z;
        }
        return a;
      });
    });
    this.bond.clear();
    const sums=[0,0],counts=[0,0];
    for(const a of this.men){
      const i=+!a.home,map=new Map<number,number>(),links=sides[i].staff?.links;
      this.bond.set(a.p.id,map);
      if(!links)continue;
      for(const b of this.men)if(a.home===b.home&&a!==b){
        const value=understanding(links[pair(a.p.id,b.p.id)]??0);
        map.set(b.p.id,value);sums[i]+=value;counts[i]++;
      }
    }
    this.stats.links=sums.map((v,i)=>Math.round(v*100/(counts[i]||1)));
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
    if(this.passFrom){
      const passer=this.passFrom;
      if(passer.home===a.home&&passer!==a)this.stats.completed[+!a.home]++;
      passer.confidence=clamp(passer.confidence+(passer.home===a.home?.003:-.019)*(1-passer.traits.nerve*.65),-.09,.06);
      this.passFrom=undefined;
    }
    this.flags.clear();
    this.provider=this.owner && this.owner.home===a.home && this.owner!==a?this.owner:undefined;
    this.moveEnd=0;
    this.owner=a;this.free=false;this.touch=0;this.curl=0;this.landing=undefined;this.receiver=undefined;this.hold=0;
    this.wait=1.15+this.rand()*2.9+(1-a.traits.brain)*.75-this.tactic(a.home)*.26;this.wait*=1-this.urgency*.53;
    this.carry=(this.rand()-.5)*12;
    this.action='Владение';
  }
  kickoff(home:boolean){
    const minute=this.ticks/this.minuteTicks;
    this.direction=minute<45||minute>=90&&minute<105?1:-1;
    this.restart=undefined;this.passFrom=undefined;this.pickup=undefined;this.tail=undefined;this.reboundUntil=0;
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
  private get urgency(){return clamp((40-(this.opts.durationMinutes??90))/34,0,1)}
  private decide(input?:Control){
    const a=this.owner,d=this.sign(a),tactic=this.tactic(a.home);
    const marker=this.closest(!a.home,a),pressure=sq(marker,a);
    const through=input?.command?.type==='pass'&&input.command.through;
    const dist=Math.sqrt((52.5-d*a.x)**2+a.z*a.z);
    const untilBreak=(this.ticks<90*this.minuteTicks?45:15)*this.minuteTicks;
    if(!input&&this.ticks%untilBreak<untilBreak-3*HZ&&!a.keeper&&dist<27&&Math.abs(a.z)<16&&this.rand()<(.047+(27-dist)*.0027+tactic*.012+(a.traits.risk-.45)*.046)*(this.opts.style?.shot??1)){
      this.shoot(dist,pressure);return;
    }
    if(!input&&!a.keeper&&pressure>21&&this.rand()<.1+a.traits.risk*.34+tactic*.08){
      this.wait=this.hold+.9;this.carry=(this.rand()-.5)*16;return;
    }
    // Price space at receipt and opponents' time to reach the passing lane.
    let chosen:Man|undefined,score=-Infinity;
    let last=0,line=0;
    for(const q of this.men)if(q.home!==a.home){
      const x=q.x*d;
      if(x>last){line=last;last=x}else line=Math.max(line,x);
    }
    this.flags.clear();
    for(const r of this.men){
      if(r===a||r.home!==a.home||r.fall||r.keeper)continue;
      if(offsideAtPass(r.x,this.ball.x,line,d)){
        this.flags.add(r.p.id);
        if(this.rand()<.80+a.traits.brain*.16)continue;
      }
      const dx=r.x-a.x,dz=r.z-a.z,l=dx*dx+dz*dz;
      if(l<15||l>2304)continue;
      let space=100,risk=0;
      for(const q of this.men)if(q.home!==a.home&&!q.fall){
        space=Math.min(space,sq(q,r));
        const u=((q.x-a.x)*dx+(q.z-a.z)*dz)/l;
        if(u>.07&&u<.95)risk+=Math.max(0,4-Math.sqrt((a.x+dx*u-q.x)**2+(a.z+dz*u-q.z)**2));
      }
      const bond=this.bond.get(a.p.id)?.get(r.p.id)??0;
      const lane=this.exploit[+!a.home]*Math.sign(r.z*d);
      const aim=input?(dx*input.x+dz*input.z)/Math.sqrt(l):0
      if(input&&aim<-.4)continue
      const value=aim*32+(through?dx*d*.7+Math.max(0,r.vx*d)*2:0)+dx*d*((input?0:this.urgency*.22)+.115+.09*tactic+a.traits.risk*.14)-l*.009+Math.sqrt(space)*.83-risk*(2.45-a.traits.risk)
        +this.rand()*(15-a.traits.brain*8)+bond*3.1+lane*2.7+attr(r,'att')*.045-Math.abs(r.z)*(.09+this.urgency*.12);
      if(value>score){score=value;chosen=r}
    }
    if(!chosen){this.flags.clear();this.wait+=.45;this.carry=-this.carry;return}
    const r=chosen,b=this.ball;
    const power=input?.command?.power??.5;
    const distance=Math.sqrt(sq(a,r)),duration=(.27+distance/(15+attr(a,'pas')*.1))/(input?.command?.type==='pass' ? .83+.42*power:1);
    const chemistry=this.bond.get(a.p.id)?.get(r.p.id)??0;
    const weak=a.p.foot!=='B'&&((r.z-a.z)*d>0)===(a.p.foot==='L');
    const error=(1-chemistry*.28)*(weak?1.13:1)*(this.stats.weather==='rain'?1.1:1)*(105-attr(a,'pas'))*.0018*distance*(pressure<6?1.6:1);
    const lead=through?d*clamp(2+power*4+r.vx*d*.28,1.8,7.2):0;
    const tx=clamp(r.x+r.vx*duration*(.63+chemistry*.23)+lead,-51,51)+(this.rand()-.5)*error;
    const tz=clamp(r.z+r.vz*duration*(.63+chemistry*.23),-33,33)+(this.rand()-.5)*error;
    const high=input?(!through&&power>.78&&distance>10):distance>22&&this.rand()<.6;
    this.landing={x:tx,z:tz};
    this.curl=(this.rand()-.5)*(high?.24:.09);
    const drag=high?1.014:1+duration*.057;
    b.vx=(tx-b.x)/duration*drag;b.vz=(tz-b.z)/duration*drag;b.vy=high?4.9*duration:0;
    a.angle=Math.atan2(b.vx,b.vz);a.kick=1;
    this.receiver=r;this.passFrom=a;this.free=true;this.hold=0;this.passes++;this.stats.passes[+!a.home]++;
    this.action=through?'На ход':high?'Верхом':'Пас';
  }
  private shoot(distance:number,pressure:number,penalty=false,input?:Control){
    const a=this.owner,d=this.sign(a),b=this.ball;
    const i=+!a.home;
    this.lanes[i][a.z*d<-6?0:a.z*d>6?2:1]+=2;
    const bonus=finishBonus(a.p,a.starter,this.minute,this.score[0]===this.score[1],distance<14?.2:.07);
    const ability=clamp(attr(a,'sho')*Math.sqrt(bonus*(this.opts.style?.fin??1)),25,100),keeper=this.men.find(q=>q.home!==a.home&&q.keeper);
    const ref=keeper&&'ref' in keeper.p.r?(keeper.p.r.ref*.63+keeper.p.r.pos*.22+keeper.p.r.han*.15)*keeper.cond*(this.minute>75?1.04:1):45;
    const xg=penalty?.77:clamp(.54*Math.exp(-distance*.091+(ability-ref)*.017-Math.abs(a.z)*.032)*(pressure<6?.65:1),.01,.8);
    const scatter=penalty?1.75:(3.1+distance*.32)*(114-ability)/45*(pressure<6?1.35:1);
    const power=input?.command?.power??.5;
    const direction=clamp(input?.command?.aim??input?.z??0,-1,1);
    const aim=input?direction*3.1+(this.rand()-.5)*scatter*(.54+.68*Math.max(0,power-.72)):(this.rand()<.5?-1:1)*(1.2+this.rand()*1.9)+(this.rand()-.5)*scatter*2;
    const duration=Math.max(.16,distance/((15+ability*.13)*(input?.command ? .78+.4*input.command.power : 1)));
    b.vx=(52.5*d-b.x)/duration;b.vz=(aim-b.z)/duration;
    const height=input?.command?.type==='shot' ? .28+power*power*1.98+(this.rand()-.5)*(.24+scatter*.098):.18+this.rand()*(1.46+scatter*.175);
    b.vy=(height-b.y)/duration+4.905*duration;
    this.curl=input?.command?.type==='shot'?-direction*d*(1-power)*.145:(this.rand()-.5)*.37;
    this.diveTarget=0;
    this.shot={penalty,dir:d,x:a.x*d,z:a.z*d,xg,home:a.home,shooter:a.p.id,passer:this.provider?.p.id,
      reaction:(penalty?.48:.36)-ref*.0025,reach:(penalty?.8:1.22)+ref*.008+this.rand()*.32};
    a.kick=1;a.angle=Math.atan2(b.vx,b.vz);
    this.free=true;this.hold=0;this.action='Удар';
    // A close block can happen between two sampled replay frames.
    if(!this.opts.background&&this.ticks%2!==0){
      this.history.push(this.frame());if(this.history.length>72)this.history.shift();
    }
  }
  private finish(outcome:Finish['outcome'],deflection?:string){
    const s=this.shot!;
    this.action=outcome==='goal'?'ГОЛ!':outcome==='save'?'Сейв':'Мимо';
    if(deflection)this.action=deflection;
    this.scoring=outcome==='goal';
    this.pause=this.scoring?3:1.45;
    if(this.scoring){
      this.score[+!s.home]++;
      for(const q of this.men)q.confidence=clamp(q.confidence+(q.home===s.home?.026:-.052)*(1-q.traits.nerve*.75),-.1,.08);
    }
    this.tail=this.opts.background?[]:[...this.history,this.frame()];
    this.report({...s,outcome,deflection,film:this.tail});
    this.shot=undefined;
    this.curl=0;
    if(deflection){
      this.pause=0;this.hold=0;this.reboundUntil=this.ticks+HZ;this.rebounds++;
      this.receiver=undefined;this.provider=undefined;this.landing=undefined;
      return;
    }
    if(this.scoring)this.start=!s.home;
    else this.receiver=this.men.find(q=>q.keeper&&q.home!==s.home)??this.closest(!s.home,this.ball);
  }
  private shape(){
    const tactics=[this.tactic(true),this.tactic(false)];
    const b=this.ball,home=this.owner.home,press=this.closest(!home,b),cover=this.closest(!home,b,press);
    for(const a of this.men){
      const d=this.sign(a),attack=a.home===home,tactic=tactics[+!a.home];
      if(this.rand()<.055){a.shift=this.rand()*10-5;a.run=this.rand()*11-4}
      if(this.free&&!this.shot&&this.hold>2.7&&a===this.closest(a.home,b)){
        a.tx=b.x;a.tz=b.z;
      }else if(a===this.owner&&!this.free){
        const threat=sq(a,press);
        const avoid=threat<34?(a.z>=press.z?1:-1)*(1-threat/34)*(5+attr(a,'dri')*.12):0;
        a.tx=d*(a.keeper?-37:51);a.tz=a.keeper?0:clamp(a.z*.58+this.carry+avoid,-29,29);
      }else if(a===this.receiver){
        a.tx=this.landing?.x??b.x;a.tz=this.landing?.z??b.z;
      }else if(a.keeper){
        a.tx=d*(-50+clamp((b.x*d+41)*.115,0,10));a.tz=clamp(b.z*.19,-3.3,3.3);
      }else if(a===press||a===cover&&sq(a,b)<100){
        const cushion=a===cover?4.6:.9;
        a.tx=b.x+(this.free?b.vx*.16:-d*cushion);
        a.tz=b.z+(a===cover?(a.z>=b.z?3:-3):0);
      }else{
        const offBall=attack&&a.u>.54?(a.traits.burst-.5)*14+(a.traits.style==='Ложная девятка'?-5:0):0;
        const line=(a.u-.5)*57+(attack?2:-10)+tactic*5+a.run+offBall;
        a.tx=d*clamp(line+b.x*d*.68,-47,47);
        a.tz=(a.v-.5)*(attack?62:46)*d+b.z*.31+a.shift+(attack?this.exploit[+!a.home]:-this.cover[+!a.home])*d*4;
      }
    }
  }
  private move(){
    const team=this.men;
    // Integrate continuously while re-evaluating acceleration and collision pairs at 10 Hz.
    const steer=this.ticks%3===1;
    for(const a of team){
      const pad=a===this.manual?this.control:undefined
      if(steer||pad){
        const doing=pad&&this.ticks<this.moveEnd&&a.p.id===this.moveId&&!this.free;
        if(pad){
          let x=pad.x,z=pad.z;
          if(doing){
            const dx=Math.sin(a.angle),dz=Math.cos(a.angle),early=this.ticks<=this.moveEnd-9;
            // Keep the pivot axis fixed until the outside foot is planted.
            const forward=this.burst===-1?-.82:this.burst===1?1:.6;
            const lateral=this.side*(this.burst ? .19:early?-.43:.98);
            x=forward*dx+lateral*dz;z=forward*dz-lateral*dx;
          }
          a.tx=a.x+x*3.4;a.tz=a.z+z*3.4;
        }
        const dx=clamp(a.tx,-51.8,51.8)-a.x,dz=clamp(a.tz,-33.5,33.5)-a.z;
      const len=Math.sqrt(dx*dx+dz*dz)||.001;
      const carrying=a===this.owner&&!this.free;
      const sprint=len>8||carrying||sq(a,this.ball)<144;
      const top=pad?(pad.sprint||doing?4.7:2.1)+attr(a,"pac")*.041:(carrying?2.45:sprint?4.7:2.6)+attr(a,'pac')*.041;
      const scale=a.fall||Math.abs(a.dive)>.05?0:Math.min(2.4,top/len);
      const ax=dx*scale-a.vx,az=dz*scale-a.vz;
      const f=Math.min(1,(pad?(doing?2.36:1.28):3)*dt*(this.stats.weather==="rain"?.84:1)*(7.4+attr(a,"phy")*.044)/(Math.sqrt(ax*ax+az*az)||1));
      a.vx+=ax*f;a.vz+=az*f;
      a.speed=Math.sqrt(a.vx*a.vx+a.vz*a.vz);
      if(a.kick<.4&&!doing){
        const angle=!a.keeper&&a.speed>.6?Math.atan2(a.vx,a.vz):Math.atan2(this.ball.x-a.x,this.ball.z-a.z);
        a.angle+=clamp(Math.atan2(Math.sin(angle-a.angle),Math.cos(angle-a.angle)),-.57,.57);
      }
      }
      a.x+=a.vx*dt;a.z+=a.vz*dt;
      a.load+=a.speed*dt*(a.speed>6?1.24:.84);a.stride+=dt*Math.min(a.speed*5,7.6+a.speed*.98);a.kick=Math.max(0,a.kick-dt*3.7);a.fall=Math.max(0,a.fall-dt);
      if(a.dive&&!this.shot)a.dive*=.91;
    }
    if(!steer)return;
    for(let i=0;i<team.length;i++)for(let j=i+1;j<team.length;j++){
      const a=team[i],b=team[j],dx=a.x-b.x,dz=a.z-b.z,l=dx*dx+dz*dz;
      if(l<2.56&&l>0){
        const dist=Math.sqrt(l),nx=dx/dist,nz=dz/dist;
        const closing=(b.vx-a.vx)*nx+(b.vz-a.vz)*nz;
        const shared=a.home===b.home;
        const radius=shared?1.47:.74;
        if(dist<radius){
          const weight=clamp(.5+(attr(b,'phy')-attr(a,'phy'))*.004,.27,.73);
          const correction=(radius-dist)*(shared?.23:.85);
          a.x+=nx*correction*weight;a.z+=nz*correction*weight;
          b.x-=nx*correction*(1-weight);b.z-=nz*correction*(1-weight);
          if(closing>0){
            const impulse=closing*(shared?.44:1.08);
            a.vx+=nx*impulse*weight;a.vz+=nz*impulse*weight;
            b.vx-=nx*impulse*(1-weight);b.vz-=nz*impulse*(1-weight);
          }
        }
      }
    }
  }
  private integrate(){
    const b=this.ball;
    const wet=this.stats.weather==='rain';
    const turn=this.curl*dt,drag=b.y>.14?.9993:(wet?.9971:.996)-this.stats.wear*.0011;
    const vx=(b.vx-turn*b.vz)*drag;
    b.vz=(b.vz+turn*b.vx)*drag;b.vx=vx;
    b.x+=vx*dt;b.z+=b.vz*dt;b.y+=b.vy*dt-4.905*dt*dt;b.vy-=9.81*dt;
    if(b.y<.13){
      b.y=.13;
      b.vy=b.vy<-.95?-b.vy*(wet?.34:.46):0;
      if(b.vy>0){b.vx*=.91;b.vz*=.91}
    }
  }
  private play(){
    const b=this.ball,a=this.owner;
    this.hold+=dt;
    if(!this.free){
      // Touch the ball at intervals and let it roll independently between contacts.
      this.touch-=dt;
      if(this.touch<=0||sq(a,b)>1.65){
        const interval=clamp(.39-attr(a,'dri')*.0014-a.speed*.012,.16,.34);
        const manual=a===this.manual,step=manual&&this.moveEnd>this.ticks&&this.moveId===a.p.id;
        const nextPhase=a.stride+interval*Math.min(a.speed*5,7.6+a.speed*.98);
        const lead=step?this.burst*.76+.22:manual ? .34+a.speed*(this.control?.sprint ? .081:.051):.36+a.speed*.08;
        const foot=step?this.side*.42:manual?-.135*Math.sin(nextPhase):Math.sin(a.stride)>.0?.13:-.13;
        const sx=Math.sin(a.angle),cz=Math.cos(a.angle);
        b.vx=a.vx+(a.x+sx*lead+cz*foot-b.x)/interval;
        b.vz=a.vz+(a.z+cz*lead-sx*foot-b.z)/interval;
        b.vy=b.y>.22?-2:.24+a.speed*.085;
        this.touch=step ? .09:interval;
      }
      this.integrate();
      if(this.hold>1.16&&!a.keeper){
        const q=this.closest(!a.home,b);
        if(!q.fall&&sq(q,b)<2.7&&this.rand()<dt*clamp(.62+(attr(q,'def')-attr(a,'dri'))*.018,.19,2)){
          const dis='dis' in q.p.r?q.p.r.dis:65;
          const rash=(1+(67-dis)*.012)*(q.booked?.67:1);
          if(this.rand()<(a.x*this.sign(a)>36&&Math.abs(a.z)<20.16?.0036:.195)*rash*this.stats.strictness*(this.stats.weather==='rain'?1.13:1)){
            this.whistle(q,a,a.x*this.sign(a)>36&&Math.abs(a.z)<20.16);return;
          }
          const contactSpeed=Math.hypot(q.vx-a.vx,q.vz-a.vz);
          if(this.rand()<.032+contactSpeed*.012+(attr(q,'phy')-attr(a,'phy'))*.004){a.fall=1.6;this.falls++}
          q.angle=Math.atan2(b.x-q.x,b.z-q.z);q.kick=.64;this.give(q);this.steals++;this.action='Отбор';return;
        }
      }
      if(a===this.manual&&this.control){
          const c=this.control
          if(c.command&&sq(a,b)<1.55&&!a.fall){
            if(c.command.type==='shot')this.shoot(Math.hypot(52.5-this.sign(a)*a.x,a.z),sq(a,this.closest(!a.home,a)),false,c)
            else this.decide(c)
            c.command=undefined
          }
        }else if(this.hold>=this.wait&&sq(a,b)<1.55)this.decide();
      return;
    }
    this.integrate();
    if(this.shot){
      const s=this.shot,g=this.men.find(r=>r.home!==a.home&&r.keeper);
      // Low shots can hit a defender. A deflection stays live for either team.
      for(const q of this.men)if(q.home!==a.home&&!q.keeper&&!q.fall&&b.y<1.6&&sq(q,b)<.16){
        b.vx=-s.dir*Math.abs(b.vx)*.31;
        b.vz=(b.z-q.z)*13;b.vy=2;
        this.blocks++;this.finish('miss','Блок');return;
      }
      if(g&&this.hold>s.reaction){
        const lineTime=(52.5*s.dir-b.x)/b.vx;
        const offset=b.z+b.vz*clamp((g.x-b.x)/b.vx,0,.4)-g.z;
        if(!this.diveTarget)this.diveTarget=clamp(offset*.88,-1,1);
        const reach=Math.min(1,(this.hold-s.reaction)*3.1);
        g.dive=this.diveTarget*reach;
        g.z+=g.dive*dt*2.8;
        const onTarget=Math.abs(b.z+b.vz*lineTime)<3.54 && b.y+b.vy*lineTime-4.905*lineTime**2<2.32;
        const glove=g.z+g.dive*1.37;
        if(onTarget&&Math.abs(g.x-b.x)<.84&&Math.abs(glove-b.z)<s.reach-.43*Math.abs(g.dive)&&b.y<2.35&&b.x*s.dir<52.5){
          if(Math.abs(g.dive)>.34&&this.rand()<.45){
            this.finish('save');
            if(!this.opts.background)this.placeKick(a.home,'corner',52*s.dir,Math.sign(b.z||1)*33.5);
            else this.stats.corners[+!a.home]++;
            return;
          }
          if(Math.abs(g.dive)>.54&&this.rand()<.52){
            b.vx=-s.dir*(4+this.rand()*6);b.vz=Math.sign(offset)*5;b.vy=3;
            this.finish('save','Отбил');return;
          }
          this.finish('save');return;
        }
      }
      if(b.x*s.dir>=52.5||this.hold>2.6){
        const over=(b.x-s.dir*52.5)/b.vx;
        const lateral=Math.abs(b.z-b.vz*over),height=b.y-b.vy*over;
        if((Math.abs(lateral-3.66)<.16&&height<2.54)||(Math.abs(height-2.44)<.16&&lateral<3.66)){
          b.x=s.dir*52.25;b.vx*=-.59;b.vz*=.47;b.vy*=-.54;
          this.finish('miss',height>2.27?'Перекладина':'Штанга');return;
        }
        const inside=lateral<3.54&&height<2.32;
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
        if(this.flags.has(nearest.p.id)&&this.passFrom){
          this.stats.offsides[+!nearest.home]++;
          this.notify(nearest.home,nearest.p.id,'offside','Вне игры · '+dispName(nearest.p));
          this.placeKick(!nearest.home,'indirect',nearest.x,nearest.z);return;
        }
        if(a.home===nearest.home&&nearest.x*this.sign(a)>27)this.lanes[+!a.home][nearest.z*this.sign(a)<-6?0:nearest.z*this.sign(a)>6?2:1]++;
        this.give(nearest);
        if(this.ticks<this.reboundUntil)this.provider=undefined;
        if(a.home!==nearest.home){this.steals++;this.action='Перехват'}
        return;
      }
    }
    if(Math.abs(b.x)>52.5||Math.abs(b.z)>34){
      if(Math.abs(b.z)>34)this.placeKick(!a.home,'throw',b.x,b.z);
      else {
        const corner=b.x*this.sign(a)<0;
        this.placeKick(!a.home,corner?'corner':'goal',Math.sign(b.x)*(corner?52:47),Math.sign(b.z)*(corner?33.5:6));
      }

    }
  }
  step(){
    this.ticks++;
    if(this.control||this.manual)this.select();
    if(this.pause>0){
      this.pause-=dt;
      const b=this.ball;
      for(const a of this.men){
        a.speed*=.9;a.vx*=.9;a.vz*=.9;a.x+=a.vx*dt;a.z+=a.vz*dt;
        a.stride+=dt*a.speed*2;a.kick=Math.max(0,a.kick-.12);a.fall=Math.max(0,a.fall-dt);
        if(this.pause<.72)a.dive*=.83;
      }
      if(this.scoring){
        this.integrate();
        const d=this.sign(this.owner);
        if(b.x*d>54.15){b.x=54.15*d;b.vx*=-.13;b.vz*=.36}
        if(Math.abs(b.z)>3.53){b.z=Math.sign(b.z)*3.53;b.vz*=-.2}
        if(b.y>2.3){b.y=2.3;b.vy*=-.23}
        if(b.x*d<52.65){b.x=52.65*d;b.vx=0}
      }else b.y=Math.max(.13,b.y-.07);
      if(this.pause<=0){
        this.tail=undefined;
        if(this.start!==undefined)this.kickoff(this.start);
        else{
          const r=this.receiver!;
          r.x=this.pickup?.x??clamp(b.x,-49,49);r.z=this.pickup?.z??clamp(b.z,-33,33);
          r.dive=r.fall=r.vx=r.vz=0;r.angle=this.sign(r)*Math.PI/2;
          this.pickup=undefined;
          Object.assign(b,{x:r.x,z:r.z,y:.13,vx:0,vy:0,vz:0});
          this.give(r);this.provider=undefined;this.wait=.9;
          if(this.restart)this.takeKick(r);
        }
      }
    }else{
      if(this.ticks%6===1)this.shape();
      this.move();this.play();
    }
    if(this.ticks%this.minuteTicks===0)this.regroup();
    if(!this.opts.background&&this.ticks%2===0){
      const frame=this.frame();
      this.history.push(frame);if(this.history.length>72)this.history.shift();
      if(this.pause>0||this.ticks<this.reboundUntil)this.tail?.push(frame);else this.tail=undefined;
    }
  }
  frame():Frame{
    const {x,z,y}=this.ball;
    const feint=this.ticks<this.moveEnd?this.side*Math.sin(Math.PI*(this.moveEnd-this.ticks)/13):0;
    return {time:this.ticks/HZ,team:this.men.map(({x,z,p,home,keeper,angle,speed,stride,kick,fall,dive})=>({x,z,p,home,keeper,angle,speed,stride,kick,fall,dive,feint:p.id===this.moveId?feint:0})),
      ball:{x,z,y},focus:this.owner.p.id,label:this.action,celebrate:this.scoring};
  }
}
