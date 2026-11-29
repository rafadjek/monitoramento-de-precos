// Testa o Codex CLI (conta ChatGPT, só no PC) como juiz de "mesmo produto?" com fotos, contra os rótulos do Rafael.
// Mesma regra do juiz (RULES), mesmos exemplos parecidos, mesma meta de 95% do judge.mjs. Não grava nada no site.
// Uso: node tools/testar-codex-juiz.mjs [--n=170] [--lote=6] [--paralelo=2]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { offerKey, strip } from '../group.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const IN = path.join(ROOT, 'data/extraido');
const arg = (n, d) => Number(process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d);
const N = arg('n', 170), LOTE = arg('lote', 6), PARALELO = arg('paralelo', 2);
const TMP = process.env.TEMP ? path.join(process.env.TEMP, 'codex-juiz') : 'D:\\Temp\\codex-juiz';
fs.mkdirSync(TMP, { recursive: true });
const SAIDA = path.join(TMP, 'resultado.json');

const fonte = fs.readFileSync(path.join(ROOT, 'judge.mjs'), 'utf8');
const RULES = new Function('return `' + /const RULES = `([\s\S]*?)`;/.exec(fonte)[1] + '`')();
const fmt = (o) => `${o.market} | ${o.name}${o.price ? ` | R$ ${Number(o.price).toFixed(2)}` : ''}`;

const offers = [];
for (const f of fs.readdirSync(IN).filter((x) => x.endsWith('.json') && !/encartes|meta|verificacao|leitura|juiz|fichas/.test(x))) {
  const a = JSON.parse(fs.readFileSync(path.join(IN, f), 'utf8'));
  if (Array.isArray(a)) offers.push(...a.filter((o) => o && o.name && o.segment !== 'farmacia'));
}
const imageOf = new Map(offers.filter((o) => o.imageUrl).map((o) => [offerKey(o), o.imageUrl]));
const candImgs = new Map();
try { for (const c of JSON.parse(fs.readFileSync(path.join(ROOT, 'data/rotulos/candidatos.json'), 'utf8'))) candImgs.set(c.id, c); } catch { /* sem candidatos */ }
const labels = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/rotulos/rotulos.json'), 'utf8')).filter((x) => x.label === 'mesmo' || x.label === 'diferente');
const all = labels.map((x) => ({
  key: x.id, a: fmt(x.a), b: fmt(x.b), same: x.label === 'mesmo', kind: x.kind,
  imgA: x.a.image || candImgs.get(x.id)?.a.image || imageOf.get(offerKey(x.a)),
  imgB: x.b.image || candImgs.get(x.id)?.b.image || imageOf.get(offerKey(x.b)),
}));

const hs = (x) => parseInt(crypto.createHash('sha1').update(x.key).digest('hex').slice(0, 6), 16);
const amostra = all.filter((x) => x.imgA || x.imgB).sort((a, b) => hs(a) - hs(b)).slice(0, N);
const chaves = new Set(amostra.map((x) => x.key));
const exemplos = all.filter((x) => !chaves.has(x.key));
const base = amostra.length < all.length ? exemplos : all; // com a amostra inteira, os exemplos saem dos próprios rótulos (iguais ao do juiz: os de fora da amostra)

