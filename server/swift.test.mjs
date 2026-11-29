import test from 'node:test';
import assert from 'node:assert/strict';
import { toRow, isFood } from './collectors/swift.mjs';

const prod = (over = {}, offer = {}, item = {}) => ({
  productId: '1', productName: 'Linguiça de Frango Swift 700g', brand: 'Swift', link: '/linguica/p',
  categories: ['/Aves/Linguiça/'],
  items: [{ measurementUnit: 'un', ean: '789', images: [{ imageUrl: 'https://x/y.jpg' }], ...item,
    sellers: [{ sellerDefault: true, commertialOffer: { Price: 16.9, ListPrice: 16.9, AvailableQuantity: 100, PriceValidUntil: '9999-12-31T23:59:59Z', ...offer } }] }],
  ...over,
});

test('produto por unidade: preço, tamanho do nome e sem validade falsa', () => {
  const r = toRow(prod(), '2026-11-29T00:00:00Z');
  assert.equal(r.market, 'Swift');
  assert.equal(r.price, 16.9);
  assert.equal(r.size, '700g');
  assert.equal(r.unitPrice, null);
  assert.equal(r.validUntil, null);
  assert.equal(r.listPrice, null);
  assert.equal(r.productUrl, 'https://www.swift.com.br/linguica/p');
});

test('peça de peso variável vem em kg: preço do kg, sem tamanho', () => {
  const r = toRow(prod({ productName: 'Picanha Baby Swift de 0,8kg a 1,3kg' }, { Price: 121.9, ListPrice: 121.9 }, { measurementUnit: 'kg', unitMultiplier: 1.3 }));
  assert.equal(r.price, 121.9);
  assert.equal(r.unitPrice, 'preço por kg');
  assert.equal(r.condition, 'preço por kg');
  assert.equal(r.size, null);
});

test('promoção: preço de lista maior vira listPrice', () => {
  assert.equal(toRow(prod({}, { Price: 10, ListPrice: 15 })).listPrice, 15);
});

test('sem preço ou indisponível fica de fora', () => {
  assert.equal(toRow(prod({}, { Price: 0 })), null);
  assert.equal(toRow(prod({}, { AvailableQuantity: 0 })), null);
  assert.equal(toRow(prod({ items: [] })), null);
});

test('sacola, bolsa térmica e carvão não são comida', () => {
  assert.equal(isFood({ productName: 'Bolsa Térmica Swift 10l', categories: ['/Mercearia/'] }), false);
  assert.equal(isFood({ productName: 'Qualquer coisa', categories: ['/Mercearia/Utilidades/'] }), false);
  assert.equal(isFood({ productName: 'Arroz Branco Swift 1kg', categories: ['/Mercearia/Arroz/'] }), true);
});
