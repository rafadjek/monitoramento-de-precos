// Coleta de farmácia em loja VTEX com retirada nas lojas da região (usado por farmaconde.mjs e coopdrogaria.mjs).
// Regra de retirada: o item só entra se a simulação (orderForms/simulation) disser que está disponível
// para retirada em pelo menos uma das lojas configuradas; o preço é o da simulação (menor entre as lojas).
// rx e generic vêm só da ficha do produto (funções isRx/isGeneric de cada farmácia), nunca do nome.
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const OUT_DIR = fileURLToPath(new URL('../data/extraido/', import.meta.url));
const UA = 'Mozilla/5.0 (compatible; BateOfertas/1.0; coleta educada, 1 requisicao por segundo)';
const PAGE = 50; // máximo de produtos por chamada do catálogo
const FROM_CAP = 2500; // o catálogo não entrega além de _from=2500: fatia por preço até caber
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const strip = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const first = (v) => (Array.isArray(v) ? v[0] : v) ?? null;

// Categoria: a farmácia usa a árvore do site (categoryRaw); higiene/beleza/bebê continuam em "higiene"
// para comparar com os mercados, o resto fica "outros" e o category.mjs decide (farmacia) pelo segmento.
const HIGIENE = /higiene|beleza|perfumaria|cabelo|pele|banho|fralda|bebe|infantil|dental|oral|sabonete|desodorante|absorvente|protetor solar|barbear/;
const categorize = (raw) => (HIGIENE.test(strip(raw)) ? 'higiene' : 'outros');

/**
 * cfg: { base, market, outName, scope, stores: [{seller, cep, name, entrega?}], isRx(p), isGeneric(p),
 *        simBatch = 50, maxReq = 1800, limit = 0, rxDe: [], nomeDoProduto = false,
 *        segment = 'farmacia', categorize(raw), siteBase }
 * Mercado (Amigão): segment null, categorize próprio, sem isRx/isGeneric; siteBase = endereço público das páginas de
 * produto quando a API responde por outro host (loja VTEX FastStore).
 * nomeDoProduto: usa o nome do produto quando há um item só (na Coop o nome completo repete o produto e o item).
 * rxDe: arquivos de outras farmácias (ex.: ['drogariasaopaulo']) cuja ficha de receita vale mais que a desta,
 *       pelo mesmo EAN; sem o EAN lá, vale isRx(p).
 */
