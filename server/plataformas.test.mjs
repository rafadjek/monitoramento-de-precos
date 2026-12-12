// Plataformas da varredura de 12/12/2026: MenuDino, MeuComércio (Nextar), Instadelivery, QR Ofertas e Cumboo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { lerItens } from './collectors/menudino.mjs';
import { linha } from './collectors/meucomercio.mjs';
import { lerGrupo } from './collectors/instadelivery.mjs';
import { lerArtes, lerOfertas } from './collectors/qrofertas.mjs';
import { lerProduto } from './collectors/cumboo.mjs';
import { lerPagina } from './collectors/essenciasdocampo.mjs';

const cfg = { market: 'Loja Teste', scope: 'teste', site: 'https://loja.teste/', collectedAt: '2026-12-12T12:00:00.000Z' };

test('MenuDino: preço e tamanho; tira copão, dose, pausado, sem preço, caixa sem quantidade e seção de lanche', () => {
  const itens = [
    { id: 1, name: 'Heineken 350ml', salePrice: 6.5, largeImageUrl: 'files.menudino.com/x.jpg' },
    { id: 2, name: 'Copão de gin', salePrice: 20 },
    { id: 4, name: 'Skol 269ml', salePrice: 3, isPaused: true },
    { id: 5, name: 'Brahma 350ml', salePrice: 0 },
    { id: 6, name: 'Caixa Skol', salePrice: 40 },
    { id: 7, name: 'Fardo Skol 269ml com 15 uni', salePrice: 45 },
    { id: 8, name: 'Brahma 1L retornável', salePrice: 9 },
    { id: 9, name: 'Gelo para drink 5kg', salePrice: 12 },
  ];
  const { rows, fora } = lerItens(itens, 'Cervejas', cfg);
  assert.deepEqual(rows.map((r) => r.name), ['Heineken 350ml', 'Fardo Skol 269ml com 15 uni', 'Brahma 1L retornável', 'Gelo para drink 5kg']);
  assert.equal(rows[0].size, '350ml');
  assert.equal(rows[0].categoryRaw, 'Bebidas > Cervejas');
  assert.equal(rows[0].imageUrl, 'https://files.menudino.com/x.jpg');
  assert.match(rows[2].condition, /retornável/);
  assert.equal(fora.pausado, 1);
  assert.equal(lerItens([{ id: 9, name: 'X-Salada', salePrice: 20 }], 'Lanches', cfg).rows.length, 0);
});

test('MeuComércio: promoção ativa com preço cheio; esgotado, dose e categoria de tabacaria saem', () => {
  const base = { ProductUId: 'u1', ProductName: 'Licor Ballena Morango 1L', Category: 'Licores', SalePrice: 135, PromoActive: true, PromoSalePrice: 76.5, BarCode: '7891234567895', Photos: [{ url: 'https://img/x.jpg' }] };
  const r = linha(base, cfg);
  assert.equal(r.price, 76.5);
  assert.equal(r.listPrice, 135);
  assert.equal(r.ean, '7891234567895');
  assert.equal(r.size, '1l');
  assert.equal(r.categoryRaw, 'Bebidas > Licores');
  assert.equal(linha({ ...base, PromoActive: false }, cfg).price, 135);
  assert.equal(linha({ ...base, productStockControl: true, CurrentStock: 0 }, cfg), null);
  assert.equal(linha({ ...base, ProductName: 'Dose de whisky' }, cfg), null);
  assert.equal(linha({ ...base, Category: 'Tabacaria' }, cfg), null);
  assert.equal(linha({ ...base, SalePrice: 0, PromoActive: false }, cfg), null);
  assert.equal(linha(null, cfg), null);
  // promoção esquecida ligada pela loja, com fim no passado: vale o preço normal (Adega Cabeça, 12/12/2026)
  const velha = linha({ ...base, PromoEndAt: '2026-07-26T23:59:00.000Z' }, cfg);
  assert.equal(velha.price, 135);
  assert.equal(velha.listPrice, null);
  assert.equal(linha({ ...base, PromoEndAt: '2026-12-20T23:59:00.000Z' }, cfg).price, 76.5);
});

test('Instadelivery: só nome, preço, foto e seção (nada do dono); lanche, cigarro, copão e escondido saem', () => {
  const g = { name: 'Cervejas', itens: [
    { id: 10, name: 'Brahma 300 ml retornável', price1: 3.25, image: 'https://img/b.jpg', phone: '999', pix: 'chave' },
    { id: 11, name: 'Antarctica lata', price1: 4.5, strike_price: 5 },
    { id: 12, name: 'Copão de Gin', price1: 10 },
    { id: 13, name: 'Skol 350ml', price1: 4, is_invisible: 1 },
    { id: 14, name: 'Bud 350ml', price1: 5, stock_control: 1, stock: 0 },
  ] };
  const rows = lerGrupo(g, cfg);
  assert.deepEqual(rows.map((r) => r.name), ['Brahma 300 ml retornável', 'Antarctica lata']);
  assert.equal(rows[0].size, '300ml');
  assert.equal(rows[1].listPrice, 5);
  assert.ok(!JSON.stringify(rows).includes('chave') && !JSON.stringify(rows).includes('999'));
  assert.equal(lerGrupo({ name: 'Lanches e Porções', itens: [{ id: 1, name: 'X Salada', price1: 25 }] }, cfg).length, 0);
  assert.equal(lerGrupo({ name: 'Cigarros e Tabacaria', itens: [{ id: 1, name: 'LM Azul', price1: 12 }] }, cfg).length, 0);
  assert.deepEqual(lerGrupo(null, cfg), []);
});

