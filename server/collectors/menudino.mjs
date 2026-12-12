// Cardápio público do MenuDino (adegas de Mauá; varredura de plataformas de 12/12/2026). Não é um coletor: cada loja
// tem o seu arquivo (pirataadega.mjs, nostravamos.mjs), que chama coletarMenuDino.
// A página <loja>.menudino.com traz o id da loja (merchants/<id>/logo.png); a API aberta da própria página dá as
// categorias (/api/bff/catalog/categories/<id>?OnlyActive=true) e os itens de cada uma
// (/api/bff/catalog/items/<id>/<categoria>/summary?SellOnline=true&SellLocal=false), com nome e salePrice. Sem login.
// Fica de fora o que não é mercado (os mesmos filtros da OlaClick: tabacaria, copão, combo, dose, caixa sem quantidade)
// e item pausado.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NOME_FORA, SECAO_FORA, nomeComTipo } from './olaclick.mjs';
import { parsePack } from '../group.mjs';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SECAO_FORA_MD = /caipirinha|\bdose|drink|lanche|por[cç](?:[aã]o|[oõ]es)|chocolate/i;

const UTENSILIO = /^(copos?|canudos?|abafador|alum[ií]nio|ta[cç]as?)(?![a-zà-ú])/i; // copo vazio, canudo, alumínio de narguilé
const BEBIDA_COM_GELO = /\+.*\b(gelos?|energ[eé]tico|red ?bull)\b/i; // "whisky + energético + 4 gelo" é combo
const TETO = 5000; // garrafa de adega de bairro não passa disso: acima é erro de digitação da loja (12/12/2026: pack a R$ 17.820)

/** Itens de uma categoria no formato dos coletores (função pura, testada). */
export function lerItens(itens, secao, { market, scope, site, collectedAt }) {
  const out = [];
  const fora = { secao: 0, nome: 0, pausado: 0, semPreco: 0 };
  for (const it of itens ?? []) {
    const bruto = String(it?.name ?? '').replace(/\s+/g, ' ').trim();
    if (!bruto) continue;
    if (SECAO_FORA.test(secao) || SECAO_FORA_MD.test(secao)) { fora.secao++; continue; }
    const name = nomeComTipo(bruto, secao);
    if (NOME_FORA.test(name) || UTENSILIO.test(name) || BEBIDA_COM_GELO.test(name) || /\b(c[oó]p[aã]o|dose)\b/i.test(name)) { fora.nome++; continue; }
    // caixa, fardo ou pack só quando o comparador enxerga quantas unidades vêm
    if (/\b(caixa|fardo|pack|cx)\b/i.test(name) && parsePack(name) < 2) { fora.secao++; continue; }
    if (it.isPaused) { fora.pausado++; continue; }
    const price = Number(it.salePrice ?? it.minPrice);
    if (!(price > 0) || price > TETO) { fora.semPreco++; continue; }
    const t = [...name.matchAll(/(\d+(?:[.,]\d+)?)\s?(ml|l|lt|kg|g)\b/gi)].pop();
    const carvao = /carv[aã]o/i.test(name);
    out.push({
      market,
      segment: 'bairro',
      externalId: String(it.id),
      name,
      brand: null,
      ean: null,
      size: t ? `${t[1].replace(',', '.')}${t[2].toLowerCase() === 'lt' ? 'l' : t[2].toLowerCase()}` : null,
      price,
      listPrice: null,
      unitPrice: null,
      category: carvao ? 'outros' : 'alimenticios',
      categoryRaw: carvao || /doce|salgad|bala|chocolate|bomboni/i.test(secao) ? secao : `Bebidas > ${secao}`,
      imageUrl: it.largeImageUrl ? `https://${String(it.largeImageUrl).replace(/^https?:\/\//, '')}` : null,
      productUrl: site,
      validFrom: null,
      validUntil: null,
      validityNote: 'o cardápio não informa até quando o preço vale',
      condition: /retorn/i.test(name) ? 'garrafa retornável: precisa levar o casco' : null,
      storeScope: scope,
      collectedAt,
    });
  }
  return { rows: out, fora };
}

async function pegar(url) {
  let motivo = '';
  for (let t = 0; t < 3; t++) {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json,text/html' }, signal: AbortSignal.timeout(30000) })
      .catch((e) => { motivo = e.cause?.code ?? e.name; return null; });
    if (r?.ok) return r;
    if (r) motivo = `HTTP ${r.status}${r.headers.get('cf-mitigated') ? ', desafio do Cloudflare' : ''}`;
    await sleep(4000 * (t + 1));
  }
  throw new Error(`sem resposta de ${url} (${motivo})`);
}

/** Baixa o cardápio e grava data/extraido/<arquivo>.json. Sai com erro (o run-all mantém o anterior) se falhar. */
export async function coletarMenuDino({ loja, market, scope, arquivo }) {
  const site = `https://${loja}.menudino.com/`;
  try {
    const html = await (await pegar(site)).text();
    const id = html.match(/merchants\/([0-9a-f-]{36})\//)?.[1];
    if (!id) throw new Error('id da loja não encontrado na página (a página mudou?)');
    await sleep(1000);
    const cats = (await (await pegar(`${site}api/bff/catalog/categories/${id}?OnlyActive=true`)).json()).items ?? [];
    const collectedAt = new Date().toISOString();
    const rows = new Map();
    const fora = { secao: 0, nome: 0, pausado: 0, semPreco: 0 };
    for (const c of cats) {
      await sleep(1000);
      const j = await (await pegar(`${site}api/bff/catalog/items/${id}/${c.id}/summary?SellOnline=true&SellLocal=false`)).json();
      const lido = lerItens(j.items, String(c.name ?? '').trim(), { market, scope, site, collectedAt });
      for (const r of lido.rows) if (!rows.has(r.externalId)) rows.set(r.externalId, r);
      for (const k of Object.keys(fora)) fora[k] += lido.fora[k];
    }
    if (rows.size < 10) throw new Error(`só ${rows.size} itens`);
    const dir = fileURLToPath(new URL('../data/extraido/', import.meta.url));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(`${dir}${arquivo}.json`, JSON.stringify([...rows.values()], null, 2));
    console.log(`${arquivo}: ${rows.size} itens; fora: ${fora.secao} de seção/caixa, ${fora.nome} de tabacaria/dose, ${fora.pausado} pausados, ${fora.semPreco} sem preço`);
  } catch (e) {
    console.error(`${arquivo}: ${e.message}; mantendo arquivo anterior`);
    process.exit(1);
  }
}
