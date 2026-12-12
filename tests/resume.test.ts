import {it,expect} from 'vitest'
import fs from 'node:fs'
import {newCareer} from '../src/engine/world'
import {advanceDay,startLive,applyLive} from '../src/engine/season'
const world=JSON.parse(fs.readFileSync('public/data/world.json','utf8'))
it('resumes the official fixture with RNG, player references and tactics, commits it exactly once',()=>{
 const L=newCareer(world,{team:'SPA',gmName:'Test',seed:42})
 let g
 for(let i=0;i<60&&!g;i++){g=advanceDay(L,{live:true}).live;L.stops=[]}
 if(!g)throw Error('Missing fixture')
 L.liveMinutes=6
 const live=startLive(L,g),home=g.h===L.user,team=live.view(home)
 live.sub(home,team.on[5].p.id,team.bench[0].id)
 live.setTactic(home,'attack')
 for(let i=0;i<5678;i++)live.step()
 const cp=live.checkpoint!(),copy=structuredClone(L),game=copy.games.find(x=>x.id===g.id)!
 const other=startLive(copy,game)
 other.restore!(cp)
 expect(other.field!.ticks).toBe(5678)
 expect(other.field!.owner).toBe(other.field!.men.find(p=>p.p.id===other.field!.owner.p.id))
 while(!live.done)live.tick()
 while(!other.done)other.tick()
 expect(other.box!.result).toEqual(live.box!.result)
 for(const st of other.box!.players)expect(st.p).toBe(copy.players[st.id])
 applyLive(copy,game,other.box!)
 const after=JSON.stringify(copy)
 applyLive(copy,game,other.box!)
 expect(JSON.stringify(copy)).toBe(after)
 expect(copy.liveGame).toBeUndefined()
 expect(game.played).toBe(true)
 expect(copy.date).not.toBe(L.date)
},20000)
