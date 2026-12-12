import {important,seekSlice,matches} from '../src/engine/moments';
import fs from 'node:fs';
import {it,expect} from 'vitest';
import {newCareer} from '../src/engine/world';
import {sideOf} from '../src/engine/projection';
import {createMatch} from '../src/engine/match';
import {seedState,useState_} from '../src/engine/rng';
import {HZ} from '../src/engine/field';

const world=JSON.parse(fs.readFileSync('public/data/world.json','utf8'));
const L=newCareer(world,{team:'SPA',gmName:'Test',seed:42});
function make(seed:number){
  useState_(seedState(314));
  return createMatch(L.players,sideOf(L.teams.SPA),sideOf(L.teams.ZEN),{detail:true,fieldSeed:seed});
}
it('plays all 162000 steps at 1x, 3x and when finishing immediately, with identical outcomes',()=>{
  function run(rate:number){
    const live=make(1),field=live.field!; // Includes deflected shots for the replay checks.
    while(!live.done){
      if(!rate)live.tick();
      else for(let j=0;j<rate;j++)live.step();
    }
    const {attempts,result:r}=live.box!;
    expect(field.ticks).toBe(90*60*HZ);
    expect(field.passes).toBeGreaterThan(100);
    expect(field.falls).toBeGreaterThan(0);
    expect(field.steals).toBeGreaterThan(0);
    expect(field.rebounds).toBe(attempts.filter(a=>a.deflection).length);
    expect(attempts.some(a=>a.deflection)).toBe(true);
    expect(attempts.length).toBe(r.shH+r.shA);
    expect(attempts.filter(x=>x.outcome==='goal').length).toBe(r.hs+r.as);
    expect(attempts.filter(x=>x.outcome!=='miss').length).toBe(r.onH+r.onA);
    for(const a of attempts){
      const shot=a.film!.find(f=>f.label==='Удар'&&f.focus===a.shooter);
      expect(shot).toBeTruthy();
      if(a.outcome==='goal')expect(a.film!.some(f=>f.celebrate&&Math.abs(f.ball.x)>=52.5)).toBe(true);
    }
    return r;
  }
  const r=run(1);
  expect(run(3)).toEqual(r);
  expect(run(0)).toEqual(r);
},25000);
it('varies the build-up, honours changes and switches ends at half-time',()=>{
  const live=make(4),pitch=live.field!;
  const team=live.view(true),out=team.on[4].p.id;
  expect(live.sub(true,out,team.bench[0].id)).toBe(true);
  live.setTactic(true,'attack');
  expect(pitch.men.some(a=>a.p.id===out)).toBe(false);
  for(let i=0;i<30*HZ;i++)live.step();
  const other=make(11);
  for(let i=0;i<30*HZ;i++)other.step();
  expect(pitch.ball.x).not.toBe(other.field!.ball.x);
  while(live.minute<45)live.tick();
  expect(pitch.owner.home).toBe(false);
  expect(pitch.ball.x).toBe(0);
  expect(pitch.men.find(a=>a.keeper&&a.home)!.x).toBeGreaterThan(0);
},10000);

it('seeks to goals and half-time without changing the engine or losing replay frames',()=>{
  const direct=make(1);
  while(!direct.done)direct.tick();
  const live=make(1);
  const hits=[];
  while(!live.done){
    const event=seekSlice(live,['goal']);
    if(!event)continue;
    hits.push(event);
    const frames=live.field!.recentPlay();
    expect(frames.at(-1)?.time).toBe(live.field!.ticks/HZ);
    expect(frames.length).toBeLessThanOrEqual(73);
  }
  expect(hits).toEqual(direct.events.filter(e=>['goal','pen','half'].includes(e.type)));
  expect(live.box!.result).toEqual(direct.box!.result);
  for(const event of live.events){
    if(['corner','offside','yellow','sub','foul'].includes(event.type))expect(matches(event,important)).toBe(false);
  }
},20000);
