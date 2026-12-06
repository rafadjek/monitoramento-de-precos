// Agrupa ofertas do mesmo produto em mercados diferentes.
// Regra conservadora: mesmo tamanho (em unidade base) E mesmo conjunto de palavras significativas.
// Diferença de uma palavra só vale se for palavra "neutra" (embalagem, marketing). Na dúvida, não junta.
import { normalizeEan } from './ean.mjs';
import { pareQuaseIgualV2 } from './nomes-v2.mjs';
import { conflitoDeRegra } from './variacao.mjs';
import { GRANEL_NEUTRO } from './granel.mjs';

// "sem" fica de fora: muda o produto (sem gás, sem lactose, sem açúcar).
const STOP = new Set(['de', 'da', 'do', 'das', 'dos', 'com', 'e', 'em', 'para', 'a', 'o', 'c', 'por', 'ao', 'aos', 'na', 'no', 'nas', 'nos']);
const NEUTRAL = new Set([
  'pacote', 'pct', 'pcte', 'embalagem', 'emb', 'unidade', 'unid', 'un', 'tradicional', 'original', 'classico',
  'novo', 'nova', 'oferta',
  // embalagem, como os encartes escrevem ("POTE 400G", "GALÃO 5L", "TP 1L"); não muda o produto.
  // Lata, pet, vidro, garrafa e sachê ficam de fora: distinguem produtos (óleo lata x pet, refil x frasco).
  'pote', 'galao', 'frasco', 'tp', 'bisnaga', 'bandeja', 'caixa', 'cx', 'zip', 'iqf',
]);

// Palavras que só descrevem o que o produto já é (tipo de produto, fabricante, embalagem equivalente).
// Nomes da mesma marca e do mesmo tamanho que diferem SÓ por elas são o mesmo produto, mesmo com EAN diferente
// ("Café Melitta Tradicional 500g" x "Café Torrado e Moído Melitta Tradicional Vácuo 500g").
// Lista fechada de propósito: qualquer outra palavra a mais (sem, zero, light, integral, um sabor) separa.
export const SOFT = new Set([
  'torrado', 'moido', 'vacuo', 'almofada', 'soluvel', 'vidro',
  'nestle', 'elma', 'chip', 'chips', 'danone',
  'cerveja', 'lager', 'pilsen', 'long', 'neck', 'refrigerante', 'garrafa', 'pet',
  'biscoito', 'bolacha', 'salgadinho', 'achocolatado', 'po',
  'tipo', '1', 'economico', 'economica',
]);

export const strip = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const UNIT = { kg: ['g', 1000], g: ['g', 1], mg: ['g', 0.001], l: ['ml', 1000], lt: ['ml', 1000], ml: ['ml', 1], un: ['un', 1], und: ['un', 1], unid: ['un', 1], m: ['m', 1], cm: ['m', 0.01] };
const SIZE_RE = /(?:(\d+)\s*x\s*)?(\d+(?:[.,]\d+)?)\s*(kg|g|mg|ml|lt|l|un|und|unid|m|cm)\b/g;

// "4x90g", "1,5L", "5 kg" -> { key: 'g:360', raw }
export function parseSize(...texts) {
  for (const t of texts) {
    const s = strip(t);
    let best = null;
    for (const m of s.matchAll(SIZE_RE)) {
      const [, mult, num, u] = m;
      const [base, f] = UNIT[u];
      const value = parseFloat(num.replace(',', '.')) * f * (mult ? parseInt(mult) : 1);
      if (value > 0) best = { key: `${base}:${Math.round(value * 1000) / 1000}`, span: m[0] };
    }
    if (best) return best;
  }
  return null;
}

const singular = (w) => (w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);

export function tokens(name) {
  let s = strip(name).replace(SIZE_RE, ' ').replace(/[^a-z0-9\s]/g, ' ');
  return s.split(/\s+/).filter((w) => w && !STOP.has(w)).map(singular);
}

