// Pirata Adega & Bar (R. Angelim Milanez, 478, Jd. Luzitano, Mauá): cardápio no MenuDino (ver menudino.mjs).
// Achada na varredura de plataformas de 12/12/2026.
import { coletarMenuDino } from './menudino.mjs';

await coletarMenuDino({ loja: 'pirataadebar', market: 'Pirata Adega', scope: 'Pirata Adega & Bar, R. Angelim Milanez, 478, Jd. Luzitano, Mauá (cardápio de entrega e retirada)', arquivo: 'pirataadega' });
