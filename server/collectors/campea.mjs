// Drogarias Campeã (drogariascampea.com.br, plataforma Convertize): 1 loja em Mauá (Av. Barão de Mauá, 244, "clique e retire").
// Uso: node collectors/campea.mjs (a partir de server/). Grava data/extraido/campea.json.
// O site não tem catálogo aberto (o caminho /api/catalog_system responde 403/página): os itens vêm das páginas de
// categoria em HTML (24 por página). Cada listagem para por volta da página 19, então cada categoria é lida em várias
// ordenações (menor/maior preço, A-Z, Z-A, mais vendidos...) e pelas subcategorias, até cobrir o total que a página informa.
// EAN: do fim do endereço do produto (13 dígitos com dígito verificador certo) ou do "gtin13" da página do produto,
// guardado em data/extraido/campea-ean.json (cada produto é consultado uma vez; teto por rodada CAMPEA_EAN_MAX).
// Receita: a ficha da Campeã mostra o mesmo aviso em todo produto, então não serve. Remédio (categoria de medicamento)
// só entra se o mesmo EAN estiver numa das outras farmácias coletadas; rx vem da ficha daquela farmácia.
// Remédio sem essa correspondência fica de fora (não se sabe se exige receita e não compararia com nada).
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DIR = fileURLToPath(new URL('../data/extraido/', import.meta.url));
const BASE = 'https://www.drogariascampea.com.br';
const MARKET = 'Drogarias Campeã';
const STORE = 'Mauá Barão de Mauá';
const STORE_SCOPE = 'Drogarias Campeã: preço do site, com "clique e retire" na loja da Av. Barão de Mauá, 244 (Mauá)';
const UA = 'Mozilla/5.0 (compatible; BateOfertas/1.0; coleta educada, 1 requisicao a cada 1,5 s)';
const TOPS = ['medicamentos', 'generico', 'beleza-e-higiene', 'cuidados-pessoais', 'bebe', 'saude-e-bem-estar', 'dermocosmeticos', 'suplementos-e-vitaminas', 'alergias-e-infeccoes', 'departamento-marca-propria', 'ofertas'];
const MED_TOPS = new Set(['medicamentos', 'generico', 'alergias-e-infeccoes']);
const SORTS = ['', 'menor-preco', 'maior-preco', 'a-z', 'z-a', 'mais-vendidos', 'maior-desconto', 'lancamentos'];
const MAX_PAGES = 25; // a listagem esvazia antes disso (por volta da 19)
const EAN_MAX = Number(process.env.CAMPEA_EAN_MAX || 800);
const MAX_REQ = Number(process.env.CAMPEA_MAX_REQ || 4500);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const strip = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const num = (s) => { const m = String(s ?? '').match(/(\d{1,3}(?:\.\d{3})*,\d{2})/); return m ? Number(m[1].replace(/\./g, '').replace(',', '.')) : null; };
const decode = (s) => String(s ?? '').replace(/&amp;/g, '&').replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();

let requests = 0;
async function get(url) {
  for (let t = 0; t < 4; t++) {
    if (requests >= MAX_REQ) throw new Error('teto de requisições atingido');
    requests++;
    await sleep(1500);
    let r;
    try { r = await fetch(url, { headers: { 'user-agent': UA, accept: 'text/html' }, signal: AbortSignal.timeout(30000) }); }
    catch (e) { if (t === 3) throw e; await sleep(3000 * 2 ** t); continue; }
    // 403/429: espera 1 min e tenta uma vez só (em 02/12 houve um 403 passageiro); repetindo, desiste (sem burlar bloqueio)
    if (r.status === 403 || r.status === 429) { if (t > 0) throw new Error(`bloqueio HTTP ${r.status} em ${url}`); await sleep(60000); continue; }
    if (r.ok) return r.text();
    if (r.status < 500) return null;
    await sleep(3000 * 2 ** t);
  }
  throw new Error(`falhou 4x: ${url}`);
}

