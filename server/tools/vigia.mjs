// Vigia: procura sozinho os problemas que antes só apareciam quando o Rafael perguntava pelo projeto.
// Roda em .github/workflows/vigia.yml (depois de cada coleta e uma vez por dia) e também no computador.
//
// O que confere:
//   1. execução: a última coleta (atualizar.yml, farmacias.yml) falhou ou passou de 26 h sem terminar bem;
//   2. site: a data publicada (data/index.json) passou de 30 h;
//   3. quantidade: catálogo ou categoria com 20% de itens a menos que o normal (mediana das coletas anteriores);
//   4. desconto: salto na quantidade de itens com 50% ou mais de desconto (preço e "de" trocados, por exemplo);
//   5. queda em bloco: muitos itens do mesmo mercado caíram 40% ou mais no mesmo dia;
//   6. conferência com a loja: 30% ou mais divergem, ou mais de 10% em duas conferências seguidas;
//   7. idade: catálogo coletado há mais de 30 h;
//   8. encartes: ofertas lidas que não venceram e não foram gravadas, ou 4 ou mais imagens sem nenhuma oferta;
//   9. leitura: 5 ou mais páginas de encarte ficaram sem leitura na última rodada (prazo esgotado, cota, download);
//  10. redes sociais: Instagram ou Facebook em que todos os serviços de coleta falharam na última rodada.
// Um item que quebra (arquivo em formato inesperado) vira "não conferido" e não derruba os outros.
// Conserta sozinho o item 1 (pede uma nova execução, no máximo uma a cada 20 h por workflow, para poupar as cotas
// grátis) e a farmácia que falhou dentro de uma execução "verde" (refaz só ela, ver coletoresParaRefazer).
// Também avisa antes de quebrar: token do Worker de disparo perto de vencer (ou Worker parado), chave do Cloudflare
// perto de vencer, execução perto do limite de tempo. O resto depende de olhar a loja e o código: fica em data/vigia.json.
//
// Uso (a partir de server/):
//   node tools/vigia.mjs                só mostra (não grava nada); termina com código 1 se houver problema
//   node tools/vigia.mjs --gravar       grava data/vigia.json (workflow); sempre termina com código 0
//   node tools/vigia.mjs --desde-git N  refaz a memória com as últimas N versões de cada catálogo
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { FILE as HISTORICO, dateOf } from '../historico.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const IN = path.join(ROOT, 'data/extraido');
export const ESTADO = path.join(ROOT, 'data/vigia.json');
const REPO = 'rafadjek/monitoramento-de-precos';
const SITE = 'https://bate-ofertas.pages.dev/data/index.json';
// arquivo -> mercado (só catálogos: encarte e Instagram variam muito de um dia para o outro)
export const CATALOGOS = {
  atacadao: 'Atacadão', atacadaorp: 'Atacadão Ribeirão Pires', spani: 'Spani', coop: 'Coop', nagumo: 'Nagumo', semar: 'Semar', extra: 'Extra',
  drogariasaopaulo: 'Drogaria São Paulo', farmaconde: 'Farma Conde', coopdrogaria: 'Coop Drogaria', tonybrj: 'Tony BRJ Carnes', swift: 'Swift',
  adegatrindade: 'Adega Trindade', adegadublin: 'Adega Dublin', adegacarvalho: 'Adega Carvalho', polipet: 'Polipet', clbhortifruti: 'CLB Hortifruti',
  armazemsantaterezinha: 'Armazém Santa Terezinha', queijariamineira: 'A Queijaria Mineira', jhoypescados: 'Jhoy Pescados',
  kawakami: 'Kawakami', amigao: 'Amigão', drogariasaopaulolins: 'Drogaria São Paulo Lins', swiftlins: 'Swift Lins', drogal: 'Drogal', mixgranel: 'Mix Granel',
  nissei: 'Nissei', unimedlins: 'Farmácia Unimed Lins', bardega: 'Bardega Conveniência', geladao: 'Geladão Bebidas',
  adegarevoada: 'Adega Revoada', adegaevolucao: 'Adega Evolução', adegarw: 'Adega RW', adegadoidera: 'Adega Doidera', mercadodosdoces: 'Mercado dos Doces',
  santaadega: 'Santa Adega', santaadega2: 'Santa Adega Centro Alto', comercialribeirao: 'Comercial Ribeirão',
  frukasu: 'Frukasu Hortifruti', adegatopfest: 'Adega Top Fest', vineteria: 'Vineteria', essenciasdocampo: 'Essências do Campo',
  adegacabeca: 'Adega Cabeça', adegajeova: 'Adega Jeová', boavista: 'Boa Vista Conveniência', bomprecolins: 'Bom Preço Lins', estanciapet: 'Estância Pet Shop',
};
const WORKFLOWS = ['atualizar.yml', 'farmacias.yml', 'fichas.yml'];
// Token fino do GitHub guardado no Worker bate-ofertas-disparo, criado em 28/11/2026 com validade de 1 ano.
// Ao renovar (npx wrangler secret put GITHUB_TOKEN em worker-disparo/), mudar esta data.
export const TOKEN_WORKER_VENCE = '2027-11-28';
const ROBO = 'github-actions[bot]';
const GUARDAR = 8; // coletas lembradas por mercado
const HORA = 3600e3;

