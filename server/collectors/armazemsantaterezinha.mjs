// Armazém Santa Terezinha (Av. da Saudade, 405, Mauá): empório de granel com cardápio de entrega na Goomer
// (ver goomer.mjs). Granel entra pelo preço do kg. Achado na varredura da Goomer de 08/12/2026.
import { coletarGoomer } from './goomer.mjs';

await coletarGoomer({
  slug: 'armazem-santa-terezinha',
  market: 'Armazém Santa Terezinha',
  scope: 'Armazém Santa Terezinha, Av. da Saudade, 405, Mauá (cardápio de entrega; granel pelo preço do kg)',
  arquivo: 'armazemsantaterezinha',
});
