// Adega Top Fest (R. Antônio do Carmo, 35, Jd. Columbia, Mauá): cardápio público na OlaClick (ver olaclick.mjs).
// Achada na varredura de plataformas de 12/12/2026.
import { coletarOlaClick } from './olaclick.mjs';

await coletarOlaClick({
  slug: 'adegatopfest',
  market: 'Adega Top Fest',
  scope: 'Adega Top Fest, R. Antônio do Carmo, 35, Jd. Columbia, Mauá (cardápio de entrega e retirada)',
  arquivo: 'adegatopfest',
  fardo: true, // cerveja e long neck vendidas em fardo
});
