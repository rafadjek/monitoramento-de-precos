// Farmácias Nissei (farmaciasnissei.com.br): loja de Lins na R. Floriano Peixoto, 733 (filial "SP - Lins 24hrs").
// O site não tem escolha de região sem login: o preço é um só (o da loja online, "filial_499_publico"), com retirada
// nas lojas. Achado na varredura de Lins (08/12/2026); coletor desde 09/12/2026.
// Como lê: as páginas /categorias/<caminho>?pagina=N (liberadas no robots.txt) trazem os produtos (id, nome, foto,
// endereço) sem preço; o preço vem de POST /pegar/preco com os ids (o mesmo que a página faz, 60 por vez).
// Cada categoria para em 1.000 produtos, então a coleta desce até as subcategorias que não têm filhas.
// Receita (rx): pela árvore do próprio site (Medicamentos, menos "isentos de prescrição" e "vitaminas e minerais")
// ou pelo que o preço já marca (controlado, receita retida). Club Nissei (cadastro com CPF) vira o preço principal.
// Uso: node collectors/nissei.mjs (a partir de server/); NISSEI_LIMIT=N para amostra (grava no temporário).
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const BASE = 'https://www.farmaciasnissei.com.br';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const DEPARTAMENTOS = ['mercearia', 'higiene-pessoal', 'beleza', 'dermocosmeticos', 'infantil', 'saude', 'medicamentos'];
const TETO = 1000; // a categoria não mostra mais que isto
const LOTE = 60;
const LIMIT = Number(process.env.NISSEI_LIMIT) || 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const limpa = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const entidades = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

