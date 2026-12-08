// Testes do leitor OCR (sem rede e sem Python): conferência contra o OCR, caixa da foto e o fluxo com modelo de texto simulado.
import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizarLinhas, conferir, precosDoOcr, imageBoxDe, lerPorOcr, lerJson, OcrFalhou, Indisponivel, promptOcr, temEspaco, precosFora, kgPelaPosicao, frasesDoOcr } from './readers/ocr-leitor.mjs';

// página 1000x1000 px: as caixas já estão em "0 a 1000"
const L = (t, x0, y0, x1, y1) => ({ t, box: [x0, y0, x1, y1] });
const pagina = (linhas) => ({ w: 1000, h: 1000, linhas });
// duas células: arroz (preço inteiro "7" + ",89" partido) e feijão (preço numa linha só)
const PAG = pagina([
  L('ARROZ TIO JOAO 5KG', 50, 300, 300, 330), L('R$', 60, 340, 80, 360), L('7', 85, 335, 150, 420), L(',89', 152, 338, 200, 370),
  L('FEIJAO CARIOCA 1KG', 450, 300, 700, 330), L('R$ 8,49', 460, 340, 600, 420),
]);
const ls = normalizarLinhas(PAG);
const numDe = (t) => ls.find((l) => l.t === t).n; // número da linha pelo texto (a ordem de leitura reordena)
const arroz = { name: 'Arroz Tio Joao 5kg', price: 7.89, category: 'alimenticios', others: [], linhas: ['ARROZ TIO JOAO 5KG', '7', ',89'].map(numDe) };
const feijao = { name: 'Feijão Carioca 1kg', price: 8.49, category: 'alimenticios', others: [], linhas: ['FEIJAO CARIOCA 1KG', 'R$ 8,49'].map(numDe) };

test('conferir: preço partido ("7" + ",89") é aceito', () => {
  assert.equal(precosDoOcr(ls).set.has(789), true);
  assert.equal(conferir([arroz, feijao], ls).ok, true);
});
test('conferir: preço partido com vírgula no inteiro ("35," + "90") é aceito', () => {
  const l2 = normalizarLinhas(pagina([L('MUSCULO KG', 100, 400, 300, 430), L('35,', 100, 300, 200, 390), L('90', 195, 305, 240, 340), L('KG', 200, 350, 240, 370)]));
  assert.equal(conferir([{ name: 'Músculo kg', price: 35.9 }], l2).ok, true);
});
test('conferir: preço inventado é rejeitado (principal, alternativo e "de")', () => {
  const c1 = conferir([{ ...arroz, price: 7.99 }, feijao], ls);
  assert.equal(c1.ok, false); assert.match(c1.motivo, /fora do OCR: 7\.99/);
  assert.equal(conferir([{ ...arroz, others: [{ price: 6.5, condition: 'a partir de 3 un.' }] }, feijao], ls).ok, false);
  assert.equal(conferir([{ ...arroz, listPrice: 9.99 }, feijao], ls).ok, false);
});
test('conferir: número de itens incoerente com os preços da página', () => {
  const muitos = Array.from({ length: 5 }, (_, i) => ({ ...feijao, name: 'Feijão ' + i }));
  assert.equal(conferir(muitos, ls).ok, false); // 5 itens, só 2 preços
  const cheia = normalizarLinhas(pagina(Array.from({ length: 10 }, (_, i) => L(`R$ ${i + 1},99`, 50 + i * 80, 400, 120 + i * 80, 430))));
  assert.equal(conferir([{ name: 'Só um', price: 1.99 }], cheia).ok, false); // 1 preço usado de 10 na página
  assert.equal(conferir([], cheia).ok, false);
});
test('conferir: preço inteiro sem centavos só vale se o inteiro aparece', () => {
  const l2 = normalizarLinhas(pagina([L('PEÇA', 10, 10, 100, 40), L('12', 10, 50, 100, 90), L('OUTRO', 300, 10, 400, 40), L('4,99', 300, 50, 400, 90)]));
  assert.equal(conferir([{ name: 'Peça', price: 12 }, { name: 'Outro', price: 4.99 }], l2).ok, true);
  assert.equal(conferir([{ name: 'Peça', price: 13 }, { name: 'Outro', price: 4.99 }], l2).ok, false);
});
test('imageBoxDe: união das linhas ampliada, no formato [y0,x0,y1,x1]', () => {
  const b = imageBoxDe(arroz.linhas, ls);
  assert.equal(b.length, 4);
  const [y0, x0, y1, x1] = b;
  assert.ok(y0 < 300 && x0 < 50 && y1 > 420 && x1 > 300, JSON.stringify(b));
  assert.ok(b.every((n) => n >= 0 && n <= 1000));
  assert.equal(imageBoxDe([99], ls), null); // linha que não existe
  assert.equal(imageBoxDe(undefined, ls), null);
  assert.equal(imageBoxDe([1, 2], normalizarLinhas(pagina([L('a', 0, 0, 10, 10), L('b', 900, 900, 990, 990)]))), null); // união enorme: linha citada errada
});
test('lerJson: aceita cerca de markdown e rejeita JSON cortado', () => {
  assert.deepEqual(lerJson('```json\n{"a":1}\n```'), { a: 1 });
  assert.equal(lerJson('{"products": [{"name": "x"'), null);
  assert.equal(lerJson('sem json'), null);
});
test('promptOcr: tira a regra do box e traz os exemplos de erro conhecidos', () => {
  const p = promptOcr('Você lê uma página de encarte.\n- box = [ymin, xmin, ymax, xmax] da foto.\n- outra regra\nResponda só com o objeto JSON.');
  assert.ok(!p.includes('ymin') && p.includes('outra regra') && /a partir de 3 un/.test(p) && /linhas/.test(p));
});

