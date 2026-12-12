import {clamp} from '../../engine/util';
const ease=(a:number,b:number,x:number)=>{const u=clamp((x-a)/(b-a),0,1);return u*u*(3-2*u)};
const wrap=(n:number)=>((n%1)+1)%1;
export interface MotionInput {speed:number;stride:number;kick:number;fall:number;dive:number;time:number;id:number;cheer:boolean}
export function motionPresentation(a:MotionInput){
 const run=ease(2.7,6.4,a.speed),move=ease(.10,1.7,a.speed);
 const event=a.fall>0?'fall':Math.abs(a.dive)>.05?(a.dive>0?'diveRight':'diveLeft'):a.cheer?'celebrate':a.kick>.015?'shoot':'';
 const w=event==='fall'?ease(0,.35,a.fall):event.startsWith('dive')?ease(.05,.3,Math.abs(a.dive)):event==='celebrate'?1:event==='shoot'?ease(0,.32,a.kick):0;
 const phase=wrap(a.stride/(Math.PI*2)),idle=wrap(a.time/2.43+a.id*.137);
 const eventPhase=event==='fall'?clamp((1.6-a.fall)/1.6,0,.98):event.startsWith('dive')?clamp(Math.abs(a.dive)*.83,0,.97):event==='celebrate'?wrap(a.time/2.23):.43+(1-a.kick)*.55;
 return {event,eventPhase,w,phase,idle,stand:(1-move)*(1-w),jog:move*(1-run)*(1-w),sprint:move*run*(1-w),grounded:event!=='fall'&&!event.startsWith('dive')&&event!=='celebrate'};
}
export function contactCorrection(current:number,rest:number){return Number.isFinite(current)&&Number.isFinite(rest)?clamp(rest-current,-.12,.14):0}