// Quantas unidades vêm na embalagem, lido do nome. Sem número no nome, 1 (nunca chuta).
// "36x56g", "2x32,9ml", "3 pack de 100,8g": sempre caixa/kit.
// "c/12", "com 2 unidades", "fardo 12", "2un": só é caixa quando o produto também tem peso ou volume
// ("Cerveja 350ml c/12", "Bolinho 70g com 2 unidades"). Sem peso/volume a contagem É o produto
// ("Fralda com 58 unidades", "Escova c/2") e fica 1, para comparar igual com "58 un" de outro mercado.
const MEASURE = /\d\s*(?:kg|g|mg|ml|lt|l)\b/;
const PACK_ALWAYS = [
  /\b(\d{1,3})\s*x\s*\d+(?:[.,]\d+)?\s*(?:kg|g|mg|ml|lt|l)\b/,
  /\b(\d{1,3})\s*pack\b/,
];
const PACK_WITH_MEASURE = [
  /(?:\bc\/|\b(?:com|cx|caixa|fardo|pack|kit|display|bandeja)\b)\s*(?:com\s*)?(\d{1,3})\b(?!\s*(?:%|kg|g|mg|ml|lt|l|cm|m)\b|\s*%)/,
  /\b(\d{1,3})\s*(?:un|unid|unidade|unidades|und)\b/,
  /^(\d{1,2})\s+(?=[a-z])/, // "2 Inseticida Elétrico ... 35ml"
];
export function parsePack(name, size = '') {
  const s = strip(name);
  const ok = (m) => { if (!m) return 0; const n = parseInt(m[1]); return n > 1 && n <= 100 ? n : 0; };
  for (const re of PACK_ALWAYS) { const n = ok(s.match(re)); if (n) return n; }
  // "sacola ... 50% na segunda (unidade)": o Spani vende assim o pacote com 2
  if (/\bsacola\b/.test(s) && /\b(?:na|a) segunda\b/.test(s)) return 2;
  // kit de iguais: "1,2L + 1,2L"
  const kit = [...s.matchAll(/(\d+(?:[.,]\d+)?)\s*(kg|g|ml|lt|l)\b/g)].map((m) => m[1].replace(',', '.') + m[2]);
  if (kit.length >= 2 && s.includes('+') && new Set(kit).size === 1) return kit.length;
  if (!MEASURE.test(s) && !MEASURE.test(strip(size))) return 1;
  for (const re of PACK_WITH_MEASURE) { const n = ok(s.match(re)); if (n) return n; }
  return 1;
}

export function signature(o) {
  // Item vendido por kg (Semar, Coop, Extra, encartes): o preço é do kg e o "500g" do nome é só o peso
  // aproximado da peça. Não pode juntar com o pacote de 500g de outro mercado; junta com outros itens por kg.
  const perKg = /preço por kg/i.test(o.condition ?? '') || /preço por kg/i.test(o.unitPrice ?? '');
  const size = perKg ? { key: 'porkg' } : parseSize(o.size, o.name);
  const toks = tokens(o.name);
  // por kg: "Cenoura Quilo", "Cenoura Granel (Aprox. 2 a 3 Unid)" e "Cenoura" são a mesma cenoura (granel.mjs)
  const core = new Set(toks.filter((w) => !NEUTRAL.has(w) && !(perKg && (GRANEL_NEUTRO.has(w) || /^\d+$/.test(w)))));
  return { size: size?.key ?? null, core, key: size ? `${size.key}|${[...core].sort().join(' ')}` : null };
}

