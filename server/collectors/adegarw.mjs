// Adega RW (Rua Jacarandá, Mauá): cardápio público na Goomer, com assinatura ativa (ver goomer.mjs e adegas em
// docs/varredura-maua-rp.md). Achada na varredura de 12/12/2026 pelos nomes do Google Maps.
import { coletarGoomer } from './goomer.mjs';

await coletarGoomer({ slug: 'adega-rw', market: 'Adega RW', scope: 'Adega RW, R. Jacarandá, 122, Jd. Ipê, Mauá (cardápio de entrega)', arquivo: 'adegarw', adega: true });
