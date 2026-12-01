import test from 'node:test';
import assert from 'node:assert/strict';
import { FILIAIS, somarFilial, EDGES, MAX_CENTS, simBatch, catalog, muitasFalhas } from './collectors/drogariasaopaulo.mjs';

const filial = (nome) => FILIAIS.find((f) => f.nome === nome);
const resposta = (itens) => ({
  items: itens.map((x, i) => ({ id: x.id, requestIndex: i, availability: x.status ?? 'available', price: x.price ?? 2249, listPrice: x.listPrice ?? 2999 })),
  logisticsInfo: itens.map((x, i) => ({ itemIndex: i, slas: (x.pontos ?? []).map((p) => ({ deliveryChannel: 'pickup-in-point', pickupPointId: p })) })),
});

test('são consultadas as 6 filiais de Mauá e Ribeirão Pires', () => {
  assert.equal(FILIAIS.length, 6);
  for (const f of FILIAIS) assert.ok(f.ponto.startsWith(`${f.seller}_`), f.nome);
});

// Caso real de 01/12/2026: pedindo os itens juntos ao vendedor "1", a loja escolhia uma filial só para o pedido todo
// e as outras sumiam. Cada filial é consultada à parte e os resultados são somados.
test('filiais consultadas à parte são somadas no mesmo item', () => {
  const out = new Map();
  const [z, rp] = [filial('Mauá Jardim Zaira'), filial('RP Centro')];
  somarFilial(out, ['945501', '940640'], resposta([{ id: '945501', pontos: [z.ponto] }, { id: '940640', pontos: [z.ponto] }]), z);
  somarFilial(out, ['945501', '940640'], resposta([{ id: '945501', pontos: [rp.ponto] }, { id: '940640', status: 'withoutStock' }]), rp);
  assert.deepEqual(out.get('945501'), { status: 'available', price: 22.49, listPrice: 29.99, stores: ['Mauá Jardim Zaira', 'RP Centro'] });
  assert.deepEqual(out.get('940640').stores, ['Mauá Jardim Zaira']);
  assert.equal(out.get('940640').status, 'available');
});

test('só vale a retirada na própria filial consultada', () => {
  const out = new Map();
  somarFilial(out, ['1'], resposta([{ id: '1', pontos: ['drogariaspparquesaorafael_645'] }]), filial('RP Centro'));
  assert.deepEqual(out.get('1').stores, []);
});

test('sem estoque em uma filial não apaga a outra, em qualquer ordem', () => {
  const out = new Map();
  const [a, b] = [filial('Mauá Vila Assis'), filial('RP Francisco Monteiro')];
  somarFilial(out, ['1'], resposta([{ id: '1', status: 'withoutStock' }]), a);
  assert.equal(out.get('1').status, 'withoutStock');
  somarFilial(out, ['1'], resposta([{ id: '1', pontos: [b.ponto] }]), b);
  assert.deepEqual(out.get('1').stores, ['RP Francisco Monteiro']);
  assert.equal(out.get('1').status, 'available');
});

test('preço: vale o menor entre as filiais com retirada, com o "de" da mesma filial', () => {
  const out = new Map();
  const [a, b] = [filial('Mauá Vila Assis'), filial('RP Centro')];
  somarFilial(out, ['1'], resposta([{ id: '1', price: 2000, listPrice: 2500, pontos: [a.ponto] }]), a);
  somarFilial(out, ['1'], resposta([{ id: '1', price: 1800, listPrice: 1800, pontos: [b.ponto] }]), b);
  assert.equal(out.get('1').price, 18);
  assert.equal(out.get('1').listPrice, 18);
});

test('faixas de preço não deixam buraco e param no limite de preço', () => {
  assert.equal(EDGES[0], 1);
  assert.equal(EDGES.at(-1), MAX_CENTS + 1);
  for (let i = 1; i < EDGES.length; i++) assert.ok(EDGES[i] > EDGES[i - 1]);
});

// Loja simulada: sem rede e sem esperar as pausas.
function lojaFalsa(t, responder) {
  let n = 0;
  t.mock.method(globalThis, 'setTimeout', (f) => setImmediate(f));
  t.mock.method(globalThis, 'fetch', async (url, init) => { n++; return responder(url, init, n); });
  return () => n;
}
const simular = (init) => {
  const { items } = JSON.parse(init.body);
  return resposta(items.map((x) => ({ id: x.id, pontos: [FILIAIS.find((f) => f.seller === x.seller).ponto] })));
};

test('lote com um item ruim é dividido e só esse item fica sem resposta', async (t) => {
  lojaFalsa(t, (url, init) => (init.body.includes('"ruim"') ? new Response('', { status: 400 }) : Response.json(simular(init))));
  const ids = ['ruim', ...Array.from({ length: 299 }, (_, i) => `i${i}`)];
  const out = new Map(), fails = { sim: 0, seguidas: 0 };
  await simBatch(ids, filial('RP Centro'), out, fails);
  assert.equal(fails.sim, 1);
  assert.equal(out.size, 299);
});

test('filial fora do ar para a coleta logo e diz qual é', async (t) => {
  const chamadas = lojaFalsa(t, () => new Response('', { status: 400 }));
  const ids = Array.from({ length: 300 }, (_, i) => `i${i}`);
  await assert.rejects(simBatch(ids, filial('RP Centro'), new Map(), { sim: 0, seguidas: 0 }), /RP Centro/);
  assert.ok(chamadas() <= 20, `${chamadas()} chamadas`);
});

test('catálogo com instabilidade curta (4 erros 503) ainda responde', async (t) => {
  lojaFalsa(t, (url, init, n) => (n <= 4 ? new Response('', { status: 503 }) : Response.json([], { headers: { resources: '0-0/7' } })));
  assert.equal((await catalog(1, 199, 0)).total, 7);
});

test('muitas consultas sem resposta tornam a coleta incompleta', () => {
  assert.equal(muitasFalhas(100, 11000), false); // 66 mil consultas item x filial
  assert.equal(muitasFalhas(700, 11000), true);
});
