// Farma Conde (farmaconde.com.br, VTEX): farmácia com 2 lojas em Mauá.
// Uso: node collectors/farmaconde.mjs (a partir de server/). Grava data/extraido/farmaconde.json.
// A coleta (catálogo + simulação com retirada) fica em vtex-farmacia.mjs.
// rx e generic vêm só da ficha do produto (Tarja, Controlado, Tipo de Produto), nunca do nome.
import { coletarFarmaciaVtex, strip, first } from './vtex-farmacia.mjs';

coletarFarmaciaVtex({
  base: 'https://www.farmaconde.com.br',
  market: 'Farma Conde',
  outName: 'farmaconde',
  scope: 'Farma Conde: preço do site com retirada nas lojas de Mauá (Barão de Mauá e Castelo Branco)',
  // Lojas de Mauá: a simulação precisa do CEP da própria loja, senão a retirada nela volta "cannotBeDelivered".
  stores: [
    { seller: 'farmaconde306', cep: '09310000', name: 'Mauá Barão de Mauá' }, // Av. Barão de Mauá, 732
    { seller: 'farmaconde285', cep: '09321375', name: 'Mauá Castelo Branco' }, // Av. Castelo Branco, 2365
  ],
  isRx: (p) => /vermelha|preta/.test(strip(first(p['Tarja']))) || strip(first(p['Controlado'])) === 'sim',
  isGeneric: (p) => strip(first(p['Tipo de Produto'])) === 'generico',
  simBatch: 50,
  maxReq: 1800,
  limit: Number(process.env.FC_LIMIT) || 0,
}).catch((e) => { console.error(e.message); process.exit(1); });
