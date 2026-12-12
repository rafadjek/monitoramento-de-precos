// Teste da conta do Carrinho Inteligente: node --test src/cart.test.ts (Node 22.18+ lê TypeScript direto)
import test from 'node:test';
import assert from 'node:assert/strict';
import { bestPair, decodeCart, encodeCart, limparLista, pickItem, rankMarkets, semFixos, umPorProduto } from './cart.ts';

const it = (market: string, price: number, extra: object = {}) => ({ id: market + price, market, price, _n: '', name: '', brand: null, size: null, listPrice: null, category: 'mercearia', imageUrl: null, productUrl: null, validUntil: null, ...extra });
const grp = (id: string, items: any[], extra: object = {}) => [id, { id, name: id, size: null, image: null, category: 'mercearia', items, saving: 0, savingPct: 0, perUnit: false, odd: [], suspect: false, shown: items[0].price, _n: '', ...extra }] as const;

// Resultado calculado à mão:
// arroz: A 20, B 25, C 22 | café: A 30, B 24, C 26 | leite: A 5, B 4 (C não tem)
// lista: 1 arroz, 2 cafés, 6 leites
// A = 20 + 60 + 30 = 110 | B = 25 + 48 + 24 = 97 | C = 22 + 52 = 74 (falta leite)
// dupla A+B: arroz A 20 + café B 48 + leite B 24 = 92 (a melhor); B+C: 22 + 48 + 24 = 94; A+C: 20 + 52 + 30 = 102
const groups = new Map<string, any>([
  grp('arroz', [it('A', 20), it('C', 22), it('B', 25)]),
  grp('cafe', [it('B', 24), it('C', 26), it('A', 30)]),
  grp('leite', [it('B', 4), it('A', 5)]),
]);
const cart = [{ g: 'arroz', qty: 1 }, { g: 'cafe', qty: 2 }, { g: 'leite', qty: 6 }];

test('ranking: quem tem a lista inteira primeiro, pelo total', () => {
  const r = rankMarkets(groups, cart, ['A', 'B', 'C']);
  assert.deepEqual(r.map((x) => [x.market, x.total, x.have]), [['B', 97, 3], ['A', 110, 3], ['C', 74, 2]]);
  assert.deepEqual(r[2].missing, ['leite@']);
});

test('melhor dupla cobre a lista e é mais barata que o melhor mercado sozinho', () => {
  const p = bestPair(groups, cart, ['A', 'B', 'C'])!;
  assert.deepEqual([p.a, p.b, p.total], ['A', 'B', 92]);
  assert.deepEqual(p.picks.map((x) => x.market), ['A', 'B', 'B']);
});

test('preço fora do padrão não entra na conta', () => {
  const g2 = new Map(groups);
  g2.set('arroz', grp('arroz', [it('A', 20), it('C', 22), it('B', 250)], { odd: ['B250'] })[1]);
  const r = rankMarkets(g2, [{ g: 'arroz', qty: 1 }], ['A', 'B', 'C']);
  assert.deepEqual(r.map((x) => x.market), ['A', 'C']);
});

test('link da lista ida e volta', () => {
  const c = [{ g: 'p:atacadao:123', qty: 2 }, { g: 'abc', qty: 1 }];
  assert.deepEqual(decodeCart(encodeCart(c)), c);
  assert.deepEqual(decodeCart('x*500'), [{ g: 'x', qty: 99 }]);
});

test('plano usa a divisão em 2 quando sai mais barata, e o texto agrupa por mercado', async () => {
  const { buildPlan, shareText } = await import('./cart.ts');
  const p = buildPlan(groups, cart, ['A', 'B', 'C'])!;
  assert.equal(p.split, true);
  assert.equal(p.total, 92);
  const t = shareText(p, (g) => g, new Date(2026, 10, 10));
  assert.match(t, /\*A\*\n• arroz — R\$ 20,00\nSubtotal: R\$ 20,00/);
  assert.match(t, /\*B\*\n• 2x cafe — R\$ 48,00\n• 6x leite — R\$ 24,00\nSubtotal: R\$ 72,00/);
  assert.match(t, /Total: R\$ 92,00/);
});

test('item fixo num mercado entra com o preço dele em todas as contas', async () => {
  const { buildPlan } = await import('./cart.ts');
  // arroz fixo no B (25); café e leite livres: melhor sozinho B = 25 + 48 + 24 = 97; A = 25 + 60 + 30 = 115
  const c2 = [{ g: 'arroz', qty: 1, m: 'B' }, { g: 'cafe', qty: 2 }, { g: 'leite', qty: 6 }];
  const r = rankMarkets(groups, c2, ['A', 'B', 'C']);
  assert.deepEqual(r.slice(0, 2).map((x) => [x.market, x.total]), [['B', 97], ['A', 115]]);
  const p = buildPlan(groups, c2, ['A', 'B', 'C'])!;
  assert.equal(p.lines[0].market, 'B');
  assert.equal(p.lines[0].pinned, true);
  assert.deepEqual(decodeCart(encodeCart(c2)), c2);
});

