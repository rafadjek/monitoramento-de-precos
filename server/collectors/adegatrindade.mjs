// Adega Trindade (R. Evaristo Basso, 30, Jd. Itapark Velho, Mauá): cardápio público na OlaClick (ver olaclick.mjs).
import { coletarOlaClick } from './olaclick.mjs';

await coletarOlaClick({
  slug: 'adegatrindade',
  market: 'Adega Trindade',
  scope: 'Adega Trindade, R. Evaristo Basso, 30, Jd. Itapark Velho, Mauá (cardápio de entrega e retirada)',
  arquivo: 'adegatrindade',
});