const lista = (x) => (Array.isArray(x) ? x.filter((y) => y && typeof y === 'object') : []);
const objeto = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const mediana = (l) => { const s = [...l].sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : 0; };
const ultima = (rows) => rows.reduce((m, r) => (String(r.collectedAt ?? '') > m ? String(r.collectedAt) : m), '');

// resumo de uma coleta: total, itens por categoria e itens com 50% ou mais de desconto
export function resumir(rows) {
  rows = lista(rows);
  const cat = {};
  let d50 = 0;
  for (const r of rows) {
    cat[r.category || 'outros'] = (cat[r.category || 'outros'] || 0) + 1;
    if (r.listPrice > 0 && r.price <= r.listPrice * 0.5) d50++;
  }
  return { em: ultima(rows), n: rows.length, cat, d50 };
}

// compara a coleta de agora com as anteriores (pelo menos 2, para não acusar mercado novo)
export function avaliarColeta(mercado, antes, agora) {
  const out = [];
  antes = lista(antes).map((a) => ({ ...a, cat: objeto(a.cat) }));
  agora = { n: 0, d50: 0, ...objeto(agora), cat: objeto(agora?.cat) };
  if (antes.length < 2) return out;
  const base = mediana(antes.map((a) => a.n));
  if (base >= 50 && agora.n < base * 0.8) out.push({ tipo: 'quantidade', mercado, texto: `${mercado}: ${agora.n} produtos, o normal é ${base}` });
  else {
    for (const c of new Set(antes.flatMap((a) => Object.keys(a.cat)))) {
      if (c === 'outros') continue; // pet, bazar e sazonal entram e saem com as promoções (Nagumo, 20/11 e 01/12/2026)
      const b = mediana(antes.map((a) => a.cat[c] || 0));
      const n = agora.cat[c] || 0;
      if (b >= 100 && n < b * 0.8) out.push({ tipo: 'categoria', mercado, texto: `${mercado}, ${c}: ${n} produtos, o normal é ${b}` });
    }
  }
  // proporção, não número: uma coleta de teste de 50 itens enviada pelo auto-sync (02/12/2026) virou a
  // referência da Coop Drogaria e acusou 500 descontos de genérico (o normal de farmácia) contra "18"
  const d = Math.round(mediana(antes.map((a) => (a.n ? a.d50 / a.n : 0))) * agora.n);
  if (agora.d50 >= 30 && agora.d50 >= d * 3 + 20) out.push({ tipo: 'desconto', mercado, texto: `${mercado}: ${agora.d50} itens com 50% ou mais de desconto, o normal é ${d}` });
  return out;
}

// muitos itens do mesmo mercado com queda de 40% ou mais no último dia do histórico
export function quedasEmBloco(h) {
  const por = {};
  for (const [id, s] of Object.entries(objeto(h?.ids))) {
    if (!Array.isArray(s)) continue;
    const m = id.slice(0, id.indexOf(':'));
    const x = (por[m] ??= { n: 0, quedas: 0 });
    x.n++;
    const [a, b] = s.slice(-2);
    if (b && b[0] === h.last && b[1] <= a[1] * 0.6) x.quedas++;
  }
  return Object.entries(por).filter(([, x]) => x.quedas >= 50 && x.quedas >= x.n * 0.02)
    .map(([m, x]) => ({ tipo: 'queda-em-bloco', mercado: m, texto: `${m}: ${x.quedas} itens caíram 40% ou mais em ${dateOf(h.last)}` }));
}

