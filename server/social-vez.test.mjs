// Ritmo da coleta de redes sociais (12/12/2026)
import test from 'node:test';
import assert from 'node:assert/strict';
import { ritmo, vez } from './collectors/social-vez.mjs';

const agora = Date.parse('2026-12-12T12:00:00Z');
const ha = (dias) => new Date(agora - dias * 86400e3).toISOString();

test('social: ritmo conforme oferta lida e data do último post', () => {
  assert.equal(ritmo({ post: ha(1), oferta: ha(3) }, agora), 'oferta');
  assert.equal(ritmo({ post: ha(90), oferta: ha(3) }, agora), 'oferta');
  assert.equal(ritmo({ post: ha(10), oferta: ha(60) }, agora), 'posta');
  assert.equal(ritmo({}, agora), 'posta');
  assert.equal(ritmo({ post: ha(200) }, agora), 'parado');
});

test('social: quem publica oferta todo dia, quem só posta a cada 5 dias, parado a cada 14', () => {
  assert.ok(vez({ post: ha(1), oferta: ha(1), visto: ha(1) }, { agora }));
  assert.equal(vez({ post: ha(1), oferta: ha(1), visto: ha(0.2) }, { agora }), null); // 2ª rodada do mesmo dia
  assert.equal(vez({ post: ha(1), visto: ha(4) }, { agora }), null);
  assert.ok(vez({ post: ha(1), visto: ha(5) }, { agora }).dias >= 5);
  assert.equal(vez({ post: ha(300), visto: ha(13) }, { agora }), null);
  assert.deepEqual(vez({ post: ha(300), visto: ha(14) }, { agora }), { dias: 15, posts: 2 });
});

test('social: rede de mercado em toda rodada e perfil novo com a janela inteira', () => {
  assert.ok(vez({ post: ha(0), oferta: ha(0), visto: ha(0.2) }, { agora, sempre: true }));
  assert.equal(vez({ visto: ha(0.1) }, { agora, sempre: true }), null);
  assert.deepEqual(vez({ post: ha(3) }, { agora }), { dias: 7, posts: 6 });
});
