// Semar Supermercados (plataforma OSuper), loja 06 Mauá (storeId 1705).
// O site busca os produtos em sense.osuper.com.br/336/<loja>/v2/search, JSON aberto, 20 por página.
// A Cloudflare dessa API só atende navegador, então a busca roda de dentro da página do site (como o Nagumo).
// A busca para em 10.000 resultados: percorre departamento por departamento (todos têm menos que isso).
// Saída: server/data/extraido/semar.json
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../data/extraido/semar.json', import.meta.url));
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SITE = 'https://www.semarentrega.com.br';
const STORE = '1705';
const STORE_SLUG = 'loja-06-maua';
const API = `https://sense.osuper.com.br/336/${STORE}/v2/search`;
const PAGE = 20; // a API recusa mais que 20
// Desde 14/12/2026, pedir além do item ~1.020 devolve dezenas de milhares de itens de uma vez, sempre os mesmos.
// Departamento maior que isso é lido em fatias (nome A-Z, nome Z-A, subcategorias).
const JANELA = 1000;
const COBERTURA_MIN = 0.9; // Mercearia (3.515) dá 95,5% pelas fatias, os outros 99-100% (21/12/2026); menos que isso do total informado pela loja = coleta incompleta, não grava
const PAUSE_MS = 1100;
const MAX_REQ = 1500;
const MARKET = 'Semar';
const SCOPE = 'Loja Semar 06 Mauá (preços da loja no site semarentrega.com.br)';
const CATEGORY = [
  [/higiene|beleza|perfum|farm/i, 'higiene'],
  [/limpeza/i, 'limpeza'],
  [/mercearia|bebida|latic|frios|carne|a[cç]ougue|hortifr|padaria|congelad|matinal|doce|biscoit|peix|adega|cerveja|vinho/i, 'alimenticios'],
];
const categoryOf = (cat) => (CATEGORY.find(([re]) => re.test(cat || '')) || [null, 'outros'])[1];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const brl = (n) => 'R$ ' + n.toFixed(2).replace('.', ',');

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ locale: 'pt-BR', userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36' });
const page = await ctx.newPage();
await page.goto(`${SITE}/${STORE_SLUG}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(3000);

let requests = 0;
async function search(params) {
  if (++requests > MAX_REQ) throw new Error(`teto de ${MAX_REQ} requisições`);
  await sleep(PAUSE_MS);
  for (let t = 1; t <= 3; t++) {
    const r = await page.evaluate(async (u) => {
      const res = await fetch(u);
      const text = await res.text();
      return { status: res.status, text };
    }, `${API}?brands=&tags=&size=${PAGE}&${params}`).catch((e) => ({ status: 0, text: e.message }));
    if (r.status === 200) return JSON.parse(r.text);
    if (r.status === 403 || r.status === 429) throw new Error(`bloqueio ${r.status}`);
    await sleep(3000 * t);
  }
  throw new Error('falhou 3 vezes: ' + params);
}

// Menor preço sem cartão da loja: promoção da loja, clube por CPF (persona) e pix contam.
function priceOf(h) {
  const p = h.pricing || {};
  const regular = Number(p.price);
  let price = p.promotion && p.promotionalPrice > 0 ? Number(p.promotionalPrice) : regular;
  let condition = null;
  const now = Date.now();
  const live = (x) => x && x.active !== false && (!x.startDate || Date.parse(x.startDate) <= now) && (!x.endDate || Date.parse(x.endDate) >= now);
  for (const pp of [].concat(h.personaPromotions || [])) {
    if (!live(pp) || !(pp.promotionPrice > 0)) continue;
    const min = Number(pp.minQuantity) || 1;
    if (pp.promotionPrice < price) {
      price = Number(pp.promotionPrice);
      condition = min > 1 ? `no clube Semar (CPF), levando ${min}` : 'no clube Semar (CPF)';
    }
  }
  for (const pp of [].concat(h.paymentPromotions || [])) {
    const v = Number(pp.promotionPrice ?? pp.price);
    if (live(pp) && v > 0 && v < price) { price = v; condition = `no ${String(pp.paymentMethod || pp.name || 'pix').toLowerCase()}`; }
  }
  for (const pp of [].concat(h.promotions || [])) {
    const v = Number(pp.promotionPrice);
    const min = Number(pp.minQuantity) || 1;
    if (live(pp) && v > 0 && v < price) { price = v; condition = min > 1 ? `cada levando ${min} ou mais` : null; }
  }
  // Promoção de quantidade (MORE_FOR_LESS, "Leve 3 Pague 2": buy=3, gift=1): o preço continua o unitário normal;
  // a regra só vai na condição, como no Extra ("leve X pague Y"). Sem divisão de preço.
  for (const pp of [].concat(h.promotions || [])) {
    const buy = Number(pp.buy), gift = Number(pp.gift);
    if (live(pp) && pp.promotionType === 'MORE_FOR_LESS' && pp.discountType === 'FREE' && buy > 1 && gift >= 1 && gift < buy) {
      const regra = `leve ${buy} pague ${buy - gift}`;
      condition = condition ? `${condition}; ${regra}` : regra;
    }
  }
  const listPrice = regular > price ? regular : null;
  const ends = [].concat(h.personaPromotions || [], h.promotions || []).filter(live).map((x) => x.endDate).filter(Boolean).sort()[0] || null;
  return { price: Math.round(price * 100) / 100, listPrice, condition, validUntil: listPrice ? ends : null };
}

const collectedAt = new Date().toISOString();
const CAMPANHA = /^(campanhas|ofertas)/i;
const rows = new Map();
const first = await search('sortField=_score&sortOrder=desc&categories=&from=0&search=');
const depts = (first.extraData?.categories || []).map((c) => c.key).filter((k) => !k.includes(' > ') && !/Campanhas/i.test(k));
console.log('departamentos:', depts.map((d) => d.split(':')[1]).join(', '));
// A API decodifica o parâmetro duas vezes: o "%" do nome ("VINHOS ... ATÉ 30% DE DESCONTO", 10/12/2026) vai como %2525.
const catParam = (dept) => encodeURIComponent(dept).replace(/%25/g, '%2525');
const facetas = (first.extraData?.categories || []).map((c) => c.key);
const NOME_AZ = 'sortField=name.keyword&sortOrder=asc', NOME_ZA = 'sortField=name.keyword&sortOrder=desc';
const PRECO_CRESC = 'sortField=pricing.price&sortOrder=asc', PRECO_DECR = 'sortField=pricing.price&sortOrder=desc';
const falhas = [];
for (const dept of depts) {
  let total = 0;
  const vistos = new Set(); // tudo o que a loja listou no departamento, com ou sem estoque
  const subs = new Set();
  // Lê uma fatia (departamento ou subcategoria, numa ordem) até o limite da janela.
  const lerFatia = async (chave, ordem) => {
    let fim = 0;
    for (let from = 0; from < JANELA; from += PAGE) {
      const j = await search(`${ordem}&categories=${catParam(chave)}&from=${from}&search=`);
      if ((j.hits || []).length > PAGE) throw new Error(`resposta com ${j.hits.length} itens numa página de ${PAGE}`);
      if (from === 0) fim = j.total ?? 0;
      for (const h of j.hits || []) {
        vistos.add(String(h.id));
        for (const c of h.categories || []) if (c.startsWith(`${dept} > `) && c.split(' > ').length === 2) subs.add(c);
        // PRODUCT (por unidade) e VARIABLE (peso variável, vendido por kg: carnes, hortifrúti)
        if (h.type && h.type !== 'PRODUCT' && h.type !== 'VARIABLE') continue;
        const pr = priceOf(h);
        // Item por kg: o preço da API é o do kg. Mesmo formato do Extra/Coop/folhetos: unitPrice e condição "preço por kg"
        // (o site mostra a condição; o peso do nome, como "500g (Peso Aproximado)", é só a porção, não o tamanho).
        const porKg = h.type === 'VARIABLE' || String(h.saleUnit).toUpperCase() === 'KG';
        if (porKg) pr.condition = pr.condition ? `${pr.condition}; preço por kg` : 'preço por kg';
        if (!h.name || !(pr.price > 0) || h.quantity?.inStock === 0) continue;
        // a categoria mais detalhada do produto; as de campanha ("Campanhas > Folheto Semanal - 22 a 28/09", "Ofertas
        // Semanal (03 a 09/11)") têm o nome mais longo e misturam de tudo, então não contam
        const cat = (h.categories || []).filter((c) => c.startsWith(`store${STORE}:`)).map((c) => c.split(':')[1])
          .filter((c) => !CAMPANHA.test(c)).sort((a, b) => b.length - a.length)[0] || dept.split(':')[1];
        // produto já lido num departamento de verdade não troca pela seção de campanha
        if (CAMPANHA.test(cat) && rows.has(String(h.id))) continue;
        rows.set(String(h.id), {
          market: MARKET,
          externalId: String(h.id),
          name: h.name.replace(/\s+/g, ' ').trim(),
          brand: null, // o campo de marca da API vem sempre "Semar"
          ean: null,
          size: null,
          price: pr.price,
          listPrice: pr.listPrice,
          unitPrice: porKg ? 'preço por kg' : h.saleUnit && h.saleUnit !== 'UN' ? `preço por ${h.saleUnit.toLowerCase()}` : null,
          category: categoryOf(cat),
          categoryRaw: cat,
          imageUrl: h.image || null,
          productUrl: `${SITE}/${STORE_SLUG}/produto/${h.slug}`,
          validFrom: null,
          validUntil: pr.validUntil,
          validityNote: pr.validUntil ? 'oferta com data de fim informada pelo site' : 'preço vigente no momento da coleta',
          condition: pr.condition,
          storeScope: SCOPE,
          collectedAt,
        });
      }
      if (!j.hasNext || !(j.hits || []).length || from + PAGE >= fim) break;
    }
    return fim;
  };
  try {
    total = await lerFatia(dept, NOME_AZ);
    if (total > JANELA) await lerFatia(dept, NOME_ZA);
    if (total > 2 * JANELA) {
      for (const c of facetas) if (c.startsWith(`${dept} > `) && c.split(' > ').length === 2) subs.add(c);
      for (const sub of subs) { // o conjunto cresce enquanto as fatias revelam subcategorias novas
        if (vistos.size >= total) break;
        if (await lerFatia(sub, NOME_AZ) > JANELA) await lerFatia(sub, NOME_ZA);
      }
      for (const ordem of [PRECO_CRESC, PRECO_DECR]) if (vistos.size < total) await lerFatia(dept, ordem);
    }
    if (vistos.size < total * COBERTURA_MIN) throw new Error(`cobertura: ${vistos.size} de ${total}`);
  } catch (e) {
    // bloqueio e teto de requisições param tudo; departamento que a API recusa é pulado (os produtos dele
    // costumam estar também nos departamentos de verdade) e só derruba a coleta se forem vários
    if (/bloqueio|teto|cobertura/.test(e.message)) throw e;
    falhas.push(dept.split(':')[1]);
    console.error(`semar: departamento "${dept.split(':')[1]}" pulado (${e.message})`);
    if (falhas.length > 2) throw new Error(`${falhas.length} departamentos falharam: ${falhas.join(', ')}`);
    continue;
  }
  console.log(`${dept.split(':')[1]}: ${vistos.size} lidos (site informa ${total}); únicos ${rows.size}; requisições ${requests}`);
}
await browser.close();
const out = [...rows.values()];
if (out.length < 500) { console.error(`semar: só ${out.length} produtos; não grava`); process.exit(1); }
fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
console.log(`semar: ${out.length} produtos, ${out.filter((o) => o.listPrice).length} em oferta, ${requests} requisições`);
