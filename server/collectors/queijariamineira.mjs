// A Queijaria Mineira (Av. Dom José Gaspar, 1762, Mauá): queijos e produtos mineiros, cardápio de entrega na Goomer
// (ver goomer.mjs). Achado na varredura da Goomer de 08/12/2026.
import { coletarGoomer } from './goomer.mjs';

await coletarGoomer({
  slug: 'a-queijaria-mineira',
  market: 'A Queijaria Mineira',
  scope: 'A Queijaria Mineira, Av. Dom José Gaspar, 1762, Mauá (cardápio de entrega)',
  arquivo: 'queijariamineira',
});
