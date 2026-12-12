import test from 'node:test';
import assert from 'node:assert/strict';
import { avaliarChaveCloudflare, avaliarSocial, avaliarColeta, avaliarConferencia, avaliarEncartes, avaliarExecucoes, avaliarLeitura, avaliarWorker, coletoresDasFarmacias, coletoresParaRefazer, conferenciasQueFalharam, lembrarAlertas, quedasEmBloco, resumir, resumirConferencia } from './tools/vigia.mjs';

const col = (over = {}) => ({ em: '2026-11-29', n: 6794, cat: { alimenticios: 5000, limpeza: 624 }, d50: 0, ...over });
const tipos = (l) => l.map((p) => p.tipo);
const AGORA = Date.parse('2026-11-30T12:00:00Z');
const run = (conclusion, updated_at, status = 'completed') => ({ status, conclusion, updated_at, html_url: 'x' });

test('resumir: conta categorias e descontos de 50% ou mais', () => {
  const r = resumir([
    { category: 'limpeza', price: 5, listPrice: 10, collectedAt: 'a' },
    { category: 'limpeza', price: 9, listPrice: 10, collectedAt: 'b' },
    { price: 9, listPrice: null, collectedAt: 'a' },
  ]);
  assert.deepEqual(r, { em: 'b', n: 3, cat: { limpeza: 2, outros: 1 }, d50: 1 });
});

test('categoria incompleta é percebida mesmo com o total quase igual (limpeza, 30/11/2026)', () => {
  assert.deepEqual(tipos(avaliarColeta('A', [col(), col()], col({ n: 6541, cat: { alimenticios: 4900, limpeza: 468 } }))), ['categoria']);
});

test('salto de descontos e queda do total são percebidos; variação normal e mercado novo não', () => {
  assert.deepEqual(tipos(avaliarColeta('A', [col(), col()], col({ d50: 200 }))), ['desconto']);
  assert.deepEqual(tipos(avaliarColeta('A', [col(), col()], col({ n: 4000 }))), ['quantidade']);
  assert.deepEqual(avaliarColeta('A', [col(), col()], col({ n: 6700, cat: { alimenticios: 4900, limpeza: 600 }, d50: 15 })), []);
  assert.deepEqual(avaliarColeta('A', [col()], col({ n: 10 })), []);
  // coleta de teste pequena entre as anteriores não vira referência de desconto (Coop Drogaria, 04/12/2026)
  const teste = col({ n: 50, cat: { outros: 50 }, d50: 18 });
  assert.deepEqual(avaliarColeta('C', [teste, col({ n: 8319, d50: 499 })], col({ n: 8610, d50: 500 })), []);
  assert.deepEqual(tipos(avaliarColeta('C', [teste, col({ n: 8319, d50: 499 })], col({ n: 8610, d50: 2000 }))), ['desconto']);
});

test('queda em bloco: só conta o último dia', () => {
  const ids = {};
  for (let i = 0; i < 100; i++) ids[`atacadao:${i}`] = [[308, 10], [331, i < 60 ? 3 : 9.5]];
  assert.deepEqual(tipos(quedasEmBloco({ last: 331, ids })), ['queda-em-bloco']);
  assert.deepEqual(quedasEmBloco({ last: 332, ids }), []);
});

test('conferência: 30% de uma vez ou mais de 10% duas vezes seguidas', () => {
  assert.equal(avaliarConferencia([{ pct: { A: 33 } }]).length, 1);
  assert.equal(avaliarConferencia([{ pct: { A: 13 } }, { pct: { A: 20 } }]).length, 1);
  assert.equal(avaliarConferencia([{ pct: { A: 0 } }, { pct: { A: 20 } }]).length, 0);
  assert.deepEqual(avaliarConferencia([]), []);
});

test('conferência que falhou não apaga o problema nem quebra a sequência', () => {
  assert.equal(avaliarConferencia([{ pct: { A: 33 } }, { pct: {} }]).length, 1);
  assert.equal(avaliarConferencia([{ pct: { A: 20 } }, { pct: {} }, { pct: { A: 20 } }]).length, 1);
  assert.equal(avaliarConferencia([{ pct: { A: 33 } }, { pct: { A: 0 } }]).length, 0);
});

