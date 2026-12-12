import type { Player, Team, Role } from './types';
import type { PStat } from './match';
import { clamp, hash } from './util';

export type Weather='clear'|'overcast'|'rain'|'heat';
export const sky={clear:'Ясно',overcast:'Облачно',rain:'Дождь',heat:'Жара'};
export function conditions(seed:number,day:string){
  const u=(hash(day+'/'+seed+'/sky')>>>0)/4294967296;
  const month=Number(day.slice(5,7));
  return u<.24?'rain':u<.51?'overcast':month>=6&&month<=8&&u>.83?'heat':'clear';
}
export const pair=(a:number,b:number)=>a<b?a+'-'+b:b+'-'+a;
export const understanding=(mins:number)=>1-Math.exp(-mins/710);
export function remember(team:Team,stats:PStat[],home:boolean){
  const links=team.sharedMinutes??={};
  const squad=stats.filter(a=>a.home===home&&a.min>0);
  for(let i=0;i<squad.length;i++)for(let j=0;j<i;j++){
    const a=squad[i],b=squad[j];
    const mins=Math.min(a.on+a.min,b.on+b.min)-Math.max(a.on,b.on);
    if(mins<=0)continue;
    const key=pair(a.id,b.id);
    links[key]=Math.min(3600,(links[key]??0)+mins);
  }
  // Limit save growth after transfers and youth promotions.
  const keys=Object.keys(links);
  if(keys.length>384)for(const k of keys.sort((a,b)=>links[a]-links[b]).slice(0,100))delete links[k];
}
export function instincts(p:Player,role:Role){
  const r=p.r, keeper='ref' in r;
  const vision=keeper?r.kic:r.pas*.5+r.att*.3+r.dri*.2;
  const brain=clamp((vision-40)/63+(p.pers.prof-10)*.012,0,1);
  const nerve=clamp((p.pers.win*.45+p.pers.lead*.3+p.pers.prof*.25)/20,0,1);
  const risk=clamp(.24+(p.pers.lead+p.pers.win-p.pers.prof)*.017+(keeper?0:(r.dri-r.pas)*.009),.08,.94);
  const burst=keeper?0:clamp(.5+(r.pac+r.att-r.pas-r.phy)*.012+(risk-.5)*.62,0,1);
  const style=role==='GK'?'Вратарь':role==='CB'?'Стоппер':role==='DM'?'Опорник':
    role==='ST'?(burst>.48?'Рывки за спину':'Ложная девятка'):
    role==='LB'||role==='RB'?(burst>.48?'Подключения':'Страховка'):
    risk>.55?'Обводка':brain>.5?'Диспетчер':'Поддержка';
  return {risk,brain,nerve,burst,style};
}
export function offsideAtPass(x:number,ball:number,line:number,d:number){
  return x*d>Math.max(0,ball*d,line)+.04;
}
export interface MatchFacts {
  weather:Weather; wear:number; strictness:number;
  fouls:number[]; corners:number[]; offsides:number[]; passes:number[]; completed:number[];
  links:number[]; adaptations:string[]; penalties:number[];
}
export function facts(weather:Weather,seed:number):MatchFacts{
  return {weather,wear:((hash(seed+'/grass')>>>0)%100)/100,strictness:.77+(hash(seed+'/ref')>>>0)%48/100,
    fouls:[0,0],corners:[0,0],offsides:[0,0],passes:[0,0],completed:[0,0],links:[0,0],penalties:[0,0],adaptations:[]};
}
