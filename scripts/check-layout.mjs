import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { preview } from 'vite';
const server = process.env.TARGET_URL
  ? null
  : await preview({ preview: { host: '127.0.0.1', port: 4319, strictPort: true } });
const root = process.env.TARGET_URL || 'http://127.0.0.1:4319/';
const browser = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  page.on('pageerror', (e) => {
    console.error(e);
    process.exitCode = 1;
  });
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('Failed to load resource')) console.error(m.text().slice(0, 200));
  });
  page.setDefaultTimeout(15000);
  await page.route('**/*', (r) =>
    r.request().url().startsWith(root) ||
    (process.env.PHOTOS &&
      /^(https:\/\/)(img\.a\.transfermarkt\.technology|tmssl\.akamaized\.net)\//.test(r.request().url()))
      ? r.continue()
      : r.abort(),
  );
  await page.goto(root);
  await page.waitForFunction(()=>window.__fgm?.game.getState().world);
  await page.evaluate(()=>window.__fgm.game.getState().start({team:'SPA',seed:42,gmName:'Test'}));
  await page.locator('.clubHub').waitFor();
  const issues=[];
  for(const [width,height] of [[844,390],[402,874],[667,375],[568,320],[874,402],[932,430]]){
    await page.setViewportSize({width,height});
    const check=async (name,snap=false)=>{
      await page.waitForTimeout(snap?480:140);
      const info=await page.evaluate(()=>{
        const view=[...document.querySelectorAll('.route-surface')].at(-1);
        const main=view.querySelector('main.scroll,.clubHub');
        const hidden=[...view.querySelectorAll('main,.segment,.hscroll,.glass-head,.rankHalf,.moreTiles,.marketGrid,.brief,.arena27,.clubHub aside')].filter(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth+2).map(e=>[e.className.slice(0,20),e.scrollWidth-e.clientWidth]);
        const bottom=main?.getBoundingClientRect().bottom??innerHeight;
        const count=sel=>[...view.querySelectorAll(sel)].filter(e=>e.getBoundingClientRect().bottom<=bottom+1).length;
        return {hidden,scroll:main?main.scrollHeight-main.clientHeight:0,tiles:count('.glass-tile'),clubs:count('.rankHalf .press'),total:view.querySelectorAll('.rankHalf .press').length}
      });
      console.log(width,name,JSON.stringify(info));
      if(info.hidden.length||name==='more'&&info.tiles!==8||name==='league'&&width>height&&info.clubs!==info.total)issues.push([width,name,info]);
      if(snap)await page.screenshot({path:'../layout-'+width+'-'+name+'.png'});
    };
    const go=async route=>{
      await page.evaluate(route=>{const nav=window.__fgm.nav.getState();nav.go(['office','roster','league','more','market'].includes(route)?route:'more',route==='office'||route==='roster'||route==='league'||route==='more'||route==='market'?undefined:route)},route);
      await page.locator('[data-screen='+route+']').last().waitFor();
      await page.waitForTimeout(165);
    }
    const full=width===844||width===402;
    for(const route of ['office','roster','market','more','league']){
      await go(route);
      await check(route,full||width===568||width===874);
      if(route==='market')await page.locator('.glass-head .segment button').first().click();
      if(route==='market'&&full)for(const button of await page.locator('[data-screen=market] header .segment button').all()){
        await button.click();await check('market-'+await button.innerText());
        if(await button.innerText()==='Советы')for(const v of ['1','2','3','sell','0']){
          await page.getByLabel('Тип совета').selectOption(v);await check('advice-'+v);
        }
      }
      if(route==='league'){
        const picker=page.getByLabel('Турнир',{exact:true});
        const ids=await picker.locator('option').evaluateAll(options=>options.map(o=>o.value));
        for(const id of full?ids:ids.slice(1,3)){
          await picker.selectOption(id);await check('lg-'+id,id===ids[2]&&full);
        }
        await picker.selectOption('RPL');
        if(full)for(const b of await page.locator('[data-screen=league] .leagueToolbar .segment button').all()){
          await b.click();await check('league-'+await b.innerText(),true)
        }
        await page.locator('.leagueToolbar button').first().click();
      }
    }
    if(full)for(const route of ['news','inbox','club','finance','intl','career','history','settings']){
      await go(route);await check(route,true);
      if(route==='finance'||route==='settings'||route==='intl'||route==='news')for(const b of await page.locator('.glass-head .segment button').all()){
        await b.click();await check(route+'-'+await b.innerText());
      }
    }
  }
  assert.deepEqual(issues,[]);
}finally{await browser.close();await server?.close()}
