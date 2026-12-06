// Distribuidora CLB Hortifruti (R. Clodoaldo Portugal Caribé, Mauá): cardápio público de entrega na Goomer (ver goomer.mjs).
import { coletarGoomer } from './goomer.mjs';

await coletarGoomer({
  slug: 'distribuidora-clb-hortifruti',
  market: 'CLB Hortifruti',
  scope: 'Distribuidora CLB Hortifruti, R. Clodoaldo Portugal Caribé, Mauá (cardápio de entrega)',
  arquivo: 'clbhortifruti',
});
