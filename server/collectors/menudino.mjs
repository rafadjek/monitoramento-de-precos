// Leitura de item de cardápio de adega (nome, tamanho, preço) com os filtros do que não é mercado: os mesmos da OlaClick
// (tabacaria, copão, combo, dose, caixa sem quantidade) e item pausado. Nasceu com o MenuDino e serve ao Cardápio Web,
// à Adega Revoada e à Adega Evolução. O MenuDino em si responde 403 aos servidores do GitHub (12/12/2026): as duas
// lojas que usavam a plataforma saíram do site.
import { NOME_FORA, SECAO_FORA, nomeComTipo } from './olaclick.mjs';
import { parsePack } from '../group.mjs';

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
