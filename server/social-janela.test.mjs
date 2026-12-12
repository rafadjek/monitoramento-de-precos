import test from 'node:test';
import assert from 'node:assert/strict';
import { concordam } from './readers/folheto.mjs';
import { coletarJanela, enderecoFb, lerFacebook, lerInstagram, paginaFechada } from './collectors/social-janela.mjs';

const T = 1797076722; // 12/12/2026 11h58 UTC
const pagina = (midias) => `<script>x({"isProfileEmbed":true,"contextJSON":${JSON.stringify(JSON.stringify({ context: { username: 'loja', graphql_media: midias.map((m) => ({ shortcode_media: m })) } }))}})</script>`;

test('janela do Instagram: foto, carrossel inteiro, vídeo fora, data e link do post', () => {
  const r = lerInstagram(pagina([
    { __typename: 'GraphImage', shortcode: 'A1', taken_at_timestamp: T, display_url: 'https://scontent.cdninstagram.com/a.jpg' },
    { __typename: 'GraphSidecar', shortcode: 'B2', taken_at_timestamp: T, display_url: 'https://c/capa.jpg', edge_sidecar_to_children: { edges: [{ node: { display_url: 'https://c/1.jpg' } }, { node: { is_video: true, display_url: 'https://c/v.jpg' } }, { node: { display_url: 'https://c/2.jpg' } }] } },
    { __typename: 'GraphVideo', is_video: true, shortcode: 'C3', taken_at_timestamp: T, display_url: 'https://c/v.jpg' },
  ]));
  assert.deepEqual(r.map((p) => [p.code, p.images.length]), [['A1', 1], ['B2', 2]]);
  assert.equal(r[0].when, new Date(T * 1000).toISOString());
  assert.equal(r[1].link, 'https://www.instagram.com/p/B2/');
  assert.deepEqual(lerInstagram(pagina([])), []); // perfil aberto sem post é diferente de recusa
});

test('janela do Facebook: foto legível entra, álbum em miniatura e vídeo não; texto com colchete não quebra', () => {
  const post = (x) => ({ message: 'Oferta ] [ "só hoje"', createdTime: T, attachmentType: 'photo', photoWidth: 512, photoHeight: 640, photoURL: 'https://scontent.xx.fbcdn.net/v/t39.30808-6/933_1620926116745005_278_n.jpg?x=1', ...x });
  const html = `{"pageName":"Loja","timelinePosts":${JSON.stringify([post(), post({ attachmentType: 'album', albumPhotoURLs: ['https://a'] }), post({ photoWidth: 250, photoHeight: 250 }), post({ attachmentType: 'video' })])},"x":[1]}`;
  const r = lerFacebook(html, 'https://www.facebook.com/loja');
  assert.equal(r.length, 1);
  assert.equal(r[0].code, '1620926116745005');
  assert.equal(r[0].link, 'https://www.facebook.com/photo/?fbid=1620926116745005');
});

test('recusa, login ou página mudada: null (a reserva assume), nunca erro', () => {
  for (const h of [null, '', '<html>Entrar no Facebook</html>', '"contextJSON":"{quebrado"', '"contextJSON":"{}"', '"timelinePosts":[{"a":', '"timelinePosts":null']) {
    assert.equal(lerInstagram(h), null); assert.equal(lerFacebook(h, 'x'), null);
  }
});

test('Facebook: endereço /people/ vira profile.php; página sem publicações é "fechada", tela em branco é recusa', () => {
  assert.equal(enderecoFb('https://www.facebook.com/people/Shopping-dos-Frios/100063765781189/'), 'https://www.facebook.com/profile.php?id=100063765781189');
  assert.equal(enderecoFb('https://www.facebook.com/p/Adega-do-Parque-100085346660543/'), 'https://www.facebook.com/p/Adega-do-Parque-100085346660543/');
  assert.equal(paginaFechada('<b>Supermercado Stuk</b><div>10.561 seguidores</div>'), true);
  assert.equal(paginaFechada('<b>Nevada</b><div>1.200 seguidores</div>"timelinePosts":[]'), false);
  for (const h of [null, '', '<title>Facebook</title>', 'Entrar no Facebook']) assert.equal(paginaFechada(h), false);
});

