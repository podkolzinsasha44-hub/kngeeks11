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
await click('Быстрый поиск');
await page.locator('.choice-search input').fill('а');
await page.locator('.player-line').first().click();
await page.locator('.fit-board').waitFor();
await shot('detail-profile');
if(await page.getByRole('button',{name:/Продлить/}).count()){
 await click(/Продлить/);await page.locator('.deal-compare').waitFor();await shot('detail-deal');
}
await page.locator('.glass-dock').getByRole('button',{name:'Рынок'}).click();
await click(/Убрать фильтр/);
await click('Следующая страница');
await page.locator('.market-pages').getByText(/^2 \//).waitFor({state:'attached'});
for(const route of ['news','finance','career','club','settings','inbox','history','intl']){
 await page.evaluate(r=>window.__fgm.nav.getState().go('more',r),route);
 await page.locator('[data-screen="'+route+'"]').waitFor();
 await shot('detail-'+route);
 console.log(route, await page.locator('[data-screen="'+route+'"] main').evaluate(el=>el.scrollWidth-el.clientWidth));
}
} finally {await browser.close()}
