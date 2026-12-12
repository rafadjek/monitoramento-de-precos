// Cardápio público da OlaClick (adegas de Mauá). Não é um coletor: cada loja tem o seu arquivo (adegatrindade.mjs,
// adegadublin.mjs), que chama coletarOlaClick, porque o run-all guarda e restaura um arquivo por coletor.
// A página <loja>.ola.click/products traz o cardápio inteiro em JSON-LD (schema.org Menu > MenuSection > MenuItem,
// com offers.price e offers.availability). Uma requisição por coleta, sem IA.
// Fica de fora o que não é mercado: cigarro e tabacaria, drink montado no copo ("copão"), combo e caixa fechada
// (o cardápio não diz quantas latas vêm, então não dá para comparar com a lata). Item esgotado também sai.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parsePack } from '../group.mjs';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
export const SECAO_FORA = /tabac|cigarr|cop[aã]o|combo|caixa|narguil/i;
export const NOME_FORA = /\bcombo|\bkit\b|cigarr|\bma[cç]o\b|rothmans|dunhill|marlboro|lucky strike|car?lton|gudan|\bseda\b|ess[eê]ncia|narguil|isqueiro|piteira|tabaco|carv[aã]o de narguil|rosh|papel de enrolar/i;

const limpa = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const sem = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// seção do cardápio -> tipo da bebida, posto na frente do nome quando ele não diz ("Frade" em VINHOS vira "Vinho Frade")
const TIPOS = [[/vinho/, 'Vinho'], [/tequila/, 'Tequila'], [/licor/, 'Licor'], [/cacha/, 'Cachaça'], [/energ/, 'Energético'], [/whisk/, 'Whisky'], [/vodka/, 'Vodka'], [/\bgin\b/, 'Gin']];
/** Nome com o tipo da bebida na frente, quando a seção diz o tipo e o nome não (função pura, testada). */
export function nomeComTipo(name, secao) {
  const t = TIPOS.find(([re]) => re.test(sem(secao)));
  if (!t) return name;
  // o nome já diz um tipo (o da seção ou outro: "Vodka Askov" em "Cachaça e Destilados", "Rum Bacardi" em "Gin e Run")
  const n = sem(name);
  if (TIPOS.some(([, tipo]) => n.includes(sem(tipo).slice(0, 5))) || /\b(rum|run)\b/.test(n)) return name;
  return `${t[1]} ${name}`;
}

