// Vineteria (R. Sete de Setembro, 320, Centro, Lins): cardápio no UaiRango (ver uairango.mjs).
// Achada na varredura de plataformas de 12/12/2026.
import { coletarUaiRango } from './uairango.mjs';

await coletarUaiRango({
  caminho: 'lins-sp/vineteria-lins',
  market: 'Vineteria',
  scope: 'Vineteria, R. Sete de Setembro, 320, Centro, Lins (cardápio de entrega no UaiRango)',
  arquivo: 'vineteria',
});