test('mesmo produto em dois mercados escolhidos vira duas linhas', async () => {
  const { buildPlan, keyOf } = await import('./cart.ts');
  const c3 = [{ g: 'arroz', qty: 1, m: 'A' }, { g: 'arroz', qty: 2, m: 'B' }];
  const p = buildPlan(groups, c3, ['A', 'B', 'C'])!;
  assert.deepEqual(p.lines.map((l) => [l.market, l.total]), [['A', 20], ['B', 50]]);
  assert.equal(p.total, 70);
  assert.notEqual(keyOf(c3[0]), keyOf(c3[1]));
});

test('ícone da etiqueta: põe 1, tira na mesma etiqueta, troca o mercado na outra', () => {
  let c = pickItem([], 'a');
  assert.deepEqual(c, [{ g: 'a', qty: 1 }]);
  c = [{ g: 'a', qty: 3 }];
  assert.deepEqual(pickItem(c, 'a', 'Extra'), [{ g: 'a', qty: 3, m: 'Extra' }]); // troca, mantém a quantidade
  assert.deepEqual(pickItem([{ g: 'a', qty: 3, m: 'Extra' }], 'a', 'Extra'), []); // mesma etiqueta tira
  assert.deepEqual(pickItem([{ g: 'a', qty: 2, m: 'Extra' }], 'a'), [{ g: 'a', qty: 2 }]); // volta a deixar o carrinho escolher
  assert.deepEqual(pickItem([{ g: 'a', qty: 1 }], 'b', 'Spani'), [{ g: 'a', qty: 1 }, { g: 'b', qty: 1, m: 'Spani' }]);
});

test('lista antiga com o mesmo produto em 2 mercados fica com uma linha; ranking ignora o fixo', () => {
  assert.deepEqual(umPorProduto([{ g: 'a', qty: 1, m: 'X' }, { g: 'a', qty: 2, m: 'Y' }, { g: 'b', qty: 1 }]), [{ g: 'a', qty: 1, m: 'X' }, { g: 'b', qty: 1 }]);
  assert.deepEqual(semFixos([{ g: 'a', qty: 2, m: 'X' }]), [{ g: 'a', qty: 2 }]);
});

test('WhatsApp segue a aba: 1 mercado e 2 mercados', async () => {
  const { planInMarket, planFromPair, shareText } = await import('./cart.ts');
  const um = planInMarket(groups, cart, 'B');
  assert.equal(um.total, 97);
  assert.deepEqual(um.lines.map((l) => [l.g, l.market, l.total]), [['arroz', 'B', 25], ['cafe', 'B', 48], ['leite', 'B', 24]]);
  const c = planInMarket(groups, cart, 'C');
  assert.deepEqual([c.total, c.missing], [74, ['leite']]);
  const tc = shareText(c, (g) => g, new Date(2026, 10, 10));
  assert.match(tc, /Não tem neste mercado:\*\n• leite/);
  const dois = planFromPair(bestPair(groups, cart, ['A', 'B', 'C'])!, cart);
  assert.equal(dois.total, 92);
  assert.deepEqual(dois.lines.map((l) => [l.g, l.market, l.qty, l.unit]), [['arroz', 'A', 1, 20], ['cafe', 'B', 2, 24], ['leite', 'B', 6, 4]]);
  const t = shareText(dois, (g) => g);
  assert.match(t, /\*A\*[\s\S]*\*B\*/);
  assert.match(t, /Total: R\$ 92,00/);
});

test('lista guardada fora do formato não quebra: só ficam itens válidos (tela branca, 12/12/2026)', () => {
  for (const x of [null, 5, 'texto', {}, true, { a: 1 }]) assert.deepEqual(limparLista(x), []);
  assert.deepEqual(limparLista([null, 1, { g: null }, { g: '' }, { g: 'a', qty: -3 }, { g: 'b', qty: 'muito', m: 5 }, { g: 'c', qty: 500, m: 'Spani' }]),
    [{ g: 'a', qty: 1 }, { g: 'b', qty: 1 }, { g: 'c', qty: 99, m: 'Spani' }]);
});

test('link de lista com "%" solto ou enorme não quebra', () => {
  assert.deepEqual(decodeCart('%E0%A4%A*2'), [{ g: '%E0%A4%A', qty: 2 }]);
  assert.equal(decodeCart(Array.from({ length: 900 }, (_, i) => `g${i}*1`).join('~')).length, 300);
  assert.deepEqual(decodeCart('*~**~'), []);
});
