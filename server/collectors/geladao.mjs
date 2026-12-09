// Geladão Bebidas (R. Machado Bittencourt, 272, Lins): cardápio no UaiRango (ver uairango.mjs).
// Achado na varredura de Lins (08/12/2026); coletor desde 09/12/2026.
import { coletarUaiRango } from './uairango.mjs';

await coletarUaiRango({
  caminho: 'lins-sp/geladao-bebidas',
  market: 'Geladão Bebidas',
  scope: 'Geladão Bebidas, Lins (cardápio de entrega no UaiRango)',
  arquivo: 'geladao',
});
