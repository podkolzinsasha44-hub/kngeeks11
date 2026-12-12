import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:'/usr/bin/chromium', args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:Number(process.env.MOBILE_WIDTH)||375,height:process.env.MOBILE_WIDTH?874:812},isMobile:true,hasTouch:true,deviceScaleFactor:process.env.MOBILE_WIDTH?3:1,serviceWorkers:'block'});
page.setDefaultTimeout(7000);
await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1')?r.continue():r.abort());
page.on('pageerror',e=>{console.log(e.message);process.exitCode=1});
try {
await page.goto('http://127.0.0.1:4173');
const shot=async n=>{await page.waitForTimeout(600);await page.screenshot({path:'/tmp/'+n+'.png'})};
await shot('start');
const click=async name=>page.getByRole('button',{name}).first().click();
await click('Новая карьера');await click(/Зенит/); await click('Сценарий карьеры'); await click('Кризис'); await click('Возглавить');
await page.locator('.director').waitFor();
if(!(await page.locator('.dir-stats').innerText()).includes('35')) throw Error('scenario');
await shot('office');
await click('Команда');
await page.locator('.choice-trigger').first().click();
await shot('pick');
await page.locator('.choice-search input').fill('а');
await page.locator('.choice-list button').first().click();
await page.locator('.choice-list').waitFor({state:'hidden'});
await click('Команда');
for(const name of ['Цели','На замке','Команда','Обещать 2','Темп','Штурм','История']){
await click(name);console.log(name,await page.locator('.director').evaluate(e=>e.scrollWidth-e.clientWidth))}
for(const [i,n] of ['Состав','Рынок','Лига','Ещё'].entries()){
 await page.locator('.glass-dock').getByRole('button',{name:n}).click();
 await shot('nav'+i);
}
await click('Настройки');
await page.getByRole('switch',{name:/Лёгкий/}).click();
await page.locator('html.light-fx').waitFor();
await page.getByRole('switch',{name:/Лёгкий/}).click();
await page.locator('.glass-dock').getByRole('button',{name:'Офис'}).click();
await click('Смотреть матч');
await page.locator('.match-room').waitFor({timeout:30000});
await shot('watch');
await click('Скорость матча');await click('×10');await click('Готово');
await page.getByText('перерыв',{exact:true}).waitFor();
await shot('interval');
await click('Играть');
await page.getByText('матч окончен',{exact:true}).waitFor();
await click('Статистика');
await shot('fulltime');
} catch(e){console.log(e.message,(await page.locator('body').innerText()).slice(0,480));process.exitCode=1}
finally{await browser.close()}
