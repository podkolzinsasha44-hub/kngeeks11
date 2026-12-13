import {it,expect} from 'vitest';
import fs from 'node:fs';
import {newCareer} from '../src/engine/world';
import {createMatch} from '../src/engine/match';
import {sideOf} from '../src/engine/projection';
import {appearance} from '../src/ui/pitch/appearance';
import {sideColors,strip,outfit} from '../src/ui/pitch/strips';
import {MatchKeyboard} from '../src/arena/keyboard';
import type {Control} from '../src/engine/field';
const L=newCareer(JSON.parse(fs.readFileSync('public/data/world.json','utf8')),{team:'SPA',seed:42,gmName:'Match'});
function start(control:Partial<Control>={}){
  const m=createMatch(L.players,sideOf(L.teams.SPA),sideOf(L.teams.ZEN),{detail:true,fieldSeed:42,durationMinutes:6});
  const f=m.field!;
  f.control={home:true,x:0,z:0,sprint:false,...control};
  return f;
}
it('has a deterministic palette, number contrast and an alternate strip for all team pairs',()=>{
  const teams=Object.values(L.teams);
  expect(teams.length).toBeGreaterThan(160);
  const bad=[];
  for(const a of teams){
    for(const b of teams){
      const [x,y]=sideColors(a,b);
      if(!/^#[\da-f]{6}$/i.test(y)||x===y||x!==strip(a).primary)bad.push([a.id,b.id]);
    }
    const p=outfit(strip(a).primary,a,true);
    expect(p.ink).not.toBe(p.shirt);
  }
  expect(bad).toEqual([]);
  expect(strip(L.teams.BAR).pattern).toBe('bars');
  expect(strip(L.teams.SPA).pattern).toBe('band');
  const ids=L.teams.SPA.lineup.xi.map(id=>appearance(L.players[id!]));
  expect(new Set(ids.map(v=>[v.skin,v.hair,v.boot,v.style].join())).size).toBeGreaterThanOrEqual(10);
});
it('rolls in opposite directions, consumes the gesture and blocks spamming',()=>{
  const l=start({skill:'left'}),r=start({skill:'right'});
  for(let i=0;i<8;i++){l.step();r.step()}
  expect(l.frame().label).toBe('Переступ');
  expect(l.owner.z*r.owner.z).toBeLessThan(0);
  expect(l.control?.skill).toBeUndefined();
  const delay=l.skillDelay;l.control!.skill='push';l.step();
  expect(l.skillDelay).toBeLessThan(delay);
  expect(l.frame().label).toBe('Переступ');
  expect(l.frame().team.some(p=>p.feint)).toBe(true);
  for(let i=0;i<7;i++)l.step();
  expect(l.frame().team.every(p=>!p.feint)).toBe(true);
});
it('pulls the ball back or pushes beyond the marker',()=>{
  const back=start({skill:'pull'}),push=start({skill:'push'});
  for(let i=0;i<10;i++){back.step();push.step()}
  expect(push.owner.x-back.owner.x).toBeGreaterThan(1);
  expect(push.ball.x-back.ball.x).toBeGreaterThan(2);
  expect(push.frame().label).toBe('Проброс');
  expect(back.frame().label).toBe('Уход назад');
});
it('only steals from within reach when facing the ball',()=>{
  const f=start({home:false,skill:'auto'});
  f.step();expect(f.owner.home).toBe(true);
  const marker=f.men.find(p=>p.p.id===f.selected)!;
  marker.x=f.ball.x+.75;marker.z=f.ball.z;marker.angle=-Math.PI/2;
  f.control!.skill='auto';f.step();
  expect(f.owner).toBe(marker);expect(f.steals).toBe(1);
});
it('uses hold strength for passes, sends a runner into space and targets either side',()=>{
  const kick=(type:'pass'|'shot',power:number,aim=0,through=false)=>{
    const f=start({command:{type,power,aim,through,expires:5}});f.step();return f;
  };
  const power=(p:number)=>{const {vx,vz}=kick('pass',p).ball;return Math.hypot(vx,vz)};
  expect(power(.72)).toBeGreaterThan(power(.1));
  expect(kick('pass',.6,0,true).frame().label).toBe('На ход');
  expect(kick('shot',.6,1).ball.vz).toBeGreaterThan(kick('shot',.6,-1).ball.vz);
  expect(kick('shot',.92).ball.vx).toBeGreaterThan(kick('shot',.16).ball.vx);
});
it('binds one skill per physical R press',()=>{
  const k=new MatchKeyboard();
  expect(k.down('KeyR',0)).toBe('skill');
  expect(k.down('KeyR',2)).toBeUndefined();
  expect(k.up('KeyR',4)).toBeUndefined();
});
