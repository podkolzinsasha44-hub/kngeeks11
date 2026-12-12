import type { Player } from '../../engine/types';

/** Artistic appearance only: a stable synthetic identity, never an inference
 * about a real person's ethnicity or a reconstruction of their actual face. */
const skin=['#e9b898','#dca480','#c18a65','#aa7050','#925c3e','#72472e','#4f3024','#f0c4aa'];
const hair=['#201a18','#30221c','#4f3525','#73503a','#a5814b','#302b27','#251e21','#6f4930'];
const iris=['#4b3828','#34251c','#665747','#627d82','#637655','#8b7954'];
const boots=['#eaece6','#20232c','#a5d936','#cc422c','#319ac7','#ede2ba','#a8458a','#f0b52c'];
export function visualHash(s:string):number{
  let h=2166136261;
  for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);
  return h>>>0;
}
function rng(seed:number){let n=seed>>>0;return ()=>{n=(n+0x6d2b79f5)|0;let t=Math.imul(n^(n>>>15),1|n);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296}}
export type Appearance=ReturnType<typeof appearance>;
export function appearance(p:Pick<Player,'id'|'ht'>){
  const next=rng(visualHash('fgm-character-v1:'+p.id));
  const pick=<A>(v:A[])=>v[Math.floor(next()*v.length)];
  const range=(a:number,b:number)=>a+(b-a)*next();
  const height=Number.isFinite(p.ht)&&p.ht>=145&&p.ht<=215?p.ht:181;
  const tone=pick(skin),hairColor=pick(hair),eye=pick(iris),boot=pick(boots);
  const style=Math.floor(next()*6);
  return {seed:visualHash('fgm-face-v1:'+p.id),height,skin:tone,hair:hairColor,eye,boot,
    style,beard:next()<.32?Math.floor(range(1,4)):0,
    body:range(.91,1.10),depth:range(.92,1.09),
    headWidth:range(.89,1.10),headHeight:range(.94,1.065),headDepth:range(.94,1.09),
    jaw:range(.90,1.10),eyeSpread:range(.91,1.08),nose:range(.88,1.13),mouth:range(.87,1.12),
    brow:range(-.7,.7),sleeve:next()<.14,sock:next()<.17,band:next()<.19};
}
/** Respect assigned shirt numbers; resolve nulls and collisions by side, including national squads. */
export function shirtNumbers(team:ReadonlyArray<{p:Pick<Player,'id'|'num'>;home:boolean;keeper:boolean}>):number[]{
  const out=team.map(()=>0);
  for(const home of [true,false]){
    const taken=new Set<number>();
    const indexes=team.map((a,i)=>a.home===home?i:-1).filter(i=>i>=0);
    for(const i of indexes){const n=team[i].p.num;if(n!==null&&Number.isInteger(n)&&n>=1&&n<=99&&!taken.has(n)){out[i]=n;taken.add(n)}}
    for(const i of indexes){if(out[i])continue;let n=team[i].keeper?1:2;while(taken.has(n))n++;out[i]=n;taken.add(n)}
  }
  return out;
}

export type KitIdentity={id:string;primary:string;secondary:string;short?:string};
const validHex=(s:string)=>/^#[0-9a-f]{6}$/i.test(s);
function rgb(s:string){return [1,3,5].map(i=>parseInt(s.slice(i,i+2),16))}
function distance(a:string,b:string){const x=rgb(a),y=rgb(b);return Math.hypot(x[0]-y[0],x[1]-y[1],x[2]-y[2])}
export function kitProfile(shirt:string,team?:KitIdentity,home=true){
  const key=team?.id??(home?'HOME':'AWAY')+shirt;
  const color=validHex(shirt)?shirt:'#294a78';
  const [r,g,b]=rgb(color),bright=(r*.2126+g*.7152+b*.0722)>153;
  const ink=bright?'#182439':'#f7faff';
  const secondary=team?.secondary;
  const trim=secondary&&validHex(secondary)&&distance(color,secondary)>95?secondary:ink;
  return {key,shirt:color,ink,trim,pattern:visualHash(key+':kit-v1')%5,label:(team?.short??team?.id??'FGM').slice(0,5).toUpperCase()};
}
export function keeperColors(home:string,away:string):[string,string]{
  const a=validHex(home)?home:'#ffffff',b=validHex(away)?away:'#182439';
  const colors=['#ffbf2c','#27edc1','#e95ca4','#9bbf3a','#f47935','#5b66d8','#242638'];
  const score=(c:string,other?:string)=>Math.min(distance(c,a),distance(c,b),other?distance(c,other):Infinity);
  const x=colors.reduce((best,c)=>score(c)>score(best)?c:best,colors[0]);
  const y=colors.filter(c=>c!==x).reduce((best,c)=>score(c,x)>score(best,x)?c:best,colors.find(c=>c!==x)!);
  return [x,y];
}
