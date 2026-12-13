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
  await page.goto(root + '?arena=1');
  await page.locator('.pitchSlot').first().waitFor();
  for (const [width, height] of [
    [568, 320],
    [667, 375],
    [780, 360],
    [932, 430],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    for (const value of await page.locator('select[aria-label=Схема] option').allTextContents()) {
      await page.getByLabel('Схема').selectOption(value);
      const bad = await page.evaluate(() => {
        const cards = [...document.querySelectorAll('.pitchSlot')].map((e) => e.getBoundingClientRect()),
          bench = document.querySelector('footer').getBoundingClientRect();
        return (
          cards.length !== 11 ||
          cards.some(
            (r, i) =>
              r.top < 43 ||
              r.bottom > bench.top + 1 ||
              cards
                .slice(i + 1)
                .some(
                  (q) =>
                    Math.min(r.right, q.right) > Math.max(r.left, q.left) + 1 &&
                    Math.min(r.bottom, q.bottom) > Math.max(r.top, q.top) + 1,
                ),
          )
        );
      });
      assert(!bad, 'overlap ' + width + ' ' + value);
      if (value === '4-3-3' && process.env.PHOTOS) {
        await page.waitForFunction(() => [...document.querySelectorAll('.pitchSlot img')].every((e) => e.complete));
        console.log('photos', width, await page.locator('.pitchSlot img').count());
      }
      if (value === '4-3-3') await page.screenshot({ path: '../squad-' + width + '.png' });
    }
  }
  await page.locator('.pitchSlot').nth(3).tap();
  await click('Заменить');
  await page.locator('footer div button').first().tap();
  await click('Отмена');
  await click('Матч 3D　›'.replace('　', ' '));
  await page.locator('.playHUD').filter({ hasText: /:/ }).waitFor();
  await page.screenshot({ path: '../pitch.png' });
  await click('Пас');
  await click('Авто');
  await click('Управлять');
  await click('Пауза');
  await click('Продолжить');
  await click('К составу');
  console.log('play OK');
  // Desktop keyboard smoke, separate context with no touch emulation.
  const desktop = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  desktop.on('pageerror', e => { console.error(e); process.exitCode = 1; });
  try {
    await desktop.goto(root + '?arena=1');
    await desktop.getByRole('button', { name: 'Матч 3D ›', exact: true }).click();
    await desktop.locator('.playHUD').filter({ hasText: /:/ }).waitFor();
    await desktop.locator('.keyboardHelp').waitFor({ state: 'visible' });
    await desktop.keyboard.down('w');
    await desktop.keyboard.down('Shift');
    await desktop.waitForFunction(() => document.querySelector('.joystick span')?.style.transform.includes('-32px'));
    await desktop.keyboard.up('Shift');
    await desktop.keyboard.up('w');
    await desktop.waitForFunction(() => document.querySelector('.joystick span')?.style.transform === 'translate(0px, 0px)');
    for (const key of ['q', 'e', 'f', 'c']) await desktop.keyboard.press(key);
    await desktop.keyboard.press('Escape');
    await desktop.getByRole('button', { name: 'Продолжить', exact: true }).waitFor();
    await desktop.keyboard.press('p');
    await desktop.getByRole('button', { name: 'Пауза', exact: true }).waitFor();
    await desktop.getByRole('button', { name: 'К составу', exact: true }).click();
    console.log('keyboard OK');
  } finally { await desktop.close(); }
  await page.goto(root + '?benchmark=1');
  await click('Запустить тест');
  await page.locator('textarea').waitFor({ timeout: 90000 });
  const report = JSON.parse(await page.locator('textarea').inputValue());
  fs.writeFileSync('../report.json', JSON.stringify(report, null, 2));
  console.log(
    report.errors,
    report.scenes.map((s) => [s.players, s.calls, s.fps]),
    report.runs.map((r) => [r.backend, r.equal, r.error]),
  );
  assert.equal(report.scenes.length, 2);
  for (const scene of report.scenes) {
    assert.equal(scene.models, 22, 'Match must use a complete Astra lineup');
    assert.equal(scene.status, 'astra');
    assert.equal(scene.park, true);
  }
  assert(report.runs.some((r) => r.backend === 'wasm' && r.equal));
  await page.goto(root);
  await page.waitForFunction(() => window.__fgm?.game.getState().world);
  await page.evaluate(() => window.__fgm.game.getState().start({ team: 'SPA', seed: 42, gmName: 'Test' }));
  await page.getByText('Смотреть матч', { exact: true }).first().waitFor();
  await page.evaluate(() => window.__fgm.nav.getState().go('roster'));

  await page.locator('.pitchSlot').first().waitFor();
  await page.locator('select').first().selectOption('4-4-2');
  await page.evaluate(() => window.__fgm.game.getState().save());
  await page.reload();
  await page
    .getByText(/Продолжить ·/)
    .first()
    .click();
  await page.waitForFunction(() => window.__fgm.game.getState().L?.teams.SPA.lineup.form === '4-4-2');
  await click('Смотреть матч');
  await click('Управлять');
  await page.locator('.playHUD').filter({ hasText: /:/ }).waitFor();
  await click('К трансляции');
  console.log('career OK');
} finally {
  await browser.close();
  await server?.close();
}
