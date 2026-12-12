// Cardápio público da plataforma Cardápio Web (varredura de 12/12/2026). Não é um coletor: cada loja tem o seu arquivo
// (santaadega.mjs), que chama coletarCardapioWeb.
// A página app.cardapioweb.com/<loja> pede o perfil (nome, endereço, código da empresa) e depois todas as seções com
// itens e preço, sem login; o robots.txt não proíbe nada. Duas requisições por coleta. Filtros de adega: os do MenuDino.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { lerItens } from './menudino.mjs';
import { parsePack } from '../group.mjs';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const API = 'https://integracao.cardapioweb.com/api/menu/company/';
const TAM = /\d+(?:[.,]\d+)?\s?(?:ml|litros?|lts?|l|kg|g|gramas)\b/i;
const limpa = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

/** Seções do cardápio no formato dos coletores (função pura, testada). */
export function lerSecoes(secoes, cfg) {
  const out = [];
  for (const s of Array.isArray(secoes) ? secoes : []) {
    if (s.status !== 'ACTIVE') continue;
    const fardo = /fardo/i.test(s.name);
    for (const it of s.items ?? []) {
      let name = limpa(it.name);
      const desc = limpa(it.description);
      // o cardápio põe o tamanho na descrição ("Coca-Cola" + "2 litros"); só vale quando o nome não traz o dele
      if (!TAM.test(name)) { const t = desc.match(TAM)?.[0]; if (t) name += ` ${t.replace(/litros?/i, 'l').replace(/gramas/i, 'g')}`; }
      // "Heineken 330ml" a R$ 47,90 é o pack de 6, e só a descrição conta ("Fardo com 6 unidades"); já "Brahma 269ml" a
      // R$ 5 com a mesma descrição é uma lata. Cerveja cara sem a quantidade escrita fica fora.
      const cara = /cervej|long neck|\bice\b/i.test(s.name) && Number(it.price) > 20;
      if ((fardo || cara) && parsePack(name) < 2) {
        const n = desc.match(/\b(\d{1,2}) ?(?:unid|latas?|un\b|long|garraf)/i)?.[1] ?? desc.match(/(?:fardo|pack|caixa|cx) (?:com|c\/) ?(\d{1,2})\b/i)?.[1];
        if (!n) continue;
        name += ` com ${n} unidades`;
        if (parsePack(name) < 2) continue;
      }
      if (/^\d+ vinhos|\bc\/ ?(?:copo|ta[cç]a)|\+ ?ta[cç]a/i.test(name)) continue;
      // promoção ligada só em alguns dias da semana não é o preço de hoje com certeza: fica o preço normal
      const promo = it.promotional_price_active && it.promotional_price > 0 && it.promotional_price < it.price && (it.promotional_price_availability ?? []).length === 7;
      const { rows } = lerItens([{ id: `${cfg.arquivo}:${it.id}`, name, salePrice: promo ? it.promotional_price : it.price, largeImageUrl: it.thumbnail_url,
        isPaused: it.status !== 'ACTIVE' || (it.active_stock_control && !(it.stock > 0)) || !(it.available_for ?? ['delivery']).includes('delivery') }], s.name, cfg);
      for (const r of rows) out.push({ ...r, listPrice: promo ? it.price : null });
    }
  }
  return out;
}

/** Baixa o cardápio e grava data/extraido/<arquivo>.json. Sai com erro (o run-all mantém o anterior) se falhar. */
export async function coletarCardapioWeb({ loja, market, scope, arquivo, minimo = 20 }) {
  const site = `https://app.cardapioweb.com/${loja}`;
  const pega = async (caminho, headers = {}) => {
    const r = await fetch(API + caminho, { headers: { 'User-Agent': UA, Accept: 'application/json', ...headers }, signal: AbortSignal.timeout(45000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
  };
  try {
    const perfil = await pega(`profile?company=${loja}&hostname=app.cardapioweb.com`);
    if (!perfil?.id) throw new Error('perfil da loja sem código (a plataforma mudou?)');
    const secoes = await pega('categories?only_available_for=delivery&origin=catalogo', { company: loja, 'company-id': String(perfil.id) });
    const rows = lerSecoes(secoes, { market, scope, site, arquivo, collectedAt: new Date().toISOString() });
    if (rows.length < minimo) throw new Error(`só ${rows.length} itens`);
    fs.writeFileSync(fileURLToPath(new URL(`../data/extraido/${arquivo}.json`, import.meta.url)), JSON.stringify(rows, null, 2));
    console.log(`${arquivo}: ${rows.length} itens`);
  } catch (e) { console.error(`${arquivo}: ${e.message}; mantendo arquivo anterior`); process.exit(1); }
}
