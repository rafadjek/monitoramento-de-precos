// Loja virtual MeuComércio / Nextar (adegas de Mauá e Ribeirão Pires; varredura de plataformas de 12/12/2026). Não é
// um coletor: cada loja tem o seu arquivo (adegajeova.mjs, adegacabeca.mjs), que chama coletarMeuComercio.
// A página meucomercio.com.br/<LOJA> (maiúsculas, diferencia letra) traz o código da loja (ShopCode) no __NEXT_DATA__;
// a API da própria página (POST api.ecommerce.nextar.com/prod/api/products, cabeçalho shop-code; sem perPage a página é ignorada) devolve 100 produtos
// por página com SalePrice, PromoSalePrice/PromoActive e estoque. Sem login, pausa de 1 s entre páginas.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NOME_FORA } from './olaclick.mjs';
import { parsePack } from '../group.mjs';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const API = 'https://api.ecommerce.nextar.com/prod/api/products';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CAT_FORA = /adiciona|caipirinha|combo|drink|lanche|por[cç]|tabac|cigarr|narguil/i;

/** Produto da API no formato dos coletores; null se não for de mercado (função pura, testada). */
export function linha(p, { market, scope, site, collectedAt }) {
  const name = String(p?.ProductName ?? '').replace(/\s+/g, ' ').trim();
  const cat = String(p?.Category ?? p?.CategorySlug ?? '');
  if (!name || CAT_FORA.test(cat) || NOME_FORA.test(name) || /\b(c[oó]p[aã]o|dose)\b/i.test(name)) return null;
  if ((/^cx|caixa|fardo|pack/i.test(cat) || /\b(cx|caixa|fardo|pack)\b/i.test(name)) && parsePack(name) < 2) return null;
  if (p.productStockControl && !(Number(p.CurrentStock) > 0)) return null; // esgotado (só quando a loja controla estoque)
  const normal = Number(p.SalePrice);
  // promoção marcada como ativa mas com data de fim no passado (a loja esquece ligada): vale o preço normal
  const fimPromo = p.PromoEndAt ? new Date(p.PromoEndAt) : null;
  const vencida = fimPromo && !Number.isNaN(+fimPromo) && fimPromo < new Date(collectedAt);
  const promo = p.PromoActive && !vencida && Number(p.PromoSalePrice) > 0 && Number(p.PromoSalePrice) < normal ? Number(p.PromoSalePrice) : null;
  const price = promo ?? normal;
  if (!(price > 0)) return null;
  const fim = promo && p.PromoEndAt ? new Date(p.PromoEndAt) : null;
  const t = [...name.matchAll(/(\d+(?:[.,]\d+)?)\s?(ml|l|lt|kg|g)\b/gi)].pop();
  const bebida = !/bomboni|doce|bala|chocolate|churrasco|carv/i.test(cat) && !/carv[aã]o/i.test(name);
  const ean = /^\d{8,14}$/.test(String(p.BarCode ?? '')) ? String(p.BarCode) : null;
  return {
    market,
    segment: 'bairro',
    externalId: String(p.ProductUId ?? p.ProductId),
    name,
    brand: p.Brand ? String(p.Brand).trim() : null,
    ean,
    size: t ? `${t[1].replace(',', '.')}${t[2].toLowerCase() === 'lt' ? 'l' : t[2].toLowerCase()}` : null,
    price,
    listPrice: promo ? normal : null,
    unitPrice: null,
    category: /carv[aã]o/i.test(name) ? 'outros' : 'alimenticios',
    categoryRaw: bebida ? `Bebidas > ${cat}` : cat,
    imageUrl: p.Photos?.[0]?.url ?? null,
    productUrl: site,
    validFrom: null,
    validUntil: fim && !Number.isNaN(+fim) && fim > new Date() ? fim.toISOString() : null,
    validityNote: fim ? 'promoção com prazo na loja virtual' : 'a loja virtual não informa até quando o preço vale',
    condition: /retorn/i.test(name) ? 'garrafa retornável: precisa levar o casco' : null,
    storeScope: scope,
    collectedAt,
  };
}

/** Baixa o catálogo e grava data/extraido/<arquivo>.json. Sai com erro (o run-all mantém o anterior) se falhar. */
export async function coletarMeuComercio({ loja, market, scope, arquivo }) {
  const site = `https://meucomercio.com.br/${loja}`;
  try {
    const html = await (await fetch(site, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30000) })).text();
    const dados = JSON.parse(html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? 'null');
    const shop = dados?.props?.pageProps?.productsData?.products?.list?.[0]?.ShopCode ?? dados?.props?.pageProps?.store?.shopCode;
    if (!shop) throw new Error('código da loja não encontrado na página (a página mudou?)');
    const vistos = new Map();
    let total = null;
    for (let page = 1; page <= 60; page++) {
      const body = { filter: { category: '', subCategory: '', search: '', lowStock: false, stockControl: false, sort: { ProductName: 1 }, page, perPage: 100, onlyPromo: false } };
      const r = await fetch(API, { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/json', 'shop-code': String(shop) }, body: JSON.stringify(body), signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw new Error(`HTTP ${r.status} na página ${page}`);
      const j = await r.json();
      total ??= j.total;
      const lista = j.list ?? [];
      const antes = vistos.size;
      for (const p of lista) vistos.set(String(p.ProductUId ?? p.ProductId), p);
      if (!lista.length || vistos.size === antes || vistos.size >= (total ?? Infinity)) break;
      await sleep(1000);
    }
    const collectedAt = new Date().toISOString();
    const rows = [...vistos.values()].map((p) => linha(p, { market, scope, site, collectedAt })).filter(Boolean);
    if (rows.length < 10) throw new Error(`só ${rows.length} itens`);
    const dir = fileURLToPath(new URL('../data/extraido/', import.meta.url));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(`${dir}${arquivo}.json`, JSON.stringify(rows, null, 2));
    console.log(`${arquivo}: ${rows.length} itens (de ${vistos.size}; a loja diz ${total})`);
  } catch (e) {
    console.error(`${arquivo}: ${e.message}; mantendo arquivo anterior`);
    process.exit(1);
  }
}
