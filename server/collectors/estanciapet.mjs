// Estância Pet Shop (Ribeirão Pires): loja virtual Cumboo (ver cumboo.mjs). Achada na varredura de plataformas de
// 12/12/2026. ~1.400 produtos, uma página por segundo: leva cerca de 25 min.
import { coletarCumboo } from './cumboo.mjs';

await coletarCumboo({ site: 'https://www.estanciapetshop.com.br', market: 'Estância Pet Shop', scope: 'Estância Pet Shop, Ribeirão Pires (loja virtual, entrega e retirada)', arquivo: 'estanciapet' });
