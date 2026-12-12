// Bom Preço Lins (3 lojas: R. Alberto P. Cardoso, 143; Av. Saudade, 751; Av. José A. Rodrigues, 736 / Pátio San Marino):
// encartes no QR Ofertas (ver qrofertas.mjs). Grava bomprecolins.json, separado do bom-preco-lins.json que o
// leitor de folhetos do Instagram (readers/folheto.mjs) escreve.
import { coletarQROfertas } from './qrofertas.mjs';

await coletarQROfertas({ loja: 'bomprecolins', market: 'Bom Preço Lins', scope: 'Bom Preço Lins, 3 lojas em Lins (encarte; algumas ofertas valem só numa loja, ver observação)', arquivo: 'bomprecolins' });
