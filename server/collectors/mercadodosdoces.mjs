// Mercado dos Doces e Festas (Mauá): loja virtual WooCommerce, achada no Google Maps na varredura de 12/12/2026.
// Só as categorias de comida (Alimentos e Bebidas, Confeitaria); embalagem e artigo de festa ficam fora. A API da loja
// responde erro 500, então o preço sai da lista de produtos de cada categoria (página por página, pausa de 1,5 s).
// Uso: node collectors/mercadodosdoces.mjs (a partir de server/)
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const BASE = 'https://mercadodosdocesefestas.com.br/';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const CATEGORIAS = { 'alimentos-e-bebidas': 'Doces', confeitaria: 'Confeitaria' };
// utensílio e decoração que a loja põe em Confeitaria
const FORA = /\b(forma|forminha|bico|espatula|esp[aá]tula|saco|manga de confeitar|cortador|molde|vela|topo|prato|caixa para|embalag|papel|palito|fita|tapete|batedor|term[oô]metro|pincel|boleira|suporte|cart[eê]la|transfer|carimbo|ejetor|rolo|regador|base de sustenta[cç][aã]o|antimofo|glitter|toalha|borri|copo|ta[cç]a|colher|garfo)/i;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const txt = (s) => s.replace(/<[^>]+>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();

/** Produtos de uma página de categoria (função pura, testada). */
export function lerPagina(html, secao, collectedAt) {
  const out = [];
  // a marca de esgotado fica na abertura do item, antes do nome: cada item é lido separado
  for (const item of html.split(/<(?=[a-z]+ class="[^"]*\b(?:instock|outofstock|onbackorder)\b)/).slice(1)) {
    if (/^[^>]*\boutofstock\b/.test(item)) continue;
    const m = item.match(/post-title[^>]*><a href="([^"]+\/produto\/[^"]+)">([\s\S]*?)<\/a><\/h3>([\s\S]*)/);
    if (!m) continue;
    const name = txt(m[2]);
    const bloco = m[3].match(/<span class="price">([\s\S]*?)<\/bdi><\/span>(?:<\/ins>)?[\s\S]{0,400}?<\/div>/)?.[0] ?? '';
    const valor = (b) => [...b.matchAll(/<\/span>\s*([\d.]+,\d{2})<\/bdi>/g)].map((x) => Number(x[1].replace(/\./g, '').replace(',', '.')));
    const promo = bloco.match(/<ins[\s\S]*?<\/ins>/)?.[0];
    const precos = valor(bloco);
    const price = promo ? valor(promo)[0] : precos[0];
    // faixa de preço (produto com variação) não diz qual é o preço
    if (!name || !(price > 0) || (!promo && precos.length > 1) || FORA.test(name)) continue;
    const t = [...name.matchAll(/(\d+(?:[.,]\d+)?)\s?(ml|l|lt|kg|g|gr)\b/gi)].pop();
    const u = t && { lt: 'l', gr: 'g' }[t[2].toLowerCase()] || t?.[2].toLowerCase();
    const antes = promo ? precos[0] : null;
    out.push({ market: 'Mercado dos Doces', segment: 'bairro', externalId: `mercadodosdoces:${m[1].split('/produto/')[1].replace(/\/$/, '')}`, name, brand: null, ean: null,
      size: t ? `${t[1].replace(',', '.')}${u}` : null, price, listPrice: antes > price ? antes : null, unitPrice: null, category: 'alimenticios', categoryRaw: secao,
      imageUrl: null, productUrl: m[1], validFrom: null, validUntil: null, validityNote: 'o site não informa até quando o preço vale', condition: null, storeScope: 'Mercado dos Doces e Festas, Av. Barão de Mauá, 797, Vila Bocaina, Mauá: preço da loja virtual', collectedAt });
  }
  return out;
}

async function main() {
  const rows = new Map();
  const agora = new Date().toISOString();
  try {
    for (const [cat, secao] of Object.entries(CATEGORIAS)) {
      for (let pg = 1; pg <= 60; pg++) {
        const r = await fetch(`${BASE}categoria-produto/${cat}/${pg > 1 ? `page/${pg}/` : ''}`, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(60000) });
        if (r.status === 404 && pg > 1) break;
        if (!r.ok) throw new Error(`HTTP ${r.status} em ${cat}, página ${pg}`);
        const html = await r.text();
        for (const p of lerPagina(html, secao, agora)) rows.set(p.externalId, p);
        if (!html.includes(`/page/${pg + 1}/`)) break;
        await sleep(1500);
      }
    }
    if (rows.size < 15) throw new Error(`só ${rows.size} itens`);
    fs.writeFileSync(fileURLToPath(new URL('../data/extraido/mercadodosdoces.json', import.meta.url)), JSON.stringify([...rows.values()], null, 2));
    console.log(`mercadodosdoces: ${rows.size} itens`);
  } catch (e) { console.error('mercadodosdoces:', e.message, '; mantendo arquivo anterior'); process.exit(1); }
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