// EAN-13 com dígito verificador certo
export function validEan13(s) {
  if (!/^\d{13}$/.test(s)) return false;
  const d = [...s].map(Number);
  const sum = d.slice(0, 12).reduce((a, x, i) => a + x * (i % 2 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === d[12];
}
export function eanFromSlug(url) {
  const m = String(url).match(/-(\d{13})\/p$/);
  return m && validEan13(m[1]) && !m[1].startsWith('2') ? m[1] : null;
}

// Cartões de produto de uma página de listagem
export function parseCards(html) {
  const out = [];
  const parts = html.split('class="item-product"').slice(1);
  for (const part of parts) {
    const sku = part.match(/data-sku="(\d+)"/)?.[1];
    const href = part.match(/href="(\/[^"]+\/p)"/)?.[1];
    const name = decode(part.match(/<h2 class="title"><a[^>]*>([\s\S]*?)<\/a>/)?.[1]);
    const brand = decode(part.match(/<p class="brand">([\s\S]*?)<\/p>/)?.[1]) || null;
    const box = part.match(/<div class="box-prices[\s\S]*?<\/div><\/div>/)?.[0] || '';
    const price = num(box.match(/<p class="sale-price money">([^<]*)</)?.[1]) ?? num(part.match(/name="price" value="([\d.]+)"/)?.[1]?.replace('.', ','));
    const unit = num(box.match(/<p class="unit-price">([^<]*)</)?.[1]);
    const img = part.match(/<img (?:data-src|src)="(https:\/\/m\.convertiez[^"]+)"/)?.[1] || null;
    const leve = part.match(/Compre (\d+) e pague\s*<span class="percent-off-price">\s*R\$\s*([\d.,]+)/);
    if (!sku || !href || !name || !(price > 0)) continue;
    out.push({ sku, href, name, brand, price, list: unit > price ? unit : null, img: img ? img.replace('/small/', '/medium/') : null,
      leve: leve ? { qty: Number(leve[1]), price: num(leve[2]) } : null });
  }
  return out;
}
const totalOf = (html) => Number((html.match(/([\d.]+)\s+resultados?/)?.[1] || '0').replace(/\./g, ''));

// Lê uma listagem (categoria + ordenação) até esvaziar
async function readListing(path, sort, seen, top) {
  let added = 0;
  for (let p = 1; p <= MAX_PAGES; p++) {
    const q = [sort ? `map=c&sort=${sort}` : '', p > 1 ? `p=${p}` : ''].filter(Boolean).join('&');
    const html = await get(`${BASE}${path}${q ? '?' + q : ''}`);
    if (!html) break;
    const cards = parseCards(html);
    if (!cards.length) break;
    for (const c of cards) if (!seen.has(c.sku)) { seen.set(c.sku, { ...c, top, path }); added++; }
    if (cards.length < 24) break;
  }
  return added;
}

async function readTop(top, seen) {
  const path = `/${top}/`;
  const first = await get(`${BASE}${path}`);
  if (!first) { console.warn(`${top}: página não abriu`); return; }
  const total = totalOf(first);
  const subs = [...new Set([...first.matchAll(new RegExp(`href="(/${top}/[a-z0-9-]+/)"`, 'g'))].map((m) => m[1]))];
  const mine = () => [...seen.values()].filter((v) => v.top === top).length;
  for (const sort of SORTS) {
    if (mine() >= total) break;
    await readListing(path, sort, seen, top);
  }
  for (const sub of subs) {
    if (mine() >= total) break;
    await readListing(sub, 'menor-preco', seen, top);
    if (mine() < total) await readListing(sub, 'maior-preco', seen, top);
  }
  console.log(`${top}: ${mine()} de ${total} (${subs.length} subcategorias, ${requests} requisições)`);
}

// EAN pela página do produto, com cache
async function fillEans(items) {
  const file = `${DIR}campea-ean.json`;
  const cache = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  let n = 0;
  for (const it of items) {
    it.ean = eanFromSlug(it.href) || cache[it.sku] || null;
    if (it.ean || it.sku in cache) continue;
    if (n >= EAN_MAX || requests >= MAX_REQ - 5) continue;
    n++;
    try {
      const html = await get(BASE + it.href);
      const g = html?.match(/"gtin13"\s*:\s*"(\d{13})"/)?.[1] || html?.match(/EAN:\s*(?:<\/b>)?\s*(\d{13})/)?.[1];
      if (html) cache[it.sku] = g && validEan13(g) ? g : '';
      it.ean = cache[it.sku] || null;
    } catch (e) { console.warn(`EAN: ${e.message}`); break; }
  }
  fs.writeFileSync(file, JSON.stringify(cache));
  return n;
}

// rx pelo EAN nas fichas das outras farmácias: Map ean -> true/false
function rxByEan() {
  const m = new Map();
  for (const f of ['drogariasaopaulo', 'farmaconde', 'coopdrogaria']) {
    const p = `${DIR}${f}.json`;
    if (!fs.existsSync(p)) continue;
    for (const r of JSON.parse(fs.readFileSync(p, 'utf8'))) if (r.ean) m.set(r.ean, Boolean(r.rx) || m.get(r.ean) === true);
  }
  return m;
}

const HIGIENE = /higiene|beleza|perfum|cabelo|pele|banho|fralda|bebe|infantil|dental|bucal|oral|sabonete|desodorante|absorvente|protetor solar|barbear|cuidados-pessoais/;

async function main() {
  const started = Date.now();
  const seen = new Map();
  try {
    for (const top of TOPS) await readTop(top, seen);
  } catch (e) {
    console.error('coleta interrompida:', e.message, '; mantendo arquivo anterior');
    process.exit(1);
  }
  const items = [...seen.values()];
  const eanReq = await fillEans(items);
  const rx = rxByEan();
  const collectedAt = new Date().toISOString();
  let medSemPar = 0;
  const rows = [];
  for (const it of items) {
    const med = MED_TOPS.has(it.top);
    if (med && !(it.ean && rx.has(it.ean))) { medSemPar++; continue; }
    const sizeM = [...it.name.matchAll(/(\d+(?:[.,]\d+)?)\s?(kg|g|mg|ml|l|un)\b/gi)].pop();
    rows.push({
      market: MARKET,
      segment: 'farmacia',
      externalId: it.sku,
      name: it.name,
      brand: it.brand,
      ean: it.ean,
      size: sizeM ? `${sizeM[1].replace(',', '.')}${sizeM[2].toLowerCase()}` : null,
      price: it.price,
      listPrice: it.list,
      ...(it.leve?.qty > 1 && it.leve.price > 0 && it.leve.price < it.price ? { condition: `R$ ${it.leve.price.toFixed(2).replace('.', ',')} a partir de ${it.leve.qty} un.` } : {}),
      category: !med && HIGIENE.test(strip(it.path)) ? 'higiene' : 'outros',
      categoryRaw: it.path.replace(/^\/|\/$/g, '').replace(/\//g, ' > '),
      ...(med && rx.get(it.ean) ? { rx: true } : {}),
      stores: [STORE],
      imageUrl: it.img,
      productUrl: BASE + it.href,
      validFrom: null,
      validUntil: null,
      validityNote: 'o site não informa até quando o preço vale',
      storeScope: STORE_SCOPE,
      collectedAt,
    });
  }
  if (rows.length < 200) { console.error(`só ${rows.length} produtos; mantendo arquivo anterior`); process.exit(1); }
  fs.writeFileSync(`${DIR}campea.json`, JSON.stringify(rows));
  console.log(`campea: ${rows.length} itens (${items.length} lidos; ${medSemPar} remédios sem correspondência na outra farmácia, fora) | com EAN ${rows.filter((r) => r.ean).length} | rx ${rows.filter((r) => r.rx).length} | páginas de produto ${eanReq} | ${requests} requisições | ${Math.round((Date.now() - started) / 6000) / 10} min`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((e) => { console.error(e.message); process.exit(1); });
