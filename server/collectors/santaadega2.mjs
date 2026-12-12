// Santa Adega Centro Alto (Ribeirão Pires): cardápio Cardápio Web da loja 02 (ver cardapioweb.mjs). Desde 12/12/2026.
// Uso: node collectors/santaadega2.mjs (a partir de server/)
import { coletarCardapioWeb } from './cardapioweb.mjs';

await coletarCardapioWeb({ loja: 'santaadegaloja02', market: 'Santa Adega Centro Alto', arquivo: 'santaadega2', scope: 'Santa Adega, Av. Ernesto Menato, Centro Alto, Ribeirão Pires (cardápio de entrega)' });
