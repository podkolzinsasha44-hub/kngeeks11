import {expect,it} from 'vitest';
import fs from 'node:fs';
import {newCareer} from '../src/engine/world';
import {advanceDay,startLive,applyLive} from '../src/engine/season';
import {conditions,instincts,offsideAtPass,understanding} from '../src/engine/football';

const world=JSON.parse(fs.readFileSync('public/data/world.json','utf8'));
it('makes the same fixture decisions before recovery in calendar and TV modes',()=>{
  const L=newCareer(world,{seed:56,team:'SPA',gmName:'Test'});
  L.teams.SPA.lineup.auto=true;
  const game=L.games.filter(g=>g.a==='SPA'||g.h==='SPA').sort((a,b)=>a.day.localeCompare(b.day))[0];
  while(L.date<game.day)advanceDay(L);
  const W=structuredClone(L);
  const quick=advanceDay(L).userGame!.box;
  const watched=advanceDay(W,{live:true}).live!;
  const live=startLive(W,watched);
  while(!live.done)live.tick();
  expect(live.box!.result).toEqual(quick.result);
  applyLive(W,watched,live.box!);
  expect(W.date).toBe(L.date);
  expect(W.rng).toEqual(L.rng);
  expect(W.teams.SPA.sharedMinutes).toEqual(L.teams.SPA.sharedMinutes);
  expect(Object.keys(W.teams.SPA.sharedMinutes!).length).toBeGreaterThan(30);
  const facts=quick.result.facts!;
  expect(facts.weather).toBe(conditions(L.seed^game.id,game.day));
  expect(facts.adaptations.some(x=>x.includes('SPA'))).toBe(false);
  expect(facts.adaptations.length).toBeGreaterThan(0);
  expect(facts.fouls[0]+facts.fouls[1]).toBeGreaterThan(0);
  expect(facts.completed.every((n,i)=>n<=facts.passes[i])).toBe(true);
  for(const s of quick.players)expect(Number.isFinite(instincts(s.p,s.slot).risk)).toBe(true);
},30000);
it('judges offside relative to the ball and second-last opponent in either direction',()=>{
  expect(offsideAtPass(-38,-27,34,-1)).toBe(true);
  expect(offsideAtPass(38,39,34,1)).toBe(false);
  expect(offsideAtPass(34,28,34,1)).toBe(false);
  expect(offsideAtPass(-1,-18,-2,1)).toBe(false);
  expect(understanding(900)).toBeGreaterThan(understanding(90));
});
