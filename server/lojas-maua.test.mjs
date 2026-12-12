// Lojas achadas na varredura de 12/12/2026 (Mauá) e as ferramentas de leitura usadas nela.
import test from 'node:test';
import assert from 'node:assert/strict';
import { lerMenu as menuRevoada } from './collectors/adegarevoada.mjs';
import { lerCatalogo } from './collectors/adegaevolucao.mjs';
import { lerPagina } from './collectors/mercadodosdoces.mjs';
import { lerMenu as menuGoomer, tamanho } from './collectors/goomer.mjs';
import { lerSecoes } from './collectors/cardapioweb.mjs';
import { lerProdutos } from './collectors/comercialribeirao.mjs';
import { datas } from './recon/perfis.mjs';
import { fichas } from './recon/maps_cidade.mjs';

const QUANDO = '2026-12-12T12:00:00.000Z';

test('Adega Revoada: seção escondida, promoção do dia, item desligado e porção saem', () => {
  const rows = menuRevoada({ menu: [
    { nome: 'Cervejas', itens: [{ id: 'a', n: 'Skol lata 350ml', p: 4.5 }, { id: 'b', n: 'Brahma 350ml', p: 5, off: true }, { id: 'c', n: 'Copão', p: 20, cop: true }] },
    { nome: 'Promoções do dia', itens: [{ id: 'd', n: 'Skol lata 350ml', p: 3 }] },
    { nome: 'Vodkas', hide: true, itens: [{ id: 'e', n: 'Smirnoff 998ml', p: 40 }] },
    { nome: 'Porções', itens: [{ id: 'f', n: 'Batata frita', p: 30 }] },
  ] }, QUANDO);
  assert.deepEqual(rows.map((r) => [r.name, r.price, r.size]), [['Skol lata 350ml', 4.5, '350ml']]);
  assert.equal(rows[0].market, 'Adega Revoada');
  assert.deepEqual(menuRevoada(null, QUANDO), []);
  // estoque: só a marca s = 0 esconde; item sem marca (ou só com gelo/mistura zerada) continua à venda
  const menu = { menu: [{ nome: 'Cervejas', itens: [{ id: 'p1', n: 'Skol lata 350ml', p: 4.5 }, { id: 'p2', n: 'Brahma 350ml', p: 5 }, { id: 'p3', n: 'Amstel 350ml', p: 5 }] }] };
  assert.deepEqual(menuRevoada(menu, QUANDO, { p1: { s: 0 }, p2: { g: { Coco: 0 } } }).map((r) => r.name), ['Brahma 350ml', 'Amstel 350ml']);
});

test('Adega Evolução: preço vem em centavos; arquivo sem a lista dá zero itens', () => {
  const rows = lerCatalogo('window.PRODUTOS = [\n {"id":1,"nome":"Heineken 330ml","grupo":"Cervejas","centavos":799}\n];', QUANDO);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].price, 7.99);
  const fora = [['STELLA 330ML', 799, true], ['STELLA PACK C/6', 1782000], ['COPO AVULSO', 100], ['ALUMINIO ESCAPE AVULSO', 50], ['WHISKY CHANCELER 1 L + 1 ENERGETICO 1L + 4 GELO', 3500], ['GELO DE COCO', 250]];
  const js = `window.PRODUTOS = ${JSON.stringify(fora.map(([nome, centavos, esgotado], id) => ({ id, nome, grupo: 'Cervejas', centavos, esgotado })), null, 1)};`;
  assert.deepEqual(lerCatalogo(js, QUANDO).map((r) => r.name), ['GELO DE COCO']);
  assert.deepEqual(lerCatalogo('<html>fora do ar</html>', QUANDO), []);
});

test('Mercado dos Doces: esgotado, utensílio e faixa de preço saem; promoção traz o preço cheio', () => {
  const bdi = (v) => `<span class="woocommerce-Price-amount amount"><bdi><span class="s">R&#36;</span>${v}</bdi></span>`;
  const item = (estado, slug, nome, preco) => `<div class="product ${estado} x"><h3 class="post-title"><a href="https://l/produto/${slug}/">${nome}</a></h3><span class="price">${preco}</span></div>`;
  const rows = lerPagina([
    item('instock', 'bala', 'Bala Iogurte 600g', bdi('12,90')),
    item('outofstock', 'bombom', 'Bombom 1kg', bdi('40,00')),
    item('instock', 'forma', 'Forma de silicone', bdi('20,00')),
    item('instock', 'choco', 'Chocolate 1,01kg', `<del>${bdi('50,00')}</del> <ins>${bdi('39,90')}</ins>`),
    item('instock', 'granulado', 'Granulado', `${bdi('5,00')} – ${bdi('9,00')}`),
  ].join('\n'), 'Doces', QUANDO);
  assert.deepEqual(rows.map((r) => [r.name, r.price, r.listPrice, r.size]), [['Bala Iogurte 600g', 12.9, null, '600g'], ['Chocolate 1,01kg', 39.9, 50, '1.01kg']]);
});

