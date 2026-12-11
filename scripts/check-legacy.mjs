import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:'/usr/bin/chromium', args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:375,height:812},serviceWorkers:'block'});
page.setDefaultTimeout(7000);
await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1')?r.continue():r.abort());
page.on('pageerror',e=>console.log(e.message));
try {
await page.goto('http://127.0.0.1:4173');
const click=async name=>page.getByRole('button',{name}).first().click();
await click('Новая карьера');await click(/Зенит/); await page.locator('.legacy-mode').selectOption('crisis'); await click('Возглавить');
await page.locator('.director').waitFor();
if(!(await page.locator('.dir-stats').innerText()).includes('35')) throw Error('scenario');
for(const name of ['Цели','На замке','Команда','Обещать 2','Темп','Штурм','История']){
await click(name);console.log(name,await page.locator('.director').evaluate(e=>e.scrollWidth-e.clientWidth))}
console.log(await page.locator('.director').innerText());
} catch(e){console.log(e.message,(await page.locator('body').innerText()).slice(0,480));process.exitCode=1}
finally{await browser.close()}
