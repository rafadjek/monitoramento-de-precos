// Lojas de Lins de 09/12/2026: UaiRango (Bardega, Geladão), Nissei, Farmácia Unimed Lins e jornal da Drogaria Total.
import test from 'node:test';
import assert from 'node:assert/strict';
import { lerFluxo, lerLoja } from './collectors/uairango.mjs';
import { lerVitrine, filhas, linha as linhaNissei } from './collectors/nissei.mjs';
import { linha as linhaUnimed } from './collectors/unimedlins.mjs';
import { pdfDoJornal } from './collectors/drogariatotal.mjs';
import { nomeComTipo } from './collectors/olaclick.mjs';
import { fineCategory } from './category.mjs';

// Codifica como o React Router 7 (turbo-stream): lista plana, objeto com chaves "_<índice da chave>", -5 = null.
function codifica(valor) {
  const arr = [];
  const put = (v) => {
    if (v === null || v === undefined) return -5;
    const i = arr.length;
    arr.push(null);
    if (Array.isArray(v)) arr[i] = v.map(put);
    else if (typeof v === 'object') {
      const o = {};
      for (const [k, x] of Object.entries(v)) { const ki = arr.length; arr.push(k); o[`_${ki}`] = put(x); }
      arr[i] = o;
    } else arr[i] = v;
    return i;
  };
  put(valor);
  return `<script>streamController.enqueue(${JSON.stringify(JSON.stringify(arr))});</script>`;
}
const loja = (menu) => codifica({ loaderData: { 'routes/store': { store: { nome: 'Teste' }, menu, gondola: null, path: '/delivery/lins-sp/teste' } }, actionData: null });
const prod = (id, nome, opcoes) => ({ id, nome, imagem: null, promocao: false, opcoes: opcoes.map(([n, v, o], k) => ({ id: `${id}o${k}`, nome: n, valor: v, valor_original: o ?? null })) });
const cfg = { market: 'Bar Teste', scope: 'teste', collectedAt: '2026-12-09T12:00:00Z' };

test('UaiRango: decodifica o fluxo de dados da página', () => {
  const d = lerFluxo(loja([{ nome: 'Cervejas', disponivel: true, produtos: [] }]));
  assert.equal(d.loaderData['routes/store'].menu[0].nome, 'Cervejas');
  assert.equal(d.actionData, null);
  assert.equal(lerFluxo('<html>nada</html>'), null);
});

test('UaiRango: cada opção vira um produto; preço riscado; tabacaria e seção indisponível saem', () => {
  const html = loja([
    { nome: 'Refrigerantes', disponivel: true, produtos: [prod('a', 'Coca-Cola', [['350ml', 4.5], ['2L', 11.9, 13.5]])] },
    { nome: 'Cachaça e Destilados (quentes)', disponivel: true, produtos: [prod('b', 'Vodka Askov 900ml', [['900ml', 17]]), prod('c', '51 965ml', [['965ml', 17.5]])] },
    { nome: 'Tabacaria', disponivel: true, produtos: [prod('d', 'Cigarro', [['Maço', 12]])] },
    { nome: 'Fechada', disponivel: false, produtos: [prod('e', 'Skol', [['Lata', 4]])] },
    { nome: 'Diversos', disponivel: true, produtos: [prod('f', 'Copo Descartável 300ml', [['Unidade', 0.15]])] },
  ]);
  const { rows, fora } = lerLoja(html, cfg);
  assert.deepEqual(rows.map((r) => r.name), ['Coca-Cola 350ml', 'Coca-Cola 2L', 'Vodka Askov 900ml', 'Cachaça 51 965ml', 'Copo Descartável 300ml']);
  assert.equal(rows[1].listPrice, 13.5);
  assert.equal(rows[1].size, '2l');
  assert.equal(rows[0].productUrl, 'https://www.uairango.com/delivery/lins-sp/teste?produto=a');
  assert.equal(fora.secao, 1);
  assert.equal(fora.indisponivel, 1);
  assert.equal(fineCategory(rows[0]), 'bebidas');
  assert.equal(fineCategory(rows[4]), 'outros'); // copo descartável não é bebida nem comida
});

