// Loja virtual Cumboo (pet shops; varredura de plataformas de 12/12/2026). Não é um coletor: cada loja tem o seu
// arquivo (estanciapet.mjs), que chama coletarCumboo. O robots.txt libera /produto/ e proíbe /bff/ e páginas com "?",
// então a lista sai do sitemap.xml e o preço do JSON-LD (Product/Offer, com GTIN) de cada página de produto.
// Pausa de 1 s entre páginas, sem login.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Linhas a partir do HTML de uma página de produto (função pura, testada). */
export function lerProduto(html, { market, scope, collectedAt }) {
  const out = [];
  for (const m of String(html).matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    let j;
    try { j = JSON.parse(m[1]); } catch { continue; }
    for (const p of [j, ...(j['@graph'] ?? [])].flat()) {
      if (p?.['@type'] !== 'Product') continue;
      const ofertas = [p.offers].flat().filter((o) => o && o['@type'] === 'Offer');
      for (const o of ofertas) {
        const price = Number(o.price);
        if (!(price > 0) || !/InStock|LimitedAvailability/i.test(String(o.availability ?? 'InStock'))) continue;
        const name = String(o.name ?? p.name ?? '').replace(/\s+/g, ' ').trim();
        if (!name) continue;
        const t = [...name.matchAll(/(\d+(?:[.,]\d+)?)\s?(ml|l|kg|g)\b/gi)].pop();
        const gtin = String(o.gtin ?? p.gtin ?? '');
        out.push({
          market,
          segment: 'pet',
          externalId: String(o.sku ?? p.sku ?? p.url),
          name,
          brand: p.brand?.name ? String(p.brand.name).trim() : null,
          ean: /^\d{8,14}$/.test(gtin) ? gtin : null,
          size: t ? `${t[1].replace(',', '.')}${t[2].toLowerCase()}` : null,
          price,
          listPrice: null,
          unitPrice: null,
          category: 'pet',
          categoryRaw: `Pet > ${p.category ?? 'Outros'}`,
          imageUrl: [p.image].flat()[0] ?? null,
          productUrl: o.url ?? p.url ?? null,
          validFrom: null,
          validUntil: null,
          validityNote: 'o site não informa até quando o preço vale',
          condition: null,
          storeScope: scope,
          collectedAt,
        });
      }
    }
  }
  return out;
}

/** Percorre o sitemap e grava data/extraido/<arquivo>.json. Sai com erro (o run-all mantém o anterior) se falhar. */
export async function coletarCumboo({ site, market, scope, arquivo, maximo = 3000 }) {
  try {
    const mapa = await (await fetch(`${site}/sitemap.xml`, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30000) })).text();
    const urls = [...new Set([...mapa.matchAll(/<loc>([^<]*\/produto\/[^<]+)<\/loc>/g)].map((m) => m[1].trim()))].slice(0, maximo);
    if (urls.length < 20) throw new Error(`sitemap com só ${urls.length} produtos`);
    const collectedAt = new Date().toISOString();
    const rows = new Map();
    let falhas = 0;
    for (const u of urls) {
      try {
        const r = await fetch(u, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30000) });
        if (r.ok) for (const x of lerProduto(await r.text(), { market, scope, collectedAt })) rows.set(x.externalId, x);
        else falhas++;
      } catch { falhas++; }
      if (falhas > 50 && falhas > urls.length / 4) throw new Error(`${falhas} páginas falharam`);
      await sleep(1000);
    }
    if (rows.size < urls.length / 3) throw new Error(`só ${rows.size} itens de ${urls.length} páginas`);
    const dir = fileURLToPath(new URL('../data/extraido/', import.meta.url));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(`${dir}${arquivo}.json`, JSON.stringify([...rows.values()], null, 2));
    console.log(`${arquivo}: ${rows.size} itens de ${urls.length} páginas (${falhas} falhas)`);
  } catch (e) {
    console.error(`${arquivo}: ${e.message}; mantendo arquivo anterior`);
    process.exit(1);
  }
}
