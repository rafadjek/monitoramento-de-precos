// Drogal (drogal.com.br, VTEX): 4 farmácias em Lins, mas o site não oferece retirada nelas (conferido em 08/12/2026:
// nenhum ponto de retirada perto do CEP de Lins). O site entrega em Lins ("Entrega Expressa Drogal", frete grátis),
// então entra o preço do site com entrega no CEP do centro de Lins, como o Extra em Ribeirão Pires.
// Uso: node collectors/drogal.mjs (a partir de server/). Grava data/extraido/drogal.json.
// rx e generic vêm só da ficha (Classificação, Tipo Modalidade, Tipo de Medicamento), nunca do nome.
import { coletarFarmaciaVtex, strip, first } from './vtex-farmacia.mjs';

coletarFarmaciaVtex({
  base: 'https://www.drogal.com.br',
  market: 'Drogal',
  outName: 'drogal',
  scope: 'Drogal: preço do site com entrega em Lins (frete grátis); o site não tem retirada nas lojas de Lins',
  stores: [{ seller: '1', cep: '16400050', name: 'entrega em Lins', entrega: true }],
  isRx: (p) => /vermelha|preta/.test(strip(first(p['Classificação']))) || strip(first(p['Tipo Modalidade'])) === 'controlados',
  isGeneric: (p) => strip(first(p['Tipo de Medicamento'])) === 'generico',
  simBatch: 50,
  maxReq: 2400,
  limit: Number(process.env.DROGAL_LIMIT) || 0,
}).catch((e) => { console.error(e.message); process.exit(1); });
