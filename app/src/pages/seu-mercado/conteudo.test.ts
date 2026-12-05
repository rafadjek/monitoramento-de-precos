// node --test src/pages/seu-mercado/conteudo.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { mensagemMercado, validarMercado, type LeadMercado } from './conteudo.ts';

const ok: LeadMercado = { nome: 'Ana', mercado: 'Mercado Bom Preço', cidade: 'Mauá', plano: 'Destaque', mensagem: '' };

test('pedido completo passa e vira mensagem com mercado, cidade e plano', () => {
  assert.deepEqual(validarMercado(ok), {});
  const m = mensagemMercado(ok);
  assert.match(m, /Mercado: Mercado Bom Preço/);
  assert.match(m, /Cidade: Mauá/);
  assert.match(m, /Plano de interesse: Destaque/);
  assert.doesNotMatch(m, /Mensagem:/);
});
test('campos faltando ou plano desconhecido dão erro', () => {
  const e = validarMercado({ nome: ' ', mercado: '', cidade: 'x', plano: 'Ouro', mensagem: 'a'.repeat(601) });
  assert.deepEqual(Object.keys(e).sort(), ['cidade', 'mensagem', 'mercado', 'nome', 'plano']);
});
