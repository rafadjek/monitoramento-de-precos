// Cardápio Instadelivery (conveniências de Lins; varredura de plataformas de 12/12/2026). Não é um coletor: cada loja
// tem o seu arquivo (boavista.mjs), que chama coletarInstadelivery. A página app.instadelivery.com.br/<slug> lê
// api/stores/by-slug/<slug>, que devolve groups[].itens[] com price1. O JSON traz também telefone e Pix do dono:
// só nome, preço, foto e seção saem daqui (nada mais é guardado). Uma consulta por loja, sem login.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NOME_FORA } from './olaclick.mjs';
import { parsePack } from '../group.mjs';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const SECAO_FORA = /lanche|por[cç]|cigarr|tabac|narguil|caipirinha|drink|dose|combo|adiciona/i;

/** Itens de um grupo do cardápio no formato dos coletores (função pura, testada). */
export function lerGrupo(g, { market, scope, site, collectedAt }) {
  const secao = String(g?.name ?? '').trim();
  if (!Array.isArray(g?.itens) || SECAO_FORA.test(secao) || Number(g.is_invisible)) return [];
  const out = [];
  for (const i of g.itens) {
    const name = String(i?.name ?? '').replace(/\s+/g, ' ').trim();
    if (!name || Number(i.is_invisible) || i.deleted_at || NOME_FORA.test(name) || /\b(c[oó]p[aã]o|dose|drink)\b/i.test(name)) continue;
    if (/\b(cx|caixa|fardo|pack)\b/i.test(name) && parsePack(name) < 2) continue;
    if (i.stock_control && !(Number(i.stock) > 0)) continue;
    const normal = Number(i.price1);
    const riscado = Number(i.strike_price);
    if (!(normal > 0)) continue;
    const t = [...name.matchAll(/(\d+(?:[.,]\d+)?)\s?(ml|l|lt|kg|g)\b/gi)].pop();
    out.push({
      market,
      segment: 'bairro',
      externalId: String(i.id),
      name,
      brand: null,
      ean: null,
      size: t ? `${t[1].replace(',', '.')}${t[2].toLowerCase() === 'lt' ? 'l' : t[2].toLowerCase()}` : null,
      price: normal,
      listPrice: riscado > normal ? riscado : null,
      unitPrice: null,
      category: 'alimenticios',
      categoryRaw: /doce|bala|chocolate|salgad|mercearia/i.test(secao) ? secao : `Bebidas > ${secao}`,
      imageUrl: i.image || null,
      productUrl: site,
      validFrom: null,
      validUntil: null,
      validityNote: 'o cardápio online não informa até quando o preço vale',
      condition: /retorn/i.test(name) ? 'garrafa retornável: precisa levar o casco' : null,
      storeScope: scope,
      collectedAt,
    });
  }
  return out;
}

/** Baixa o cardápio e grava data/extraido/<arquivo>.json. Sai com erro (o run-all mantém o anterior) se falhar. */
export async function coletarInstadelivery({ slug, market, scope, arquivo, minimo = 10 }) {
  const site = `https://app.instadelivery.com.br/${slug}`;
  try {
    const r = await fetch(`https://app.instadelivery.com.br/api/stores/by-slug/${slug}`, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const j = await r.json();
    const loja = j?.data ?? j;
    const collectedAt = new Date().toISOString();
    const rows = (loja?.groups ?? []).flatMap((g) => lerGrupo(g, { market, scope, site, collectedAt }));
    if (rows.length < minimo) throw new Error(`só ${rows.length} itens`);
    const dir = fileURLToPath(new URL('../data/extraido/', import.meta.url));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(`${dir}${arquivo}.json`, JSON.stringify(rows, null, 2));
    console.log(`${arquivo}: ${rows.length} itens`);
  } catch (e) {
    console.error(`${arquivo}: ${e.message}; mantendo arquivo anterior`);
    process.exit(1);
  }
}