test('conferência sem resultado nunca fica em silêncio (Atacadão e Drogaria São Paulo, 30/11/2026)', () => {
  const c = resumirConferencia({ geradoEm: 'x', mercados: {
    A: { conferidos: 0, divergentes: 0, erro: 'Timeout 10000ms' }, B: { conferidos: 12, divergentes: 6, bloqueado: true }, C: { conferidos: 15, divergentes: 3 },
  } });
  assert.deepEqual(c.pct, { B: 50, C: 20 });
  assert.deepEqual(Object.keys(c.falhas), ['A', 'B']);
  const uma = conferenciasQueFalharam([{ pct: {} }, c]);
  assert.deepEqual([uma.problemas.length, uma.naoConferido.length], [0, 2]);
  assert.deepEqual(tipos(conferenciasQueFalharam([c, c]).problemas), ['sem-conferencia', 'sem-conferencia']);
  assert.deepEqual(conferenciasQueFalharam([]), { problemas: [], naoConferido: [] });
});

test('categoria "outros" (pet, bazar, sazonal) não gera alerta, mas o total continua conferido', () => {
  const a = col({ cat: { outros: 250 } });
  assert.deepEqual(avaliarColeta('N', [a, a], col({ cat: { outros: 163 } })), []);
});

test('encarte: oferta vencida não é problema; oferta que some sem motivo ou leitura vazia é', () => {
  const m = (x) => ({ paginas: 2, lidos: 0, vencidos: 0, gravados: 0, ...x });
  // Tudo Bom e Baronesa em 01/12/2026: tudo lido e tudo vencido em 30/11
  assert.deepEqual(avaliarEncartes({ 'Mercado Tudo Bom': m({ paginas: 4, lidos: 117, vencidos: 117 }), Baronesa: m({ paginas: 4, lidos: 14, vencidos: 14 }) }), []);
  assert.deepEqual(avaliarEncartes({ STUK: m({ lidos: 30, gravados: 30 }), Nevada: m({ lidos: 2 }) }), []);
  assert.deepEqual(avaliarEncartes(undefined), []);
  assert.match(avaliarEncartes({ Joanin: m({ lidos: 40, vencidos: 10 }) })[0].texto, /30 ofertas/);
  assert.match(avaliarEncartes({ Joanin: m({ paginas: 4 }) })[0].texto, /nenhuma oferta/);
  assert.deepEqual(avaliarEncartes({ Parceiro: m({ paginas: 3 }) }), []); // posts sem oferta são comuns no comércio de bairro
  assert.deepEqual(avaliarEncartes({ 'Pavoni Carnes': m({ paginas: 6, bairro: true }) }), []);
  assert.match(avaliarEncartes({ Bairro: m({ lidos: 8, bairro: true }) })[0].texto, /8 ofertas/); // oferta lida que some continua sendo problema
});

test('execução por push (só a tela) não prova que a coleta funciona nem pede outra', () => {
  const push = (c) => ({ ...run(c, '2026-11-30T11:00:00Z'), event: 'push' });
  const velha = run('success', '2026-11-29T05:00:00Z');
  const boa = run('success', '2026-11-30T09:00:00Z');
  assert.equal(avaliarExecucoes('a', [push('success'), velha], undefined, AGORA).problemas.length, 1);
  assert.deepEqual(avaliarExecucoes('a', [push('failure'), boa], undefined, AGORA), { problemas: [], redisparar: false });
});

test('data inválida conta como problema, não como "tudo certo"', () => {
  assert.equal(avaliarExecucoes('a', [run('success', 'data ruim')], undefined, AGORA).problemas.length, 1);
});

