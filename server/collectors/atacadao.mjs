import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { fillEans } from './atacadao-ean.mjs';

const HERE = fileURLToPath(new URL('./', import.meta.url));
const OUT_DIR = fileURLToPath(new URL('../data/extraido/', import.meta.url));
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = 'https://www.atacadao.com.br';
// ATACADAO_LOJA=rp: loja de Ribeirão Pires (atacadaorp.mjs), mercado à parte porque o preço é da loja (12/12/2026: em carnes,
// frios e hortifruti até 15% dos itens tinham preço diferente entre Mauá Itapark e Ribeirão Pires).
const RP = process.env.ATACADAO_LOJA === 'rp';
const CEP = process.env.ATACADAO_CEP || (RP ? '09402-000' : '09310-000');
const MARKET = RP ? 'Atacadão Ribeirão Pires' : 'Atacadão';
const ARQUIVO = RP ? 'atacadaorp' : 'atacadao';
const VENDEDOR = RP ? 'atacadaobr678' : null; // loja errada = não grava
const MAX_REQUESTS = 600;
const PAUSE_MS = 1100;
const RETRIES = Number(process.env.ATACADAO_RETRIES) || 3;
const RETRY_MS = Number(process.env.ATACADAO_RETRY_MS) || 5000; // 5 s, 15 s, 45 s

const DEPARTMENTS = [
  ['mercearia', 'alimenticios'], ['padaria-e-matinais', 'alimenticios'], ['bebidas', 'alimenticios'],
  ['frios-e-congelados', 'alimenticios'], ['carnes-aves-e-peixes', 'alimenticios'], ['hortifruti', 'alimenticios'],
  ['cafeteria', 'alimenticios'], ['higiene-e-perfumaria', 'higiene'], ['limpeza', 'limpeza'],
];
const DEPT_CATEGORY = Object.fromEntries(DEPARTMENTS);
const EXTRA_PAGES = [['catalogo', 'Super Ofertas']];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let requests = 0;
let blocked = null;

