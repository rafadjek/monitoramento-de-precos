import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const c = await b.newContext({ locale: 'pt-BR', viewport: { width: 1200, height: 1400 } });
for (const u of process.argv.slice(3)) {
  const p = await c.newPage();
  await p.goto(u, { waitUntil: 'domcontentloaded', timeout: 40000 }).catch((e) => console.log(e.message));
  await p.waitForTimeout(6000);
  const t = await p.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 1800));
  const alts = await p.evaluate(() => [...document.querySelectorAll('a[href*="/p/"] img,[role=article] img')].map((i) => i.alt).filter(Boolean).slice(0, 6));
  console.log('\n###', u, p.url(), '\n', t, '\nALT', alts);
  await p.screenshot({ path: process.argv[2] + '/' + u.replace(/\W+/g, '_').slice(-40) + '.png' });
  await p.close();
}
await b.close();
