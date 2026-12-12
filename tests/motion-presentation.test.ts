import {describe,it,expect} from 'vitest';
import {motionPresentation,contactCorrection} from '../src/ui/pitch/motionPresentation';
const input={speed:0,stride:0,kick:0,fall:0,dive:0,time:0,id:1,cheer:false};
describe('character motion presentation',()=>{
 it('blends locomotion and events with normalized weights',()=>{
  for(const speed of [0,.5,2,4,8])for(const kick of [0,.1,.4,1]){
   const x=motionPresentation({...input,speed,kick});expect(x.stand+x.jog+x.sprint+x.w).toBeCloseTo(1);
   expect(x.eventPhase).toBeGreaterThanOrEqual(0);expect(x.eventPhase).toBeLessThanOrEqual(1);
  }
 });
 it('recovers smoothly and clamps vertical correction',()=>{
  expect(motionPresentation({...input,fall:1.6}).w).toBe(1);expect(motionPresentation({...input,fall:.01}).w).toBeLessThan(.02);
  expect(contactCorrection(-1,.05)).toBe(.14);expect(contactCorrection(1,.05)).toBe(-.12);expect(contactCorrection(NaN,.05)).toBe(0);
 });
});
