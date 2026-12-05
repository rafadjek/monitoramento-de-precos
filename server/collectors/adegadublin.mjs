// Adega Dublin (Av. Barão de Mauá, 2266 A, Jd. Maringá, Mauá): cardápio público na OlaClick (ver olaclick.mjs).
import { coletarOlaClick } from './olaclick.mjs';

await coletarOlaClick({
  slug: 'adega-dublin',
  market: 'Adega Dublin',
  scope: 'Adega Dublin, Av. Barão de Mauá, 2266 A, Jd. Maringá, Mauá (cardápio de entrega e retirada)',
  arquivo: 'adegadublin',
});
