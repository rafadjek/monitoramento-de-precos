// Mix Granel (Lins): cardápio público na OlaClick (ver olaclick.mjs), preço por 100 g. Achado na varredura de 08/12/2026.
import { coletarOlaClick } from './olaclick.mjs';

await coletarOlaClick({
  slug: 'mixgranel',
  market: 'Mix Granel',
  scope: 'Mix Granel, Lins (cardápio de entrega e retirada; preço por 100 g nos itens a granel)',
  arquivo: 'mixgranel',
  adega: false,
});
