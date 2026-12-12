import {createServer} from 'vite';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const server=await createServer({server:{host:'127.0.0.1',port:4324,strictPort:true}});
await server.listen();
let browser;
try{
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  const page=await browser.newPage({viewport:{width:1000,height:600}});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error'&&/THREE|WebGL|shader/i.test(m.text()))errors.push(m.text())});
  await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:4324/')?r.continue():r.abort());
  await page.goto('http://127.0.0.1:4324/');
  await mkdir('character-qa',{recursive:true});
  for(const lite of [false,true]){
    await page.evaluate(async lite=>{
      window.characterTest?.dispose();document.body.innerHTML='';
      const canvas=document.createElement('canvas');canvas.style.cssText='position:fixed;inset:0;width:100vw;height:100vh;z-index:10000';document.body.append(canvas);
      const {characterScene}=await import('/scripts/character-scene.mjs');window.characterTest=await characterScene(canvas,lite);
    },lite);
    for(const mode of ['lineup','front','back','face','run','strike','sub']){
      const report=await page.evaluate(m=>window.characterTest.draw(m),mode);
      assert.equal(report.authored,true);
      assert(report.calls>0&&report.triangles>1000&&report.calls<260);
      assert.equal(report.error,0);
      await page.screenshot({path:'character-qa/'+(lite?'performance':'beauty')+'-'+mode+'.png'});
      console.log(lite?'performance':'beauty',mode,report);
    }
  }
  assert.deepEqual(errors,[]);
}finally{await browser?.close();await server.close()}
