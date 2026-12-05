// Adegas (OlaClick), Polipet e categoria Pet (05/12/2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { lerCardapio, nomeComTipo } from './collectors/olaclick.mjs';
import { lerPagina } from './collectors/polipet.mjs';
import { fineCategory } from './category.mjs';

const ld = (secoes) => `<html><script type="application/ld+json" data-hid="x">${JSON.stringify({ '@type': 'Menu', hasMenuSection: secoes })}</script></html>`;
const item = (name, price, extra = {}) => ({ '@type': 'MenuItem', name, url: `https://loja.ola.click/x/${name.toLowerCase().replace(/\W+/g, '-')}`, image: 'https://img/x.jpg', offers: { price, availability: 'https://schema.org/InStock' }, ...extra });
const cfg = { market: 'Adega Teste', scope: 'teste', collectedAt: '2026-12-05T12:00:00Z' };

test('OlaClick: lê preço e tamanho; tira tabacaria, copão, caixa, combo e esgotado', () => {
  const html = ld([
    { name: 'Cervejas', hasMenuItem: [item('Skol 269ml', 3), item('Coca cola 2,5L', 14), item('Esgotada 350ml', 5, { offers: { price: 5, availability: 'https://schema.org/OutOfStock' } })] },
    { name: 'COPÃO 700ML - WHISKY', hasMenuItem: [item('Chanceler', 10)] },
    { name: 'CERVEJAS - CAIXA', hasMenuItem: [item('Skol 269ml', 40)] },
    { name: 'COMBOS', hasMenuItem: [item('Chanceler', 40)] },
    { name: 'Outros', hasMenuItem: [item('Cigarros filtro vermelho', 16), item('Seda Zomo', 5), item('Combo gin', 45)] },
    { name: 'Retornáveis', hasMenuItem: [item('Brahma chopp 1L', 10)] },
    { name: 'Gelos e carvão', hasMenuItem: [item('Carvão 2kg', 15), item('Gelo 5kg', 13)] },
  ]);
  const { rows, fora } = lerCardapio(html, cfg);
  assert.deepEqual(rows.map((r) => r.name), ['Skol 269ml', 'Coca cola 2,5L', 'Brahma chopp 1L', 'Carvão 2kg', 'Gelo 5kg']);
  assert.equal(rows[0].price, 3);
  assert.equal(rows[0].size, '269ml');
  assert.equal(rows[1].size, '2.5l');
  assert.match(rows[2].condition, /retornável/);
  assert.equal(fora.esgotado, 1);
  assert.equal(fora.secao, 3);
  assert.equal(fora.nome, 3);
  // categorias: bebida, gelo é bebida, carvão não
  assert.equal(fineCategory(rows[0]), 'bebidas');
  assert.equal(fineCategory(rows[4]), 'bebidas');
  assert.equal(fineCategory(rows[3]), 'outros');
});

test('OlaClick: página sem cardápio devolve null', () => {
  assert.equal(lerCardapio('<html>sem nada</html>', cfg), null);
});

test('OlaClick: tipo da bebida vai na frente quando o nome não diz', () => {
  assert.equal(nomeComTipo('Frade', 'VINHOS'), 'Vinho Frade');
  assert.equal(nomeComTipo('Jose Cuervo Prata', 'TEQUILA'), 'Tequila Jose Cuervo Prata');
  assert.equal(nomeComTipo('Pérgola tinto suave 1L', 'Vinhos mais vendidos'), 'Vinho Pérgola tinto suave 1L');
  assert.equal(nomeComTipo('Vinho Cantina', 'VINHOS'), 'Vinho Cantina');
  assert.equal(nomeComTipo('Red Bull 250ml', 'ENERGÉTICOS'), 'Energético Red Bull 250ml');
  assert.equal(nomeComTipo('Skol 269ml', 'CERVEJA - LATA'), 'Skol 269ml');
  assert.equal(nomeComTipo('Gordon', 'GIN'), 'Gin Gordon');
  assert.equal(nomeComTipo('Origin', 'Destilados'), 'Origin'); // "gin" dentro de palavra não conta
});

const cartao = (nome, slug, preco, riscado = null, botao = 'Adicionar ao carrinho') => `
<div class=spot__image><a href=https://www.polipet.com.br/produto/${slug}><img src="https://polipet.fbitsstatic.net/img/p/${slug}/1-1.jpg?w=220&h=250&v=1" alt="Product image" /></a></div>
<div class=spot__core><h3 class=spot__title><a class=line-clamp-2 href=https://www.polipet.com.br/produto/${slug}>${nome}</a></h3>
<div class=info__spots><div class=spot--types><div class=spot__price>${riscado ? `<p><s>R$ ${riscado}</s></p>` : ''}<h2>R$ ${preco}</h2></div>
<div class="product__price product__price--subscription"><h2>R$ 1,00</h2><small>na assinatura polipet</small></div></div>
<div class=button__buy><div class=spot__cart><button type=button><span>${botao}</span></button></div></div></div>`;

test('Polipet: lê nome, preço, riscado e foto; ignora o preço de assinatura', () => {
  const html = `<p>48 produtos por página</p><label>mostrando <span id=current-products-list>0</span> de 1.081 produtos</label>${cartao('Ração GoldeN Formula Cães Adultos 15 kg', 'racao-golden-15kg-1', '189,90')}${cartao('Ração PremieR &amp; Cia 20kg', 'racao-premier-20kg-2', '1.232,90', '1.279,90')}${cartao('Sem estoque 1kg', 'x-3', '10,00', null, 'Avise-me')}`;
  const { total, produtos } = lerPagina(html);
  assert.equal(total, 1081);
  assert.equal(produtos.length, 3);
  assert.deepEqual(produtos[0], { url: 'https://www.polipet.com.br/produto/racao-golden-15kg-1', name: 'Ração GoldeN Formula Cães Adultos 15 kg', price: 189.9, listPrice: null, image: 'https://polipet.fbitsstatic.net/img/p/racao-golden-15kg-1/1-1.jpg?w=320&h=320', disponivel: true });
  assert.equal(produtos[1].name, 'Ração PremieR & Cia 20kg');
  assert.equal(produtos[1].price, 1232.9);
  assert.equal(produtos[1].listPrice, 1279.9);
  assert.equal(produtos[2].disponivel, false);
});

test('categoria Pet: Polipet e a prateleira pet dos mercados; petisco de gente não', () => {
  assert.equal(fineCategory({ name: 'Ração Golden 15kg', category: 'pet', categoryRaw: 'Pet > Ração para cachorro' }), 'pet');
  assert.equal(fineCategory({ name: 'Tapete Higiênico Petix 30un', category: 'pet', categoryRaw: 'Pet > Tapete higiênico' }), 'pet');
  assert.equal(fineCategory({ name: 'Ração Pedigree Adulto 1kg', category: 'alimenticios', categoryRaw: 'Bazar > Pet Shop' }), 'pet');
  assert.equal(fineCategory({ name: 'Racao Whiskas Sache 85g', category: 'alimenticios', categoryRaw: '' }), 'pet');
  assert.equal(fineCategory({ name: 'Areia Sanitária Pipicat 4kg', category: 'alimenticios', categoryRaw: '' }), 'pet');
  assert.equal(fineCategory({ name: 'Amendoim Japonês 500g', category: 'alimenticios', categoryRaw: 'Mercearia > Petiscos' }), 'mercearia');
});