/** Produtos de uma página de categoria: [{ id, name, url, image }] (função pura, testada). */
export function lerVitrine(html) {
  const out = new Map();
  const partes = html.split('data-produto_id="');
  for (let i = 1; i < partes.length; i++) {
    const id = partes[i].match(/^(\d+)"/)?.[1];
    if (!id || out.has(id)) continue;
    const bloco = partes[i].slice(0, 4000);
    const nome = bloco.match(/data-target="nome_produto"[^>]*>([^<]+)</)?.[1];
    const href = bloco.match(/<a href="(\/[^"#?]+)"/)?.[1];
    if (!nome || !href) continue;
    const img = bloco.match(/class="imagem-produto" src="([^"]+)"/)?.[1] ?? null;
    out.set(id, { id, name: limpa(entidades(nome)), url: `${BASE}${href}`, image: img && !/placeholder/.test(img) ? img : null });
  }
  return [...out.values()];
}

/** Subcategorias diretas de um caminho, tiradas dos links da página (função pura, testada). */
export function filhas(html, caminho) {
  const re = new RegExp(`href="/categorias/(${caminho.replace(/[-/]/g, '\\$&')}/[a-z0-9-]+)"`, 'g');
  return [...new Set([...html.matchAll(re)].map((m) => m[1]))];
}

const RX_FORA = /^medicamentos\/(isentos-de-prescricao|vitaminas-e-minerais)/;
// receita mesmo quando o site põe em "isentos de prescrição" (Prednisona 20 mg, 09/12/2026)
const RX_SEMPRE = /\b(prednis|dexametas|betametas|amoxicil|azitromic|cefalex|ciproflox)/i;
/** Linha no formato dos coletores a partir do produto e do preço (função pura, testada). */
export function linha(prod, preco, { caminhos, collectedAt }) {
  const pub = preco?.publico;
  if (!pub || pub.is_disponivel === false || Number(pub.qtd_estoque) <= 0) return null;
  let price = Number(pub.valor_fim);
  if (!(price > 0)) return null;
  let listPrice = Number(pub.valor_ini) > price ? Number(pub.valor_ini) : null;
  let condition = null;
  const clube = Number(preco.clube?.valor_fim);
  if (clube > 0 && clube < price && preco.clube?.is_disponivel !== false) {
    listPrice = price; price = clube; condition = 'no Club Nissei (cadastro com CPF)';
  }
  const cats = [...caminhos];
  const remedio = cats.some((c) => c.startsWith('medicamentos/')) && !cats.some((c) => RX_FORA.test(c));
  const rx = remedio || !!pub.is_controlado || !!pub.is_retencao_receita || (cats.some((c) => c.startsWith('medicamentos/')) && RX_SEMPRE.test(prod.name));
  const caminho = cats.sort((a, b) => b.split('/').length - a.split('/').length)[0] ?? '';
  const categoryRaw = caminho.split('/').map((p) => p.replace(/-/g, ' ')).join(' > ') || null;
  const higiene = /higiene|beleza|dermocosm|infantil|fralda|banho|desodorante|bucal|protecao solar|cabelo|pele/.test(categoryRaw ?? '');
  const sizeM = [...prod.name.matchAll(/(\d+(?:[.,]\d+)?)\s?(kg|g|mg|ml|l|un)\b/gi)].pop();
  return {
    market: 'Nissei',
    segment: 'farmacia',
    externalId: prod.id,
    name: prod.name,
    brand: null,
    ean: null,
    size: sizeM ? `${sizeM[1].replace(',', '.')}${sizeM[2].toLowerCase()}` : null,
    price,
    listPrice,
    category: higiene ? 'higiene' : 'outros',
    categoryRaw,
    ...(rx ? { rx: true } : {}),
    ...(/\bgen[eé]rico\b/i.test(prod.name) ? { generic: true } : {}),
    ...(condition ? { condition } : {}),
    stores: ['Lins'],
    imageUrl: prod.image,
    productUrl: prod.url,
    validFrom: null,
    validUntil: null,
    validityNote: 'o site não informa até quando o preço vale',
    storeScope: 'Nissei: preço da loja online, com retirada na loja de Lins (R. Floriano Peixoto, 733)',
    collectedAt,
  };
}

let requests = 0;
const cookies = new Map();
let token = null;
async function http(url, init = {}) {
  for (let t = 0; t < 5; t++) {
    requests++;
    await sleep(1000);
    const r = await fetch(url, {
      ...init,
      headers: { 'user-agent': UA, cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join('; '), ...(init.headers || {}) },
      signal: AbortSignal.timeout(60000),
    }).catch((e) => ({ ok: false, status: e.message }));
    if (r.ok) {
      for (const c of r.headers.getSetCookie?.() ?? []) { const [kv] = c.split(';'); const i = kv.indexOf('='); cookies.set(kv.slice(0, i), kv.slice(i + 1)); }
      return r;
    }
    if (r.status === 404) return null;
    if (t === 4) throw new Error(`${url}: ${r.status}`);
    await sleep(3000 * 2 ** t);
  }
}

const produtos = new Map(); // id -> produto
const caminhosDe = new Map(); // id -> Set de caminhos de categoria
const noTeto = [];
async function percorrer(caminho) {
  if (LIMIT && produtos.size >= LIMIT) return;
  const primeira = await http(`${BASE}/categorias/${caminho}`);
  if (!primeira) return;
  const html = await primeira.text();
  token = html.match(/csrfmiddlewaretoken': '([^']+)/)?.[1] ?? token;
  const subs = filhas(html, caminho);
  if (subs.length) { for (const s of subs) await percorrer(s); return; }
  let vistos = 0;
  for (let p = 0, pagina = html; ; p++) {
    // a página sem parâmetro é a 1 (?pagina=1 repete a mesma); as seguintes são ?pagina=2, 3...
    if (p > 0) { const r = await http(`${BASE}/categorias/${caminho}?pagina=${p + 1}`); if (!r) break; pagina = await r.text(); }
    const novos = lerVitrine(pagina).filter((x) => !(caminhosDe.get(x.id)?.has(caminho)));
    if (!novos.length) break;
    for (const x of novos) {
      produtos.set(x.id, produtos.get(x.id) ?? x);
      (caminhosDe.get(x.id) ?? caminhosDe.set(x.id, new Set()).get(x.id)).add(caminho);
    }
    vistos += novos.length;
    if (LIMIT && produtos.size >= LIMIT) break;
    if (p > 60) break;
  }
  if (vistos >= TETO) noTeto.push(caminho);
}

async function precos(ids) {
  const body = new URLSearchParams({ csrfmiddlewaretoken: token });
  for (const id of ids) body.append('produtos_ids[]', id);
  const r = await http(`${BASE}/pegar/preco`, {
    method: 'POST', body,
    headers: { 'x-requested-with': 'XMLHttpRequest', referer: `${BASE}/categorias/mercearia`, 'x-csrftoken': token },
  });
  return (await r.json()).precos ?? {};
}

async function main() {
const started = Date.now();
try {
  for (const d of DEPARTAMENTOS) {
    await percorrer(d);
    console.log(`${d}: ${produtos.size} produtos no total (${requests} requisições)`);
  }
  if (!token) throw new Error('sem o token da página (o site mudou?)');
  const ids = [...produtos.keys()];
  const tabela = {};
  for (let i = 0; i < ids.length; i += LOTE) {
    Object.assign(tabela, await precos(ids.slice(i, i + LOTE)));
    if ((i / LOTE) % 40 === 0) console.log(`preços: ${Math.min(i + LOTE, ids.length)}/${ids.length}`);
  }
  const collectedAt = new Date().toISOString();
  const rows = ids.map((id) => linha(produtos.get(id), tabela[id], { caminhos: caminhosDe.get(id), collectedAt })).filter(Boolean);
  const semPreco = ids.filter((id) => !tabela[id]).length;
  if (rows.length < (LIMIT ? 1 : 1000)) throw new Error(`só ${rows.length} produtos com preço (de ${ids.length}); o site mudou?`);
  const dir = LIMIT ? `${os.tmpdir()}/` : fileURLToPath(new URL('../data/extraido/', import.meta.url));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(`${dir}nissei.json`, JSON.stringify(rows));
  console.log(`nissei: ${rows.length} itens (de ${ids.length}; ${semPreco} sem preço) | rx ${rows.filter((r) => r.rx).length} | genéricos ${rows.filter((r) => r.generic).length} | clube ${rows.filter((r) => r.condition).length} | ${requests} requisições | ${Math.round((Date.now() - started) / 6000) / 10} min${noTeto.length ? ` | categorias no teto de ${TETO}: ${noTeto.join(', ')}` : ''}`);
  if (LIMIT) console.log(`amostra gravada em ${dir}nissei.json`);
} catch (e) {
  console.error('nissei: coleta interrompida:', e.message, '; mantendo arquivo anterior');
  process.exit(1);
}
}

// só coleta quando rodado direto (os testes importam as funções puras)
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