const palavras = (s) => new Set(strip(s).split(/[^a-z0-9]+/).filter((w) => w.length > 2));
function parecidos(pairs, pool) {
  const alvo = pairs.map((p) => palavras(p.a + ' ' + p.b));
  const nota = (e) => { const w = palavras(e.a + ' ' + e.b); return Math.max(...alvo.map((a) => [...w].filter((x) => a.has(x)).length)); };
  return pool.map((e) => [nota(e), e]).sort((x, y) => y[0] - x[0]).slice(0, 40).map((x) => x[1]);
}
async function foto(url, nome) {
  if (!url || !/^https?:/.test(url)) return null;
  const arq = path.join(TMP, nome + '.jpg');
  if (fs.existsSync(arq)) return arq;
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) return null;
    fs.writeFileSync(arq, await sharp(Buffer.from(await r.arrayBuffer())).resize(256, 256, { fit: 'contain', background: '#ffffff' }).flatten({ background: '#ffffff' }).jpeg({ quality: 70 }).toBuffer());
    return arq;
  } catch { return null; }
}
function lerJson(t) {
  const txt = String(t ?? '').replace(/```(?:json)?/g, '');
  try { return JSON.parse(txt); } catch { /* texto em volta */ }
  const m = /\{[\s\S]*\}/.exec(txt);
  try { return m ? JSON.parse(m[0]) : null; } catch { return null; }
}
async function julgarLote(lote, idx) {
  const part = lote.map((p, k) => ({ ...p, id: String(k + 1) }));
  const ex = parecidos(part, base);
  const imgs = [];
  let corpo = `${RULES}\n\nExemplos decididos pelo dono do site (A || B => resposta):\n${ex.map((e) => `${e.a} || ${e.b} => ${e.same ? 'mesmo' : 'diferente'}`).join('\n')}\n\nPares para decidir. As fotos estão anexadas, na ordem em que aparecem abaixo. Responda SOMENTE com JSON no formato {"results":[{"id":"1","same":true}]}, um item por par, sem texto fora do JSON.\n`;
  for (const p of part) {
    corpo += `\nPar ${p.id}: A = ${p.a} || B = ${p.b}`;
    for (const [lado, url] of [['A', p.imgA], ['B', p.imgB]]) {
      const f = await foto(url, `${p.key.replace(/\W/g, '')}-${lado}`);
      if (f) { imgs.push(f); corpo += `\n  (foto ${lado} do par ${p.id} = imagem ${imgs.length})`; }
    }
  }
  const saida = path.join(TMP, `saida-${idx}.txt`);
  fs.rmSync(saida, { force: true });
  const args = ['exec', '--skip-git-repo-check', '--sandbox', 'read-only', '--ephemeral', '--output-last-message', saida];
  if (process.env.CODEX_ESFORCO) args.push('-c', 'model_reasoning_effort=' + process.env.CODEX_ESFORCO);
  if (imgs.length) args.push('--image', imgs.join(','));
  args.push('--', '-');
  const t0 = Date.now();
  const r = spawnSync('codex.cmd', args, { input: corpo, encoding: 'utf8', maxBuffer: 64e6, shell: true, cwd: TMP, timeout: 600000 });
  const out = fs.existsSync(saida) ? fs.readFileSync(saida, 'utf8') : '';
  const j = lerJson(out);
  const seg = Math.round((Date.now() - t0) / 1000);
  if (!j || !Array.isArray(j.results)) return { resp: new Map(), erro: `lote ${idx}: sem JSON (status ${r.status}, ${seg}s): ${(out || String(r.stderr || r.error)).replace(/\s+/g, ' ').slice(-200)}` };
  console.log(`lote ${idx}: ${part.length} pares, ${imgs.length} fotos, ${seg}s`);
  return { resp: new Map(j.results.map((x) => [String(x.id), x.same === true || x.same === 'true'])), part };
}

const lotes = [];
for (let i = 0; i < amostra.length; i += LOTE) lotes.push(amostra.slice(i, i + LOTE));
const veredito = new Map(); const erros = [];
let prox = 0;
async function trabalhador() {
  while (prox < lotes.length) {
    const i = prox++;
    const { resp, part, erro } = await julgarLote(lotes[i], i + 1);
    if (erro) { console.log(erro); erros.push(erro); continue; }
    part.forEach((p) => { if (resp.has(p.id)) veredito.set(p.key, resp.get(p.id)); });
  }
}
await Promise.all(Array.from({ length: PARALELO }, trabalhador));

let acertos = 0, regra = 0, sem = 0, mesmoErrado = 0, difErrado = 0;
const lista = [];
for (const x of amostra) {
  const got = veredito.get(x.key);
  if (got === undefined) { sem++; continue; }
  if (got === x.same) acertos++; else { x.same ? difErrado++ : mesmoErrado++; lista.push({ a: x.a, b: x.b, rafael: x.same ? 'mesmo' : 'diferente', codex: got ? 'mesmo' : 'diferente' }); }
  if (((x.kind ?? 'juntos') !== 'separados') === x.same) regra++;
}
const total = amostra.length - sem;
console.log(`\nCodex como juiz: ${acertos}/${total} (${(100 * acertos / Math.max(total, 1)).toFixed(1)}%), sem resposta ${sem}, regra ${regra}`);
console.log(`erros: disse "mesmo" errado ${mesmoErrado} (perigoso: junta produtos diferentes); disse "diferente" errado ${difErrado} (só deixa de juntar)`);
fs.writeFileSync(SAIDA, JSON.stringify({ em: new Date().toISOString(), total, acertos, sem, regra, mesmoErrado, difErrado, erros: lista, falhas: erros }, null, 1));
