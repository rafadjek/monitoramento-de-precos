// Jhoy Pescados (R. Miguel Prisco, 742, Centro, Ribeirão Pires): peixaria com cardápio de entrega na Goomer
// (ver goomer.mjs). Item com preço zero (fora de estoque) não entra. Achado na varredura da Goomer de 08/12/2026.
import { coletarGoomer } from './goomer.mjs';

await coletarGoomer({
  slug: 'jhoy-pescados',
  market: 'Jhoy Pescados',
  scope: 'Jhoy Pescados, R. Miguel Prisco, 742, Centro, Ribeirão Pires (cardápio de entrega)',
  arquivo: 'jhoypescados',
});