// conf = [{ em, pct: { mercado: 0..100 } }], da mais antiga para a mais nova
// Vale a última conferência que funcionou em cada mercado: uma que falhou não apaga o problema nem quebra a sequência.
export function avaliarConferencia(conf) {
  conf = lista(conf).map((c) => ({ ...c, pct: objeto(c.pct) }));
  const mercados = new Set(conf.flatMap((c) => Object.keys(c.pct)));
  return [...mercados].flatMap((m) => {
    const [p, antes = 0] = conf.map((c) => c.pct[m]).filter((x) => x !== undefined).reverse();
    if (p >= 30) return [{ tipo: 'conferencia', mercado: m, texto: `${m}: ${p}% da amostra não bate com a loja` }];
    if (p > 10 && antes > 10) return [{ tipo: 'conferencia', mercado: m, texto: `${m}: mais de 10% da amostra não bate com a loja em duas conferências seguidas (${antes}% e ${p}%)` }];
    return [];
  });
}

// conferencia.json -> { em, pct, falhas }: mercado bloqueado, com erro ou com menos de 10 conferidos vai para falhas
export function resumirConferencia(c) {
  const pct = {}, falhas = {};
  for (const [m, x] of Object.entries(objeto(c?.mercados))) {
    if (!x || typeof x !== 'object') { falhas[m] = 'relatório ilegível'; continue; }
    if (x.bloqueado || x.erro || !(x.conferidos >= 10)) falhas[m] = `${x.conferidos || 0} conferidos${x.bloqueado ? ', loja bloqueou' : ''}${x.erro ? `, ${String(x.erro).slice(0, 80)}` : ''}`;
    // interrompida no meio, mas com 10 ou mais conferidos: a falha aparece e as divergências achadas também contam
    if (x.conferidos >= 10) pct[m] = Math.round((x.divergentes / x.conferidos) * 100);
  }
  return { em: c?.geradoEm, pct, falhas };
}

// Falha isolada (site lento, bloqueio passageiro) fica como "não conferido"; duas seguidas no mesmo mercado viram problema.
export function conferenciasQueFalharam(conf) {
  const [ult, penult] = [...lista(conf)].reverse();
  const out = { problemas: [], naoConferido: [] };
  for (const [m, motivo] of Object.entries(ult?.falhas || {})) {
    if (penult?.falhas?.[m]) out.problemas.push({ tipo: 'sem-conferencia', mercado: m, texto: `${m}: conferência com a loja falhou duas vezes seguidas (${motivo})` });
    else out.naoConferido.push(`${m}: conferência com a loja falhou (${motivo})`);
  }
  return out;
}

// porMercado vem de encartes.leitura.json: { mercado: { paginas, lidos, vencidos, gravados } }. Mercado sem nenhuma oferta
// no site é normal quando tudo venceu (5 mercados em 01/12/2026); o que não pode é oferta sumir sem esse motivo.
export function avaliarEncartes(porMercado) {
  return Object.entries(objeto(porMercado)).flatMap(([m, x]) => {
    if (!x || typeof x !== 'object' || x.gravados) return [];
    const semMotivo = x.lidos - x.vencidos;
    if (semMotivo >= 5) return [{ tipo: 'encarte', mercado: m, texto: `${m}: ${semMotivo} ofertas lidas no encarte não venceram e nenhuma foi gravada` }];
    // comércio de bairro posta dica, receita e foto sem preço (Pavoni e Carne e Cia Lins, 09/12/2026: 15 imagens, nenhuma com preço)
    if (x.paginas >= 4 && !x.lidos && !x.bairro) return [{ tipo: 'encarte', mercado: m, texto: `${m}: ${x.paginas} imagens de encarte lidas e nenhuma oferta encontrada` }];
    return [];
  });
}