test('tipo da bebida: não põe "Cachaça" na frente de vodka nem "Gin" na frente de rum', () => {
  assert.equal(nomeComTipo('Vodka Askov 900ml', 'Cachaça e Destilados (quentes)'), 'Vodka Askov 900ml');
  assert.equal(nomeComTipo('Rum Bacardi Big Apple 980ml', 'Gin e Run'), 'Rum Bacardi Big Apple 980ml');
  assert.equal(nomeComTipo('Seagers 980ml', 'Gin e Run'), 'Gin Seagers 980ml');
  assert.equal(nomeComTipo('Frade', 'VINHOS'), 'Vinho Frade');
});

const cartao = (id, nome, href) => `<div class="produto p-2" data-produto_id="${id}"><a href="${href}" class="img-produt-style"><img loading="lazy" class="imagem-produto" src="https://www.farmaciasnissei.com.br/media/produtos/${id}.webp" alt=""></a><span data-target="nome_produto" class="text-body">${nome}</span></div>`;

test('Nissei: lê os cartões da vitrine e as subcategorias diretas', () => {
  const html = cartao(10, 'Água de Coco Campo Largo 900ml', '/agua-de-coco-900ml') + cartao(11, 'Bala Halls &amp; Cia 27,5g', '/bala-halls') + cartao(10, 'repetido', '/x')
    + '<a href="/categorias/mercearia/bebida"></a><a href="/categorias/mercearia/bebida/agua"></a><a href="/categorias/beleza/perfume"></a>';
  const v = lerVitrine(html);
  assert.deepEqual(v.map((x) => x.id), ['10', '11']);
  assert.equal(v[1].name, 'Bala Halls & Cia 27,5g');
  assert.equal(v[0].url, 'https://www.farmaciasnissei.com.br/agua-de-coco-900ml');
  assert.deepEqual(filhas(html, 'mercearia'), ['mercearia/bebida']);
  assert.deepEqual(filhas(html, 'mercearia/bebida'), ['mercearia/bebida/agua']);
});

const preco = (fim, ini, extra = {}) => ({ publico: { valor_fim: String(fim), valor_ini: String(ini), is_disponivel: true, qtd_estoque: 10, ...extra } });
const p = (id, name) => ({ id, name, url: `https://x/${id}`, image: null });

test('Nissei: preço, riscado, Club Nissei, receita pela categoria e esgotado', () => {
  const at = { collectedAt: '2026-12-09T12:00:00Z' };
  const a = linhaNissei(p('1', 'Imosec 2mg 12 Comprimidos'), preco(9.9, 12.58), { ...at, caminhos: new Set(['medicamentos/isentos-de-prescricao']) });
  assert.equal(a.price, 9.9);
  assert.equal(a.listPrice, 12.58);
  assert.equal(a.rx, undefined);
  const b = linhaNissei(p('2', 'Qlaira 28 Comprimidos'), { ...preco(65.9, 65.9), clube: { valor_fim: '55.90' } }, { ...at, caminhos: new Set(['medicamentos/anticoncepcional']) });
  assert.equal(b.price, 55.9);
  assert.equal(b.listPrice, 65.9);
  assert.match(b.condition, /Club Nissei/);
  assert.equal(b.rx, true);
  assert.equal(fineCategory(b), 'farmacia');
  const c = linhaNissei(p('3', 'Antibiótico X'), preco(20, 20, { is_retencao_receita: true }), { ...at, caminhos: new Set(['saude/outros']) });
  assert.equal(c.rx, true);
  assert.equal(linhaNissei(p('6', 'Prednisona 20Mg 10 Comprimidos'), preco(8, 8), { ...at, caminhos: new Set(['medicamentos/isentos-de-prescricao']) }).rx, true);
  assert.equal(linhaNissei(p('4', 'Esgotado'), preco(5, 5, { qtd_estoque: 0 }), { ...at, caminhos: new Set(['mercearia']) }), null);
  const d = linhaNissei(p('5', 'Shampoo Seda 325ml'), preco(12, 12), { ...at, caminhos: new Set(['higiene-pessoal', 'higiene-pessoal/banho']) });
  assert.equal(d.categoryRaw, 'higiene pessoal > banho');
  assert.equal(d.category, 'higiene');
  assert.equal(d.size, '325ml');
});