export async function coletarFarmaciaVtex(cfg) {
  const { base, market, outName, scope, stores } = cfg;
  const isRx = cfg.isRx || (() => false);
  const isGeneric = cfg.isGeneric || (() => false);
  const segmento = cfg.segment === undefined ? 'farmacia' : cfg.segment;
  const categoria = cfg.categorize || categorize;
  const simBatch = cfg.simBatch || 50;
  const maxReq = cfg.maxReq || 1800;
  const limit = cfg.limit || 0; // teste: para depois de N produtos do catálogo
  const rxOutra = new Map(); // ean -> rx pela ficha de outra farmácia
  for (const f of cfg.rxDe || []) {
    const p = `${OUT_DIR}${f}.json`;
    if (!fs.existsSync(p)) continue;
    for (const r of JSON.parse(fs.readFileSync(p, 'utf8'))) if (r.ean) rxOutra.set(r.ean, Boolean(r.rx) || rxOutra.get(r.ean) === true);
  }

  let requests = 0;
  async function http(url, init = {}) {
    for (let t = 0; t < 5; t++) {
      if (requests >= maxReq) throw new Error('teto de requisições atingido');
      requests++;
      await sleep(1000);
      let r;
      try {
        // tempo-limite: em 02/12 uma página do catálogo da Coop Drogaria ficou sem resposta e a coleta parou ali
        r = await fetch(url, { ...init, headers: { 'user-agent': UA, ...(init.headers || {}) }, signal: AbortSignal.timeout(60000) });
      } catch (e) {
        if (t === 4) throw e;
        await sleep(3000 * 2 ** t);
        continue;
      }
      if (r.status === 403 || r.status === 429) throw new Error(`bloqueio HTTP ${r.status} em ${url}`);
      if (r.ok || r.status === 206) return r;
      if (r.status < 500) throw new Error(`HTTP ${r.status} em ${url}`);
      console.warn(`HTTP ${r.status}, tentativa ${t + 1}: ${url}`);
      await sleep(3000 * 2 ** t);
    }
    throw new Error(`falhou 5x: ${url}`);
  }

  // ---------- catálogo, fatiado por faixa de preço ----------
  const catUrl = (a, b, from, cat = '') =>
    `${base}/api/catalog_system/pub/products/search?fq=${encodeURIComponent(`P:[${a} TO ${b}]`)}${cat ? `&fq=${encodeURIComponent(`C:${cat}`)}` : ''}&_from=${from}&_to=${from + PAGE - 1}`;
  const products = new Map(); // productId -> produto
  let capped = 0;
  let tree = null; // árvore de categorias, só lida se uma faixa de 1 centavo passar do teto

  // Lê a faixa de preço (e categoria, se houver) página a página. Faixa acima do teto: divide por preço e,
  // quando não dá mais (ex.: preço 0, que na Coop Drogaria tem ~3,9 mil itens e 60-70% estão à venda nas lojas), por categoria.
  async function slice(a, b, cat = '', children = null) {
    if (limit && products.size >= limit) return;
    const r = await http(catUrl(a, b, 0, cat));
    const total = Number((r.headers.get('resources') || '').split('/')[1]) || 0;
    if (!total) return;
    if (total > FROM_CAP + PAGE && !cat && b - a > 0.011) {
      const mid = Math.floor(((a + b) / 2) * 100) / 100;
      await slice(a, mid);
      await slice(Math.round((mid + 0.01) * 100) / 100, b);
      return;
    }
    if (total > FROM_CAP + PAGE) {
      if (!cat) tree ??= await (await http(`${base}/api/catalog_system/pub/category/tree/3`)).json();
      const subs = cat ? children : tree;
      if (subs?.length) {
        for (const c of subs) await slice(a, b, `${cat || '/'}${c.id}/`, c.children);
        return;
      }
      capped++;
      console.warn(`faixa R$ ${a}${cat ? ` categoria ${cat}` : ''} (${total} itens) acima do teto do catálogo; pode perder itens`);
    }
    let from = 0;
    let data = await r.json();
    for (;;) {
      for (const p of data) if (!products.has(p.productId)) products.set(p.productId, p);
      from += PAGE;
      if (data.length < PAGE || from > FROM_CAP || from >= total || (limit && products.size >= limit)) break;
      data = await (await http(catUrl(a, b, from, cat))).json();
    }
  }

  // ---------- simulação com retirada ----------
  async function simulate(store, itemIds) {
    const body = { items: itemIds.map((id) => ({ id, quantity: 1, seller: store.seller })), country: 'BRA', postalCode: store.cep };
    const r = await http(`${base}/api/checkout/pub/orderForms/simulation?sc=1`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    });
    const j = await r.json();
    const out = new Map(); // itemId -> {price, listPrice}
    for (const it of j.items || []) {
      if (it.availability !== 'available') continue;
      const slas = j.logisticsInfo?.[it.requestIndex]?.slas || [];
      // store.entrega: loja sem retirada na cidade, mas que entrega nela pelo site (Drogal em Lins): vale a entrega no CEP
      const pick = slas.some((s) => (store.entrega ? s.deliveryChannel === 'delivery' : s.deliveryChannel === 'pickup-in-point' && String(s.pickupPointId || '').startsWith(store.seller)));
      if (!pick || !(it.price > 0)) continue;
      out.set(String(it.id), { price: it.price / 100, listPrice: it.listPrice / 100 });
    }
    return out;
  }

  // ---------- montagem das linhas ----------
  function toRows(p, offers, collectedAt) {
    const rows = [];
    const rxProprio = isRx(p);
    const generic = isGeneric(p);
    const categoryRaw = (p.categories?.[0] ?? '').replace(/^\/|\/$/g, '').replace(/\//g, ' > ') || null;
    for (const it of p.items || []) {
      const o = offers.get(String(it.itemId));
      if (!o?.length) continue;
      const price = Math.min(...o.map((x) => x.price));
      const list = Math.max(...o.filter((x) => x.price === price).map((x) => x.listPrice));
      const name = String((cfg.nomeDoProduto && p.items.length === 1 && p.productName) || it.nameComplete || it.name || p.productName).replace(/\s+/g, ' ').trim();
      const ean = it.ean ? String(it.ean).trim() || null : null;
      const rx = ean && rxOutra.has(ean) ? rxOutra.get(ean) : rxProprio;
      const sizeM = [...String(name).matchAll(/(\d+(?:[.,]\d+)?)\s?(kg|g|mg|ml|l|un)\b/gi)].pop();
      rows.push({
        market,
        ...(segmento ? { segment: segmento } : {}),
        externalId: String(it.itemId),
        name,
        brand: p.brand || null,
        ean,
        size: sizeM ? `${sizeM[1].replace(',', '.')}${sizeM[2].toLowerCase()}` : null,
        price,
        listPrice: list > price ? list : null,
        category: categoria(categoryRaw),
        categoryRaw,
        ...(rx ? { rx: true } : {}),
        ...(generic ? { generic: true } : {}),
        stores: stores.filter((s) => o.some((x) => x.store === s.name)).map((s) => s.name),
        imageUrl: it.images?.[0]?.imageUrl ?? null,
        productUrl: cfg.siteBase && p.linkText ? `${cfg.siteBase}/${p.linkText}/p` : p.link || (p.linkText ? `${base}/${p.linkText}/p` : null),
        validFrom: null,
        validUntil: null,
        validityNote: 'o site não informa até quando o preço vale',
        storeScope: scope,
        collectedAt,
      });
    }
    return rows;
  }

  const started = Date.now();
  let stopped = null;
  const offers = new Map(); // itemId -> [{price, listPrice, store}]
  try {
    await slice(0, 1000000);
    console.log(`catálogo: ${products.size} produtos (${requests} requisições, ${Math.round((Date.now() - started) / 1000)}s)`);
    const ids = [...new Set([...products.values()].flatMap((p) => (p.items || []).map((i) => String(i.itemId))))];
    for (const store of stores) {
      let ok = 0;
      for (let i = 0; i < ids.length; i += simBatch) {
        const res = await simulate(store, ids.slice(i, i + simBatch));
        for (const [id, v] of res) { (offers.get(id) ?? offers.set(id, []).get(id)).push({ ...v, store: store.name }); ok++; }
        if ((i / simBatch) % 40 === 0) console.log(`${store.name}: ${Math.min(i + simBatch, ids.length)}/${ids.length} simulados, ${ok} com retirada`);
      }
      console.log(`${store.name}: ${ok} itens com retirada`);
      // loja que volta 0 com o resto normal = simulação quebrada (CEP ou vendedor errado), não falta de estoque
      if (!ok && ids.length >= 50) throw new Error(`${store.name}: nenhum item com retirada em ${ids.length}`);
    }
  } catch (e) {
    stopped = e.message;
    console.error('coleta interrompida:', stopped);
  }
  if (stopped) { console.error('coleta incompleta; mantendo arquivo anterior'); process.exit(1); }
  const collectedAt = new Date().toISOString();
  const rows = [...products.values()].flatMap((p) => toRows(p, offers, collectedAt));
  if (!rows.length) { console.error('nenhum produto coletado; mantendo arquivo anterior'); process.exit(1); }
  // amostra (limit) nunca grava por cima do arquivo de verdade: em 02/12 uma amostra de 50 itens foi ao GitHub pelo auto-sync
  const dir = limit ? `${os.tmpdir()}/` : OUT_DIR;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(`${dir}${outName}.json`, JSON.stringify(rows));
  if (limit) console.log(`amostra gravada em ${dir}${outName}.json`);
  const porLoja = Object.fromEntries(stores.map((s) => [s.name, rows.filter((r) => r.stores.includes(s.name)).length]));
  console.log(`${outName}: ${rows.length} itens | rx ${rows.filter((r) => r.rx).length} | genéricos ${rows.filter((r) => r.generic).length} | com EAN ${rows.filter((r) => r.ean).length} | por loja ${JSON.stringify(porLoja)} | ${requests} requisições | ${Math.round((Date.now() - started) / 6000) / 10} min | faixas acima do teto: ${capped}`);
}