// Marca de cada oferta (primeira palavra, sem acento). Quem não informa a marca (Semar, Spani, encartes)
// ganha a marca deduzida do nome: uma palavra do nome que, nos mercados que informam marca, é a marca
// em >= 60% dos nomes onde aparece (e em >= 3 ofertas). Mais de uma marca no nome (combo, kit) = sem marca.
// Marca de mais de uma palavra ("Do Valle", "Sabor Máximo", "Da Colônia"): a chave é a primeira palavra, ou as
// duas primeiras quando a primeira é artigo/preposição ("do", "da"); no nome ela é achada pelas palavras coladas
// ("do valle", "dovalle" e "DoValle" dão a mesma coisa), com a mesma regra dos 60%.
const palavrasCruas = (name) => strip(name).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
const PREPOSICAO = new Set(['do', 'da', 'de', 'dos', 'das', 'o', 'a']);
const chaveDaMarca = (brand) => {
  const w = palavrasCruas(brand);
  if (!w.length) return null;
  return PREPOSICAO.has(w[0]) && w.length > 1 ? w[0] + w[1] : w[0];
};
export function brandKeys(offers, diag = null) {
  const first = (o) => chaveDaMarca(o.brand);
  const toks = offers.map((o) => new Set(tokens(o.name)));
  // marcas de mais de uma palavra: texto colado -> chave
  const multi = new Map();
  for (const o of offers) { const w = palavrasCruas(o.brand ?? ''); if (w.length > 1) multi.set(w.join(''), chaveDaMarca(o.brand)); }
  const multiNome = offers.map((o) => {
    const w = palavrasCruas(o.name), achadas = new Set();
    for (let n = 1; n <= 3; n++) for (let i = 0; i + n <= w.length; i++) { const k = w.slice(i, i + n).join(''); if (multi.has(k)) achadas.add(k); }
    return achadas;
  });
  // asBrand: forma da marca como aparece no nome (singular, igual ao que tokens() faz) -> { key, n }
  const asBrand = new Map(), inName = new Map();
  const asBrandMulti = new Map(), inNameMulti = new Map();
  offers.forEach((o, i) => {
    const b = first(o);
    if (!b) return;
    const cheia = palavrasCruas(o.brand).join('');
    if (multi.has(cheia) && multiNome[i].has(cheia)) asBrandMulti.set(cheia, (asBrandMulti.get(cheia) ?? 0) + 1);
    for (const k of multiNome[i]) inNameMulti.set(k, (inNameMulti.get(k) ?? 0) + 1);
    const forma = singular(b);
    if (toks[i].has(forma)) { const e = asBrand.get(forma) ?? { key: b, n: 0 }; e.n++; asBrand.set(forma, e); }
    for (const w of toks[i]) inName.set(w, (inName.get(w) ?? 0) + 1);
  });
  const MIN_MARCA = Number(process.env.MIN_MARCA || 2); // ofertas que informam a marca para ela entrar no dicionário
  const dict = new Map([...asBrand].filter(([f, e]) => e.n >= MIN_MARCA && f.length >= 3 && !/^\d+$/.test(f) && e.n / inName.get(f) >= 0.6));
  const dictMulti = new Map([...asBrandMulti].filter(([k, n]) => n >= MIN_MARCA && k.length >= 5 && n / inNameMulti.get(k) >= 0.6).map(([k, n]) => [k, { key: multi.get(k), n }]));
  if (diag) { diag.dict = dict; diag.dictMulti = dictMulti; }
  return offers.map((o, i) => {
    const b = first(o);
    if (b) return b;
    const multis = [...multiNome[i]].filter((k) => dictMulti.has(k));
    // a palavra solta que faz parte de uma marca de várias palavras já achada ("casa", "mae" em "Casa de Mãe") não conta à parte
    const soltas = [...toks[i]].filter((w) => dict.has(w) && !multis.some((k) => k.includes(w)));
    const achadas = new Map();
    for (const w of soltas) { const e = dict.get(w); achadas.set(e.key, Math.max(achadas.get(e.key) ?? 0, e.n)); }
    for (const k of multis) { const e = dictMulti.get(k); achadas.set(e.key, Math.max(achadas.get(e.key) ?? 0, e.n)); }
    if (achadas.size === 1) return [...achadas.keys()][0];
    if (achadas.size === 0) return null;
    // duas marcas no nome: marca e submarca ("Nissin Cup Noodles", "Bauducco Fini") ou combo. A bem mais conhecida
    // (3 vezes mais ofertas que informam) vence; parecidas = combo, sem marca.
    const ord = [...achadas].sort((x, y) => y[1] - x[1]);
    return ord[0][1] >= 3 * ord[1][1] ? ord[0][0] : null;
  });
}

