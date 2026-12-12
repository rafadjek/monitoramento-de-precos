// Essências do Campo (Lins): loja virtual própria com preço em todas as fichas, achada no Google Maps na varredura de
// 12/12/2026. robots.txt só proíbe carrinho, conta, pedido e admin. Uma página por seção; só comida entra (queijo,
// embutido, empório, doce): decoração, quadro, cerâmica e arte sacra ficam fora.
// Uso: node collectors/essenciasdocampo.mjs (a partir de server/). Na rede do PC do Rafael o site é barrado: rodar na nuvem.
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SITE = 'https://essenciasdocampo.com.br';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const SECOES = { 'queijos-da-canastra': 'Frios e laticínios', 'salames-e-embutidos': 'Frios e laticínios', 'emporio-mineiro': 'Mercearia', 'doces-mineiros-e-geleias': 'Doces' };
// a loja põe utensílio e enfeite no empório; "Queijo Prato" é comida
const FORA = /(?<![a-zà-ú])(t[aá]bua|caneca|x[ií]cara|garrafa t[eé]rmica|porta|cesta|quadro|vaso|bule|panela|colher|faca|copo|ta[cç]a|(?<!queijo )prato|jarra|moedor|filtro|coador|avental|pano|vela|sabonete|kit|essência|aromatizador|incenso)/i;
const txt = (s) => s.replace(/<[^>]+>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const reais = (s) => { const m = s.match(/R\$\s*([\d.]+,\d{2})/); return m ? Number(m[1].replace(/\./g, '').replace(',', '.')) : 0; };

/** Produtos de uma página de seção (função pura, testada). */
export function lerPagina(html, secao, collectedAt) {
  const out = [];
  for (const c of html.split('<article class="card').slice(1)) {
    const m = c.match(/class="card-nome" href="\/p\/([^"]+)">([\s\S]*?)<\/a>/);
    if (!m || /esgotado/i.test(c.split('</article>')[0])) continue;
    const name = txt(m[2]);
    const preco = c.match(/<div class="preco">([\s\S]*?)<\/div>/)?.[1] ?? '';
    const price = reais(preco.match(/<b>[\s\S]*?<\/b>/)?.[0] ?? '');
    if (!name || !(price > 0) || FORA.test(name)) continue;
    const antes = reais(preco.match(/<(?:s|del)\b[\s\S]*?<\/(?:s|del)>/)?.[0] ?? '');
    const t = [...name.matchAll(/(\d+(?:[.,]\d+)?)\s?(ml|l|lt|kg|g|grs?)\b/gi)].pop();
    const u = t && ({ lt: 'l', gr: 'g', grs: 'g' }[t[2].toLowerCase()] ?? t[2].toLowerCase());
    const foto = c.match(/<img src="([^"]+)"/)?.[1];
    out.push({ market: 'Essências do Campo', segment: 'bairro', externalId: `essenciasdocampo:${m[1]}`, name, brand: null, ean: null,
      size: t ? `${t[1].replace(',', '.')}${u}` : null, price, listPrice: antes > price ? antes : null, unitPrice: null, category: 'alimenticios', categoryRaw: secao,
      imageUrl: foto ? new URL(foto, SITE).href : null, productUrl: `${SITE}/p/${m[1]}`, validFrom: null, validUntil: null, validityNote: 'o site não informa até quando o preço vale',
      condition: null, storeScope: 'Essências do Campo, R. Educador Clemente Evans Hubbard, 490, Jd. Americano, Lins: preço da loja virtual', collectedAt });
  }
  return out;
}

async function main() {
  const rows = new Map();
  const agora = new Date().toISOString();
  try {
    for (const [slug, secao] of Object.entries(SECOES)) {
      const r = await fetch(`${SITE}/c/${slug}`, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(45000) });
      if (!r.ok) throw new Error(`HTTP ${r.status} em ${slug}`);
      const lidos = lerPagina(await r.text(), secao, agora);
      for (const p of lidos) rows.set(p.externalId, p);
      console.log(`  ${slug}: ${lidos.length}`);
      await new Promise((ok) => setTimeout(ok, 1500));
    }
    if (rows.size < 10) throw new Error(`só ${rows.size} itens`);
    fs.writeFileSync(fileURLToPath(new URL('../data/extraido/essenciasdocampo.json', import.meta.url)), JSON.stringify([...rows.values()], null, 2));
    console.log(`essenciasdocampo: ${rows.size} itens`);
  } catch (e) { console.error(`essenciasdocampo: ${e.message}${e.cause ? ` (${e.cause.code ?? e.cause.message})` : ''}; mantendo arquivo anterior`); process.exit(1); }
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