test('coletarJanela: recusa depois de 5 vazios seguidos; perfil já sabido fechado não conta; só fechados na vez não é erro', async () => {
  const alvos = Object.fromEntries(['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((k) => [k, { ig: k }]));
  const abre = (...ks) => async (m) => (ks.includes(m.ig) ? [] : null);
  const r = await coletarJanela('ig', alvos, null, { abrirTeste: abre('a'), pausa: 0 });
  assert.deepEqual([r.lidos, r.vazios, r.recusou], [['a'], ['b', 'c', 'd', 'e', 'f'], true]);
  const s = await coletarJanela('ig', alvos, null, { abrirTeste: abre('a', 'g'), pausa: 0, jaFechados: new Set(['c']) });
  assert.deepEqual([s.lidos, s.recusou], [['a', 'g'], false]);
  await assert.rejects(coletarJanela('ig', alvos, null, { abrirTeste: abre(), pausa: 0 }), (e) => e.vazios.length === 5);
  const f = await coletarJanela('ig', { a: { ig: 'a' } }, null, { abrirTeste: abre(), pausa: 0, jaFechados: new Set(['a']) });
  assert.deepEqual([f.lidos, f.vazios, f.recusou], [[], ['a'], false]);
});

test('foto pequena do Facebook: só fica o produto em que as duas leituras concordam (Casa Hirata, 12/12/2026)', () => {
  const ocr = [{ name: 'CREATINA NUTREN 100% MONOHIDRATADA', size: '300G', price: 6.98 }, { name: 'FARELO AVEIA VITALIN', size: '1,005KG', price: 11.98 }, { name: 'TAPIOCA DA TERRINHA', size: '500 g', price: 5.28 }, { name: 'Pão Francês', price: 9.9 }];
  const visao = [{ name: 'Tapioca da Terrinha', size: '500G', price: 5.28 }, { name: 'Barra Prot Integral', size: '45G', price: 6.98 }, { name: 'Creatina Nutren', size: '300G', price: 43.5 }, { name: 'Farelo Aveia Vitalin', size: '160G', price: 11.98 }, { name: 'Pao frances kg', size: '1kg', price: 9.9 }];
  assert.deepEqual(concordam(ocr, visao).map((p) => p.name), ['TAPIOCA DA TERRINHA', 'Pão Francês']);
  assert.deepEqual(concordam(ocr, []), []); assert.deepEqual(concordam(null, visao), []);
  assert.equal(concordam([ocr[2], ocr[2]], visao).length, 1);
});

test('leitura dupla: preço do produto vizinho não confirma; preço extra só com as duas leituras', () => {
  const p = (name, price, size = null, x = {}) => ({ name, price, size, ...x });
  const nomes = (a, b) => concordam(a, b).map((r) => r.name);
  assert.deepEqual(nomes([p('Queijo Prato', 39.9), p('Queijo Mussarela', 39.9)], [p('Queijo Prato', 29.9), p('Queijo Mussarela', 39.9)]), ['Queijo Mussarela']);
  assert.deepEqual(nomes([p('Linguiça Calabresa', 16.9)], [p('Linguiça Toscana', 16.9), p('Linguiça Calabresa', 24.9)]), []);
  assert.deepEqual(nomes([p('Contra Filé', 59.9), p('Filé Mignon', 49.9)], [p('Contra Filé', 49.9), p('Filé Mignon', 59.9)]), []);
  assert.deepEqual(nomes([p('Creatina Nutren', 6.98, '300g')], [p('Barra Nutren', 6.98), p('Creatina Nutren', 43.5, '300g')]), []);
  assert.deepEqual(nomes([p('Skol', 3.99, '269ml'), p('Skol', 4.99, '350ml')], [p('Skol', 4.99, '350 ml'), p('Skol', 3.99, '269ml')]), ['Skol', 'Skol']);
  assert.deepEqual(nomes([p('Suco Uva', 8, '1 litro'), p('Acém', 30, 'kg')], [p('Suco de Uva', 8, '1L'), p('Acem', 30, '1kg')]), ['Suco Uva', 'Acém']);
  assert.deepEqual(nomes([p('Queijo Prato', 39.9)], [p('Queijo Mussarela', 39.9)]), [], 'uma leitura pulou o produto');
  const [s] = concordam([p('Skol lata', 4.99, null, { others: [{ price: 1.99, condition: 'a partir de 3 un' }], listPrice: 9, condition: 'R$ 1,99 no app' })], [p('Skol lata', 4.99)]);
  assert.deepEqual([s.price, s.others, s.listPrice, s.condition], [4.99, [], null, null]);
  assert.deepEqual(nomes([p('Skol lata', 4.99, null, { others: [{ price: 1.99, condition: 'por' }] })], [p('Skol lata', 4.99)]), []);
});

test('leitura dupla: condição vista por uma das leituras fica; produto omitido não empresta o preço', () => {
  const p = (name, price, size = null, x = {}) => ({ name, price, size, ...x });
  const c = (a, b) => concordam([p('Skol lata', 1.99, null, { condition: a })], [p('Skol lata', 1.99, null, { condition: b })])[0].condition;
  assert.equal(c('a partir de 3 un.', 'A partir de 3 unidades'), 'a partir de 3 un.');
  assert.equal(c(null, 'a partir de 3 un'), 'a partir de 3 un');
  assert.equal(c('kg', 'no cartão da loja'), 'no cartão da loja');
  assert.equal(c('leve 2', 'no cartão da loja'), 'no cartão da loja');
  assert.equal(c(null, null), null);
  const n = (a, b) => concordam(a, b).map((r) => r.name);
  assert.deepEqual(n([p('Linguiça Toscana Sadia', 16.9), p('Linguiça Calabresa Sadia', 16.9)], [p('Linguiça Calabresa Sadia', 16.9)]), ['Linguiça Calabresa Sadia']);
  assert.deepEqual(n([p('Linguiça Toscana Sadia', 16.9)], [p('Linguiça Calabresa Sadia', 16.9)]), []);
  assert.deepEqual(n([p('Losartana', 9.9, '100mg')], [p('Losartana', 9.9, '50mg')]), []);
  assert.deepEqual(n([p('Arroz Integral', 7, '1kg')], [p('Arroz Integral 1kg', 7)]), ['Arroz Integral']);
  assert.deepEqual(n([p('Calabresa Aurora', 21)], [p('Linguiça Calabresa', 21, null, { brand: 'Aurora' })]), ['Calabresa Aurora']);
});
