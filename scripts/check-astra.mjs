import {chromium} from 'playwright-core';
import {preview} from 'vite';
import assert from 'node:assert/strict';
const server=await preview({preview:{host:'127.0.0.1',port:4329,strictPort:true}});
const root='http://127.0.0.1:4329/';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:874,height:402},hasTouch:true,isMobile:true});
  page.setDefaultTimeout(13000);
  page.on('pageerror',e=>{errors.push(e.message);console.log(String(e).slice(0,200))});
  page.on('console',e=>{if(['warning','error'].includes(e.type())&&!e.text().includes('Failed to load resource'))console.log(e.text().slice(0,220))});
  await page.route('**/*',r=>r.request().url().startsWith(root)?r.continue():r.abort());
  const touch=await page.context().newCDPSession(page);
  if(process.env.INSETS)await touch.send('Emulation.setSafeAreaInsetsOverride',{insets:{left:62,right:62,bottom:21,top:0}});
  const shot=async n=>page.screenshot({path:'../qa-'+n+'.png'});
  if(!process.env.NO_MENU){
    await page.goto(root);
    await page.waitForFunction(()=>window.__fgm?.game.getState().world);
    await page.evaluate(()=>window.__fgm.game.getState().start({team:'SPA',seed:42,gmName:'Test'}));
    await page.locator('.clubHub').waitFor();
    for(const route of ['office','more','roster','league','market','settings','finance','club','career','inbox']){
      await page.evaluate(r=>{const nav=window.__fgm.nav.getState();nav.go(['roster','league','market','office','more'].includes(r)?r:'more',['roster','league','market','office','more'].includes(r)?undefined:r)},route);
      const view=page.locator('[data-screen='+route+']').last();
      await view.waitFor();await page.waitForTimeout(330);
      console.log(route,await view.evaluate(d=>{const m=d.querySelector('main.scroll,.clubHub');return m&&[m.scrollHeight-m.clientHeight,m.scrollWidth-m.clientWidth]}));
      await shot(route);
      if(route==='more'){
        assert.equal(await view.locator('.glass-tile').count(),8);
        assert.ok(await view.locator('main.scroll').evaluate(o=>o.scrollHeight-o.clientHeight<=1));
      }
      if(route==='club'){
        await view.locator('.segment button').nth(1).tap();await page.waitForTimeout(210);
        await shot('facilities');
        await view.locator('.segment button').last().tap();await page.waitForTimeout(190);
        await shot('loans');
      }
    }

  }
  if(!process.env.MENU_ONLY){
    await page.goto(root+'?arena=1&team='+(process.env.TEAM||'SPA'));
    await page.locator('.pitchSlot').first().waitFor();
    const selectors = page.locator('.arena27 aside');
    const excess = await selectors.evaluate(s=>[s.scrollHeight-s.clientHeight,s.scrollWidth-s.clientWidth]);
    console.log('Team selectors overflow',excess);
    assert.deepEqual(excess,[0,0]);
    await page.getByLabel('Соперник',{exact:true}).waitFor({state:'visible'});
    await shot('squad');
    await page.getByRole('button',{name:'Матч 3D ›',exact:true}).tap();
    const c=page.locator('.gameplay canvas').first();
    await c.waitFor();
    await page.waitForFunction(()=>document.querySelector('.gameplay canvas').dataset.renderer==='astra');
    await page.waitForTimeout(540);await shot('field');
    await page.getByRole('button',{name:'Камера'}).tap();
    await page.waitForTimeout(430);await shot('close');
    const at=async(selector,id)=>{
      const b=await page.locator(selector).boundingBox();
      return {id,x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)};
    };
    const stick=await at('.joystick',1),skill=await at('.key-skill',2);
    const send=(type,...touchPoints)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints});
    await send('touchStart',stick);
    stick.x+=29;
    await send('touchMove',stick);
    await send('touchStart',stick,skill);
    skill.y-=37;
    await send('touchMove',stick,skill);
    await send('touchEnd',skill);
    await page.waitForFunction(()=>document.querySelector('.playHUD').innerText.includes('Проброс'),null,{timeout:2200});
    assert.ok(await page.locator('.joystick span').evaluate(e=>e.style.transform!==''));
    await shot('feint');
    const kick=await at('.key-shot',3);
    await send('touchStart',stick,kick);await page.waitForTimeout(310);
    await page.locator('.kickMeter').waitFor({state:'visible'});
    await shot('charging');kick.y-=37;
    await send('touchMove',stick,kick);
    await send('touchEnd');await page.locator('.kickMeter').waitFor({state:'hidden'});
    console.log('Multitouch, skill, shot charge and release OK');
    await page.getByRole('button',{name:'Камера'}).tap();
    await page.waitForTimeout(300);await shot('wide');
    await page.getByText('Пауза',{exact:true}).first().tap();
    await shot('pause');
    await page.getByRole('button',{name:'Продолжить'}).tap();
    await page.getByRole('button',{name:'К составу'}).tap();
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();await server.close()}