const resposta = (prods) => JSON.stringify({ validFrom: '2026-11-19', validUntil: '2026-11-25', products: prods });
const falso = (respostas, nome = 'falso') => {
  const p = { nome, tpm: 1e9, maxEntrada: 1e9, chamadas: [], chamar: async (prompt) => { p.chamadas.push(prompt); const r = respostas.shift(); if (r instanceof Error) throw r; return r; } };
  return p;
};
const ocrFalso = async () => [PAG];
const lerCom = (provedores) => lerPorOcr(Buffer.from('x'), 'Você lê uma página.\nResponda só com o objeto JSON.', { ocr: ocrFalso, provedores, log: null });

test('lerPorOcr: caminho feliz, com caixa da foto e leitor registrado', async () => {
  const r = await lerCom([falso([resposta([arroz, feijao])])]);
  assert.equal(r.products.length, 2);
  assert.equal(r.reader, 'ocr+falso'); assert.equal(r.model, 'ocr+falso');
  assert.equal(r.validUntil, '2026-11-25');
  assert.equal(r.products[0].box.length, 4);
  assert.equal(r.products[0].linhas, undefined);
});
test('lerPorOcr: JSON inválido na 1ª vez, válido na nova tentativa', async () => {
  const p = falso(['{"products": [{"name"', resposta([arroz, feijao])]);
  const r = await lerCom([p]);
  assert.equal(r.products.length, 2); assert.equal(p.chamadas.length, 2);
  assert.match(p.chamadas[1], /JSON inválido/);
});
test('lerPorOcr: preço inventado duas vezes manda a página para o Gemini (OcrFalhou)', async () => {
  const ruim = resposta([{ ...arroz, price: 7.79 }, feijao]);
  const p = falso([ruim, ruim]);
  await assert.rejects(lerCom([p]), (e) => e instanceof OcrFalhou && /fora do OCR: 7\.79/.test(e.message));
  assert.equal(p.chamadas.length, 2);
});
test('lerPorOcr: modelo indisponível passa a vez para o próximo', async () => {
  const a = falso([new Indisponivel('gemma: cota do dia esgotada')], 'a'), b = falso([resposta([arroz, feijao])], 'b');
  const r = await lerCom([a, b]);
  assert.equal(r.reader, 'ocr+b');
});
test('lerPorOcr: todos indisponíveis, página grande demais e sem chave viram OcrFalhou', async () => {
  await assert.rejects(lerCom([falso([new Indisponivel('x')])]), /nenhum modelo de texto respondeu/);
  const pequeno = falso([resposta([arroz, feijao])]); pequeno.maxEntrada = 10;
  await assert.rejects(lerCom([pequeno]), /passa do limite/);
  await assert.rejects(lerCom([]), OcrFalhou);
});
test('lerPorOcr: Python indisponível vira OcrFalhou com o motivo', async () => {
  await assert.rejects(lerPorOcr(Buffer.from('x'), 'p', { ocr: async () => { throw new Error('ocr indisponível: Python não encontrado'); }, provedores: [falso([])], log: null }),
    (e) => e instanceof OcrFalhou && /Python/.test(e.message));
});

