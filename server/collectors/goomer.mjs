// Cardápio público da Goomer (delivery de comércio de bairro). Não é um coletor: cada loja tem o seu arquivo
// (clbhortifruti.mjs), que chama coletarGoomer, porque o run-all guarda e restaura um arquivo por coletor.
// A página <loja>.goomer.app lê o cardápio inteiro em JSON de www.goomer.app/webmenu/<loja>/menu/<n>
// (o robots.txt de www.goomer.app não proíbe nada; o do subdomínio da loja só libera a página inicial, que é
// de onde o endereço do JSON é tirado). Uma requisição para a página e uma para o cardápio, sem IA.
// Item fora do ar não vem no JSON. Fica de fora cesta pronta e kit (não compara com nada).
// Hortifruti vendido por peso ("meio kg", "250 gr") vira preço do quilo, como nos mercados, com o pacote na condição.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NOME_FORA as NOME_FORA_ADEGA } from './olaclick.mjs';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const GRUPO_FORA = /cesta/i;
// adega: combo, copão e fardo sem a quantidade ("AMSTEL 269ML" a R$ 34 na seção Fardos) não comparam com a lata
const GRUPO_FORA_ADEGA = /combo|cop[aã]o|fardo|tabac|narguil|\bdose|drink|por[cç]/i;
const NOME_FORA = /\bcesta\b|\bkit\b|\bcombo\b|agendamento/i; // "somente com AGENDAMENTO" (R$ 0,01) é aviso, não produto
const GRUPO_PESO = /frutas?$|legumes|verduras/i; // "Suco Natural [FRUTAS]" não: o fim do nome é "]"

const limpa = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const sem = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Tamanho em gramas/ml lido de um texto ("meio kg", "250 gr", "1 kilo", "900ml"); null se não diz (função pura). */
export function tamanho(texto) {
  const t = sem(texto);
  if (/\b(meio|1\/2|½) ?(kg|kilo|quilo)/.test(t) || /½ ?(kg|kilo)/.test(texto)) return { n: 500, u: 'g' };
  // "2 LT" é 2 litros, mas "Skol 269ml 12 LT" são 12 latas: LT só vale até 3 e sozinho
  const todos = [...t.matchAll(/(\d+(?:[.,]\d+)?),? ?(kg|kilos?|kilis|quilos?|gramas|gr|g|ml|litros?|lts?|l)\b/g)];
  const m = todos.filter((x) => !/^lts?$/.test(x[2]) || (todos.length === 1 && Number(x[1].replace(',', '.')) <= 3)).pop();
  if (!m) return null;
  const n = Number(m[1].replace(',', '.'));
  const u = m[2];
  if (/^(kg|kil|qui)/.test(u)) return { n: n * 1000, u: 'g' };
  if (/^(g|gr|gramas)$/.test(u)) return { n, u: 'g' };
  if (u === 'ml') return { n, u: 'ml' };
  return { n: n * 1000, u: 'ml' };
}
const fmtTam = ({ n, u }) => (n >= 1000 ? `${String(n / 1000).replace('.', ',')}${u === 'g' ? 'kg' : 'l'}` : `${n}${u}`);

// padaria do cardápio mistura pão, queijo, margarina e café: o nome decide; suco natural e sorvete têm fruta no nome
const categoria = (g, nome) => (/padaria/i.test(g) ? (/(bolos?|p[aã]o|p[aã]es|bolinhos?|brioche)/i.test(nome) ? 'Mercearia > Padaria' : null) : /suco/i.test(g) ? 'Bebidas > Sucos naturais' : /sorvete/i.test(g) ? 'Congelados > Sorvetes' : g);

