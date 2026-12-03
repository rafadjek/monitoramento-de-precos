import test from 'node:test';
import assert from 'node:assert/strict';
import { facetasDaLista, toRecord } from './collectors/atacadao.mjs';

const rec = (offer, over = {}) => toRecord({
  sku: '1', name: 'Bisteca Suína Frimesa Congelada Preço por quilo no pacote', slug: 'x', measurementUnit: 'kg', unitMultiplier: 0.3,
  offers: { offers: [{ minQuantity: 1, ...offer }] }, ...over,
}, 'loja', '2026-11-30T00:00:00Z', 'carnes');

test('por peso: publica o preço do quilo, sem desconto falso', () => {
  const r = rec({ price: 4.95, listPrice: 16.5 });
  assert.equal(r.price, 16.5);
  assert.equal(r.listPrice, null);
});

test('por peso: centavo cortado ou arredondado também é reconhecido', () => {
  assert.equal(rec({ price: 2.19, listPrice: 5.49 }, { unitMultiplier: 0.4 }).price, 5.49);
  assert.equal(rec({ price: 10.48, listPrice: 69.9 }, { unitMultiplier: 0.15 }).price, 69.9);
});

test('por peso: peça acima de 1 kg já vem com o preço do quilo', () => {
  assert.equal(rec({ price: 22.9, listPrice: 22.9 }, { unitMultiplier: 1.2 }).price, 22.9);
});

test('promoção de verdade fica como veio (por peso e por unidade)', () => {
  const kg = rec({ price: 14.9, listPrice: 16.5 });
  assert.deepEqual([kg.price, kg.listPrice], [14.9, 16.5]);
  const un = rec({ price: 3, listPrice: 10 }, { measurementUnit: 'un' });
  assert.deepEqual([un.price, un.listPrice], [3, 10]);
});

test('filtro de seleção da loja sai do departamento e fica em Super Ofertas', () => {
  const f = [{ key: 'category-1', value: 'limpeza' }, { key: 'productClusterIds', value: '202' }, { key: 'region-id', value: 'x' }];
  assert.deepEqual(facetasDaLista(f, 'limpeza').map((x) => x.key), ['category-1', 'region-id']);
  assert.equal(facetasDaLista(f, 'catalogo').length, 3);
});

test('departamento que parou por erro deixa a coleta incompleta; leitura em ordem inversa não', async () => {
  const { incompletosDoLog } = await import('./collectors/atacadao.mjs');
  const log = [
    { path: 'catalogo', total: 1193, got: 1193, note: '', label: 'Super Ofertas' },
    { path: 'mercearia', total: 2169, got: 80, note: 'HTTP 503' },
    { path: 'bebidas', total: 715, got: 400, note: 'resposta sem products' },
    { path: 'frios', total: 2300, got: 2300, note: 'lista acima de 2000: final lido em ordem inversa (300 itens esperados fora da 1ª leitura)' },
    { path: 'ean', found: 10, missing: 5 },
  ];
  assert.deepEqual(incompletosDoLog(log), ['mercearia: HTTP 503 (80/2169)', 'bebidas: resposta sem products (400/715)']);
  assert.deepEqual(incompletosDoLog(log.filter((l) => !l.note || /inversa/.test(l.note))), []);
});