test('execução que falhou pede outra, uma vez a cada 20 h e nunca com uma rodando', () => {
  const falha = [run('failure', '2026-11-30T09:00:00Z'), run('success', '2026-11-29T09:00:00Z')];
  assert.equal(avaliarExecucoes('a', falha, undefined, AGORA).redisparar, true);
  assert.equal(avaliarExecucoes('a', falha, '2026-11-30T02:00:00Z', AGORA).redisparar, false);
  assert.equal(avaliarExecucoes('a', falha, '2026-11-29T02:00:00Z', AGORA).redisparar, true);
  assert.equal(avaliarExecucoes('a', [run(null, '', 'in_progress'), ...falha], undefined, AGORA).redisparar, false);
});

test('agendador parado é percebido; cancelada não conta como falha', () => {
  const parado = avaliarExecucoes('a', [run('success', '2026-11-29T05:00:00Z')], undefined, AGORA);
  assert.deepEqual([tipos(parado.problemas), parado.redisparar], [['execucao'], true]);
  const ok = avaliarExecucoes('a', [run('cancelled', '2026-11-30T11:00:00Z'), run('success', '2026-11-30T09:00:00Z')], undefined, AGORA);
  assert.deepEqual(ok, { problemas: [], redisparar: false });
});

test('alerta fica guardado 14 dias, sem repetir quando só o número muda', () => {
  const p = (n) => [{ tipo: 'desconto', texto: `Atacadão: ${n} itens com desconto` }];
  const a = lembrarAlertas([], p(303), '2026-11-28T10:00:00Z');
  const b = lembrarAlertas(a, p(300), '2026-11-29T10:00:00Z');
  assert.equal(b.length, 1);
  assert.deepEqual([b[0].primeiro, b[0].ultimo], ['2026-11-28T10:00:00Z', '2026-11-29T10:00:00Z']);
  assert.equal(lembrarAlertas(b, [], '2026-12-10T10:00:00Z').length, 1);
  assert.equal(lembrarAlertas(b, [], '2026-12-14T10:00:00Z').length, 0);
});

test('farmácia que falhou numa coleta "verde" é refeita uma vez; de novo vira problema', () => {
  const completa = { status: 'completed', conclusion: 'success', display_title: 'Coletar farmácias e açougue', run_started_at: '2026-12-07T09:30:12Z' };
  const nova = { ...completa, display_title: 'Refazer coleta: farmaconde', run_started_at: '2026-12-07T11:00:00Z' };
  const em = { drogariasaopaulo: '2026-12-07T09:50:00Z', farmaconde: '2026-12-06T10:04:00Z' };
  const nomes = ['drogariasaopaulo', 'farmaconde'];
  assert.deepEqual(coletoresParaRefazer(nomes, em, [completa]), { refazer: ['farmaconde'], problemas: [] });
  // a nova tentativa (só farmaconde) não faz a DSP parecer atrasada, e uma tentativa já feita não se repete
  const r = coletoresParaRefazer(nomes, em, [nova, completa], { 'farmacias:farmaconde': '2026-12-07T10:00:00.000Z' });
  assert.deepEqual([r.refazer, tipos(r.problemas)], [[], ['coletor']]);
  // tentativa pedida ontem não conta para a coleta de hoje
  assert.deepEqual(coletoresParaRefazer(nomes, em, [completa], { 'farmacias:farmaconde': '2026-12-06T10:00:00Z' }).refazer, ['farmaconde']);
  // deu certo na nova tentativa: nada a fazer
  assert.deepEqual(coletoresParaRefazer(nomes, { ...em, farmaconde: '2026-12-07T12:00:00Z' }, [nova, completa]), { refazer: [], problemas: [] });
  // com execução rodando ou sem execução completa boa, espera
  assert.deepEqual(coletoresParaRefazer(nomes, em, [{ status: 'queued' }, completa]).refazer, []);
  assert.deepEqual(coletoresParaRefazer(nomes, em, [{ ...completa, conclusion: 'failure' }]).refazer, []);
});

test('lista de coletores lida do farmacias.yml', async () => {
  const fs = await import('node:fs');
  const nomes = coletoresDasFarmacias(fs.readFileSync(new URL('../.github/workflows/farmacias.yml', import.meta.url), 'utf8'));
  assert.ok(nomes.includes('farmaconde') && nomes.includes('drogariasaopaulo'), nomes.join());
});

