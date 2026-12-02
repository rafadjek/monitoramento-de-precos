import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCards, eanFromSlug, validEan13 } from './collectors/campea.mjs';

const card = (sku, href, name, sale, unit = '', seal = '') => `<div class="li"><div
class="item-product"
data-id="sku_${sku}"
data-sku="${sku}"
><a href="${href}" class="stretched-link"></a><div class="item-image"><img data-src="https://m.convertiez.com.br/drogariascampea/shop/products/images/${sku}/small/x.png" src="//io.convertiez.com.br/s/drogariascampea/img/blank.png" /><span class="seals">${seal}<p class="seal-pix sale-price sale-price-pix mb-0 money d-none" data-discount="-2">R$ 1,00</p></span></div><div class="desc position-relative"><div><p class="brand">NESTLE</p><h2 class="title"><a href="${href}">
${name}
</a></h2><div class="box-prices prices position-relative">${unit ? `<p class="unit-price">\nR$ ${unit}\n</p>` : ''}<p class="sale-price money">R$ ${sale}</p><div class="d-flex"><p><span class="product_price">R$ ${sale}</span></p></div></div></div></div><form><input type="hidden" value="${sku}" name="product"/></form></div></div>`;

test('lê nome, marca, preço, preço "de" e leve-mais da listagem; ignora o preço de pix escondido', () => {
  const html = card('1671', '/Aptamil-Premium-2-800G-41039594/p', 'Aptamil Premium 2 800g', '79,32', '94,99')
    + card('3130', '/nestogeno-2-lata-800g-7891000062760/p', 'Nestogeno 2 Lata 800g', '64,99', '',
      '<span class="seal percent-off" data-quantity="3"><b>LEVE MAIS PAGUE MENOS</b> - Compre 3 e pague \n<span class="percent-off-price">\nR$ 59,99 \n</span>\ncada\n</span>');
  const [a, b] = parseCards(html);
  assert.equal(a.sku, '1671');
  assert.equal(a.name, 'Aptamil Premium 2 800g');
  assert.equal(a.brand, 'NESTLE');
  assert.equal(a.price, 79.32);
  assert.equal(a.list, 94.99);
  assert.equal(a.leve, null);
  assert.match(a.img, /\/medium\//);
  assert.equal(b.price, 64.99);
  assert.deepEqual(b.leve, { qty: 3, price: 59.99 });
});

test('EAN do endereço só com 13 dígitos e dígito verificador certo', () => {
  assert.equal(eanFromSlug('/nestogeno-2-lata-800g-7891000062760/p'), '7891000062760');
  assert.equal(eanFromSlug('/Aptamil-Premium-2-800G-41039594/p'), null);
  assert.equal(eanFromSlug('/x-7891000062761/p'), null);
  assert.ok(validEan13('7898049797615'));
});
