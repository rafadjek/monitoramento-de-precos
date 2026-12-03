// Coop Drogaria (coopdrogaria.com.br, VTEX): rede da Coop com 3 lojas em Mauá e 2 em Ribeirão Pires.
// Uso: node collectors/coopdrogaria.mjs (a partir de server/). Grava data/extraido/coopdrogaria.json.
// Cada loja é um vendedor próprio no VTEX; a simulação usa o CEP da própria loja (com outro CEP volta "cannotBeDelivered").
// Receita: a ficha da Coop marca "retenção de receita" até em Vick Drops e dipirona (conferido em 02/12), então vale a ficha da
// Drogaria São Paulo ou da Farma Conde pelo mesmo EAN; sem o EAN lá, a da Coop (do lado seguro). A ficha não tem campo de genérico.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { coletarFarmaciaVtex } from './vtex-farmacia.mjs';

// Exportado para a conferência (tools/conferir-precos.mjs), que simula a retirada nas mesmas lojas.
export const LOJAS = [
  { seller: 'drogariacoopdbm', cep: '09310250', name: 'Mauá Barão de Mauá' }, // Av. Barão de Mauá, 1473
  { seller: 'drogariacoopdsh', cep: '09390040', name: 'Mauá Shopping' }, // Av. Gov. Mário Covas Jr., 1
  { seller: 'drogariacoopdip', cep: '09310695', name: 'Mauá Itapark' }, // R. Alonso Vasconcelos Pacheco, 2261
  { seller: 'drogariacoopdrp', cep: '09426070', name: 'Ribeirão Pires Humberto de Campos' }, // R. Humberto de Campos, 3499
  { seller: 'drogariacoopdrc', cep: '09420000', name: 'Ribeirão Pires Centro' }, // Av. Santo André, 735
];

// só coleta quando rodado direto (importar LOJAS não dispara a coleta)
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) coletarFarmaciaVtex({
  base: 'https://www.coopdrogaria.com.br',
  market: 'Coop Drogaria',
  outName: 'coopdrogaria',
  scope: 'Coop Drogaria: preço do site com retirada nas lojas de Mauá e Ribeirão Pires',
  stores: LOJAS,
  isRx: (p) => Boolean(p['RECEITA MÉDICA']?.length || p['Receita Obrigatória']?.length),
  isGeneric: () => false,
  simBatch: 100,
  maxReq: 2000,
  limit: Number(process.env.CD_LIMIT) || 0,
  rxDe: ['drogariasaopaulo', 'farmaconde'],
  nomeDoProduto: true,
}).catch((e) => { console.error(e.message); process.exit(1); });