test('Maps e perfis: resposta quebrada não derruba a varredura', () => {
  assert.deepEqual(fichas('<html>'), []);
  assert.deepEqual(fichas(")]}'\n[]"), []);
  assert.deepEqual(datas('Foto em 3 de dezembro de 2026. Photo on November 5, 2025'), ['2026-12-03', '2025-11-05']);
  assert.deepEqual(datas('sem data'), []);
});

test('Goomer de adega: combo, fardo, dose e tabacaria saem; "2LT" é lido como 2 litros', () => {
  const p = (id, group_name, name, price_tag = 10) => ({ id, group_name, name, price_tag });
  const json = { products: [p(1, 'Refrigerantes', 'Coca-Cola 2LT'), p(2, 'Combos', 'Vodka + energético'), p(3, 'Fardos', 'Amstel 269ml', 34), p(4, 'Cervejas', 'Skol fardo', 40), p(5, 'Whisky', 'Dose Red Label')] };
  const cfg = { market: 'Adega Teste', scope: 't', site: 'https://x/', collectedAt: QUANDO };
  const r = menuGoomer(json, { ...cfg, adega: true });
  assert.deepEqual(r.rows.map((x) => [x.name, x.size]), [['Coca-Cola 2LT', '2l']]);
  assert.deepEqual(tamanho('Água 1,5 LTS'), { n: 1500, u: 'ml' });
  assert.deepEqual(tamanho('Suco 1 litro'), { n: 1000, u: 'ml' });
});

test('Cardápio Web: tamanho e quantidade vêm da descrição; fardo e cerveja cara sem quantidade saem', () => {
  const i = (id, name, description, price, extra = {}) => ({ id, name, description, price, status: 'ACTIVE', available_for: ['delivery'], ...extra });
  const semana = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const rows = lerSecoes([
    { name: 'Cervejas (Fardo Gelado)', status: 'ACTIVE', items: [i(1, 'STELLA 269ML', '8 UNIDADES', 41.9), i(2, 'Skol 350ml', '', 45)] },
    { name: 'Cerveja Long Neck', status: 'ACTIVE', items: [i(3, 'Heineken 330ml', 'Fardo com 6 unidades de 330ml', 47.9), i(4, 'Corona Zero 330ml', 'fardo com 6', 52.9), i(5, 'Heineken 330ml sem glúten', '', 47.9)] },
    { name: 'Cerveja Unidade', status: 'ACTIVE', items: [i(6, 'Brahma 269ml', 'Fardo com 15 latas', 5)] },
    { name: 'Refrigerantes', status: 'ACTIVE', items: [i(7, 'Coca-Cola', '2 litros', 14.9, { promotional_price_active: true, promotional_price: 12.9, promotional_price_availability: semana }),
      i(8, 'Sprite 2L', '', 12.9, { promotional_price_active: true, promotional_price: 9, promotional_price_availability: ['monday'] }), i(9, 'Fanta 2L', '', 9, { status: 'MISSING' })] },
    { name: 'Vinhos', status: 'INACTIVE', items: [i(10, 'Vinho 750ml', '', 20)] },
  ], { market: 'Adega', scope: 's', site: 'https://x', arquivo: 'teste', collectedAt: QUANDO });
  assert.deepEqual(rows.map((r) => [r.name, r.price, r.listPrice]), [
    ['STELLA 269ML com 8 unidades', 41.9, null], ['Heineken 330ml com 6 unidades', 47.9, null], ['Corona Zero 330ml com 6 unidades', 52.9, null],
    ['Brahma 269ml', 5, null], ['Coca-Cola 2 l', 12.9, 14.9], ['Sprite 2L', 12.9, null]]);
  assert.deepEqual(lerSecoes(null, {}), []);
});

test('Comercial Ribeirão: sem estoque, corante e artigo de festa saem', () => {
  const p = (idProduct, name, price, extra = {}) => ({ idProduct, name, price, stock: 5, flagExhausted: false, urlFriendly: '/x/p', mainCategoryName: 'Empório', mainCategoryUrlFriendly: 'emporio/c', ...extra });
  const rows = lerProdutos({ products: [p(1, 'Leite Ninho Lata 380g', 23.99), p(2, 'Nescau 350g', 10, { stock: 0 }), p(3, 'Corante em Pó 3g', 4), p(4, 'Balão Liso', 9, { mainCategoryUrlFriendly: 'festa/baloes/c' }), p(5, 'Cobertura 1,01Kg', 20)] }, 'Mercearia', QUANDO);
  assert.deepEqual(rows.map((r) => [r.name, r.size]), [['Leite Ninho Lata 380g', '380g'], ['Cobertura 1,01Kg', '1.01kg']]);
  assert.deepEqual(lerProdutos(null, 'x', QUANDO), []);
});