test('execução que estourou o tempo conta como falha; perto do limite vira aviso', () => {
  const r = (conclusion, ini, fim) => ({ status: 'completed', conclusion, run_started_at: ini, updated_at: fim, html_url: 'x' });
  const boa = r('success', '2026-11-30T05:30:00Z', '2026-11-30T06:30:00Z');
  const estourou = r('cancelled', '2026-11-30T07:00:00Z', '2026-11-30T10:20:00Z'); // 200 min
  assert.equal(avaliarExecucoes('a', [estourou, boa], undefined, AGORA, 200).redisparar, true);
  assert.equal(avaliarExecucoes('a', [estourou, boa], undefined, AGORA, 0).problemas.length, 0); // sem limite conhecido: igual a antes
  const cancelada = r('cancelled', '2026-11-30T07:00:00Z', '2026-11-30T07:10:00Z');
  assert.equal(avaliarExecucoes('a', [cancelada, boa], undefined, AGORA, 200).problemas.length, 0);
  const lenta = r('success', '2026-11-30T05:00:00Z', '2026-11-30T08:00:00Z'); // 180 de 200
  assert.deepEqual(tipos(avaliarExecucoes('a', [lenta], undefined, AGORA, 200).problemas), ['tempo']);
});

test('Worker parado e token perto de vencer', () => {
  const disp = (login, created_at) => ({ event: 'workflow_dispatch', actor: { login }, triggering_actor: { login }, created_at });
  const ok = { 'atualizar.yml': [disp('rafadjek', '2026-11-30T05:30:00Z')], 'farmacias.yml': [] };
  assert.deepEqual(avaliarWorker(ok, AGORA, '2027-11-28'), []);
  const parado = { 'atualizar.yml': [disp('github-actions[bot]', '2026-11-30T11:00:00Z'), disp('rafadjek', '2026-11-28T05:30:00Z')] };
  assert.deepEqual(tipos(avaliarWorker(parado, AGORA, '2027-11-28')), ['worker']);
  assert.match(avaliarWorker(ok, AGORA, '2026-12-20')[0].texto, /vence em 19 dias/);
});

test('chave do Cloudflare: vencendo ou desativada vira problema', () => {
  assert.deepEqual(avaliarChaveCloudflare({ result: { status: 'active' } }, AGORA), []);
  assert.deepEqual(avaliarChaveCloudflare({ result: { status: 'active', expires_on: '2027-06-01T00:00:00Z' } }, AGORA), []);
  assert.equal(avaliarChaveCloudflare({ result: { status: 'active', expires_on: '2026-12-10T00:00:00Z' } }, AGORA).length, 1);
  assert.equal(avaliarChaveCloudflare({ result: { status: 'expired' } }, AGORA).length, 1);
});

test('fichas.yml usa o tempo todo de propósito: sem aviso de tempo', () => {
  const longa = { status: 'completed', conclusion: 'success', run_started_at: '2026-11-30T05:00:00Z', updated_at: '2026-11-30T10:05:00Z', html_url: 'x' };
  assert.deepEqual(avaliarExecucoes('fichas.yml', [longa], undefined, AGORA, 340).problemas, []);
});
test('leitura: 5 ou mais páginas de encarte sem leitura é problema; falha solta de download não é', () => {
  const pg = (ok, market = 'Assaí', error) => ({ market, ok, ...(error ? { error } : {}) });
  // 04/12: 2 downloads que falharam (normal); 05/12 00h51: 53 páginas com o prazo da rodada esgotado + 1 download
  assert.deepEqual(avaliarLeitura([pg(true), pg(false, 'STUK', 'fetch failed'), pg(false, 'Nevada', 'fetch failed')]), []);
  assert.deepEqual(avaliarLeitura(undefined), []);
  const prazo = Array.from({ length: 53 }, (_, i) => pg(false, i % 2 ? 'Assaí' : 'Roldão', 'prazo da rodada esgotado; fica para a próxima'));
  const [p] = avaliarLeitura([...prazo, pg(false, 'STUK', 'fetch failed'), pg(true)]);
  assert.match(p.texto, /54 páginas ficaram sem leitura \(53 prazo da rodada esgotado; fica para a próxima; 1 fetch failed\)/);
  assert.match(p.texto, /Roldão, Assaí, STUK/);
});

