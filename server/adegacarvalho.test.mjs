// Adega Carvalho (consulta de preço do site, 12/12/2026)
import test from 'node:test';
import assert from 'node:assert/strict';
import { linha, refinos, termosDoNome } from './collectors/adegacarvalho.mjs';

const T = '2026-12-12T12:00:00Z';
test('Adega Carvalho: lata e caixa com quantidade entram; copão, dose, caixa sem quantidade e tabacaria não', () => {
  assert.equal(linha({ nome: 'CERVEJA SKOL LATA 350ML', precoVenda: 3.6 }, T).size, '350ml');
  assert.equal(linha({ nome: 'CAIXA CERVEJA SKOL LATA 269ML 15UN', precoVenda: 43 }, T).price, 43);
  assert.equal(linha({ nome: 'AGUA MINERAL 1,5LT', precoVenda: 3 }, T).size, '1.5l');
  for (const n of ['COPAO GIN TONICA 500ML', 'DOSE WHISKY RED LABEL', 'CAIXA CERVEJA X', 'FILTRO PAPELITO', 'CUIA UNIDADE', 'ESSENCIA ZOMO 50G', 'SEDA SMOKING'])
    assert.equal(linha({ nome: n, precoVenda: 5 }, T), null, n);
  assert.equal(linha({ nome: 'CERVEJA', precoVenda: 0 }, T), null);
  assert.equal(linha(null, T), null);
});

test('Adega Carvalho: termos e refinamento da busca em bola de neve', () => {
  assert.deepEqual(termosDoNome('CERVEJA SKOL LATA 350ML'), ['cerveja', 'skol', 'lata', '350ml']);
  assert.deepEqual(refinos('ce', ['cerveja skol', 'vodka ice', 'licor 43 ce']), ['cer']);
  assert.deepEqual(refinos('ml', ['skol 350ml', 'agua 500ml lata']), []);
});