const sku = (x) => ({ id: 1, name: 'X', nomeCompleto: 'GLIFAGE XR 500MG CX 30 COMP', newPrice: 7.43, oldPrice: 0, availibilityCount: 5, venderSemEstoque: 0, tarja: 1, tipoMedicamento: 'R', produtoRestricao: { mensagem: [] }, images: [{ medium: 'https://img/m.jpg' }], ...x });

test('Unimed Lins: receita pela tarja, genérico pelo tipo, riscado, esgotado e validade da promoção', () => {
  const at = { departamento: 'Medicamentos', collectedAt: '2026-12-09T12:00:00Z' };
  const a = linhaUnimed(sku(), at);
  assert.equal(a.rx, true);
  assert.equal(a.generic, undefined);
  assert.equal(a.listPrice, null);
  assert.equal(a.imageUrl, 'https://img/m.jpg');
  const b = linhaUnimed(sku({ tarja: null, tipoMedicamento: 'G', nomeCompleto: 'PANTOPRAZOL 40MG', newPrice: 10, oldPrice: 15, precoPromoVigenciaFim: '2099-12-31T23:59:00' }), at);
  assert.equal(b.rx, 'talvez'); // Pantoprazol com tarja vazia: a loja não diz, fica fora das ofertas
  assert.equal(b.generic, true);
  assert.equal(b.listPrice, 15);
  assert.equal(b.validUntil, '2100-01-01T02:59:00.000Z'); // 23:59 de Brasília, rode onde rodar
  assert.equal(linhaUnimed(sku({ availibilityCount: 0 }), at), null);
  assert.equal(linhaUnimed(sku({ tarja: 0, produtoRestricao: { mensagem: [{ titulo: 'ATENÇÃO, ESTE PRODUTO POSSUI VENDA CONTROLADA' }] } }), at).rx, true);
  assert.equal(linhaUnimed(sku({ tarja: null }), { ...at, departamento: 'Perfumaria' }).category, 'higiene');
  assert.equal(linhaUnimed(sku({ nomeCompleto: 'VITAMINA D3 50.000UI C/12 CAP', tarja: null, tipoClassificacao: 'O' }), at).rx, 'talvez');
  assert.equal(linhaUnimed(sku({ nomeCompleto: 'VITAMINA D3 2.000 UI 30 CAP', tarja: null, tipoClassificacao: 'O' }), at).rx, undefined);
  assert.equal(linhaUnimed(sku({ nomeCompleto: 'PIRANHA GRANDE', tipoClassificacao: 'O' }), { ...at, departamento: 'Perfumaria' }).rx, undefined);
});

test('Drogaria Total: acha o PDF do jornal no leitor da página de ofertas', () => {
  const html = 'window.option_df_63110 = {"outline":[],"source":"https:\\/\\/www.drogariatotal.com.br\\/wp-content\\/uploads\\/2026\\/12\\/Jornal-DEZEMBRO.pdf","wpOptions":"true"};';
  assert.equal(pdfDoJornal(html), 'https://www.drogariatotal.com.br/wp-content/uploads/2026/12/Jornal-DEZEMBRO.pdf');
  assert.equal(pdfDoJornal('<html></html>'), null);
});
