// Comercial Ribeirão (R. Cap. José Galo, 222, Centro, Ribeirão Pires): loja virtual com estoque, achada no Google Maps na
// varredura de 12/12/2026. A página pede a lista de cada seção em POST /api (o código do pedido é fixo e vem do próprio
// site); robots.txt libera tudo menos conta, pagamento e busca. Só comida: empório, chocolate, doces e confeitaria;
// artigo de festa, embalagem, corante e utensílio ficam fora. Uso: node collectors/comercialribeirao.mjs (em server/)
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SITE = 'https://www.comercialribeirao.com.br';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const PEDIDO = '111d873e-0fb6-4e48-88af-082c64b65e66/198bca71-8b1e-48d8-947f-79baa37b8fa7';
const SECOES = { emporio: 'Mercearia', chocolate: 'Doces > Chocolate', 'doces-e-amendoins': 'Doces', confeitaria: 'Confeitaria' };
const SECAO_FORA = /decorac|acessorio|corante|aditivo|utensilio|embalag|festa/i;
const FORA = /\b(corante|glitter|p[oó] para decora|bico|esp[aá]tula|forminha|forma |saco|cortador|molde|vela|topo|embalag|papel|palito|pincel|carimbo|ejetor|transfer|antimofo)|(?<![a-zà-ú])[aá]lcool/i; // \b não funciona antes de "Á"
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Produtos de uma resposta da loja (função pura, testada). */
export function lerProdutos(json, secao, collectedAt) {
  const out = [];
  for (const p of json?.products ?? []) {
    const name = String(p.name ?? '').replace(/\s+/g, ' ').trim();
    const price = Number(p.price);
    if (!name || !(price > 0) || p.flagExhausted || !(p.stock > 0) || FORA.test(name) || SECAO_FORA.test(p.mainCategoryUrlFriendly ?? '')) continue;
    const t = [...name.matchAll(/(\d+(?:[.,]\d+)?)\s?(ml|l|lt|kg|g|gr)\b/gi)].pop();
    const u = t && ({ lt: 'l', gr: 'g' }[t[2].toLowerCase()] ?? t[2].toLowerCase());
    out.push({ market: 'Comercial Ribeirão', segment: 'bairro', externalId: `comercialribeirao:${p.idProduct}`, name, brand: p.brand?.name ?? null, ean: null,
      size: t ? `${t[1].replace(',', '.')}${u}` : null, price, listPrice: null, unitPrice: null, category: 'alimenticios', categoryRaw: `${secao} > ${p.mainCategoryName ?? ''}`,
      imageUrl: p.imageHome ? `https:${String(p.imageHome).replace(/^https?:/, '')}` : null, productUrl: SITE + p.urlFriendly, validFrom: null, validUntil: null,
      validityNote: 'o site não informa até quando o preço vale', condition: null, storeScope: 'Comercial Ribeirão, R. Cap. José Galo, 222, Centro, Ribeirão Pires: preço da loja virtual', collectedAt });
  }
  return out;
}

async function main() {
  const rows = new Map();
  const agora = new Date().toISOString();
  try {
    for (const [slug, secao] of Object.entries(SECOES)) {
      for (let pg = 1; pg <= 40; pg++) {
        const r = await fetch(`${SITE}/api`, { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/json', Accept: 'application/json' }, signal: AbortSignal.timeout(45000),
          body: JSON.stringify({ request: PEDIDO, params: `?page=${pg}&pageSize=50&textLink=${slug}&showProductGroupingFilter=true`, json: null }) });
        if (!r.ok) throw new Error(`HTTP ${r.status} em ${slug}, página ${pg}`);
        const j = await r.json();
        if (!Array.isArray(j?.products)) throw new Error(`lista sem produtos em ${slug} (o site mudou?)`);
        for (const p of lerProdutos(j, secao, agora)) if (!rows.has(p.externalId)) rows.set(p.externalId, p);
        await sleep(1500);
        if (!j.settings?.hasNextPage) break;
      }
    }
    if (rows.size < 200) throw new Error(`só ${rows.size} itens`);
    fs.writeFileSync(fileURLToPath(new URL('../data/extraido/comercialribeirao.json', import.meta.url)), JSON.stringify([...rows.values()], null, 2));
    console.log(`comercialribeirao: ${rows.size} itens`);
  } catch (e) { console.error(`comercialribeirao: ${e.message}; mantendo arquivo anterior`); process.exit(1); }
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
