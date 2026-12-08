import test from 'node:test';
import assert from 'node:assert/strict';
import { validadeComAno, itemValidity } from './readers/folheto.mjs';

test('virada do ano: o par de datas fica no ano certo', () => {
  const dez29 = Date.parse('2026-12-29T12:00:00Z');
  assert.deepEqual(validadeComAno('2026-12-28', '2026-01-03', dez29), ['2026-12-28', '2027-01-03']); // lido em dezembro
  const jan02 = Date.parse('2027-01-02T12:00:00Z');
  assert.deepEqual(validadeComAno('2027-12-28', '2027-01-03', jan02), ['2026-12-28', '2027-01-03']); // lido em janeiro
  const set10 = Date.parse('2026-09-10T12:00:00Z');
  assert.deepEqual(validadeComAno(null, '2027-03-31', set10), [null, '2027-03-31']); // ano impresso diferente: não mexe
  assert.deepEqual(validadeComAno('2026-03-01', '2026-09-30', set10), ['2026-03-01', '2026-09-30']); // validade longa
  assert.deepEqual(validadeComAno('2026-11-03', '2026-11-09', Date.parse('2026-11-05T12:00:00Z')), ['2026-11-03', '2026-11-09']);
  assert.deepEqual(validadeComAno(null, null), [null, null]);
});

test('validade de bloco continua funcionando com datas do ano atual', () => {
  const hoje = new Date();
  const d = (n) => new Date(hoje.getTime() + n * 864e5).toISOString().slice(0, 10);
  const v = itemValidity({ validFrom: d(0), validUntil: d(2) }, { validFrom: new Date(hoje.getTime() - 864e5).toISOString(), validUntil: new Date(hoje.getTime() + 5 * 864e5).toISOString() });
  assert.ok(Date.parse(v.validUntil) > Date.now());
});
