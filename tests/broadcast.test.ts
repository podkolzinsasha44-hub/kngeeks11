import fs from 'node:fs';
import { expect, it } from 'vitest';
import { newCareer, type WorldJson } from '../src/engine/world';
import { createMatch } from '../src/engine/match';
import { sideOf } from '../src/engine/projection';
import { getState, seedState, useState_ } from '../src/engine/rng';
import { sequence, sample } from '../src/engine/broadcast';

const world:WorldJson=JSON.parse(fs.readFileSync('public/data/world.json','utf8'));
it('reconstructs actual attempts after substitutions without affecting match randomness',()=>{
  const L=newCareer(world,{team:'SPA',gmName:'Test',seed:42});
  const scores=new Set<string>();
  for(let seed=1;seed<=15;seed++){
    useState_(seedState(seed));
    const h=sideOf(L.teams.SPA),a=sideOf(L.teams.ZEN);
    const live=createMatch(L.players,h,a,{detail:true});
    const team=live.view(true),out=team.on[4].p.id;
    expect(live.sub(true,out,team.bench[0].id)).toBe(true);
    while(!live.done)live.tick();
    const {attempts,result:r}=live.box!;
    scores.add([r.hs,r.as].join('-'));
    expect(attempts.map(x=>x.shot)).toEqual(r.shotsMap);
    for(const home of [true,false]){
      const shots=attempts.filter(x=>x.home===home);
      expect(shots.length).toBe(home?r.shH:r.shA);
      expect(shots.filter(x=>x.outcome!=='miss').length).toBe(home?r.onH:r.onA);
      expect(shots.filter(x=>x.outcome==='goal').length).toBe(home?r.hs:r.as);
    }
    const before=[...getState()];
    for(const x of attempts){
      const make=()=>sequence(seed,x.minute,[h.lineup.form,a.lineup.form],x.sides,.5,x);
      const c=make();
      expect(c.players.some(p=>p.p.id===out)).toBe(false);
      expect(sample(c,c.strike).owner.p.id).toBe(x.shooter);
      if(x.passer)expect(c.route[1].p.id).toBe(x.passer);
      expect(sample(c,c.impact)).toMatchObject({x:expect.closeTo(c.target.x,5),z:expect.closeTo(c.target.z,5)});
      const end=sample(c,c.length);
      if(x.outcome==='goal'){
        expect(Math.abs(end.x)).toBeGreaterThan(52.5);
        expect(Math.abs(end.z)).toBeLessThan(3.66);
        expect(c.height).toBeLessThan(2.44);
      }else if(x.outcome==='save')expect(Math.abs(end.x)).toBeLessThan(52.5);
      else expect(Math.abs(end.z)).toBeGreaterThan(3.66);
      expect(sample(c,1)).toEqual(sample(make(),1));
    }
    expect(getState()).toEqual(before);
  }
  expect(scores.size).toBeGreaterThan(1);
});