/** Lê o JSON do cardápio e devolve as linhas no formato dos coletores (função pura, testada). */
export function lerMenu(json, { market, scope, site, collectedAt, adega = false }) {
  if (!Array.isArray(json?.products)) return null;
  const rows = new Map();
  const fora = { grupo: 0, nome: 0, semPreco: 0 };
  for (const p of json.products) {
    const grupo = limpa(p.group_name);
    const name = limpa(p.name);
    if (!name) continue;
    if (GRUPO_FORA.test(grupo) || (adega && GRUPO_FORA_ADEGA.test(grupo))) { fora.grupo++; continue; }
    if (NOME_FORA.test(name) || (adega && (NOME_FORA_ADEGA.test(name) || /\bfardo|cop[aã]o|\bdose/i.test(name)))) { fora.nome++; continue; }
    // Mais de um preço: sabores ao mesmo preço contam como um; granel ("100g" / "1kg") entra pelo preço do kg.
    // Fora isso (tamanhos ou marcas com preços diferentes, ou "a partir de" sem opções) não dá para saber o que custa o quê.
    const opcoes = p.prices ?? [];
    let price, granel = null, tamOpcao = null;
    if (opcoes.length > 1) {
      const valores = new Set(opcoes.map((o) => Number(o.price)));
      const kg = opcoes.find((o) => { const t = tamanho(o.name); return t?.u === 'g' && t.n === 1000; });
      // mesmo preço só junta se as opções não são tamanhos diferentes ("100g" e "1kg" a 5,99 é erro do cardápio)
      const tams = new Set(opcoes.map((o) => { const t = tamanho(o.name); return t ? fmtTam(t) : ''; }));
      if (valores.size === 1 && tams.size === 1) { price = [...valores][0]; tamOpcao = tamanho(opcoes[0].name); }
      // opção menor custando o mesmo ou mais que o 1 kg é erro do cardápio: fica fora
      else if (kg && !opcoes.some((o) => { const t = tamanho(o.name); return t?.u === 'g' && t.n < 1000 && Number(o.price) >= Number(kg.price); })) {
        price = Number(kg.price); granel = opcoes.map((o) => limpa(o.name)).filter(Boolean).join(', '); }
      else { fora.semPreco++; continue; }
    } else if (p.min_price_flag) { fora.semPreco++; continue; }
    else price = Number(opcoes[0]?.price ?? p.price_tag);
    if (!(price > 0)) { fora.semPreco++; continue; }
    const id = String(p.id);
    if (rows.has(id)) continue;
    const desc = limpa(p.description);
    // o nome manda; a descrição só quando o nome não diz ("Ameixa" + "Meio kilo")
    const tam = tamanho(name) ?? tamOpcao ?? tamanho(desc);
    // "Quiabo (250)" + "250 kg": erro de digitação do cardápio; hortifruti acima de 5 kg não é pacote
    const absurdo = GRUPO_PESO.test(grupo) && tam?.u === 'g' && tam.n > 5000;
    const peso = GRUPO_PESO.test(grupo) && tam?.u === 'g' && !absurdo && !/bandeja|pote|unidade|ma[cç]o/i.test(desc);
    let preco = price, unitPrice = null, condition = null, size = tam && !absurdo ? fmtTam(tam) : null, nome = name;
    if (granel) {
      unitPrice = 'preço por kg';
      condition = `preço do kg; vendido a granel (opções do cardápio: ${granel})`;
      size = null;
    } else if (peso) {
      // o peso sai do nome ("Tomate italiano (meio kg)" -> "Tomate italiano") para juntar com o tomate por kg dos mercados
      nome = name.replace(/\(?\s*(meio|1\/2|½)\s*(kg|kilo|quilo)s?\s*\)?/gi, ' ')
        .replace(/\(?\s*\d+(?:[.,]\d+)?\s*(kg|kilos?|quilos?|gramas|gr|g)\b\s*\)?/gi, ' ')
        .replace(/\s+/g, ' ').trim() || name;
      preco = Math.round((price * 1000 / tam.n) * 100) / 100;
      unitPrice = 'preço por kg';
      condition = `preço por kg; vendido em pacote de ${fmtTam(tam)}`; // o site põe a condição em minúsculas ("r$")
      size = null;
    } else if (!tam && desc.length <= 40 && /d[uú]zia|ma[cç]o|bandeja|unidade|pote|pacote|rolos?|cartela|ovos|lata|1\/4/i.test(desc)) {
      condition = desc; // "Meia dúzia", "Maço", "Bandeja", "Unidade" (descrição que é marca ou sabor não entra)
    }
    rows.set(id, {
      market,
      segment: 'bairro',
      externalId: id,
      name: nome,
      brand: null,
      ean: null,
      size,
      price: preco,
      listPrice: null,
      unitPrice,
      category: /higiene/i.test(grupo) ? 'higiene' : /limpeza/i.test(grupo) ? 'limpeza' : 'alimenticios',
      categoryRaw: categoria(grupo, name),
      imageUrl: p.images?.large ?? p.images?.medium ?? p.images?.small ?? null,
      productUrl: site,
      validFrom: null,
      validUntil: null,
      validityNote: 'o cardápio não informa até quando o preço vale',
      condition,
      storeScope: scope,
      collectedAt,
    });
  }
  return { rows: [...rows.values()], fora };
}

/** Baixa o cardápio da loja e grava data/extraido/<arquivo>.json. Sai com erro (o run-all mantém o anterior) se falhar. */
export async function coletarGoomer({ slug, market, scope, arquivo, adega = false }) {
  const tag = arquivo;
  const site = `https://${slug}.goomer.app/`;
  // a conexão com a Goomer às vezes não abre em 10 s (visto no PC em 06/12): até 3 tentativas, com 5 e 15 s de espera
  const pega = async (url, accept) => {
    let r;
    for (const espera of [0, 5000, 15000]) {
      if (espera) await new Promise((ok) => setTimeout(ok, espera));
      r = await fetch(url, { headers: { 'User-Agent': UA, Accept: accept }, signal: AbortSignal.timeout(45000) })
        .catch((e) => ({ ok: false, status: e.cause?.code ?? e.message }));
      if (r.ok || (r.status >= 400 && r.status < 500)) return r;
    }
    return r;
  };
  const pg = await pega(site, 'text/html');
  if (!pg.ok) { console.error(`${tag}: página HTTP ${pg.status}; mantendo arquivo anterior`); process.exit(1); }
  const html = await pg.text();
  const esc = slug.replace(/[-.]/g, '\\$&');
  const url = (html.match(new RegExp(`https://www\\.goomer\\.app/webmenu/${esc}/menu/\\d+`)) || [])[0];
  if (!url) { console.error(`${tag}: endereço do cardápio não achado (a página mudou?); mantendo arquivo anterior`); process.exit(1); }
  const r = await pega(url, 'application/json');
  if (!r.ok) { console.error(`${tag}: cardápio HTTP ${r.status}; mantendo arquivo anterior`); process.exit(1); }
  const lido = lerMenu(await r.json().catch(() => null), { market, scope, site, adega, collectedAt: new Date().toISOString() });
  if (!lido) { console.error(`${tag}: cardápio fora do formato esperado; mantendo arquivo anterior`); process.exit(1); }
  if (!lido.rows.length) { console.error(`${tag}: nenhum produto; mantendo arquivo anterior`); process.exit(1); }
  const dir = fileURLToPath(new URL('../data/extraido/', import.meta.url));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(`${dir}${arquivo}.json`, JSON.stringify(lido.rows, null, 2));
  const f = lido.fora;
  console.log(`${tag}: ${lido.rows.length} itens; fora: ${f.grupo} cestas prontas, ${f.nome} kits/cestas, ${f.semPreco} sem preço`);
}