test('redes sociais: todos os serviços falharam vira problema; Bright Data sem erro, post recebido ou rede pulada não (11/12/2026)', () => {
  const fb = (servicos) => avaliarSocial({ servicos });
  assert.deepEqual(tipos(fb([
    { net: 'fb', name: 'apify', erro: 'HTTP 403 Monthly usage hard limit exceeded' },
    { net: 'fb', name: 'brightdata', erro: 'snapshot x ainda em andamento depois de 3 min' },
    { net: 'fb', name: 'scrapecreators', erro: 'HTTP 402 out of credits' },
    { net: 'fb', name: 'crawlbase', posts: 0, dias: 2 },
  ])), ['social']);
  assert.match(fb([{ net: 'fb', name: 'apify', erro: 'Monthly usage hard limit exceeded' }])[0].texto, /Facebook.*limite do mês esgotado/);
  assert.deepEqual(fb([{ net: 'ig', name: 'apify', erro: 'x' }, { net: 'ig', name: 'brightdata', posts: 0, dias: 1 }]), []);
  assert.deepEqual(fb([{ net: 'ig', name: 'apify', erro: 'x' }, { net: 'ig', name: 'socialcrawl', posts: 4, dias: 1 }]), []);
  assert.deepEqual(fb([{ net: 'fb', pulado: 'menos de 4 h' }]), []);
  assert.deepEqual(fb([{ teste: 'socialcrawl', net: 'ig', erro: 'HTTP 402' }]), [], 'diagnóstico à parte não conta');
  const j = { net: 'ig', name: 'janela', posts: 20, perfis: 10, pedidos: 103, vazios: [] };
  assert.deepEqual(fb([j]), []);
  assert.match(fb([{ ...j, recusou: true }])[0].texto, /Instagram.*10 de 103/, 'recusa de parte dos perfis não passa em silêncio');
  assert.equal(fb([{ net: 'ig', name: 'janela', erro: 'x' }, { net: 'ig', name: 'brightdata', posts: 3 }]).length, 1, 'reserva viva não esconde a recusa');
  assert.equal(fb([{ net: 'ig', name: 'janela', erro: 'x' }]).length, 1);
  assert.deepEqual(avaliarSocial(null), []);
});

test('dado fora do formato não derruba nenhuma conferência do vigia', () => {
  const lixo = [undefined, null, 0, '', 'x', {}, [], [null], [{}], { a: null }];
  for (const l of lixo) {
    assert.doesNotThrow(() => resumir(l));
    assert.doesNotThrow(() => avaliarColeta('A', l, l));
    assert.doesNotThrow(() => quedasEmBloco(l));
    assert.doesNotThrow(() => avaliarConferencia(l));
    assert.doesNotThrow(() => resumirConferencia(l));
    assert.doesNotThrow(() => resumirConferencia({ mercados: { X: l } }));
    assert.doesNotThrow(() => conferenciasQueFalharam(l));
    assert.doesNotThrow(() => avaliarEncartes(l));
    assert.doesNotThrow(() => avaliarLeitura(l));
    assert.doesNotThrow(() => avaliarExecucoes('a.yml', l, null, AGORA));
    assert.doesNotThrow(() => coletoresParaRefazer(l, l, l, l));
    assert.doesNotThrow(() => avaliarWorker(l, AGORA));
    assert.doesNotThrow(() => avaliarChaveCloudflare(l, AGORA));
    assert.doesNotThrow(() => lembrarAlertas(l, l, '2026-11-30T12:00:00Z'));
    assert.doesNotThrow(() => avaliarSocial(l));
  }
  assert.deepEqual(resumirConferencia({ mercados: { X: null } }).falhas, { X: 'relatório ilegível' });
});