// Nomes quase iguais (mesma marca e mesmo tamanho; quem chama confere isso).
// v2 (padrão, Fase 17.4): nomes-v2.mjs + trava de variação do juiz. GROUP_V2=0 volta à regra antiga:
// as palavras que sobram de um lado ou do outro são todas da lista SOFT e o preço é parecido (até 30%).
export function pareQuaseIgual(ca, cb, pa, pb, nomeA = '', nomeB = '') {
  if (process.env.GROUP_V2 !== '0') {
    if (nomeA && nomeB && conflitoDeRegra(nomeA, nomeB)) return false;
    return pareQuaseIgualV2(ca, cb, SOFT, pa, pb);
  }
  const diff = [...ca].filter((t) => !cb.has(t)).concat([...cb].filter((t) => !ca.has(t)));
  if (!diff.length || !diff.every((t) => SOFT.has(t))) return false;
  if (pa > 0 && pb > 0 && Math.max(pa, pb) / Math.min(pa, pb) > 1.3) return false;
  return true;
}

// Decisão só pelo nome, para um par de ofertas (sem EAN, sem vereditos): a mesma que o agrupamento toma.
// ba e bb são as marcas (brandKeys). Usada pela ferramenta de medição (tools/gabarito.mjs).
export function mesmoPorNome(oa, ob, ba, bb) {
  const sa = signature(oa), sb = signature(ob);
  if (sa.key && sa.key === sb.key) return true;
  if (!sa.size || sa.size !== sb.size || !ba || ba !== bb) return false;
  return pareQuaseIgual(sa.core, sb.core, oa.price, ob.price, oa.name, ob.name);
}

// Chave estável de um par de ofertas (mercado + nome normalizado), igual nos dois sentidos.
// Usada pelos vereditos (rótulos do Rafael e juiz com IA).
export const offerKey = (o) => `${o.market}|${strip(o.name).replace(/\s+/g, ' ').trim()}`;
export const pairKey = (o1, o2) => [offerKey(o1), offerKey(o2)].sort().join(' <> ');

