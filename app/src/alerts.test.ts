// node --test src/alerts.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { bateu, limparAvisos, lerValor, mais, menorPreco, menos, migrarAvisos, novo, passo, sugestao, type Aviso } from './alerts.ts';
import type { Group, Indexed } from './lib.ts';

const it = (id: string, market: string, price: number, _u?: number) => ({ id, market, price, _u, name: id, _n: id } as unknown as Indexed);
const grupo = (items: Indexed[], extra: Partial<Group> = {}) => ({ id: 'g1', name: 'Coca-Cola', items, odd: [], perUnit: false, ...extra } as unknown as Group);

test('menor preço ignora o preço fora do padrão e usa o de cada unidade quando as embalagens diferem', () => {
  assert.deepEqual(menorPreco(grupo([it('a', 'Nagumo', 3.49), it('b', 'Spani', 3.69)])), { preco: 3.49, mercado: 'Nagumo' });
  assert.deepEqual(menorPreco(grupo([it('a', 'Nagumo', 0.5), it('b', 'Spani', 3.69)], { odd: ['a'] })), { preco: 3.69, mercado: 'Spani' });
  assert.deepEqual(menorPreco(grupo([it('a', 'Assaí', 27.6, 12), it('b', 'Coop', 2.49)], { perUnit: true })), { preco: 2.3, mercado: 'Assaí' });
});

test('dispara com preço igual ou abaixo do valor escolhido', () => {
  const g = grupo([it('a', 'Nagumo', 3.49)]);
  assert.equal(bateu({ g: 'g1', nome: 'x', alvo: 3.49 }, g)?.mercado, 'Nagumo');
  assert.equal(bateu({ g: 'g1', nome: 'x', alvo: 3.48 }, g), null);
  assert.equal(bateu({ g: 'g1', nome: 'x', alvo: 9 }, undefined), null); // produto sumiu da região
});

test('aviso do site não se repete pelo mesmo preço, mas volta se baixar mais', () => {
  const a: Aviso = { g: 'g1', nome: 'x', alvo: 4 };
  assert.equal(novo(a, { preco: 3.49, mercado: 'N' }), true);
  assert.equal(novo({ ...a, visto: 3.49 }, { preco: 3.49, mercado: 'N' }), false);
  assert.equal(novo({ ...a, visto: 3.49 }, { preco: 3.29, mercado: 'S' }), true);
});

test('sugestão fica uns 5% abaixo, num valor redondo e sempre abaixo do preço de hoje', () => {
  assert.equal(sugestao(3.49), 3.3);
  assert.equal(sugestao(0.99), 0.9);
  assert.equal(sugestao(22.9), 21.5);
  assert.equal(sugestao(119.9), 113);
  assert.equal(sugestao(0.1), 0.1); // não chega a zero
  for (const v of [1, 2.5, 9.99, 10, 49.9, 50, 1234.56]) assert.ok(sugestao(v) < v || v <= 0.1, String(v));
});

test('botões − e + andam no passo do valor', () => {
  assert.equal(passo(3), 0.1); assert.equal(passo(20), 0.5); assert.equal(passo(80), 1);
  assert.equal(mais(3.3), 3.4); assert.equal(menos(3.3), 3.2);
  assert.equal(mais(9.9), 10); assert.equal(menos(10), 9.9); assert.equal(menos(50), 49.5);
  assert.equal(menos(0.1), 0.1);
});

test('lê o valor digitado de vários jeitos', () => {
  assert.equal(lerValor('3,29'), 3.29); assert.equal(lerValor('R$ 3,29'), 3.29); assert.equal(lerValor('3.29'), 3.29);
  assert.equal(lerValor('3'), 3); assert.equal(lerValor('1.234,50'), 1234.5); assert.equal(lerValor(''), null); assert.equal(lerValor('abc'), null);
  assert.equal(lerValor('0'), null);
});

test('migração troca o id antigo e junta avisos repetidos', () => {
  const r = migrarAvisos([{ g: 'a', nome: 'A', alvo: 3 }, { g: 'b', nome: 'B', alvo: 3.5 }, { g: 'z', nome: 'Z', alvo: 1 }], { a: 'b' });
  assert.deepEqual(r, [{ g: 'b', nome: 'A', alvo: 3.5 }, { g: 'z', nome: 'Z', alvo: 1 }]);
});

test('avisos guardados fora do formato não quebram: só ficam os válidos (tela branca, 12/12/2026)', () => {
  for (const x of [null, 5, 'texto', {}, true]) assert.deepEqual(limparAvisos(x), []);
  assert.deepEqual(limparAvisos([null, { g: 'a' }, { g: 'b', alvo: -1 }, { g: 'c', alvo: 'x' }, { g: 'd', alvo: 9.9, nome: 3, unidade: 'sim', visto: 'x' }, { g: 'e', alvo: 5, nome: 'Arroz', unidade: true, visto: 4.5 }]),
    [{ g: 'd', nome: '', alvo: 9.9 }, { g: 'e', nome: 'Arroz', alvo: 5, unidade: true, visto: 4.5 }]);
});
