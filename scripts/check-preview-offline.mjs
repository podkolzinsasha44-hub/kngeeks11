import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true})
try {
 const context=await browser.newContext({viewport:{width:844,height:390}})
 const p=await context.newPage()
 const base=process.env.TARGET_URL
 assert(base?.startsWith('https://'))
 await p.goto(base+'?arena=1',{waitUntil:'domcontentloaded'})
 await p.locator('.pitchSlot').first().waitFor()
 await p.evaluate(async()=>{await navigator.serviceWorker.ready})
 console.log('cached',await p.evaluate(async()=>{const keys=await caches.keys();return Promise.all(keys.map(async k=>(await (await caches.open(k)).keys()).length))}))
 await context.setOffline(true)
 await p.reload({waitUntil:'domcontentloaded'})
 await p.locator('.pitchSlot').first().waitFor({timeout:8000})
 console.log('offline XI',await p.locator('.pitchSlot').count())
 await p.getByText('Матч 3D',{exact:false}).first().click()
 await p.locator('.playHUD').filter({hasText:/:/}).waitFor({timeout:10000})
 console.log('offline play',await p.locator('.playHUD').innerText())
} finally {await browser.close()}
