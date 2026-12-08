// Amigão Supermercados (amigao.com, VTEX FastStore): loja de Lins (R. Olavo Bilac, 62), vendedor amigao041.
// Mesma coleta das farmácias VTEX (vtex-farmacia.mjs): catálogo público + simulação com o vendedor e o CEP da loja;
// o item só entra se der para retirar nela. A API responde pelo host vtexcommercestable (o www é a vitrine FastStore).
// Uso: node collectors/amigao.mjs (a partir de server/). Grava data/extraido/amigao.json.
import { coletarFarmaciaVtex, strip } from './vtex-farmacia.mjs';

// Departamento do site -> grupo do site (a categoria fina sai de categoryRaw em category.mjs)
export function categoriaAmigao(raw) {
  const r = strip(raw);
  if (/limpeza|lavanderia/.test(r)) return 'limpeza';
  if (/higiene|perfumaria|beleza|fralda|bebe/.test(r)) return 'higiene';
  if (/\bpet\b|animais/.test(r)) return 'pet';
  if (/bazar|utilidades|eletro|casa|automotivo|papelaria|brinquedo|jardim|festa/.test(r)) return 'outros';
  return r ? 'alimenticios' : 'outros';
}

coletarFarmaciaVtex({
  base: 'https://amigao.vtexcommercestable.com.br',
  siteBase: 'https://www.amigao.com',
  market: 'Amigão',
  outName: 'amigao',
  scope: 'Amigão Lins (R. Olavo Bilac, 62): preço do site com retirada na loja',
  stores: [{ seller: 'amigao041', cep: '16400075', name: 'Lins Olavo Bilac' }],
  segment: null,
  categorize: categoriaAmigao,
  simBatch: 50,
  maxReq: 1800,
  limit: Number(process.env.AMIGAO_LIMIT) || 0,
}).catch((e) => { console.error(e.message); process.exit(1); });
