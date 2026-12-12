import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { preview } from 'vite';
const server = process.env.TARGET_URL
  ? null
  : await preview({ preview: { host: '127.0.0.1', port: 4317, strictPort: true } });
const root = process.env.TARGET_URL || 'http://127.0.0.1:4317/';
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
    if (m.type() === 'error') console.error(m.text().slice(0, 200));
  });
  page.setDefaultTimeout(15000);
  await page.route('**/*', (r) =>
    r.request().url().startsWith(root) ||
    (process.env.PHOTOS &&
      /^(https:\/\/)(img\.a\.transfermarkt\.technology|tmssl\.akamaized\.net)\//.test(r.request().url()))
      ? r.continue()
      : r.abort(),
  );
  const click = (name) => page.getByRole('button', { name, exact: true }).first().click();
  const snap=async name=>{await page.waitForTimeout(650);await page.screenshot({path:'../'+name+'.png'})};
  try{
    await page.goto(root);
    await page.getByText('Новая карьера').first().waitFor();
    await snap('menu2');
    await click('Новая карьера');
    await page.locator('.club-picker button').filter({hasText:'Спартак'}).first().click();
    await snap('choose2');
    await page.getByRole('button',{name:/Возглавить/}).click();
    await page.locator('.clubHub').waitFor();
    await snap('hub2');
    await click('Трансферы '+await page.locator('.clubHub aside button b').nth(1).innerText());
    await page.getByPlaceholder('Найти игрока').fill('Иван');
    await snap('market2');
    await page.locator('.marketGrid .player-line').first().click();
    await page.locator('.profileGrid').waitFor();
    await snap('profile2');
    assert(await page.evaluate(()=>document.querySelector('.profile-stage [style*=perspective]').getBoundingClientRect().right<=document.querySelector('.profileGrid>div:last-child').getBoundingClientRect().left));
    await click('Предложение');
    await snap('bid2');
    await page.keyboard.press('Escape');
    if(await page.locator('[role=dialog]').count()) await page.locator('[role=dialog] button').first().click();
    await click('Офис');
    await page.getByLabel('Длительность матча').selectOption('6');
    await click('Состав');
    await page.locator('.pitchSlot').first().waitFor();
    await snap('roster2');
    await click('Матч 3D ›');
    await page.locator('.playHUD').filter({hasText:/:/}).waitFor();
    await snap('live2');
    const id=await page.evaluate(()=>window.__fgm.game.getState().L.liveGame);
    assert(id!=null);
    await click('Пауза');
    await page.waitForTimeout(600);
    console.log('paused',id,await page.locator('.playHUD').innerText());
    await page.reload();
    await page.getByText(/Продолжить ·/).first().click();
    await page.locator('.match-room').waitFor();
    await snap('restored2');
    const time=await page.locator('.scoreboard .pulse-soft').innerText();
    assert.notEqual(time,'0:00');
    console.log('restored',time);
    await click('Управлять');
    await page.locator('.playHUD').filter({hasText:/:/}).waitFor();
    await click('К трансляции');
    await click('Досыграть');
    await page.waitForFunction(id=>window.__fgm.game.getState().L.games.some(g=>g.id===id&&g.played),id);
    await snap('score2');
    await click('Закрыть');
    await page.locator('.clubHub').waitFor();
    await page.reload();
    await page.getByText(/Продолжить ·/).first().click();
    await page.locator('.clubHub').waitFor();
    assert(await page.evaluate(id=>{const L=window.__fgm.game.getState().L;return L.liveGame==null&&L.games.find(g=>g.id===id).played&&L.settings.matchMinutes===6},id));
    console.log('career loop OK');
  }catch(e){await snap('err2');throw e}
} finally {
  await browser.close();
  await server?.close();
}
