// Preço que o site mostra e que o histórico guarda: o melhor preço sem cartão (price.mjs) e, no hortifrúti
// vendido a granel, o preço do quilo. Cada mercado escreve o granel de um jeito:
//   Semar, CLB, folhetos: condição "preço por kg" (o preço já é do kg);
//   Nagumo: item pesável (weighable), o coletor grava a condição "preço por kg";
//   Atacadão "Cenoura Quilo", folheto "Cenoura kg", tamanho "kg": o preço já é do kg;
//   Coop "Cenoura 1 unidade Aprox 190g" R$ 1,13: a API dá o preço do kg em unitPrice ("R$ 5,99 /kg");
//   Extra "Cenoura Granel 500G (Aprox. 2 a 3 Unid)" R$ 3,49: o preço é da porção; o kg sai da conta (R$ 6,98).
// Fora do hortifrúti nada muda (carne e frios por peça ficam como estão).
import { bestPrice } from './price.mjs';
import { fineCategory } from './category.mjs';

const strip = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const brl = (n) => 'R$ ' + n.toFixed(2).replace('.', ',');
const num = (t) => parseFloat(String(t).replace(/\./g, '').replace(',', '.'));
const r2 = (n) => Math.round(n * 100) / 100;
const POR_KG = /preco por kg/;
const APROX = /\b(aprox|aproxi|aproximadamente|unidade|unidades|unid)\b/;

const comPorKg = (cond, extra = '') => ['preço por kg', extra, cond].filter(Boolean).join('; ');
const pesoTexto = (g) => (g >= 1000 ? `${+(g / 1000).toFixed(3)} kg`.replace('.', ',') : `${Math.round(g)} g`);

// Peso da porção escrito no nome ("500G", "1kg", "Aprox 190g", "1,2 kg"), em gramas. O último vale.
function pesoDoNome(nome) {
  const m = [...strip(nome).matchAll(/(\d+(?:[.,]\d+)?)\s*(kg|g)\b/g)].pop();
  if (!m) return null;
  const g = num(m[1]) * (m[2] === 'kg' ? 1000 : 1);
  return g >= 50 && g <= 5000 ? g : null;
}

export function precoFinal(o) {
  const best = bestPrice(o.price, o.condition);
  if (fineCategory(o) !== 'hortifruti') return best;
  if (POR_KG.test(strip(best.condition))) return best;
  const nome = strip(o.name);
  const listPrice = best.listPrice ?? o.listPrice ?? null;
  const peso = pesoDoNome(o.name);
  const porKg = (f, nota) => ({
    price: r2(best.price * f), listPrice: listPrice ? r2(listPrice * f) : null,
    condition: comPorKg(best.condition, `${nota} por ${brl(best.price)}`),
  });

  // Coop: preço do kg informado pela própria API; a peça custa o preço x peso. Pacote fechado com peso exato
  // ("Mix de Frutas Secas 100g", "Salada de Frutas 500g") fica pelo preço do pacote.
  const coop = String(o.unitPrice ?? '').match(/R\$\s*(\d{1,3}(?:\.\d{3})*,\d{2})\s*\/\s*kg/i);
  if (coop && o.price > 0 && (!peso || APROX.test(nome))) {
    const f = num(coop[1]) / o.price;
    if (f > 0.1 && f < 50) return porKg(f, `peça${peso ? ` de aprox. ${pesoTexto(peso)}` : ''}`);
  }
  // Coop sem "R$ X /kg": o preço já é do kg ("preço por kg" da API; nas coletas antes de 18/11 o nome trazia
  // "Aprox 190g" e o preço já era do kg). Nunca passa pela regra da porção.
  if (o.market === 'Coop') {
    return /preco por kg/.test(strip(o.unitPrice)) ? { ...best, condition: comPorKg(best.condition) } : best;
  }
  // Extra e afins: porção a granel com peso aproximado no nome; o preço é da porção
  // ("1 Unidade" sozinho só vale quando o site diz que o item é pesável: barra de cereal com "2 unidades" não é granel)
  const pesavel = /preco por kg/.test(strip(o.unitPrice));
  if (peso && (/\b(granel|aprox|aproxi|aproximadamente)\b/.test(nome) || (pesavel && APROX.test(nome)))) return porKg(1000 / peso, `porção de aprox. ${pesoTexto(peso)}`);
  // "Cenoura Quilo", "Banana Nanica KG", tamanho "kg": o preço já é do kg ("Batata 2kg" é pacote e não entra).
  // Fatia vendida por peso ("Melão Fatiado com Casca KG" no Extra): preço da fatia ou do kg? Não dá para saber; fica.
  if (/\bfatiad/.test(nome)) return best;
  const semPeso = nome.replace(/\d+(?:[.,]\d+)?\s*kg\b/g, ' ');
  if (strip(o.size).trim() === 'kg' || /\b(quilo|kg)\b/.test(semPeso)) return { ...best, condition: comPorKg(best.condition) };
  return best;
}

// Palavras que no hortifrúti por kg não mudam o produto: unidade de venda, peso aproximado e a variedade
// "comum" ("Batata Lavada" = "Batata Granel" = "Batata Extra"). Variedades de verdade (doce, asterix,
// bolinha, roxa, nanica, prata...) continuam separando.
export const GRANEL_NEUTRO = new Set([
  'quilo', 'kg', 'granel', 'aprox', 'aproximadamente', 'unidade', 'unid', 'und', 'un', 'peca', 'porcao',
  'fruta', 'legume', 'lavada', 'comum', 'extra',
]);
