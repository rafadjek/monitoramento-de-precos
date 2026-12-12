// Guia Solutudo (tem página por cidade e categoria, com o Instagram/Facebook/site de cada empresa no JSON-LD).
// Uso: node server/recon/solutudo.mjs sp/lins varreduras/lins/solutudo.jsonl
import fs from 'node:fs';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const [cidade, saida] = process.argv.slice(2);
const CATS = ['acougues', 'adegas', 'alimentacao+saudavel', 'alimentos+congelados', 'artigos+pets', 'casas+de+racao', 'casas+do+norte', 'comercio+atacadista+de+alimentos',
  'depositos+de+bebidas', 'distribuidoras+de+alimentos', 'distribuidoras+de+bebidas', 'emporios', 'farmacias', 'farmacias+de+manipulacao', 'farmacias+veterinarias', 'frios',
  'granjas+avicolas', 'hortifrutigranjeiros', 'mercados', 'mercearias', 'peixarias', 'pet+shop', 'postos+e+conveniencias', 'produtos+agropecuarios', 'produtos+coloniais',
  'produtos+naturais', 'produtos+orientais', 'produtos+regionais', 'quitandas', 'supermercados'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function ld(url) {
  for (let t = 0; t < 3; t++) {
    const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30000) }).catch(() => null);
    await sleep(500);
    if (r?.status === 404) return [];
    if (r?.ok) {
      const h = await r.text();
      return [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap((m) => { try { const j = JSON.parse(m[1]); return j['@graph'] || [j]; } catch { return []; } });
    }
    await sleep(3000);
  }
  console.log('sem resposta', url); return [];
}
const links = new Map();
for (const c of CATS) {
  const antes = links.size;
  let total = 0;
  for (let pg = 1; pg < 30; pg++) {
    const g = await ld(`https://www.solutudo.com.br/empresas/${cidade}/${c}${pg > 1 ? `?page=${pg}` : ''}`);
    const lista = g.find((x) => x['@type'] === 'ItemList' || x.itemListElement?.[0]?.item?.address || x.numberOfItems);
    const itens = (lista?.itemListElement || []).map((e) => e.url || e.item?.url || e.item?.['@id']).filter(Boolean);
    const novos = itens.filter((u) => !links.has(u));
    total = lista?.numberOfItems ?? total;
    for (const u of novos) links.set(u, c);
    if (!novos.length || itens.length >= total) break;
  }
  console.log(c, 'declara', total, 'novas', links.size - antes);
}
fs.writeFileSync(saida, '');
let n = 0;
for (const [u, c] of links) {
  const g = await ld(u);
  const e = g.find((x) => x.address && x.name);
  if (!e) { console.log('sem ficha', u); continue; }
  fs.appendFileSync(saida, JSON.stringify({ nome: e.name, cat: c, endereco: [e.address.streetAddress, e.address.postalCode].filter(Boolean).join(', '), tel: e.telephone || '', links: e.sameAs || [], url: u }) + '\n');
  n++;
}
console.log('FIM', cidade, n);
