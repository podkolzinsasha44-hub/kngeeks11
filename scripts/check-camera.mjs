import {createServer} from 'vite';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const server=await createServer({server:{host:'127.0.0.1',port:4323,strictPort:true}});
await server.listen();
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage({viewport:{width:844,height:390}});
 await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:4323/')?r.continue():r.abort());
 await page.goto('http://127.0.0.1:4323/');
 await page.waitForFunction(()=>window.__fgm?.game.getState().world);
 await page.evaluate(async()=>{
  const [{stadium},{newCareer},{createMatch},{sideOf}]=await Promise.all(
    ['ui/pitch/stadium','engine/world','engine/match','engine/projection'].map(n=>import('/src/'+n+'.ts')));
  const L=newCareer(window.__fgm.game.getState().world,{team:'SPA',seed:42,gmName:'Camera'});
  const live=createMatch(L.players,sideOf(L.teams.SPA),sideOf(L.teams.ZEN),{detail:true,fieldSeed:42});
  const el=document.createElement('canvas');
  el.style.cssText='position:fixed;inset:0;width:100vw;height:100dvh;z-index:500';
  document.body.append(el);
  const scene=stadium(el,['#dc2233','#2479ff'],false);
  let t=0;
  window.snapCamera=(x,z,wide,close)=>{
   const f=live.field.frame(); f.time=t+=2;f.ball={x,z,y:.2};
   f.team[0].x=x-1;f.team[0].z=z-1;
   scene.renderFrame(f,wide,close);
   return scene.diagnostics();
  };
 });
 for(const sample of [[51,33,false,false],[51,33,false,true],[-51,-33,false,false],[0,0,true,false]]){
   const info=await page.evaluate(args=>window.snapCamera(...args),sample);
   assert(info.calls>0);
   await page.screenshot({path:'../camera-'+sample.join('-')+'.png'});
   console.log(sample,info.calls);
 }
}finally{await browser.close();await server.close()}