// pages vem de encartes.leitura.json. Página que falha fica para a próxima coleta, mas as ofertas dela somem do site até
// lá: em 05/12 foram 54 páginas ("prazo da rodada esgotado", leitor lento) e nenhum mercado zerou, então o item 8 não
// via. Até 4 é normal (download que falha de vez em quando).
export function avaliarLeitura(pages) {
  const falhas = (Array.isArray(pages) ? pages : []).filter((p) => p && !p.ok);
  if (falhas.length < 5) return [];
  const motivos = {};
  for (const p of falhas) { const k = String(p.error ?? 'sem motivo').slice(0, 60); motivos[k] = (motivos[k] ?? 0) + 1; }
  const mercados = [...new Set(falhas.map((p) => p.market))];
  const lista = Object.entries(motivos).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n} ${k}`).join('; ');
  return [{ tipo: 'leitura', mercado: null, texto: `encartes: ${falhas.length} páginas ficaram sem leitura (${lista}); mercados: ${mercados.join(', ')}` }];
}

// runs: execuções do workflow, da mais nova para a mais antiga. Cancelada não conta. Execução por push também não:
// ela publica a tela sem coletar os catálogos, então não prova que a coleta funciona nem justifica gastar cota com outra.
// fichas.yml para sozinho perto do limite de propósito (fichas.mjs --minutos=300): só o estouro conta como falha.
const SEM_AVISO_DE_TEMPO = ['fichas.yml'];
// timeoutMin (do yml): execução "cancelled" que durou o limite inteiro estourou o tempo; isso é falha, não cancelamento.
const minutos = (r) => (Date.parse(r.updated_at) - Date.parse(r.run_started_at || r.created_at)) / 60e3;
export function avaliarExecucoes(wf, runs, redisparoEm, agora, timeoutMin = 0) {
  const estourou = (r) => timeoutMin > 0 && r.conclusion === 'cancelled' && minutos(r) >= timeoutMin - 1;
  runs = lista(runs).map((r) => (estourou(r) ? { ...r, conclusion: 'timed_out' } : r));
  const prontas = runs.filter((r) => r.event !== 'push' && r.status === 'completed' && !['cancelled', 'skipped'].includes(r.conclusion));
  const rodando = runs.some((r) => r.status !== 'completed');
  const boa = prontas.find((r) => r.conclusion === 'success');
  const horas = boa ? Math.round((agora - Date.parse(boa.updated_at)) / HORA) : null;
  let texto = null;
  if (prontas[0] && prontas[0].conclusion !== 'success') texto = `${wf}: a última execução terminou com ${prontas[0].conclusion} (${prontas[0].html_url})`;
  else if (horas === null || !(horas <= 26)) texto = `${wf}: ${horas === null ? 'nenhuma execução boa encontrada' : `última execução boa há ${horas} h`}; conferir o Worker bate-ofertas-disparo`;
  // a última boa chegou perto do limite de tempo: a próxima pode estourar
  if (!texto && timeoutMin > 0 && !SEM_AVISO_DE_TEMPO.includes(wf) && boa && minutos(boa) > timeoutMin * 0.85) {
    return { problemas: [{ tipo: 'tempo', mercado: null, texto: `${wf}: a última execução levou ${Math.round(minutos(boa))} de ${timeoutMin} min; aumentar timeout-minutes ou dividir a coleta` }], redisparar: false };
  }
  if (!texto) return { problemas: [], redisparar: false };
  const podeTentar = !redisparoEm || agora - Date.parse(redisparoEm) > 20 * HORA;
  return { problemas: [{ tipo: 'execucao', mercado: null, texto }], redisparar: !rodando && podeTentar };
}

// farmacias.yml roda uma vez por dia e termina "verde" mesmo quando um coletor falha (o run-all mantém os dados
// anteriores): em 07/12 a Farma Conde ficou sem retirada às 06h30 e só voltou à noite. Coletor cujos dados são mais
// velhos que o início da última execução completa falhou nela: o vigia pede uma nova tentativa só dele, uma vez
// por execução completa (a nova tentativa espera um pouco antes de coletar). Falhou de novo: vira problema.
export const REFAZER = 'Refazer coleta:';
export function coletoresParaRefazer(nomes, emPorColetor, runs, redisparos = {}) {
  const nada = { refazer: [], problemas: [] };
  runs = lista(runs);
  emPorColetor = objeto(emPorColetor);
  redisparos = objeto(redisparos);
  if (runs.some((r) => r.status !== 'completed')) return nada;
  const completa = runs.find((r) => r.event !== 'push' && r.conclusion === 'success' && !String(r.display_title || '').startsWith(REFAZER));
  const inicio = Date.parse(completa?.run_started_at || completa?.created_at);
  if (!(inicio > 0)) return nada;
  for (const nome of Array.isArray(nomes) ? nomes : []) {
    if (Date.parse(emPorColetor[nome]) >= inicio) continue;
    const mercado = CATALOGOS[nome] || nome;
    if (Date.parse(redisparos[`farmacias:${nome}`]) > inicio) {
      nada.problemas.push({ tipo: 'coletor', mercado, texto: `${mercado}: a coleta das farmácias falhou e a nova tentativa também` });
    } else nada.refazer.push(nome);
  }
  return nada;
}

// Worker bate-ofertas-disparo: as coletas que ele dispara têm event workflow_dispatch e um ator que não é o robô
// (o token é do Rafael). Se em 30 h nenhuma execução assim aparece, o Worker parou (token vencido, quase sempre);
// o vigia segue redisparando uma vez por dia, mas o horário certo se perde. Também avisa 30 dias antes do vencimento.
export function avaliarWorker(runsPorWf, agora, vence = TOKEN_WORKER_VENCE) {
  const out = [];
  runsPorWf = objeto(runsPorWf);
  const pessoa = Object.values(runsPorWf).flat().filter((r) => r && r.event === 'workflow_dispatch' && (r.triggering_actor?.login || r.actor?.login) !== ROBO);
  const ultima = Math.max(...pessoa.map((r) => Date.parse(r.created_at)).filter((t) => t > 0), 0);
  if (Object.keys(runsPorWf).length && !(agora - ultima <= 30 * HORA)) {
    out.push({ tipo: 'worker', mercado: null, texto: `Worker bate-ofertas-disparo não disparou nada há mais de 30 h; renovar o token do GitHub dele (README, "Coleta diária parada")` });
  }
  const dias = Math.floor((Date.parse(`${vence}T00:00:00-03:00`) - agora) / (24 * HORA));
  if (dias <= 30) out.push({ tipo: 'worker', mercado: null, texto: `token do GitHub do Worker bate-ofertas-disparo ${dias >= 0 ? `vence em ${dias} dias` : 'venceu'} (${vence}); renovar e mudar TOKEN_WORKER_VENCE em tools/vigia.mjs` });
  return out;
}

// Chave do Cloudflare (publicação do site): resposta do /tokens/verify. Vencida ou perto de vencer vira problema.
export function avaliarChaveCloudflare(res, agora) {
  const r = res?.result;
  if (!r) return [];
  if (r.status && r.status !== 'active') return [{ tipo: 'chave', mercado: null, texto: `chave do Cloudflare (CLOUDFLARE_API_TOKEN) está ${r.status}: o site não será publicado` }];
  if (!r.expires_on) return [];
  const dias = Math.floor((Date.parse(r.expires_on) - agora) / (24 * HORA));
  return dias <= 30 ? [{ tipo: 'chave', mercado: null, texto: `chave do Cloudflare (CLOUDFLARE_API_TOKEN) vence em ${dias} dias (${r.expires_on.slice(0, 10)}); criar outra e trocar o segredo do repositório` }] : [];
}

// social-status.json (collectors/social.mjs). Uma rede vai bem se algum serviço trouxe post, se Apify ou Bright Data
// responderam sem erro (eles filtram por data: zero post é "nada novo") ou se ela foi pulada (coletada há pouco).
// Os de reserva que voltam vazio não provam nada (o Crawlbase nem consulta o Facebook). Em 11/12/2026 o Facebook
// ficou sem coleta (Apify no limite do mês, ScrapeCreators sem crédito, Bright Data passando do tempo) e ninguém viu.
const CONFIAVEIS_SOCIAL = new Set(['janela', 'apify', 'brightdata']);
export function avaliarSocial(status) {
  const out = [];
  for (const [net, rede] of [['ig', 'Instagram'], ['fb', 'Facebook']]) {
    const s = lista(status?.servicos).filter((x) => !x.teste && x.net === net);
    if (!s.length) continue; // rede não consultada nesta rodada (nenhum perfil com post novo)
    // a leitura grátis (janela da Meta) recusada, no todo ou em parte, é problema mesmo com a reserva viva: ela cobre poucos perfis
    const j = s.find((x) => x.name === 'janela' && (x.erro || x.recusou));
    if (j) out.push({ tipo: 'social', mercado: null, texto: `${rede}: a Meta recusou a leitura grátis (${j.erro ? 'nenhum perfil lido' : `${j.perfis} de ${j.pedidos} perfis lidos`}); o resto depende das reservas` });
    if (s.some((x) => x.pulado || x.posts > 0 || (CONFIAVEIS_SOCIAL.has(x.name) && !x.erro && x.posts !== undefined))) continue;
    const motivos = s.filter((x) => x.erro && x !== j).map((x) => {
      const e = String(x.erro);
      const curto = /limit exceeded|hard limit/i.test(e) ? 'limite do mês esgotado' : /credits?|402/i.test(e) ? 'sem crédito' : /andamento/i.test(e) ? 'pacote não ficou pronto a tempo' : e.slice(0, 60);
      return `${x.name}: ${curto}`;
    });
    if (j && !s.some((x) => x !== j)) continue; // só a janela rodou: já foi dito
    out.push({ tipo: 'social', mercado: null, texto: `${rede}: nenhum serviço de coleta funcionou na última rodada (${motivos.join('; ') || 'reservas voltaram vazias'}); as ofertas dos perfis só desta rede param de entrar` });
  }
  return out;
}

const timeoutDoYml = (yml) => Number(/^ {4}timeout-minutes: *(\d+)/m.exec(yml)?.[1] || 0);

// lista de coletores do farmacias.yml (linha COLLECTORS), para não repetir a lista aqui
export function coletoresDasFarmacias(yml) {
  const m = /COLLECTORS:.*'([a-z0-9,]+)'/.exec(yml);
  return m ? m[1].split(',') : [];
}

// Alertas dos últimos 14 dias. Um erro que continua vira o "normal" depois de algumas coletas e para de ser apontado;
// aqui ele segue visível até alguém investigar.
export function lembrarAlertas(alertas, problemas, agoraIso) {
  const out = lista(alertas).filter((a) => Date.parse(agoraIso) - Date.parse(a.ultimo) < 14 * 24 * HORA).map((a) => ({ ...a }));
  for (const p of lista(problemas)) {
    const chave = `${p.tipo}|${String(p.texto ?? "").replace(/\d[\d.%]*/g, '#').replace(/\(http[^)]*\)/, '')}`;
    const ja = out.find((a) => a.chave === chave);
    if (ja) { ja.ultimo = agoraIso; ja.texto = p.texto; } else out.push({ chave, primeiro: agoraIso, ultimo: agoraIso, texto: p.texto });
  }
  return out;
}

// ---------- leitura ----------
const lerJson = (f, padrao) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return padrao; } };
lerJson.texto = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };

async function buscar(url, extra = {}) {
  const r = await fetch(url, { headers: { 'User-Agent': 'bate-ofertas-vigia', ...extra }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

function memoriaDoGit(n) {
  const git = (...a) => execFileSync('git', a, { cwd: ROOT, maxBuffer: 1 << 30 }).toString();
  const coletas = {};
  for (const arq of Object.keys(CATALOGOS)) {
    const shas = git('log', `-${n}`, '--format=%H', '--', `data/extraido/${arq}.json`).trim().split('\n').filter(Boolean).reverse();
    for (const sha of shas) {
      let rows;
      try { rows = JSON.parse(git('show', `${sha}:./data/extraido/${arq}.json`)); } catch { continue; }
      if (Array.isArray(rows) && rows.length) (coletas[arq] ??= []).push(resumir(rows));
    }
  }
  return coletas;
}

async function main() {
  const gravar = process.argv.includes('--gravar');
  const agora = Date.now();
  // vigia.json corrompido ou editado à mão não pode derrubar o vigia: campo com formato errado começa vazio
  const bruto = objeto(lerJson(ESTADO, {}));
  const estado = { coletas: objeto(bruto.coletas), conferencias: lista(bruto.conferencias), redisparos: objeto(bruto.redisparos), alertas: lista(bruto.alertas) };
  const iGit = process.argv.indexOf('--desde-git');
  if (iGit > 0) {
    estado.coletas = memoriaDoGit(Number(process.argv[iGit + 1]) || GUARDAR);
    fs.writeFileSync(ESTADO, JSON.stringify(estado, null, 1));
    console.log('memória refeita:', Object.entries(estado.coletas).map(([m, l]) => `${m} ${l.length}`).join(', '));
    return;
  }
  const problemas = [];
  const naoConferido = [];
  const redisparar = [];
  const emPorColetor = {};
  let refazer = [];
  // cada conferência isolada: a que quebrar vira "não conferido" e as outras seguem
  const etapa = async (nome, fn) => { try { await fn(); } catch (e) { naoConferido.push(`vigia: erro interno ao conferir ${nome} (${String(e?.message ?? e).slice(0, 120)})`); } };

  for (const [arq, mercado] of Object.entries(CATALOGOS)) {
    await etapa(`os dados de ${mercado}`, () => {
      const rows = lerJson(path.join(IN, `${arq}.json`), null);
      if (!Array.isArray(rows) || !rows.length) { problemas.push({ tipo: 'sem-dados', mercado, texto: `${mercado}: arquivo de dados vazio ou ilegível` }); return; }
      const r = resumir(rows);
      emPorColetor[arq] = r.em;
      const anteriores = lista(estado.coletas[arq]);
      // a própria coleta de agora não entra na conta do "normal"
      problemas.push(...avaliarColeta(mercado, anteriores.filter((x) => x.em < r.em), r));
      const horas = Math.round((agora - Date.parse(r.em)) / HORA);
      if (!(horas <= 30)) problemas.push({ tipo: 'idade', mercado, texto: `${mercado}: dados coletados há ${Number.isFinite(horas) ? `${horas} h` : '? h (sem data de coleta)'}` });
      if (anteriores.at(-1)?.em !== r.em) anteriores.push(r);
      estado.coletas[arq] = anteriores.slice(-GUARDAR);
    });
  }

  await etapa('as quedas de preço', () => problemas.push(...quedasEmBloco(lerJson(HISTORICO, {}))));
  await etapa('os encartes', () => {
    const leitura = objeto(lerJson(path.join(IN, 'encartes.leitura.json'), {}));
    problemas.push(...avaliarEncartes(leitura.porMercado), ...avaliarLeitura(leitura.pages));
  });
  await etapa('as redes sociais', () => problemas.push(...avaliarSocial(lerJson(path.join(IN, 'social-status.json'), {}))));

  await etapa('a conferência com as lojas', () => {
    const c = lerJson(path.join(IN, 'conferencia.json'), null);
    if (c?.geradoEm && estado.conferencias.at(-1)?.em !== c.geradoEm) {
      estado.conferencias = [...estado.conferencias, resumirConferencia(c)].slice(-GUARDAR);
    }
    problemas.push(...avaliarConferencia(estado.conferencias));
    const falhas = conferenciasQueFalharam(estado.conferencias);
    problemas.push(...falhas.problemas);
    naoConferido.push(...falhas.naoConferido);
    const horasConf = Math.round((agora - Date.parse(c?.geradoEm)) / HORA);
    if (!(horasConf <= 30)) problemas.push({ tipo: 'sem-conferencia', mercado: null, texto: `conferência com as lojas sem resultado novo há ${Number.isFinite(horasConf) ? `${horasConf} h` : 'muito tempo (relatório ausente ou ilegível)'}` });
  });

  try {
    const idx = await buscar(`${SITE}?t=${agora}`);
    const horas = Math.round((agora - Date.parse(idx.generatedAt)) / HORA);
    if (!(horas <= 30)) problemas.push({ tipo: 'site', mercado: null, texto: `site publicado há ${horas} h` });
  } catch (e) { problemas.push({ tipo: 'site', mercado: null, texto: `site não respondeu (${e.message})` }); }

  const auth = process.env.GH_TOKEN ? { Authorization: `Bearer ${process.env.GH_TOKEN}` } : {};
  const runsPorWf = {};
  for (const wf of WORKFLOWS) {
    try {
      const j = await buscar(`https://api.github.com/repos/${REPO}/actions/workflows/${wf}/runs?branch=main&per_page=50`, auth);
      if (!Array.isArray(j?.workflow_runs)) throw new Error('resposta sem a lista de execuções');
      runsPorWf[wf] = j.workflow_runs;
      const timeout = timeoutDoYml(lerJson.texto(path.join(ROOT, `../.github/workflows/${wf}`)));
      const r = avaliarExecucoes(wf, j.workflow_runs, estado.redisparos[wf], agora, timeout);
      problemas.push(...r.problemas);
      if (r.redisparar) redisparar.push(wf);
      if (wf === 'farmacias.yml' && !r.redisparar) {
        const nomes = coletoresDasFarmacias(lerJson.texto(path.join(ROOT, '../.github/workflows/farmacias.yml')));
        if (!nomes.length) naoConferido.push('farmacias.yml: lista COLLECTORS não encontrada');
        const c = coletoresParaRefazer(nomes, emPorColetor, j.workflow_runs, estado.redisparos);
        problemas.push(...c.problemas);
        refazer = c.refazer;
      }
    } catch (e) { naoConferido.push(`${wf}: GitHub não respondeu (${e.message})`); }
  }
  if (Object.keys(runsPorWf).length === WORKFLOWS.length) problemas.push(...avaliarWorker(runsPorWf, agora));

  if (process.env.CLOUDFLARE_API_TOKEN) {
    const cf = { Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}` };
    const conta = process.env.CLOUDFLARE_ACCOUNT_ID;
    let res = null;
    for (const url of ['https://api.cloudflare.com/client/v4/user/tokens/verify', conta && `https://api.cloudflare.com/client/v4/accounts/${conta}/tokens/verify`].filter(Boolean)) {
      try { res = await buscar(url, cf); break; } catch { /* chave de conta: tenta o outro endereço */ }
    }
    if (res) problemas.push(...avaliarChaveCloudflare(res, agora));
    else naoConferido.push('chave do Cloudflare: não deu para conferir a validade (o vigia do site publicado continua valendo)');
  }

  for (const p of problemas) console.log(`${gravar ? '::error::' : 'PROBLEMA '}${p.texto}`);
  for (const t of naoConferido) console.log(`${gravar ? '::warning::' : 'NÃO CONFERIDO '}${t}`);
  if (!problemas.length) console.log(naoConferido.length ? 'Vigia: nenhum problema no que deu para conferir.' : 'Vigia: tudo certo.');
  if (redisparar.length) console.log(`${gravar ? 'Vai pedir' : 'O vigia da nuvem pediria'} nova execução de: ${redisparar.join(', ')}`);
  if (refazer.length) console.log(`${gravar ? 'Vai refazer' : 'O vigia da nuvem refaria'} a coleta (falhou na execução das farmácias): ${refazer.join(', ')}`);

  const alertas = lembrarAlertas(estado.alertas, problemas, new Date(agora).toISOString());
  const antigos = alertas.filter((a) => !problemas.some((p) => p.texto === a.texto));
  if (antigos.length) console.log('Alertas dos últimos 14 dias (conferir se a causa foi resolvida):');
  for (const a of antigos) console.log(`  ${a.primeiro.slice(0, 10)} a ${a.ultimo.slice(0, 10)}: ${a.texto}`);

  if (gravar) {
    estado.alertas = alertas;
    for (const wf of redisparar) estado.redisparos[wf] = new Date(agora).toISOString();
    for (const nome of refazer) estado.redisparos[`farmacias:${nome}`] = new Date(agora).toISOString();
    fs.writeFileSync(ESTADO, JSON.stringify({ verificadoEm: new Date(agora).toISOString(), problemas, naoConferido, ...semResumo(estado) }, null, 1));
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `problemas=${problemas.length}\nredisparar=${redisparar.join(' ')}\nrefazer=${refazer.join(',')}\n`);
  } else if (problemas.length) process.exitCode = 1;
}
const semResumo = ({ alertas, coletas, conferencias, redisparos }) => ({ alertas, coletas, conferencias, redisparos });

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
