import { chromium } from 'playwright-core';
import path from 'node:path';
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
try {
 for(const dir of process.argv.slice(2)){
  const page=await browser.newPage({viewport:{width:402,height:874},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  await page.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.origin!=='http://localhost:4173')return route.abort();
   return route.fulfill({path:path.join(dir,url.pathname==='/'?'index.html':url.pathname)});
  });
  await page.goto('http://localhost:4173/');
  await page.waitForFunction(()=>window.__fgm?.game.getState().world);
  await page.evaluate(()=>window.__fgm.game.getState().start({team:'SPA',seed:42,gmName:'Test'}));
  await page.waitForSelector('.director');
  const results=await page.evaluate(async()=>{
    const wait=ms=>new Promise(r=>setTimeout(r,ms));
    const data={office:[],market:[]};
    for(let i=0;i<6;i++)for(const tab of ['market','office']){
      await wait(550);
      const start=performance.now();
      window.__fgm.nav.getState().setTab(tab);
      await new Promise(resolve=>{
        const ready=()=>document.querySelector('[data-screen="'+tab+'"]');
        if(ready())return resolve();
        const o=new MutationObserver(()=>{if(ready()){o.disconnect();resolve()}});
        o.observe(document.body,{subtree:true,childList:true});
      });
      if(i)data[tab].push(Math.round(performance.now()-start));
    }
    return data;
  });
  console.log(dir,results);
  await page.close();
 }
} finally {await browser.close()}