/** Lê o JSON-LD do cardápio e devolve as linhas no formato dos coletores (função pura, testada). */
// fardo: true (Adega Top Fest) = as seções de cerveja, long neck e ice vendem fardo; o item que diz quantas unidades
// ("c 8uni", "c 15") fica, com a quantidade escrita do jeito que o comparador lê ("com 8 uni"); o que não diz sai.
const SECAO_FARDO = /cerveja|long ?neck|\bices?\b|ice[´']?s/i;
/** Nome de fardo com a quantidade no formato do comparador, ou null se o nome não diz (função pura, testada). */
export function nomeDeFardo(name) {
  const m = name.match(/\bc(?:om)?[\s/.]*(\d{1,2})\s*(?:un(?:i|id|idades)?)?\b/i);
  if (!m || !(Number(m[1]) >= 2)) return null;
  const n = `${name.replace(m[0], ' ').replace(/\s+/g, ' ').trim()} com ${m[1]} uni`;
  return parsePack(n) >= 2 ? n : null; // o comparador precisa enxergar o fardo ("Original 269 c 15", sem ml, sai)
}

export function lerCardapio(html, { market, scope, collectedAt, adega = true, fardo = false }) {
  const blocos = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)];
  const menu = blocos.map((b) => { try { return JSON.parse(b[1]); } catch { return null; } }).find((j) => j && j['@type'] === 'Menu');
  if (!menu) return null;
  const rows = new Map();
  const fora = { secao: 0, nome: 0, esgotado: 0, semPreco: 0 };
  for (const sec of menu.hasMenuSection ?? []) {
    const secao = limpa(sec.name);
    for (const it of sec.hasMenuItem ?? []) {
      let name = nomeComTipo(limpa(it.name), secao);
      if (!limpa(it.name)) continue;
      if (SECAO_FORA.test(secao)) { fora.secao++; continue; }
      if (NOME_FORA.test(name)) { fora.nome++; continue; }
      if (fardo && SECAO_FARDO.test(secao)) { const n = nomeDeFardo(name); if (!n) { fora.secao++; continue; } name = n; }
      if (/OutOfStock|SoldOut|Discontinued/i.test(it.offers?.availability ?? '')) { fora.esgotado++; continue; }
      const price = Number(it.offers?.price);
      if (!(price > 0)) { fora.semPreco++; continue; }
      const id = String(it.url ?? name).replace(/^https?:\/\/[^/]+\//, '');
      if (rows.has(id)) continue;
      // tamanho só quando o nome diz a unidade ("Skol 473ml", "Coca cola 2,5L", "Gelo 5kg")
      // ou, sem unidade no nome, quando a seção diz ("GRANEL 100g" do Mix Granel: o preço é dos 100 g)
      const t = [...name.matchAll(/(\d+(?:[.,]\d+)?)\s?(ml|l|kg|g)\b/gi)].pop()
        ?? [...secao.matchAll(/(\d+(?:[.,]\d+)?)\s?(ml|l|kg|g)\b/gi)].pop();
      const retornavel = /retorn/i.test(secao);
      // gelo é bebida; carvão não é comida nem bebida (sem o "Bebidas >", a regra de categoria cai em "outros")
      const carvao = /carv[aã]o/i.test(name);
      rows.set(id, {
        market,
        segment: 'bairro',
        externalId: id,
        name,
        brand: null,
        ean: null,
        size: t ? `${t[1].replace(',', '.')}${t[2].toLowerCase()}` : null,
        price,
        listPrice: null,
        unitPrice: null,
        category: carvao ? 'outros' : 'alimenticios',
        // adega: tudo é bebida; loja de outro tipo (Mix Granel) deixa a seção decidir a categoria
        categoryRaw: carvao || !adega ? secao : `Bebidas > ${secao}`,
        imageUrl: it.image ?? null,
        productUrl: it.url ?? null,
        validFrom: null,
        validUntil: null,
        validityNote: 'o cardápio não informa até quando o preço vale',
        condition: retornavel ? 'garrafa retornável: precisa levar o casco' : null,
        storeScope: scope,
        collectedAt,
      });
    }
  }
  return { rows: [...rows.values()], fora };
}

/** Baixa o cardápio da loja e grava data/extraido/<arquivo>.json. Sai com erro (o run-all mantém o anterior) se falhar. */
export async function coletarOlaClick({ slug, market, scope, arquivo, adega = true, fardo = false }) {
  const tag = arquivo;
  const r = await fetch(`https://${slug}.ola.click/products`, { headers: { 'User-Agent': UA, Accept: 'text/html' }, signal: AbortSignal.timeout(45000) })
    .catch((e) => ({ ok: false, status: e.message }));
  if (!r.ok) { console.error(`${tag}: HTTP ${r.status}; mantendo arquivo anterior`); process.exit(1); }
  const lido = lerCardapio(await r.text(), { market, scope, collectedAt: new Date().toISOString(), adega, fardo });
  if (!lido) { console.error(`${tag}: cardápio sem JSON-LD (a página mudou?); mantendo arquivo anterior`); process.exit(1); }
  if (!lido.rows.length) { console.error(`${tag}: nenhum produto; mantendo arquivo anterior`); process.exit(1); }
  const dir = fileURLToPath(new URL('../data/extraido/', import.meta.url));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(`${dir}${arquivo}.json`, JSON.stringify(lido.rows, null, 2));
  const f = lido.fora;
  console.log(`${tag}: ${lido.rows.length} itens; fora: ${f.secao} de seção que não é mercado, ${f.nome} de tabacaria, ${f.esgotado} esgotados, ${f.semPreco} sem preço`);
}
