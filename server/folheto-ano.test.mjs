import test from 'node:test';
import assert from 'node:assert/strict';
import { anoMaisProximo, itemValidity } from './readers/folheto.mjs';

test('virada do ano: a data sem o ano certo fica no ano mais perto da leitura', () => {
  const dez29 = Date.parse('2026-12-29T12:00:00Z');
  assert.equal(anoMaisProximo('2026-01-03', dez29), '2027-01-03'); // "a 03/01" lido em dezembro
  assert.equal(anoMaisProximo('2026-12-28', dez29), '2026-12-28');
  const jan02 = Date.parse('2027-01-02T12:00:00Z');
  assert.equal(anoMaisProximo('2027-12-28', jan02), '2026-12-28'); // "de 28/12" lido em janeiro
  assert.equal(anoMaisProximo('2027-01-03', jan02), '2027-01-03');
  // datas normais não mudam; texto inválido passa igual
  assert.equal(anoMaisProximo('2026-11-09', Date.parse('2026-11-05T12:00:00Z')), '2026-11-09');
  assert.equal(anoMaisProximo(null), null);
  assert.equal(anoMaisProximo('03/01'), '03/01');
});

test('validade de bloco continua funcionando com datas do ano atual', () => {
  const hoje = new Date();
  const d = (n) => new Date(hoje.getTime() + n * 864e5).toISOString().slice(0, 10);
  const v = itemValidity({ validFrom: d(0), validUntil: d(2) }, { validFrom: new Date(hoje.getTime() - 864e5).toISOString(), validUntil: new Date(hoje.getTime() + 5 * 864e5).toISOString() });
  assert.ok(Date.parse(v.validUntil) > Date.now());
});
