// Swift (loja online da marca de carnes e alimentos): swift.com.br, VTEX Intelligent Search.
// Uso: node collectors/swift.mjs (a partir de server/). Grava data/extraido/swift.json e swift.meta.json.
//
// Região: o site abre com o CEP 09361-040 (Mauá). /api/checkout/pub/regions?country=BRA&postalCode=09361040
// devolve uma região SEM vendedores locais (sellers: []), ao contrário de CEPs de São Paulo capital, que trazem
// lojas próprias (swiftbr5019angelica etc.). Ou seja, Mauá é atendida pelo vendedor padrão ("1") e não existe
// regionId a fixar: o preço e a disponibilidade sem regionId já são os de Mauá (conferido em 29/11/2026).
// Se um dia o CEP de Mauá passar a devolver vendedores, o regionId entra em REGION_ID (variável SWIFT_REGION_ID).
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const OUT_DIR = fileURLToPath(new URL('../data/extraido/', import.meta.url));
const BASE = 'https://www.swift.com.br';
// SWIFT_LOJA=lins (collectors/swiftlins.mjs): a loja Swift de Lins, vendedor local swiftbrlins5003 (conferido em
// 08/12/2026). A região é pedida ao site pelo CEP a cada coleta (o id muda se a loja mudar).
const LOJAS = {
  maua: { market: 'Swift', out: 'swift', cep: null, scope: 'Swift loja online, entrega em Mauá (CEP 09361-040, preço padrão do site para a região)' },
  lins: { market: 'Swift Lins', out: 'swiftlins', cep: '16400050', scope: 'Swift Lins (loja da marca, vendedor local de Lins): preço do site para o CEP de Lins' },
};
const LOJA = LOJAS[process.env.SWIFT_LOJA || 'maua'];
if (!LOJA) throw new Error(`SWIFT_LOJA desconhecida: ${process.env.SWIFT_LOJA}`);
const MARKET = LOJA.market;
const SCOPE = LOJA.scope;
let REGION_ID = process.env.SWIFT_REGION_ID || '';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
const MAX_REQ = 150; // o catálogo inteiro cabe em ~25 pedidos
const PAGE = 50;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const strip = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// departamentos de comida (a loja é de carnes e alimentos; não há higiene nem limpeza)
const DEPTS = ['carnes-especiais', 'churrasco', 'bovinos', 'aves', 'suinos', 'pescados', 'cordeiros', 'carnes-de-cacas-e-exoticas',
  'aperitivos', 'vegetais', 'frutas', 'pratos-prontos', 'padaria', 'mercearia', 'frios-e-laticinios', 'bebidas'];
// o que não é comida: sacolas, utensílios, carvão, brindes
const NAO_COMIDA_CAT = /\/(bolsas-e-sacolas|utilidades|carvao)\//;
const NAO_COMIDA_NOME = /\b(sacola|bolsa|avental|tabua|espeto de|faca|luva|carvao|cooler|caixa termica|ecobag)\b/;

export function isFood(p) {
  const cats = (p.categories ?? []).map((c) => strip(c));
  if (cats.some((c) => NAO_COMIDA_CAT.test(c))) return false;
  return !NAO_COMIDA_NOME.test(strip(p.productName ?? ''));
}

const brl = (n) => 'R$ ' + n.toFixed(2).replace('.', ',');