test('lerPorOcr: modelo com a janela de tokens cheia passa a vez para o que tem espaço', async () => {
  const cheio = falso([resposta([arroz, feijao])], 'cheio');
  cheio.tpm = 1000; cheio.janela = [{ t: Date.now(), tokens: 1000 }];
  const livre = falso([resposta([arroz, feijao])], 'livre');
  assert.equal(temEspaco(cheio, 10), false);
  assert.equal(temEspaco(livre, 10), true);
  const r = await lerCom([cheio, livre]);
  assert.equal(r.reader, 'ocr+livre');
  assert.equal(cheio.chamadas.length, 0);
});

// ---------- Conferência por posição (06/12) ----------
// Duas linhas do folheto do Mercadinho Parceiro de 04/12, com as posições do OCR (0 a 1000). Linha de cima com "kg" lido
// pelo modelo; linha de baixo: o modelo esqueceu o "kg" e trocou os preços da Batata-doce (4,99) e da Maçã Gala (9,99).
const PARC_PAG = pagina([
  L('Alho', 100, 554, 168, 586), L('Laranja', 325, 556, 431, 590), L('Batata', 536, 558, 627, 583), L('lavada', 624, 558, 718, 583),
  L('Manga', 777, 555, 871, 588), L('Palmer', 869, 557, 965, 586),
  L('R$ 2,49', 64, 591, 210, 639), L('R$ 2,49', 312, 592, 454, 637), L('R$ 6,99', 554, 591, 701, 638), L('R$ 4,99', 800, 592, 946, 636),
  L('100 g', 99, 632, 173, 667), L('kg', 361, 634, 400, 667), L('kg', 603, 633, 641, 667), L('kg', 853, 635, 890, 667),
  L('Limão Tahiti', 57, 819, 217, 850), L('Cenoura', 321, 824, 439, 851), L('Batata-doce', 541, 821, 703, 850), L('Maçã', 798, 822, 876, 853), L('Gala', 877, 825, 941, 850),
  L('R$ 6,99', 63, 856, 211, 902), L('R$', 315, 861, 372, 898), L('5,99', 358, 857, 454, 903), L('R$ 4,99', 554, 856, 704, 902), L('R$', 800, 858, 856, 899), L('9,99', 849, 858, 946, 901),
  L('kg', 117, 901, 152, 931), L('kg', 361, 901, 398, 932), L('kg', 610, 902, 643, 929), L('kg', 853, 901, 891, 933),
]);
const PARCEIRO = normalizarLinhas(PARC_PAG);
const PARC_CERTO = [
  { name: 'Alho', price: 2.49, size: '100 g' }, { name: 'Laranja', price: 2.49, size: 'kg' }, { name: 'Batata lavada', price: 6.99, size: 'kg' },
  { name: 'Manga Palmer', price: 4.99, size: 'kg' }, { name: 'Limão Tahiti', price: 6.99 }, { name: 'Cenoura', price: 5.99 },
  { name: 'Batata-doce', price: 4.99 }, { name: 'Maçã Gala', price: 9.99 },
];
const PARC_TROCADO = PARC_CERTO.map((it) => (it.name === 'Batata-doce' ? { ...it, price: 9.99 } : it.name === 'Maçã Gala' ? { ...it, price: 4.99 } : it));

