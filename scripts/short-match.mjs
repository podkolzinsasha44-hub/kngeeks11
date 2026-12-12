import fs from 'node:fs'
import {newCareer} from '../src/engine/world.ts'
import {sideOf} from '../src/engine/projection.ts'
import {createMatch} from '../src/engine/match.ts'
const L=newCareer(JSON.parse(fs.readFileSync('public/data/world.json','utf8')),{gmName:'QA',team:'SPA',seed:42})
const n=Number(process.argv[2]||32)
for(const durationMinutes of [6,12]){
 let goals=0,shots=0,blank=0,xg=0,passes=0
 for(let i=1;i<=n;i++){
 const m=createMatch(L.players,sideOf(L.teams.SPA),sideOf(L.teams.ZEN),{fieldSeed:i,durationMinutes,detail:true})
 while(!m.done)m.tick()
 const r=m.box.result
 goals+=r.hs+r.as;shots+=r.shH+r.shA;blank+=Number(!r.hs&&!r.as);xg+=r.xgH+r.xgA;passes+=m.field.passes
 }
 console.log({durationMinutes,n,goals:goals/n,shots:shots/n,blank,xg:xg/n,passes:passes/n})
}
