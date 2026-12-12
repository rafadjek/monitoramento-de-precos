// Abre cada site próprio de loja no Chrome e diz se tem preço: conta "R$ 0,00" na entrada e nas páginas de loja,
// oferta, encarte e cardápio ligadas a ela (até 4), e reconhece a plataforma. Serve também para Linktree e afins.
// Uso: node server/recon/sites.mjs <lista.txt> <saida.jsonl>   (uma linha por site: endereço<TAB>loja)
import fs from 'node:fs';
import { chromium } from 'playwright-core';
const [lista, saida] = process.argv.slice(2);
const feitos = new Set(fs.existsSync(saida) ? fs.readFileSync(saida, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l).url) : []);
const fila = fs.readFileSync(lista, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => l.split('\t')).filter(([u]) => !feitos.has(u));
const PLAT = { vtex: /vtex(assets|img|commercestable)/i, nuvemshop: /nuvemshop|tiendanube|lojavirtualnuvem/i, woocommerce: /woocommerce/i, shopify: /cdn\.shopify/i, lojaintegrada: /lojaintegrada/i, tray: /traycdn|tray\.com/i, wbuy: /wbuy/i, vipcommerce: /vipcommerce/i, magento: /mage\/|Magento/i, yampi: /yampi/i, goomer: /goomer/i, olaclick: /ola\.click/i, anotaai: /anota\.ai/i, cardapioweb: /cardapioweb/i, saipos: /saipos/i, instabuy: /instabuy/i, mercadapp: /mercadapp/i, sitemercado: /sitemercado/i, cloudflare: /Just a moment|cf-challenge/i, next: /__NEXT_DATA__/, wix: /wixstatic/i };
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--disable-gpu'] });
const ctx = await b.newContext({ locale: 'pt-BR', viewport: { width: 1300, height: 1200 }, ignoreHTTPSErrors: false });
async function ver(url) {
  const p = await ctx.newPage();
  try {
    const r = await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 35000 });
    await p.waitForTimeout(3500);
    const d = await p.evaluate(() => ({ t: document.body?.innerText || '', links: [...document.querySelectorAll('a[href]')].map((a) => [a.href, (a.innerText || a.title || a.querySelector('img')?.alt || '').trim().slice(0, 50)]) }));
    const html = await p.content();
    return { status: r?.status(), final: p.url(), titulo: (await p.title()).slice(0, 80), precos: (d.t.match(/R\$\s?\d/g) || []).length, texto: d.t.replace(/\s+/g, ' ').slice(0, 250), links: d.links, plat: Object.entries(PLAT).filter(([, re]) => re.test(html)).map(([k]) => k) };
  } catch (e) { return { erro: String(e.message).split('\n')[0].slice(0, 110) }; } finally { await p.close().catch(() => {}); }
}
const op = async () => {
  while (fila.length) {
    const [url, loja] = fila.shift();
    const r = await ver(url);
    const filhos = [];
    if (r.links) {
      const bons = [...new Map(r.links.filter(([h, t]) => /^https?:/.test(h) && !/instagram|facebook|whats|wa\.me|youtube|google|apple\.com/i.test(h) && h.split('#')[0] !== r.final.split('#')[0] && /ofert|encarte|jornal|folheto|tabloide|card[aá]pio|loja|produto|comprar|delivery|cat[aá]logo|shop|pre[cç]o|pedido/i.test(h + ' ' + t))).entries()].slice(0, 4);
      for (const [h, t] of bons) { const f = await ver(h); filhos.push({ url: h, t, precos: f.precos ?? null, titulo: f.titulo, erro: f.erro, plat: f.plat }); }
      r.sociais = [...new Set(r.links.map(([h]) => h).filter((h) => /instagram\.com\/|facebook\.com\/|goomer|ola\.click|menudino|anota\.ai|cardapio|kyte|ifood|wa\.me\/c\//i.test(h)))].slice(0, 12);
      delete r.links;
    }
    fs.appendFileSync(saida, JSON.stringify({ url, loja, ...r, filhos }) + '\n');
  }
};
await Promise.all([op(), op(), op()]);
await b.close();
console.log('FIM');
