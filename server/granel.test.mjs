import test from 'node:test';
import assert from 'node:assert/strict';
import { precoFinal } from './granel.mjs';
import { groupOffers } from './group.mjs';

const horti = (o) => ({ categoryRaw: 'Hortifruti > Legumes', ...o });
// o site agrupa as ofertas já com o preço final (build-site.mjs)
const final = (o) => { const b = precoFinal(o); return { ...o, price: b.price, condition: b.condition }; };
const juntos = (...os) => groupOffers(os.map(final)).length === 1 && groupOffers(os.map(final))[0].idx.length === os.length;

test('Extra: porção a granel vira preço do kg, com a porção na condição', () => {
  const r = precoFinal(horti({ market: 'Extra', name: 'Cenoura Granel 500G (Aprox. 2 a 3 Unid)', price: 3.49, unitPrice: 'preço por kg' }));
  assert.equal(r.price, 6.98);
  assert.match(r.condition, /^preço por kg; porção de aprox\. 500 g por R\$ 3,49/);
  const b = precoFinal(horti({ market: 'Extra', name: 'Batata Granel 1kg (Aprox. 5 a 6 Unid)', price: 7.49, listPrice: 9.99 }));
  assert.equal(b.price, 7.49);
  assert.equal(b.listPrice, 9.99);
});

test('Coop: usa o preço do kg que a API informa', () => {
  const r = precoFinal(horti({ market: 'Coop', name: 'Cenoura 1 unidade Aprox 190g', price: 1.13, unitPrice: 'R$ 5,99 /kg' }));
  assert.equal(r.price, 5.99);
  assert.match(r.condition, /peça de aprox\. 190 g por R\$ 1,13/);
});

test('Coop com "preço por kg" (ou coleta antiga sem unitPrice) já é do kg: não converte de novo', () => {
  const r = precoFinal(horti({ market: 'Coop', name: 'Manga Tomy 1 Unidade Aprox 550g', price: 7.99, unitPrice: 'preço por kg' }));
  assert.equal(r.price, 7.99);
  assert.equal(r.condition, 'preço por kg');
  assert.equal(precoFinal(horti({ market: 'Coop', name: 'Cenoura 1 unidade Aprox 190g', price: 5.99 })).price, 5.99);
});

test('"Quilo", "kg" e tamanho "kg": o preço já é do kg', () => {
  assert.equal(precoFinal(horti({ name: 'Cenoura Quilo', price: 4.98 })).condition, 'preço por kg');
  assert.equal(precoFinal(horti({ name: 'Banana Nanica KG', price: 6.98 })).price, 6.98);
  assert.equal(precoFinal(horti({ name: 'Batata lavada', size: 'kg', price: 6.99 })).condition, 'preço por kg');
  // pacote fechado não é granel
  assert.equal(precoFinal(horti({ name: 'Batata Lavada 10kg', price: 48.9 })).condition, null);
  assert.equal(precoFinal(horti({ name: 'Cenoura 600g', price: 3.75 })).condition, null);
});

test('fora do hortifrúti nada muda', () => {
  const r = precoFinal({ categoryRaw: 'Padaria', name: 'Pão De Batata Com Requeijão 70g aprox', price: 3.4, unitPrice: 'preço por kg' });
  assert.equal(r.price, 3.4);
  assert.equal(r.condition, null);
});

test('cenoura de cada mercado vira um produto só', () => {
  assert.ok(juntos(
    horti({ market: 'Atacadão', name: 'Cenoura Quilo', price: 4.98 }),
    horti({ market: 'CLB', name: 'Cenoura', price: 9, condition: 'preço por kg; vendido em pacote de 500g' }),
    horti({ market: 'Nagumo', name: 'Cenoura', price: 6.98, condition: 'preço por kg' }),
    horti({ market: 'Extra', name: 'Cenoura Granel 500G (Aprox. 2 a 3 Unid)', price: 3.49 }),
    horti({ market: 'Coop', name: 'Cenoura 1 unidade Aprox 190g', price: 1.13, unitPrice: 'R$ 5,99 /kg' }),
    horti({ market: 'Semar', name: 'Cenoura 500g (Aproximadamente 3 Unidades)', price: 5.99, condition: 'preço por kg' }),
    horti({ market: 'Família Lima', name: 'Cenoura kg', price: 4.99, condition: 'preço por kg' }),
  ));
  assert.ok(juntos(
    horti({ market: 'Nagumo', name: 'Batata Lavada', price: 6.98, condition: 'preço por kg' }),
    horti({ market: 'Extra', name: 'Batata Granel 1kg (Aprox. 5 a 6 Unid)', price: 7.49 }),
    horti({ market: 'Atacadão', name: 'Batata Lavada Quilo', price: 5.99 }),
  ));
});

test('variedade diferente e item processado não juntam', () => {
  const a = horti({ market: 'Atacadão', name: 'Batata Doce Quilo', price: 5.98, brand: 'Atacadão S/A' });
  const a2 = horti({ market: 'Atacadão', name: 'Batata Lavada Quilo', price: 5.99, brand: 'Atacadão S/A' });
  const a3 = horti({ market: 'Nagumo', name: 'Batata Doce Branca', price: 9.98, brand: 'Atacadão S/A', condition: 'preço por kg' });
  assert.equal(groupOffers([a, a2, a3].map(final)).length, 0); // mesma "marca" (a loja) não junta variedades
  const b = horti({ market: 'Nagumo', name: 'Batata Lavada', price: 6.98, condition: 'preço por kg' });
  const c = horti({ market: 'Nagumo', name: 'Cenoura Ralada', price: 24.98, condition: 'preço por kg' });
  const d = horti({ market: 'Atacadão', name: 'Cenoura Quilo', price: 4.98 });
  assert.equal(groupOffers([a, b].map(final)).length, 0);
  assert.equal(groupOffers([c, d].map(final)).length, 0);
});

test('preço por kg mais de 3 vezes o dos outros (saco lido como kg) fica fora do grupo', () => {
  const os = [
    horti({ market: 'Atacadão', name: 'Batata Lavada', price: 47.9, condition: 'preço por kg', source: 'encarte' }),
    horti({ market: 'CLB', name: 'Batata lavada', price: 9.98, condition: 'preço por kg; vendido em pacote de 500g' }),
    horti({ market: 'Nagumo', name: 'Batata Lavada', price: 6.98, condition: 'preço por kg' }),
  ].map(final);
  const g = groupOffers(os);
  assert.equal(g.length, 1);
  assert.deepEqual(g[0].idx.sort(), [1, 2]);
});
