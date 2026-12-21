// Adega Carvalho (Carvalho&Co. Adega & Tabacaria, R. Ohio, 101, Mauá): o site tem uma consulta de preço aberta
// (adegacarvalho.com/api/precos?termo=..., pelo menos 2 letras, até 50 itens por termo; o robots.txt libera tudo
// menos /admin e /api/admin). Achada no OpenStreetMap na varredura de 12/12/2026. Não há lista do catálogo, então a
// coleta vai "em bola de neve": cada palavra de um nome achado vira um termo novo, e o termo que bate no limite de 50
// é refinado com uma letra a mais. Pausa de 1,2 s entre consultas, no máximo 400 por coleta.
// A resposta traz só nome e preço de venda: sem foto, sem estoque e sem validade.
// Uso: node collectors/adegacarvalho.mjs (a partir de server/)
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NOME_FORA } from './olaclick.mjs';

const BASE = 'https://adegacarvalho.com';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const LIMITE = 50;
const MAX_CONSULTAS = 300;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sem = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// drink no copo, dose e acessório de tabacaria não são produto de mercado
const FORA = /\b(c[oó]p[aã]o|dose|fumo|palheiro|cachimbo|vape|pod|filtro|papelito|alum[ií]nio|cuia|tesourinha|dichavador|cinzeiro|bandeja|bong|slick|tabacaria)\b/i;
const SEMENTES = ['cerveja', 'vinho', 'whisky', 'vodka', 'gin', 'cachaca', 'licor', 'refrigerante', 'agua', 'suco', 'energetico', 'gelo', 'ml', 'lt', 'un', 'kg', 'lata', 'garrafa'];

/** Palavras de um nome que viram termo de busca (função pura, testada). */
export function termosDoNome(nome) {
  return [...new Set(sem(nome).split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !/^\d+$/.test(w)))];
}

/** Item da API no formato dos coletores; null se não for de mercado (função pura, testada). */
export function linha(it, collectedAt) {
  const name = String(it?.nome ?? '').replace(/\s+/g, ' ').trim();
  const price = Number(it?.precoVenda);
  if (!name || !(price > 0) || NOME_FORA.test(name) || FORA.test(name)) return null;
  // caixa fechada só quando diz quantas unidades vêm ("CAIXA ... LATA 269ML 8UN"): aí dá para comparar com a lata
  if (/^caixa\b/i.test(name) && !/\d+\s?un\b/i.test(name)) return null;
  const t = [...name.matchAll(/(\d+(?:[.,]\d+)?)\s?(ml|l|lt|kg|g)\b/gi)].pop();
  const carvao = /carv[aã]o/i.test(name);
  return {
    market: 'Adega Carvalho',
    segment: 'bairro',
    externalId: `adegacarvalho:${sem(name).replace(/[^a-z0-9]+/g, '-')}`,
    name,
    brand: null,
    ean: null,
    size: t ? `${t[1].replace(',', '.')}${t[2].toLowerCase() === 'lt' ? 'l' : t[2].toLowerCase()}` : null,
    price,
    listPrice: null,
    unitPrice: null,
    category: carvao ? 'outros' : 'alimenticios',
    categoryRaw: carvao ? 'Carvão' : 'Bebidas',
    imageUrl: null,
    productUrl: BASE + '/',
    validFrom: null,
    validUntil: null,
    validityNote: 'o site não informa até quando o preço vale',
    condition: /retorn/i.test(name) ? 'garrafa retornável: precisa levar o casco' : null,
    storeScope: 'Adega Carvalho (Carvalho&Co.), R. Ohio, 101, Mauá: preço da consulta do site',
    collectedAt,
  };
}

/** Termos com uma letra a mais que existem nos nomes conhecidos (função pura, testada). */
export function refinos(termo, nomes) {
  const out = new Set();
  for (const n of nomes) { let i = n.indexOf(termo); while (i >= 0) { const c = n[i + termo.length]; if (c && /[a-z0-9]/.test(c)) out.add(termo + c); i = n.indexOf(termo, i + 1); } }
  return [...out].filter((x) => x.trim() !== termo.trim());
}

async function consultar(termo) {
  let motivo = '';
  for (let t = 0; t < 3; t++) {
    const r = await fetch(`${BASE}/api/precos?termo=${encodeURIComponent(termo)}`, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(30000) }).catch((e) => { motivo = e.cause?.code || e.message; return null; });
    if (r?.ok) { const j = await r.json().catch(() => null); if (Array.isArray(j?.items)) return j.items; }
    if (r?.status === 400) return [];
    if (r) motivo = `HTTP ${r.status}`;
    await sleep(5000 * (t + 1));
  }
  throw new Error(`consulta "${termo}" falhou 3 vezes (${motivo})`);
}

async function main() {
  const t0 = Date.now();
  const itens = new Map();
  const feitos = new Set();
  const fila = [...SEMENTES];
  let consultas = 0, cheios = 0;
  try {
    while (fila.length && consultas < MAX_CONSULTAS) {
      const termo = fila.shift();
      if (feitos.has(termo)) continue;
      feitos.add(termo);
      const lista = await consultar(termo); consultas++;
      for (const it of lista) {
        const k = sem(String(it.nome ?? ''));
        if (!k || itens.has(k)) continue;
        itens.set(k, it);
        for (const w of termosDoNome(it.nome)) if (!feitos.has(w)) fila.push(w);
      }
      // bateu no limite: refina com mais uma letra, só as que aparecem depois do termo nos nomes já achados
      if (lista.length >= LIMITE) { cheios++; for (const n of refinos(termo, [...itens.keys()])) if (!feitos.has(n)) fila.unshift(n); }
      await sleep(1200);
    }
  } catch (e) { console.error('adegacarvalho:', e.message, '; mantendo arquivo anterior'); process.exit(1); }
  const collectedAt = new Date().toISOString();
  const rows = [...itens.values()].map((it) => linha(it, collectedAt)).filter(Boolean);
  if (rows.length < 30) { console.error(`adegacarvalho: só ${rows.length} itens; mantendo arquivo anterior`); process.exit(1); }
  const dir = fileURLToPath(new URL('../data/extraido/', import.meta.url));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(`${dir}adegacarvalho.json`, JSON.stringify(rows, null, 2));
  console.log(`adegacarvalho: ${rows.length} itens (de ${itens.size}; ${consultas} consultas, ${cheios} no limite${fila.length ? `, ${fila.length} termos não consultados` : ''}) | ${Math.round((Date.now() - t0) / 1000)} s`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