test('QR Ofertas: lê as artes do payload; arte vencida ou sem data sai; kg, aviso de loja e repetido', () => {
  const prod = (pem_id, pem_nome, centavos, extra = {}) => ({ pem_id, pem_nome, pem_preco_oferta: centavos, pem_preco_cortado: 0, pem_unidade: 'Unidade', pem_leve_pague_quantidade: 1, pem_limite: '', pem_image: '/qrofertas.s3/x.png', ...extra });
  const artes = [
    { art_mensagem_personalizada: 'Ofertas válidas somente para Loja 3', regras: { art_data_ini: '2026-12-10', art_data_fim: '2026-12-13' }, produtos: [
      prod(1, 'Cerveja Império 350ml', 287, { pem_limite: 'Limite 3 fardos' }),
      prod(2, 'Picanha Angus', 6980, { pem_unidade: 'Kilo', pem_preco_cortado: 7990 }),
      prod(3, 'Leve 3 pague 2 Sabão', 500, { pem_leve_pague_quantidade: 3 }),
    ] },
    { art_mensagem_personalizada: '', regras: { art_data_ini: '2026-12-11', art_data_fim: '2026-12-13' }, produtos: [prod(4, 'Cerveja Império 350ml', 287)] },
    { regras: { art_data_ini: '2026-11-01', art_data_fim: '2026-11-05' }, produtos: [prod(5, 'Arroz 5kg', 1999)] },
    { regras: { art_data_ini: '', art_data_fim: '' }, produtos: [prod(6, 'Cerveja Império 350ml', 259)] },
  ];
  const html = `<script>self.__next_f.push([1,${JSON.stringify(`5:["$","div",{"ofertas":${JSON.stringify(artes)}}]`)}])</script>`;
  const lidas = lerArtes(html);
  assert.equal(lidas.length, 4);
  const rows = lerOfertas(lidas, cfg);
  assert.deepEqual(rows.map((r) => [r.name, r.price]), [['Cerveja Império 350ml', 2.87], ['Picanha Angus (kg)', 69.8]]);
  assert.equal(rows[1].listPrice, 79.9);
  assert.equal(rows[1].unitPrice, 69.8);
  assert.match(rows[0].condition, /Limite 3 fardos · Ofertas válidas somente para Loja 3/);
  assert.equal(rows[0].validUntil, '2026-12-14T02:59:59.000Z');
  assert.equal(rows[0].source, 'encarte');
  assert.deepEqual(lerArtes('<html></html>'), []);
  assert.deepEqual(lerOfertas(null, cfg), []);
});

test('Cumboo: JSON-LD do produto com GTIN; esgotado e preço zero saem', () => {
  const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`;
  const p = { '@context': 'https://schema.org', '@type': 'Product', name: 'Ração Bionatural Carne 15 kg', sku: '6417', gtin: '7898242037105', category: 'Ração', brand: { '@type': 'Brand', name: 'Bionatural' }, image: ['https://img/r.jpg'], url: 'https://pet/produto/r', offers: { '@type': 'Offer', price: '243.81', availability: 'https://schema.org/InStock' } };
  const [r] = lerProduto(ld({ '@type': 'BreadcrumbList' }) + ld(p), cfg);
  assert.equal(r.price, 243.81);
  assert.equal(r.ean, '7898242037105');
  assert.equal(r.size, '15kg');
  assert.equal(r.brand, 'Bionatural');
  assert.equal(r.categoryRaw, 'Pet > Ração');
  assert.equal(r.segment, 'pet');
  assert.equal(lerProduto(ld({ ...p, offers: { ...p.offers, availability: 'https://schema.org/OutOfStock' } }), cfg).length, 0);
  assert.equal(lerProduto(ld({ ...p, offers: { ...p.offers, price: '0' } }), cfg).length, 0);
  assert.equal(lerProduto('<script type="application/ld+json">{quebrado</script>', cfg).length, 0);
});

test('Essências do Campo: comida com preço e foto; utensílio, kit e esgotado saem; Queijo Prato fica', () => {
  const card = (slug, nome, preco, extra = '') => `<article class="card"><img src="/f/${slug}.jpg"><a class="card-nome" href="/p/${slug}">${nome}</a><div class="preco">${preco}</div>${extra}</article>`;
  const html = card('q', 'Queijo Prato Coboco', '<s>R$ 60,00</s> <b>R$ 49,90</b>') + card('d', 'Doce Leite diet 280 gr', '<b>R$ 1.030,00</b>')
    + card('p', 'Prato Fundo Colonial', '<b>R$ 35,00</b>') + card('k', 'Kit 4 Queijos', '<b>R$ 99,00</b>') + card('e', 'Mel 280 grs', '<b>R$ 30,00</b>', 'Esgotado') + card('s', 'Geleia 270g', 'Consulte');
  const r = lerPagina(html, 'Doces', '2026-12-12T12:00:00.000Z');
  assert.deepEqual(r.map((p) => [p.name, p.price, p.listPrice, p.size]), [['Queijo Prato Coboco', 49.9, 60, null], ['Doce Leite diet 280 gr', 1030, null, '280g']]);
  assert.equal(r[0].imageUrl, 'https://essenciasdocampo.com.br/f/q.jpg');
});
