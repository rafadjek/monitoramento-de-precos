import test from 'node:test';
import assert from 'node:assert/strict';
import { fineCategory } from './category.mjs';

const farma = (name, categoryRaw, extra = {}) => fineCategory({ name, categoryRaw, segment: 'farmacia', category: 'outros', ...extra });

test('farmácia: remédio vai para farmacia, higiene e comida seguem para as categorias de mercado', () => {
  assert.equal(farma('Losartana 50mg 30 Comprimidos', 'Antihipertensivo'), 'farmacia');
  assert.equal(farma('Qualquer coisa', 'Outros', { rx: true }), 'farmacia');
  assert.equal(farma('Shampoo Pantene Restauração 400ml', 'Shampoo'), 'higiene');
  assert.equal(farma('Elástico Kit 10 unidades', 'Elástico de Cabelo'), 'higiene');
  assert.equal(farma('Bala Halls Extra Forte 28g', 'Bala'), 'mercearia');
  assert.equal(farma('Pasta de Dente Colgate 90g', 'Higiene e Cuidados Pessoais > Saúde Bucal', { category: 'higiene' }), 'higiene');
});

test('mercado continua como antes', () => {
  assert.equal(fineCategory({ name: 'Arroz Camil 5kg', categoryRaw: 'Mercearia > Arroz', category: 'alimenticios' }), 'mercearia');
});

test('hortifrúti: a fruta ou o legume é a 1ª palavra e não é processado (06/12)', () => {
  const nome = (name, categoryRaw = '') => fineCategory({ name, categoryRaw, category: 'alimenticios' });
  for (const n of ['Cenoura Granel 500G (Aprox. 2 a 3 Unid)', 'Batata-doce', 'Mandioquinha 350g', 'Morango Nacional Bandeja 250g', 'QA Uva Clara sem Semente Bandeja 500g', 'Abóbora Japonesa/ Cabotiá Quilo', 'Cebola para Conserva 1kg'])
    assert.equal(nome(n), 'hortifruti', n);
  for (const n of ['Bolo de Laranja 400g', 'Molho de Tomate Pomarola Tradicional 300g', 'Farofa de Mandioca Yoki 400g', 'Batata Frita Lisa Clássica Lays 115g',
    'Batata Congelada Tradicional McCain 720g', 'Uva Passa Clara 150g', 'Alho Picado Qualitá Pote 200g', 'Barra De Cereais Banana, Aveia E Mel Qualitá 66g',
    'Tomate Pelado MASTROIANI Lata 400g', 'Pão de Alho SWIFT 400g', 'Bolinho Laranja Bauducco Pacote 40g'])
    assert.notEqual(nome(n), 'hortifruti', n);
  // departamento de hortifrúti não segura o processado; conserva, sopa e congelado não são a banca de frutas
  assert.equal(nome('Alho Frito Super Alho 100g', 'Hortifrúti > Legumes e vegetais > Alho e cebola'), 'mercearia');
  assert.equal(nome('Coentro Maço', 'Hortifrúti > Verduras e hortaliças > Tempero fresco'), 'hortifruti');
  assert.equal(nome('Palmito Pupunha 300g', 'Mercearia > Conservas de Legumes e Vegetais > Conserva de Palmito'), 'mercearia');
  assert.equal(nome('Brócolis Grano Congelado 1kg', 'Frios e congelados > Legumes e vegetais > Legume e vegetal'), 'mercearia');
});

test('congelados do Atacadão e do Nagumo: decide o que vem depois de "Frios e congelados" (06/12)', () => {
  const c = (name, categoryRaw) => fineCategory({ name, categoryRaw, category: 'alimenticios' });
  assert.equal(c('Pizza Sadia Calabresa 460g', 'Frios e congelados > Pratos prontos > Pizza'), 'mercearia');
  assert.equal(c('Iogurte Nestlé 170g', 'Frios e congelados > Lácteos > Iogurte'), 'laticinios');
  assert.equal(c('Queijo Mussarela kg', 'Frios e congelados > Queijos > Queijo mussarela'), 'laticinios');
  assert.equal(c('Hambúrguer Bovino Seara 672g', 'Frios e congelados > Hambúrgueres > Hambúrguer bovino'), 'carnes');
  assert.equal(c('Sorvete Kibon 1,5l', 'frios-e-laticinios > congelados > sorvetes'), 'mercearia');
  assert.equal(c('Ave Chester Perdigao', 'frios-e-laticinios > congelados > ave-natalina'), 'carnes');
  assert.equal(c('Pão de Hambúrguer Kim 200g', 'Padaria e Confeitaria > Pães > Pão de Hambúrguer'), 'mercearia');
  // farmácia: composto lácteo continua no chip Farmácia
  assert.equal(farma('Ninho Fases 1+ Lata 400g', 'Composto Lácteo'), 'farmacia');
});

test('fruta ou legume processado é mercearia mesmo marcado "outros"; chá matte só líquido é bebida (revisão 06/12)', () => {
  const c = (name) => fineCategory({ name, categoryRaw: 'Campanhas > Folheto', category: 'outros' });
  assert.equal(c('Batata Pre Frita Casa De Mae 1,5kg'), 'mercearia');
  assert.equal(c('Pepino Agridoce Fatiado Oliveira 440g'), 'mercearia');
  assert.equal(c('Chá Matte Leão Limão 450ml'), 'bebidas');
  assert.notEqual(c('Chá Matte Leão Camomila 15 Sachês'), 'bebidas');
});

test('linguiça é carne e ovo é mercearia em qualquer departamento (06/12)', () => {
  const c = (name, categoryRaw) => fineCategory({ name, categoryRaw, category: 'alimenticios' });
  assert.equal(c('Linguiça Calabresa Aurora Vácuo kg', 'Carnes e Aves > Embutidos'), 'carnes');
  assert.equal(c('Linguiça Toscana Sadia 700g', 'frios-e-laticinios > embutidos'), 'carnes');
  assert.equal(c('Ovo Branco Grande Mantiqueira 20 Unidades', 'Hortifruti > Ovos > Ovos Brancos'), 'mercearia');
  assert.equal(c('Ovos Vermelhos 12 unidades', ''), 'mercearia');
  assert.equal(c('Ovo de Chocolate ao Leite Kinder 20g', 'Alimentos'), 'mercearia');
});