test('posição: preços trocados entre vizinhos são achados; a leitura certa passa', () => {
  assert.deepEqual(precosFora(PARC_CERTO, PARCEIRO), []);
  const f = precosFora(PARC_TROCADO, PARCEIRO);
  assert.deepEqual(f.map((x) => `${x.name} ${x.price}->${x.perto}`).sort(), ['Batata-doce 9.99->4.99', 'Maçã Gala 4.99->9.99']);
});
test('posição: preço que é de um terceiro item não conta como troca (Assaí, 08/12)', () => {
  // o OCR não leu o R$ 9,90 da pera; o R$ 17,90 logo abaixo do nome dela é da melancia, e o R$ 9,90 perto do alho é do kiwi
  const assai = normalizarLinhas(pagina([
    L('MELANCIA', 625, 298, 691, 310), L('PERA PORTUGUESA', 805, 300, 922, 311), L('R$17,90', 620, 313, 740, 344),
    L('ALHO A GRANEL', 438, 599, 535, 612), L('KIWI', 625, 608, 656, 617),
    L('DE R$ 17,90', 434, 614, 556, 644), L('POR R$ 14,90', 434, 650, 556, 680),
    L('DE R$ 12,90', 622, 620, 729, 642), L('POR$ 9,90', 622, 647, 729, 674),
  ]));
  const itens = [
    { name: 'Melancia Unidade', price: 17.9 }, { name: 'Pera Portuguesa KG', price: 9.9 },
    { name: 'Alho a Granel KG', price: 17.9, others: [{ price: 14.9, condition: 'no app Meu Assaí' }] },
    { name: 'Kiwi Bandeja 600g', price: 12.9, others: [{ price: 9.9, condition: 'no app Meu Assaí' }] },
  ];
  assert.deepEqual(precosFora(itens, assai), []);
});
test('posição: nome em cima da foto e preço embaixo (Nevada) não é troca', () => {
  // o preço da uva fica mais perto do nome da maçã que o preço da própria maçã, mas o padrão da página é "preço 220 abaixo"
  const nev = normalizarLinhas(pagina([
    L('UVA ROSADA', 120, 340, 270, 365), L('LIMÃO TAITI', 440, 335, 580, 360), L('MANGA PALMER', 740, 335, 925, 360),
    L('R$9,99', 145, 545, 235, 580), L('R$5,99', 460, 545, 555, 580), L('R$3,99', 780, 545, 875, 580),
    L('MAÇÃ FUJI GRAÚDA', 235, 655, 430, 680), L('MANDIOCA', 610, 655, 735, 680),
    L('R$4,99', 295, 870, 380, 905), L('R$2,99', 625, 870, 715, 905),
  ]));
  const itens = [['UVA ROSADA', 9.99], ['LIMÃO TAITI', 5.99], ['MANGA PALMER', 3.99], ['MAÇÃ FUJI GRAÚDA', 4.99], ['MANDIOCA', 2.99]].map(([name, price]) => ({ name, price }));
  assert.deepEqual(precosFora(itens, nev), []);
});
test('posição: "kg" impresso embaixo do preço entra no item que ficou sem unidade', () => {
  const { products, n } = kgPelaPosicao(PARC_CERTO, PARCEIRO);
  assert.equal(n, 4);
  assert.deepEqual(products.filter((p) => p.condition === 'preço por kg').map((p) => p.name), ['Limão Tahiti', 'Cenoura', 'Batata-doce', 'Maçã Gala']);
  assert.equal(products[0].condition, undefined); // Alho (100 g) e os que já têm "kg" ficam como estão
});
test('lerPorOcr: preços trocados duas vezes mandam a página para o Gemini', async () => {
  const prov = { nome: 'falso', maxEntrada: 1e6, chamar: async () => JSON.stringify({ products: PARC_TROCADO.map((p) => ({ ...p, category: 'alimenticios', others: [], linhas: [] })) }) };
  await assert.rejects(lerPorOcr(Buffer.from('x'), 'P', { ocr: async () => [PARC_PAG], provedores: [prov], log: null }), (e) => e instanceof OcrFalhou && /preço de outro produto/.test(e.message));
});
test('posição: tamanho colado ("5kg") não ganha "preço por kg"', () => {
  const pag = normalizarLinhas(pagina([L('ARROZ PRATO FINO', 100, 100, 300, 130), L('R$ 24,90', 100, 140, 300, 190), L('kg', 180, 195, 220, 215)]));
  for (const size of ['5kg', '5KG', '5 kg']) assert.equal(kgPelaPosicao([{ name: 'Arroz Prato Fino', price: 24.9, size }], pag).n, 0, size);
  assert.equal(kgPelaPosicao([{ name: 'Arroz Prato Fino', price: 24.9 }], pag).n, 1);
});
// Assaí, 07/12, página 4 (linhas reais do OCR, cantos de cima): nome em 4 linhas empilhadas e o OCR que leu só o "90"
// do R$ 18,90 do Carefree (o único "R$18,90" inteiro é do Protex, embaixo à esquerda).
const ASSAI_P4 = normalizarLinhas(pagina([
  L('PIQUITUCHO', 240, 95, 320, 108), L('PACOTE COM 120 UNIDADES', 240, 105, 372, 117),
  L('FRALDA DESCARTÁVEL', 64, 113, 199, 124), L('R$9,90', 249, 110, 348, 141), L('ABSORVENTE COM', 417, 103, 529, 115),
  L('ABAS CONFORTO', 417, 113, 521, 124), L('PROTETOR DIÁRIO', 594, 114, 707, 125),
  L('GIGA TURMA DA', 64, 123, 164, 134), L('CADA', 309, 130, 341, 142), L('NOTURNO SEMPRE', 417, 123, 531, 134),
  L('COM OU SEM PERFUME', 594, 123, 730, 134), L("SHAMPOO J0HNSON'S", 775, 123, 906, 134),
  L('MÓNICA', 64, 133, 118, 143), L('LIVRE TIPOS', 417, 132, 496, 143), L('TIPOS', 775, 132, 816, 144),
  L('PACOTE/TAMANHOS', 63, 141, 159, 152), L('R$49,90', 64, 146, 177, 173), L('R$8,90', 251, 139, 346, 166),
  L('CAREFREE', 594, 133, 659, 144), L('PACOTE COM 32 UNIDADES', 417, 141, 543, 152), L('R$19,90', 418, 146, 531, 174),
  L('PACOTE COM 80 UNIDADES', 594, 142, 720, 153), L('FRASCO 400ML', 773, 142, 846, 153), L('R$', 600, 152, 621, 162),
  L('90', 660, 153, 701, 167), L('R$17,', 776, 148, 844, 171), L(',90', 829, 151, 885, 170),
  L('CADA', 146, 166, 173, 175), L('A PARTIR DE 3UN.', 255, 164, 350, 176), L('CADA', 497, 166, 526, 175),
  L('CADA', 674, 167, 703, 176), L('CADA', 855, 167, 884, 176), L('Protes Protex', 83, 207, 172, 220),
  L('APARELHO', 776, 229, 844, 240), L('ENXAGUANTE', 594, 238, 678, 250), L('DE BARBEAR', 776, 238, 855, 250),
  L('SABONETE PROTEX', 65, 246, 182, 258), L('ÓLEO DESODORANTE', 242, 246, 367, 258),
  L('ESCOVA DENTAL PRO', 418, 246, 544, 258), L('BUCAL LISTERINE', 594, 248, 703, 260),
  L('PRESTOBARBA 3', 776, 248, 878, 260), L('FRAGRÁNCIAS', 65, 256, 155, 268),
  L('PAIXÃO FRAGRÁNCIAS', 241, 256, 379, 268), L('CUIDADO COLGATE', 418, 256, 534, 268),
  L('FRAGRÁNCIAS', 594, 258, 685, 269), L('GILLETTE TIPOS', 776, 258, 875, 269), L('R$18,90', 63, 269, 181, 301),
  L('PACK 8X85G', 64, 266, 126, 277), L('FRASCO 200ML', 241, 266, 315, 277), L('R$21,90', 242, 270, 354, 298),
  L('CARTELA COM 2 UNIDADES', 417, 266, 544, 277), L('R$12,90', 418, 270, 531, 298),
  L('FRASCO 500ML', 595, 268, 665, 276), L('2.99', 626, 274, 702, 292),
  L('CARTELA COM 4 UNIDADES', 777, 268, 901, 276), L('.90', 839, 274, 884, 295), L('CADA', 497, 292, 529, 301),
  L('CADA', 673, 292, 704, 301), L('CADA', 854, 292, 885, 301),
]));
const ASSAI_P4_ITENS = [
  ['FRALDA DESCARTÁVEL GIGA TURMA DA MÔNICA PACOTE/TAMANHOS', 49.9], ['TOALHA UMEDECIDA PIQUITUCHO PACOTE COM 120 UNIDADES', 9.9],
  ['ABSORVENTE COM ABAS CONFORTO NOTURNO SEMPRE LIVRE TIPOS PACOTE COM 32 UNIDADES', 19.9],
  ['PROTETOR DIÁRIO COM OU SEM PERFUME CAREFREE PACOTE COM 80 UNIDADES', 18.9], ["SHAMPOO JOHNSON'S TIPOS FRASCO 400ML", 17.9],
  ['SABONETE PROTEX FRAGRÂNCIAS PACK 8X85G', 18.9], ['ÓLEO DESODORANTE PAIXÃO FRAGRÂNCIAS FRASCO 200ML', 21.9],
  ['ESCOVA DENTAL PRO CUIDADO COLGATE CARTELA COM 2 UNIDADES', 12.9], ['ENXAGUANTE BUCAL LISTERINE FRAGRÂNCIAS FRASCO 500ML', 12.99],
  ['APARELHO DE BARBEAR PRESTOBARBA 3 GILLETTE TIPOS CARTELA COM 4 UNIDADES', 21.9],
].map(([name, price]) => ({ name, price }));
test('posição: nome em várias linhas empilhadas vira uma frase só', () => {
  const t = frasesDoOcr(ASSAI_P4).map((f) => f.t);
  assert.ok(t.includes('PROTETOR DIÁRIO COM OU SEM PERFUME CAREFREE PACOTE COM 80 UNIDADES'), t.join(' | '));
  assert.ok(t.includes('ESCOVA DENTAL PRO CUIDADO COLGATE CARTELA COM 2 UNIDADES'), t.join(' | '));
});
test('posição: lista em tabela (preço na mesma linha do nome) não empilha nomes de produtos diferentes', () => {
  const tab = normalizarLinhas(pagina([
    L('ARROZ TIO JOAO 5KG', 100, 100, 300, 112), L('R$ 24,90', 600, 100, 680, 112),
    L('FEIJAO CAMIL 1KG', 100, 114, 290, 126), L('R$ 7,99', 600, 114, 670, 126),
  ]));
  assert.deepEqual(frasesDoOcr(tab).map((f) => f.t), ['ARROZ TIO JOAO 5KG', 'FEIJAO CAMIL 1KG']);
  // preço na margem direita (longe) e preço antes do nome
  const larga = normalizarLinhas(pagina([
    L('ARROZ TIO JOAO 5KG', 100, 100, 300, 112), L('R$ 24,90', 840, 100, 920, 112),
    L('FEIJAO CAMIL 1KG', 100, 114, 290, 126), L('R$ 7,99', 840, 114, 910, 126),
  ]));
  assert.deepEqual(frasesDoOcr(larga).map((f) => f.t), ['ARROZ TIO JOAO 5KG', 'FEIJAO CAMIL 1KG']);
  const antes = normalizarLinhas(pagina([
    L('R$ 24,90', 20, 100, 90, 112), L('ARROZ TIO JOAO 5KG', 100, 100, 300, 112),
    L('R$ 7,99', 20, 114, 85, 126), L('FEIJAO CAMIL 1KG', 100, 114, 290, 126),
  ]));
  assert.deepEqual(frasesDoOcr(antes).map((f) => f.t), ['ARROZ TIO JOAO 5KG', 'FEIJAO CAMIL 1KG']);
});
test('posição: OCR que leu só os centavos no lugar do preço não acusa o item (Carefree, Assaí 08/12)', () => {
  assert.deepEqual(precosFora(ASSAI_P4_ITENS, ASSAI_P4), []);
  // erro de verdade na mesma página continua sendo achado: o absorvente com o preço do shampoo
  const errado = ASSAI_P4_ITENS.map((it) => (it.name.startsWith('ABSORVENTE') ? { ...it, price: 17.9 } : it));
  assert.ok(precosFora(errado, ASSAI_P4).some((x) => x.name.startsWith('ABSORVENTE')));
});
