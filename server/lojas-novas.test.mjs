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

// Hortifruti de bairro pela Goomer (06/12/2026).
import { lerMenu, tamanho } from './collectors/goomer.mjs';

const gm = (group_name, name, price, description = '') => ({ group_name, name, description, id: Math.floor(Math.random() * 1e9), prices: [{ name: '', price }], images: { large: 'https://img/x.jpg' } });
const gcfg = { market: 'Horti Teste', scope: 'teste', site: 'https://loja.goomer.app/', collectedAt: '2026-12-06T12:00:00Z' };

test('Goomer: tamanho pelo nome ou pela descrição', () => {
  assert.deepEqual(tamanho('Ameixa meio kilo'), { n: 500, u: 'g' });
  assert.deepEqual(tamanho('Alho roxo ½ kilo'), { n: 500, u: 'g' });
  assert.deepEqual(tamanho('Arroz 5 kilis'), { n: 5000, u: 'g' });
  assert.deepEqual(tamanho('Chocolate 50, gramas'), { n: 50, u: 'g' });
  assert.deepEqual(tamanho('Coca cola 2 lt'), { n: 2000, u: 'ml' });
  assert.equal(tamanho('Skol 12 lt'), null); // 12 latas
  assert.deepEqual(tamanho('Skol 269ml 2 lt'), { n: 269, u: 'ml' });
  assert.deepEqual(tamanho('Água 1,5 litros'), { n: 1500, u: 'ml' });
  assert.equal(tamanho('Meia dúzia'), null);
});

test('Goomer: hortifruti por peso vira preço do kg; cesta e aviso saem; sucos são bebida', () => {
  const { rows, fora } = lerMenu({ products: [
    gm('Frutas', 'Maçã fuji (meio kg)', 10, 'meio kg'),
    gm('Frutas', 'Banana prata', 6, 'Meia dúzia'),
    gm('Legumes', 'Quiabo (250)', 6.5, '250 kg'),
    gm('Legumes', 'Pimenta de cheiro', 5, '1 bandeja'),
    gm('Mercearia', 'Feijão carioca Camil (1 kg)', 12.5, 'Pacote 1 kilo'),
    gm('Mercearia', 'Sardinha óleo', 9, 'Gomes da Costa'),
    gm('Suco Natural [FRUTAS]', 'Suco de Abacaxi 500 ml', 12),
    gm('CESTAS Prontas', 'Cesta 1', 80),
    gm('FEIRA LIMPA', 'somente com AGENDAMENTO { 2 horas de antecedência ]', 0.01),
  ] }, gcfg);
  const by = Object.fromEntries(rows.map((r) => [r.name, r]));
  assert.equal(rows.length, 7);
  assert.equal(fora.grupo, 1);
  assert.equal(fora.nome, 1);
  const maca = by['Maçã fuji']; // o peso sai do nome quando vira preço do kg
  assert.equal(maca.price, 20);
  assert.equal(maca.unitPrice, 'preço por kg');
  assert.equal(maca.size, null);
  assert.match(maca.condition, /pacote de 500g$/);
  assert.equal(by['Banana prata'].condition, 'Meia dúzia');
  assert.equal(by['Quiabo (250)'].size, null); // "250 kg" é erro do cardápio
  assert.equal(by['Quiabo (250)'].price, 6.5);
  assert.equal(by['Pimenta de cheiro'].unitPrice, null);
  assert.equal(by['Feijão carioca Camil (1 kg)'].size, '1kg');
  assert.equal(by['Sardinha óleo'].condition, null); // descrição que é marca não vira condição
  assert.equal(fineCategory(maca), 'hortifruti');
  assert.equal(fineCategory(by['Suco de Abacaxi 500 ml']), 'bebidas');
  assert.equal(fineCategory(by['Feijão carioca Camil (1 kg)']), 'mercearia');
});

test('Goomer: granel pelo preço do kg; sabores ao mesmo preço viram um; preços diferentes saem', () => {
  const op = (group_name, name, prices, extra = {}) => ({ ...gm(group_name, name, 0), prices: prices.map(([n, price]) => ({ name: n, price })), ...extra });
  const { rows, fora } = lerMenu({ products: [
    op('Oleaginosas', 'Mix de nuts', [['100g', 8.99], ['1kg', 89.9]], { min_price_flag: true }),
    op('Hortifruti', 'Alho descascado', [['200g', 9.98], ['1kg (5 pacotes)', 49.9]], { min_price_flag: true }),
    op('Bebidas', 'Isotônico Powerade 500ml', [['Mix de frutas', 5.9], ['Limão', 5.9]]),
    op('Mercearia', 'Leite condensado 395g', [['Moça', 17.9], ['Piracanjuba', 14.9]], { min_price_flag: true }),
    op('Temperos', 'Tempero de feijão', [['Pote P 50g', 3.4], ['Pote G 110g', 9]], { min_price_flag: true }),
    op('Doces', 'Fini Amora', [['100g', 5.99], ['1kg', 5.99]]), // tamanhos diferentes ao mesmo preço: erro do cardápio
    op('Laticínios', 'Cream Cheese', [['President Light 150g', 11.9], ['President Tradicional 150g', 11.9]]),
  ] }, gcfg);
  const by = Object.fromEntries(rows.map((r) => [r.name, r]));
  assert.equal(rows.length, 4);
  assert.equal(fora.semPreco, 3);
  assert.equal(by['Fini Amora'], undefined); // 100 g e 1 kg ao mesmo preço: erro do cardápio, fica fora
  assert.equal(by['Cream Cheese'].size, '150g');
  assert.equal(by['Mix de nuts'].price, 89.9);
  assert.equal(by['Mix de nuts'].unitPrice, 'preço por kg');
  assert.equal(by['Mix de nuts'].size, null);
  assert.match(by['Mix de nuts'].condition, /granel.*100g, 1kg/);
  assert.equal(by['Alho descascado'].price, 49.9);
  assert.equal(by['Isotônico Powerade 500ml'].price, 5.9);
  assert.equal(by['Isotônico Powerade 500ml'].size, '500ml');
  assert.equal(by['Isotônico Powerade 500ml'].unitPrice, null);
});

test('Goomer: resposta fora do formato devolve null', () => {
  assert.equal(lerMenu({ erro: 1 }, gcfg), null);
  assert.equal(lerMenu(null, gcfg), null);
});

test('OlaClick com fardo: quantidade escrita do jeito do comparador; fardo sem quantidade sai (Adega Top Fest, 12/12/2026)', async () => {
  const { nomeDeFardo } = await import('./collectors/olaclick.mjs');
  assert.equal(nomeDeFardo('Original c 8uni 269 ml'), 'Original 269 ml com 8 uni');
  assert.equal(nomeDeFardo('Budweiser 269 ml c 8 uni'), 'Budweiser 269 ml com 8 uni');
  assert.equal(nomeDeFardo('Skol 269 ml'), null);
  assert.equal(nomeDeFardo('Original 269 c 15'), null);
  const html = ld([{ name: 'Cervejas', hasMenuItem: [item('Skol 269 ml', 40), item('Spaten 269 ml c 8 uni', 30)] }, { name: 'Vinhos', hasMenuItem: [item('Vinho Frade', 20)] }]);
  const r = lerCardapio(html, { ...cfg, fardo: true });
  assert.deepEqual(r.rows.map((x) => x.name), ['Spaten 269 ml com 8 uni', 'Vinho Frade']);
});