// Converte um produto da API numa linha do formato dos coletores; null se sem preço ou indisponível.
export function toRow(p, collectedAt) {
  const it = p.items?.[0];
  const se = it?.sellers?.find((s) => s.sellerDefault) ?? it?.sellers?.[0];
  const co = se?.commertialOffer;
  if (!co || !(co.Price > 0) || !(co.AvailableQuantity > 0)) return null;
  if (!isFood(p)) return null;
  // Produto de peso variável ("de 0,8kg a 1,3kg"): a API traz o preço do kg (Price) e o peso da peça só varia.
  // Não se calcula preço da peça (o peso real só se sabe na pesagem): fica "preço por kg", como no Tony BRJ.
  const mu = String(it.measurementUnit || '').toLowerCase();
  const porKg = mu === 'kg' || mu === 'g';
  const price = co.Price;
  const listPrice = co.ListPrice > price ? co.ListPrice : null;
  const until = co.PriceValidUntil && new Date(co.PriceValidUntil).getUTCFullYear() < 2100 ? co.PriceValidUntil : null;
  const sizeM = porKg ? null : [...String(p.productName).matchAll(/(\d+(?:[.,]\d+)?)\s?(kg|g|ml|l|un)\b/gi)].pop();
  const cat0 = (p.categories?.[0] ?? '').replace(/^\/|\/$/g, '').replace(/\//g, ' > ');
  return {
    market: MARKET,
    externalId: String(p.productId),
    name: String(p.productName).replace(/\s+/g, ' ').trim(),
    brand: p.brand || null,
    ean: it?.ean ? String(it.ean).trim() : null,
    size: sizeM ? `${sizeM[1].replace(',', '.')}${sizeM[2].toLowerCase()}` : null,
    price,
    listPrice,
    unitPrice: porKg ? 'preço por kg' : null,
    category: 'alimenticios',
    categoryRaw: cat0 || null,
    imageUrl: it.images?.[0]?.imageUrl ?? null,
    productUrl: p.link ? `${BASE}${p.link}` : null,
    validFrom: null,
    validUntil: until,
    validityNote: until ? null : 'o site não informa até quando o preço vale',
    condition: porKg ? 'preço por kg' : null,
    storeScope: SCOPE,
    collectedAt,
  };
}

let requests = 0;
async function api(path) {
  if (requests >= MAX_REQ) throw new Error('teto de requisições atingido');
  for (let t = 0; t < 3; t++) {
    requests++;
    await sleep(1000);
    const reg = REGION_ID ? `&regionId=${encodeURIComponent(REGION_ID)}` : '';
    const r = await fetch(`${BASE}/api/io/_v/api/intelligent-search/${path}${reg}`, { headers: { 'user-agent': UA } });
    if (r.status === 403 || r.status === 429) throw new Error(`bloqueio HTTP ${r.status}`);
    if (r.ok) return r.json();
    if (r.status < 500) throw new Error(`HTTP ${r.status} em ${path}`);
  }
  throw new Error(`falhou 3x: ${path}`);
}

export async function main() {
  const started = new Date();
  console.log('loja:', SCOPE);
  if (LOJA.cep && !REGION_ID) {
    const reg = await (await fetch(`${BASE}/api/checkout/pub/regions?country=BRA&postalCode=${LOJA.cep}`, { headers: { 'user-agent': UA } })).json();
    if (!reg?.[0]?.sellers?.length) { console.error(`${LOJA.out}: o CEP ${LOJA.cep} não tem mais vendedor local; mantendo arquivos anteriores`); process.exit(1); }
    REGION_ID = reg[0].id;
    console.log('região:', REGION_ID, reg[0].sellers.map((x) => x.id).join(','));
  }
  const all = new Map();
  let stopped = null;
  try {
    for (const dept of DEPTS) {
      let page = 1;
      for (;;) {
        const d = await api(`product_search/category-1/${dept}?count=${PAGE}&page=${page}`);
        const ps = d.products ?? [];
        for (const p of ps) if (!all.has(p.productId)) all.set(p.productId, p);
        if (page === 1) console.log(`${dept}: ${d.recordsFiltered ?? 0}`);
        if (!ps.length || page * PAGE >= (d.recordsFiltered ?? 0) || page >= 40) break;
        page++;
      }
    }
  } catch (e) {
    stopped = e.message;
    console.warn('coleta interrompida:', stopped);
  }
  const collectedAt = new Date().toISOString();
  const rows = [...all.values()].map((p) => toRow(p, collectedAt)).filter(Boolean);
  if (!rows.length) { console.error('swift: nenhum produto coletado; mantendo arquivos anteriores'); process.exit(1); }
  // coleta cortada no meio não sobrescreve um arquivo anterior maior (melhor preço de ontem do que catálogo pela metade)
  const out = `${OUT_DIR}${LOJA.out}.json`;
  // coleta que veio com menos de 70% do arquivo anterior (ex.: slug de departamento mudou e voltou vazio) também não o substitui
  if (fs.existsSync(out)) {
    try { if (rows.length < 0.7 * JSON.parse(fs.readFileSync(out, 'utf8')).length) { console.error('swift: coleta veio com menos de 70% do arquivo anterior; mantendo o anterior'); process.exit(1); } } catch { /* arquivo anterior ilegível: grava */ }
  }
  if (stopped && fs.existsSync(out)) {
    try { if (JSON.parse(fs.readFileSync(out, 'utf8')).length > rows.length) { console.error('swift: coleta incompleta; mantendo arquivo anterior'); process.exit(1); } } catch { /* arquivo anterior ilegível: grava o novo */ }
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(out, JSON.stringify(rows, null, 1));
  fs.writeFileSync(`${OUT_DIR}${LOJA.out}.meta.json`, JSON.stringify({
    startedAt: started.toISOString(), finishedAt: collectedAt, requests, rawProducts: all.size, kept: rows.length,
    unavailableOrNoPrice: all.size - rows.length, porKg: rows.filter((r) => r.unitPrice).length,
    withImage: rows.filter((r) => r.imageUrl).length, onPromo: rows.filter((r) => r.listPrice).length, stopped, storeScope: SCOPE,
  }, null, 2));
  console.log(`swift: ${rows.length} produtos (${requests} requisições)`);
  if (stopped) process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