export async function openSession() {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--disable-gpu'] });
  const ctx = await browser.newContext({ locale: 'pt-BR', viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
  await page.getByRole('button', { name: /aceitar todos/i }).first().click({ timeout: 4000 }).catch(() => {});
  await page.locator('button:visible:has-text("INFORMAR LOCALIZAÇÃO")').first().click({ timeout: 10000 });
  await page.waitForTimeout(800);
  await page.locator('text=Entrega em Casa').first().click();
  await page.waitForTimeout(800);
  await page.locator('#location-search').fill(CEP);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(3000);
  await page.locator('input[placeholder="Ex: 6157"]').fill('1');
  await page.getByRole('button', { name: /^confirmar$/i }).click();
  await page.waitForTimeout(4500);
  const ck = (await ctx.cookies()).find((c) => c.name === 'regionalization');
  const reg = ck ? JSON.parse(decodeURIComponent(ck.value)) : {};
  const header = (await page.locator('header').first().innerText().catch(() => '')).replace(/\s+/g, ' ');
  const storeName = (header.match(/Entregue pela Loja - (.+?) para o CEP/) || [])[1] || null;
  return { browser, ctx, page, seller: reg.seller || null, postalCode: reg.postalCode || null, storeName };
}

function sizeFromName(name) {
  const m = [...name.matchAll(/(\d+(?:[.,]\d+)?)\s?(kg|g|mg|ml|l|lt|un|und|unid|m|cm|mts)\b/gi)];
  if (!m.length) return null;
  const x = m[m.length - 1];
  return `${x[1]}${x[2].toLowerCase()}`;
}

// Item por peso (measurementUnit kg): desde o fim de nov/2026, com multiplicador menor que 1, a API manda em price o valor
// da porção (preço do quilo x unitMultiplier) e em listPrice o preço do quilo. Não é desconto: a API de catálogo da loja
// confirma o preço do quilo sem promoção. Só troca quando a conta fecha (margem de 1 centavo pelo arredondamento);
// uma promoção de verdade, em que a conta não fecha, fica como veio.
export function precoDoQuilo(offer, node) {
  const mult = Number(node.unitMultiplier);
  if (String(node.measurementUnit || '').toLowerCase() !== 'kg' || !(mult > 0 && mult < 1)) return offer;
  if (!(offer.listPrice > offer.price) || Math.abs(offer.listPrice * mult - offer.price) > 0.0101) return offer;
  return { ...offer, price: offer.listPrice };
}

export function toRecord(node, scope, collectedAt, fromPage) {
  // esgotado na loja não entra (o site manda availability = 'outOfStock' e similares)
  const offers = (node.offers?.offers || []).filter((o) => typeof o.price === 'number' && o.price > 0 && (!o.availability || /available|instock/i.test(o.availability)) && !/out ?of ?stock|unavailable/i.test(o.availability || '')).map((o) => precoDoQuilo(o, node));
  if (!node.name || !offers.length) return null;
  offers.sort((a, b) => (a.minQuantity || 1) - (b.minQuantity || 1));
  const o = offers[0];
  const tiers = offers.slice(1).filter((t) => t.price < o.price);
  const crumbs = (node.breadcrumbList?.itemListElement || []).filter((c) => c.position < (node.breadcrumbList.itemListElement.length)).map((c) => c.name);
  const slugDept = ((node.breadcrumbList?.itemListElement || [])[0]?.item || '').replace(/\//g, '');
  const notes = [];
  if ((o.minQuantity || 1) > 1) notes.push(`preço válido a partir de ${o.minQuantity} un`);
  for (const t of tiers) notes.push(`R$ ${t.price.toFixed(2).replace('.', ',')} a partir de ${t.minQuantity} un`);
  // menor preço por quantidade vira a condição (como no Spani): o comparador usa esse preço, não o de 1 unidade
  const best = tiers.reduce((x, y) => (!x || y.price < x.price ? y : x), null);
  const condition = best ? `R$ ${best.price.toFixed(2).replace('.', ',')} a partir de ${best.minQuantity} un` : null;
  if (fromPage === 'catalogo') notes.push('listado em Super Ofertas');
  notes.push('o site não informa data de validade; preço vigente no momento da coleta');
  return {
    market: MARKET,
    externalId: String(node.sku || node.id),
    name: node.name.trim(),
    brand: node.brand?.brandName || node.brand?.name || null,
    // desde nov/2026 o gtin às vezes traz um código interno de 8 dígitos; só 12 a 14 dígitos é código de barras
    // (o resto o fillEans completa pela API de catálogo)
    ean: node.gtin && /^\d{12,14}$/.test(String(node.gtin)) ? String(node.gtin) : null,
    size: sizeFromName(node.name),
    price: o.price,
    listPrice: o.listPrice && o.listPrice > o.price ? o.listPrice : null,
    unitPrice: null,
    category: DEPT_CATEGORY[slugDept] || 'outros',
    categoryRaw: crumbs.join(' > ') || null,
    imageUrl: node.image?.[0]?.url || null,
    productUrl: `${BASE}/${node.slug}/p`,
    condition,
    validFrom: null,
    validUntil: null,
    validityNote: notes.join('; '),
    storeScope: scope,
    collectedAt,
  };
}

// A página de um departamento pode vir filtrada por uma seleção da loja (30/11/2026: limpeza com productClusterIds=202
// mostrava 468 de 609 produtos). No departamento o filtro sai; em Super Ofertas (catalogo) ele é a própria lista e fica.
export function facetasDaLista(facets, fromPage) {
  return fromPage === 'catalogo' ? facets : facets.filter((f) => f.key.toLowerCase() !== 'productclusterids');
}

async function collectPath(page, path, scope, collectedAt, store, fromPage) {
  const firstResp = page.waitForResponse(
    (r) => { const u = decodeURIComponent(r.url()); return u.includes('ProductsQuery') && u.includes('"after":"0"') && !u.includes('sku.id') && u.includes('atacadaobr') && !u.includes('"channel","value":""'); },
    { timeout: 40000 },
  ).catch(() => null);
  requests++;
  await page.goto(`${BASE}/${path}`, { waitUntil: 'domcontentloaded', timeout: 45000 });
  const fr = await firstResp;
  if (!fr) return { path, total: 0, got: 0, note: 'sem resposta de produtos' };
  const url0 = new URL(fr.url());
  const vars = JSON.parse(url0.searchParams.get('variables'));
  vars.first = 40;
  vars.selectedFacets = facetasDaLista(vars.selectedFacets || [], fromPage);
  let total = null, got = 0, note = '';
  const limit = (sort, maxItems) => runPass(sort, maxItems);
  const first = await limit('name_asc', Infinity);
  if (first.stop) return { path, total, got, note: first.stop };
  // a API recusa after >= 2000; o resto da lista é lido em ordem inversa
  if (total !== null && got < total && first.capped) {
    const missing = total - got;
    const second = await limit('name_desc', missing + 120);
    if (second.stop) note = second.stop;
    else note = `lista acima de 2000: final lido em ordem inversa (${missing} itens esperados fora da 1ª leitura)`;
  }
  return { path, total, got, note };

  async function runPass(sort, maxItems) {
  vars.sort = sort;
  let after = 0;
  for (;;) {
    if (requests >= MAX_REQUESTS) return { stop: 'teto de requisições atingido' };
    if (after >= maxItems) break;
    vars.after = String(after);
    const u = `${BASE}/api/graphql?operationName=ProductsQuery&variables=${encodeURIComponent(JSON.stringify(vars))}`;
    // Falha passageira (HTTP 5xx ou resposta sem products) é repetida até 3 vezes, com espera crescente.
    // Sem isso o departamento parava no meio e a coleta era publicada sem o resto dele (03/12: mercearia com
    // HTTP 503 em 80 de 2.169; antes, 4 vezes "resposta sem products" em catalogo, padaria, bebidas e carnes).
    let prods = null, falha = null;
    for (let t = 0; t <= RETRIES; t++) {
      if (t) { console.warn(`  ${path}: ${falha} (after=${after}), tentando de novo (${t}/${RETRIES})`); await sleep(RETRY_MS * 3 ** (t - 1)); }
      if (requests >= MAX_REQUESTS) return { stop: 'teto de requisições atingido' };
      await sleep(PAUSE_MS);
      requests++;
      const res = await page.evaluate(async (url) => {
        const r = await fetch(url, { credentials: 'include' });
        const t = await r.text();
        return { status: r.status, text: t.slice(0, 5_000_000) };
      }, u);
      if (res.status === 403 || res.status === 429 || /captcha|challenge/i.test(res.text.slice(0, 500))) {
        blocked = `HTTP ${res.status} em ${path} (after=${after})`;
        return { stop: 'BLOQUEIO: ' + blocked };
      }
      if (res.status !== 200) { falha = `HTTP ${res.status}`; if (res.status >= 500) continue; return { stop: falha }; }
      let j = null;
      try { j = JSON.parse(res.text); } catch { /* resposta cortada: conta como falha passageira */ }
      prods = j?.data?.search?.products;
      if (prods) break;
      if (after >= 2000) return { capped: true };
      falha = 'resposta sem products';
    }
    if (!prods) return { stop: falha };
    total = prods.pageInfo?.totalCount ?? total;
    const edges = prods.edges || [];
    if (!edges.length) break;
    for (const e of edges) {
      const rec = toRecord(e.node, scope, collectedAt, fromPage);
      if (!rec) continue;
      const prev = store.get(rec.externalId);
      if (!prev) store.set(rec.externalId, rec);
      else if (fromPage === 'catalogo') prev.validityNote = prev.validityNote.includes('Super Ofertas') ? prev.validityNote : 'listado em Super Ofertas; ' + prev.validityNote;
    }
    got += edges.length;
    after += edges.length;
    if (total !== null && after >= total) break;
  }
  return {};
  }
}

// Partes do log que pararam por erro (não as que terminaram, nem a leitura em ordem inversa acima de 2000).
export function incompletosDoLog(log) {
  return log.filter((l) => l.path !== 'ean' && l.note && !/ordem inversa/.test(l.note)).map((l) => `${l.path}: ${l.note} (${l.got}/${l.total ?? '?'})`);
}

// Departamento que parou por erro (página que não carregou a lista em 40 s, 5xx repetido) é lido de novo do começo,
// até 2 vezes; os itens já lidos não se repetem (mapa por id). Em 03/12, no PC, a mercearia não carregou a lista
// uma vez e abriu normal minutos depois.
async function collectComRepeticao(page, path, scope, collectedAt, store, fromPage) {
  let r;
  for (let t = 0; t <= 2; t++) {
    if (t) { console.warn(`  ${path}: ${r.note}; lendo o departamento de novo (${t}/2)`); await sleep(RETRY_MS * 3); }
    r = await collectPath(page, path, scope, collectedAt, store, fromPage);
    if (blocked || !incompletosDoLog([r]).length) break;
  }
  return r;
}

export async function main() {
  const t0 = Date.now();
  const collectedAt = new Date().toISOString();
  const s = await openSession();
  const scope = `Atacadão ${s.storeName || s.seller} (vendedor ${s.seller}), entrega no CEP ${s.postalCode}, definido pela seleção de endereço do site (CEP ${CEP}, número 1)`;
  console.log('Sessão:', scope);
  if (VENDEDOR && s.seller !== VENDEDOR) { await s.browser.close(); console.error(`${ARQUIVO}: o site escolheu a loja ${s.seller}, não a ${VENDEDOR}; mantendo arquivo anterior`); process.exit(1); }
  const store = new Map();
  const log = [];
  // Super Ofertas primeiro (marca os itens), depois os departamentos
  for (const [path, label] of EXTRA_PAGES) {
    const r = await collectComRepeticao(s.page, path, scope, collectedAt, store, 'catalogo');
    log.push({ ...r, label });
    console.log(label, r);
    if (blocked) break;
  }
  for (const [path] of DEPARTMENTS) {
    if (blocked) break;
    const r = await collectComRepeticao(s.page, path, scope, collectedAt, store, path);
    log.push(r);
    console.log(path, r, 'acumulado', store.size);
  }
  await s.browser.close();
  // Departamento que parou no meio por erro = coleta incompleta: sai com erro e o run-all mantém os preços anteriores,
  // em vez de publicar o site sem parte do catálogo (o mesmo vale para bloqueio). O meta fica gravado para o diagnóstico.
  const incompletos = incompletosDoLog(log);
  const rows = [...store.values()];
  if (blocked || incompletos.length) {
    fs.mkdirSync(OUT_DIR, { recursive: true });
    fs.writeFileSync(`${OUT_DIR}${ARQUIVO}.meta.json`, JSON.stringify({ scope, log, requests, blocked, incompletos, seconds: Math.round((Date.now() - t0) / 1000) }, null, 1));
    console.error(`coleta incompleta (${blocked ? 'BLOQUEADO: ' + blocked : incompletos.join(', ')}); ${rows.length} produtos lidos não serão publicados, mantendo o arquivo anterior`);
    process.exit(1);
  }
  const ean = blocked ? null : await fillEans(rows).catch((e) => ({ stop: e.message }));
  log.push({ path: 'ean', ...ean });
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(`${OUT_DIR}${ARQUIVO}.json`, JSON.stringify(rows, null, 1));
  fs.writeFileSync(`${OUT_DIR}${ARQUIVO}.meta.json`, JSON.stringify({ scope, log, requests, blocked, seconds: Math.round((Date.now() - t0) / 1000) }, null, 1));
  console.log('TOTAL', rows.length, 'requisições', requests, blocked ? 'BLOQUEADO: ' + blocked : '');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
