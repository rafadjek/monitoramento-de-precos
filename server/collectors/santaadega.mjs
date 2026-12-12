// Santa Adega (Ribeirão Pires): cardápio Cardápio Web da loja 01; a do Centro Alto tem preço próprio (santaadega2.mjs) (ver cardapioweb.mjs). Achada no Google Maps em 12/12/2026.
// Uso: node collectors/santaadega.mjs (a partir de server/)
import { coletarCardapioWeb } from './cardapioweb.mjs';

await coletarCardapioWeb({ loja: 'santaadegaloja01', market: 'Santa Adega', arquivo: 'santaadega', scope: 'Santa Adega, R. Prof. Antônio Nunes, 20A, Santa Luzia, Ribeirão Pires (cardápio de entrega)' });
