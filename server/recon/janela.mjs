// TESTE: as janelas oficiais de incorporação (Instagram /embed/ e Page Plugin do Facebook) mostram posts a quem não tem login?
import fs from 'node:fs';
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true, args: ['--disable-gpu'] });
fs.mkdirSync('jan', { recursive: true });
const ig = ['supermercadostuk', 'redenevada', 'casahirata', 'mercadocapitalmaua'], fb = ['SuperMercadoStuk', 'redenevada', 'LourenciniSupermercados'];
const alvos = [...ig.map((u) => ['ig', u, `https://www.instagram.com/${u}/embed/`]), ...fb.map((u) => ['fb', u, `https://www.facebook.com/plugins/page.php?href=${encodeURIComponent('https://www.facebook.com/' + u)}&tabs=timeline&width=500&height=1500&locale=pt_BR`])];
for (const [net, u, url] of alvos) {
  const p = await b.newPage({ viewport: { width: 560, height: 1600 }, locale: 'pt-BR' });
  const st = {}; p.on('response', async (r) => { if (r.request().resourceType() === 'document' && r.ok()) fs.writeFileSync(`jan/${net}-${u}.html`, await r.text().catch(() => '')); });
  p.on('response', (r) => { const h = new URL(r.url()).host; (st[`${h} ${r.status()}`] ??= 0); st[`${h} ${r.status()}`]++; });
  await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 }).catch((e) => console.log('erro', e.message.slice(0, 100)));
  await p.waitForTimeout(12000);
  const r = await p.evaluate(() => ({ url: location.href, texto: document.body.innerText.replace(/\s+/g, ' ').slice(0, 900), posts: [...document.querySelectorAll('a[href*="/p/"],a[href*="/posts/"],a[href*="/photos/"]')].map((a) => a.href).slice(0, 12), imgs: [...document.images].filter((i) => i.naturalWidth > 150).map((i) => `${i.naturalWidth}x${i.naturalHeight} ${(i.alt || '').slice(0, 80)}`), datas: [...document.querySelectorAll('abbr,time')].map((x) => x.getAttribute('datetime') || x.dataset.utime || x.title || x.innerText).slice(0, 10) }));
  console.log(`\n== ${net} ${u}`, JSON.stringify(r), JSON.stringify(st));
  await p.screenshot({ path: `jan/${net}-${u}.png` });
  await p.close();
  await new Promise((ok) => setTimeout(ok, 5000));
}
await b.close();
