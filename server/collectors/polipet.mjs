// Polipet (rede de pet shop; loja de Mauá na Av. Barão de Mauá, 3243, Anhanguera). Loja online na plataforma Wake (Fbits),
// sem API aberta: lê as páginas de categoria (HTML), 1 por segundo (Crawl-delay do robots.txt), paginadas com
// ?pagina=N&tamanho=48 (só ?pagina=N devolve sempre a 1ª página). Cada página traz também uma vitrine fixa de ~9
// produtos repetida em todas: a contagem da categoria usa só os produtos distintos.
// Só o que se compara com mercado: ração, petisco, areia de gato e tapete higiênico (~3 mil itens, ~70 páginas, ~2 min).
// Preço: o normal do site; o riscado (<s>) vira listPrice. O preço "na assinatura polipet" fica de fora (exige assinar).
// O preço é o do site: a loja física pode cobrar outro (avisado em storeScope).
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../data/extraido/polipet.json', import.meta.url));
const MARKET = 'Polipet';
const SITE = 'https://www.polipet.com.br';
const SCOPE = 'preço do site polipet.com.br; a loja de Mauá (Av. Barão de Mauá, 3243) pode ter outro preço';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const CATS = [
  ['Ração para cachorro', '/compre-por-pet/cachorro/racao-para-cachorro'],
  ['Petisco para cachorro', '/compre-por-pet/cachorro/petisco-para-cachorro'],
  ['Tapete higiênico', '/compre-por-pet/cachorro/higiene-para-cachorro/tapete-higienico-e-sanitario-para-cachorro'],
  ['Ração para gatos', '/compre-por-pet/gato/racao-para-gatos'], // inclui sachês e petiscos de gato
  ['Areia para gatos', '/compre-por-pet/gato/banheiro-para-gatos/areia-higienica-para-gatos'],
];
const MAX_PAGINAS = 60; // por categoria (ração de cachorro tinha 23 em 05/12/2026)

const num = (s) => Number(String(s).replace(/\./g, '').replace(',', '.'));
const txt = (s) => s.replace(/&amp;/g, '&').replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();

/** Lê os cartões de produto de uma página de categoria (função pura, testada). */
export function lerPagina(html) {
  // contador da listagem: "mostrando <span>0</span> de 1081 produtos"
  const total = Number((html.match(/mostrando[\s\S]{0,80}?de\s+([\d.]+)\s+produtos/i) || [])[1]?.replace(/\./g, '')) || null;
  const out = [];
  const partes = html.split('<h3 class=spot__title>');
  for (let i = 1; i < partes.length; i++) {
    const p = partes[i];
    const a = p.match(/href=(https:\/\/www\.polipet\.com\.br\/produto\/[^\s>]+)>([^<]+)<\/a>/);
    if (!a) continue;
    const fim = p.indexOf('button__buy');
    const bloco = fim > 0 ? p.slice(0, fim) : p;
    // preço do cartão: o bloco spot__price (o de assinatura vem depois, em product__price--subscription)
    const ini = bloco.indexOf('spot__price');
    const ate = bloco.indexOf('product__price--subscription');
    const preco = ini >= 0 ? bloco.slice(ini, ate > ini ? ate : undefined) : '';
    const h2 = preco.match(/<h2>\s*R\$\s*([\d.]+,\d\d)/);
    if (!h2) continue; // sem preço (indisponível)
    const s = preco.match(/<s>\s*R\$\s*([\d.]+,\d\d)/);
    // a foto fica no cartão, antes do título
    const antes = partes[i - 1];
    const img = [...antes.matchAll(/<img src="(https:\/\/polipet\.fbitsstatic\.net\/img\/p\/[^"]+)"/g)].pop();
    const botao = p.slice(fim, fim + 600);
    out.push({
      url: a[1],
      name: txt(a[2]),
      price: num(h2[1]),
      listPrice: s ? num(s[1]) : null,
      image: img ? img[1].replace(/\?.*$/, '?w=320&h=320') : null,
      disponivel: !/avise-me|indispon/i.test(botao),
    });
  }
  return { total, produtos: out };
}

async function pagina(url) {
  for (let t = 0; t < 3; t++) {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/html', 'Accept-Language': 'pt-BR' }, signal: AbortSignal.timeout(45000) }).catch(() => null);
    if (r?.ok) return r.text();
    await new Promise((ok) => setTimeout(ok, 5000 * (t + 1)));
  }
  return null;
}

const espera = () => new Promise((ok) => setTimeout(ok, 1100));

async function main() {
  const collectedAt = new Date().toISOString();
  const rows = new Map();
  let falhas = 0, semEstoque = 0;
  for (const [nome, caminho] of CATS) {
    let total = null;
    const daCategoria = new Set();
    for (let n = 1; n <= MAX_PAGINAS; n++) {
      const html = await pagina(`${SITE}${caminho}?pagina=${n}&tamanho=48`);
      await espera();
      if (html === null) { falhas++; console.error(`polipet: ${nome}, página ${n} sem resposta`); break; }
      const lido = lerPagina(html);
      total ??= lido.total;
      const antes = daCategoria.size;
      for (const p of lido.produtos) {
        const id = p.url.replace(`${SITE}/produto/`, '');
        daCategoria.add(id);
        if (!p.disponivel) { semEstoque++; continue; }
        if (rows.has(id)) continue;
        const t = [...p.name.matchAll(/(\d+(?:[.,]\d+)?)\s?(kg|g|ml|l|un)\b/gi)].pop();
        rows.set(id, {
          market: MARKET,
          segment: 'pet',
          externalId: id,
          name: p.name,
          brand: null,
          ean: null,
          size: t ? `${t[1].replace(',', '.')}${t[2].toLowerCase()}` : null,
          price: p.price,
          listPrice: p.listPrice && p.listPrice > p.price ? p.listPrice : null,
          unitPrice: null,
          category: 'pet',
          categoryRaw: `Pet > ${nome}`,
          imageUrl: p.image,
          productUrl: p.url,
          validFrom: null,
          validUntil: null,
          validityNote: 'o site não informa até quando o preço vale',
          condition: null,
          storeScope: SCOPE,
          collectedAt,
        });
      }
      // página sem produto novo: acabou a categoria
      // (não para pelo total: a vitrine fixa entra na contagem e faria parar antes da última página)
      if (daCategoria.size === antes) break;
    }
    const lidos = daCategoria.size;
    console.log(`polipet: ${nome}: ${lidos} produtos distintos de ${total ?? '?'} anunciados`);
    // categoria cortada no meio: sai com erro e o run-all mantém os preços anteriores
    if (falhas || (total && lidos < total * 0.9)) { console.error(`polipet: ${nome} incompleta; mantendo arquivo anterior`); process.exit(1); }
  }
  if (!rows.size) { console.error('polipet: nenhum produto; mantendo arquivo anterior'); process.exit(1); }
  fs.mkdirSync(fileURLToPath(new URL('../data/extraido/', import.meta.url)), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify([...rows.values()], null, 2));
  console.log(`polipet: ${rows.size} itens (${semEstoque} sem estoque fora)`);
}

// só coleta quando rodado direto (o teste importa lerPagina)
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main();
