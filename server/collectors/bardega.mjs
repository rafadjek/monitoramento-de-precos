// Bardega Conveniência (R. Voluntário Mário de Camargo, 669, Lins): cardápio no UaiRango (ver uairango.mjs).
// Achado na varredura de Lins (08/12/2026); coletor desde 09/12/2026.
import { coletarUaiRango } from './uairango.mjs';

await coletarUaiRango({
  caminho: 'lins-sp/bardega-conveniencia',
  market: 'Bardega Conveniência',
  scope: 'Bardega Conveniência, Lins (cardápio de entrega no UaiRango)',
  arquivo: 'bardega',
});
