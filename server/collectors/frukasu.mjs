// Frukasu Hortifruti (R. Ribeirão Preto, 154, Matriz, Mauá): cardápio público na OlaClick (ver olaclick.mjs).
// Achado na varredura de plataformas de 12/12/2026.
import { coletarOlaClick } from './olaclick.mjs';

await coletarOlaClick({
  slug: 'frukasu',
  market: 'Frukasu Hortifruti',
  scope: 'Frukasu Hortifruti, R. Ribeirão Preto, 154, Matriz, Mauá (cardápio de entrega e retirada)',
  arquivo: 'frukasu',
  adega: false,
});