// 1) Mesmo código de barras (EAN) = mesmo produto, salvo veredito contrário.
// 2) A regra de nomes só junta quando nenhum EAN contradiz: se os dois lados têm EAN válido e diferente,
//    são produtos diferentes (ex.: água com gás x sem gás, pacote com 4 x unidade).
// decide(i, j): veredito para o par (true = mesmo produto, false = diferente, undefined = sem veredito).
// Vem dos rótulos do Rafael e do juiz com IA (server/judge.mjs) e vale mais que as regras de nome e de EAN.
export function groupOffers(offers, decide = () => undefined) {
  const n = offers.length;
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  const eans = offers.map((o) => normalizeEan(o.ean));
  const groupEans = new Map(); // raiz -> Set de EANs do grupo
  const eansOf = (r) => groupEans.get(r) ?? new Set();
  const union = (a, b, guard) => {
    const ra = find(a), rb = find(b);
    if (ra === rb) return;
    const ea = eansOf(ra), eb = eansOf(rb);
    if (guard && ea.size && eb.size && ![...ea].some((e) => eb.has(e))) return;
    parent[rb] = ra;
    groupEans.set(ra, new Set([...ea, ...eb]));
    groupEans.delete(rb);
  };
  eans.forEach((e, i) => { if (e) groupEans.set(i, new Set([e])); });

  const sigs = offers.map(signature);
  // Remédio e saúde de farmácia só juntam pelo EAN: nome parecido não basta (genérico x referência,
  // dosagens e quantidades de comprimidos diferentes).
  const eanOnly = (i) => offers[i].category === 'farmacia' || !!offers[i].rx;
  // EAN cadastrado errado num mercado: tamanho E preço muito diferentes (ex.: 100g por R$ 3,99 x 200g por R$ 8,49).
  // Tamanho diferente com preço parecido é o mesmo produto (peso drenado, 12x5g = 60g) e junta.
  const sizeOf = (i) => { const k = sigs[i].size; if (!k) return null; const [u, v] = k.split(':'); return { u, v: +v }; };
  const ratio = (a, b) => Math.max(a, b) / Math.min(a, b);
  const eanConflict = (a, b) => {
    const sa = sizeOf(a), sb = sizeOf(b);
    if (!sa || !sb || sa.u !== sb.u || !(sa.v > 0 && sb.v > 0)) return false;
    const pa = offers[a].price, pb = offers[b].price;
    return ratio(sa.v, sb.v) > 1.6 && pa > 0 && pb > 0 && ratio(pa, pb) > 1.6;
  };
  const byEan = new Map();
  eans.forEach((e, i) => {
    if (!e) return;
    const first = byEan.get(e);
    if (first === undefined) byEan.set(e, i);
    else if (!eanConflict(first, i) && decide(first, i) !== false) union(first, i, false);
  });

  // Por kg (hortifrúti, carne) o nome é curto ("Batata Lavada") e o mesmo nome pode vir com o preço de outra coisa
  // (folheto que dá o saco de 10 kg como "por kg": R$ 47,90 x R$ 6,98). Preço mais de 3 vezes o de quem já está
  // na chave não junta com ele; tenta o próximo, senão abre outra referência.
  const bySig = new Map();
  sigs.forEach((s, i) => {
    if (!s.key || eanOnly(i)) return;
    const reps = bySig.get(s.key);
    if (!reps) { bySig.set(s.key, [i]); return; }
    const pi = offers[i].price;
    const ok = (r) => s.size !== 'porkg' || !(pi > 0 && offers[r].price > 0 && ratio(pi, offers[r].price) > 3);
    const r = reps.find(ok);
    if (r === undefined) { reps.push(i); return; }
    if (decide(r, i) !== false) union(r, i, true);
  });

  // Nomes quase iguais: mesma marca, mesmo tamanho, preço parecido, e as palavras que sobram de um lado
  // ou do outro são todas da lista SOFT. Junta por cima do EAN (são cadastros diferentes do mesmo produto).
  const brands = brandKeys(offers);
  const near = new Map();
  sigs.forEach((sg, i) => {
    const b = brands[i];
    // por kg (hortifrúti, carne) só junta pelo nome exato: a "marca" ali é a loja ("Atacadão S/A") e uma palavra
    // a mais é outro produto ("Batata Doce" x "Batata")
    if (!sg.size || sg.size === 'porkg' || !b || eanOnly(i)) return;
    const k = sg.size + '|' + b;
    (near.get(k) ?? near.set(k, []).get(k)).push(i);
  });
  for (const idx of near.values()) {
    if (idx.length < 2 || idx.length > 200) continue;
    for (let x = 0; x < idx.length; x++) for (let y = x + 1; y < idx.length; y++) {
      const a = idx[x], b = idx[y];
      if (find(a) === find(b)) continue;
      const pa = offers[a].price, pb = offers[b].price;
      const verdict = decide(a, b);
      if (verdict === false) continue;
      // veredito "mesmo produto": junta mesmo com palavras diferentes (preço até 50% de diferença, por segurança)
      if (verdict === true) { if (!(pa > 0 && pb > 0 && ratio(pa, pb) > 1.5)) union(a, b, false); continue; }
      if (!pareQuaseIgual(sigs[a].core, sigs[b].core, pa, pb, offers[a].name, offers[b].name)) continue;
      union(a, b, false);
    }
  }

  const members = new Map();
  for (let i = 0; i < n; i++) { const r = find(i); if (!members.has(r)) members.set(r, []); members.get(r).push(i); }
  const groups = [];
  for (const [r, idx] of members) {
    if (new Set(idx.map((i) => offers[i].market)).size < 2) continue;
    const ge = [...eansOf(r)].sort();
    // chave estável: menor EAN do grupo; sem EAN, a assinatura do nome
    const key = ge.length ? `ean:${ge[0]}` : sigs[idx.find((i) => sigs[i].key)]?.key;
    groups.push({ key, idx });
  }
  return groups;
}
