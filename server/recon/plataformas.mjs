// Testa o nome de cada loja como endereço nas plataformas de cardápio e loja virtual, e só aceita página que cita a
// cidade ou o telefone da loja. Nomes: CSV da Receita (cnpj_cidade.py) e .jsonl do Maps e do Solutudo. Uma passada por cidade.
// Uso: node server/recon/plataformas.mjs "Lins" <saida.jsonl> <arquivo.csv|.jsonl> [...]
// A Goomer tem ferramenta própria (goomer.mjs), que confere também a assinatura; aqui ela entra com os nomes do Maps.
import fs from 'node:fs';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const [cidade, saida, ...fontes] = process.argv.slice(2);
const sem = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const palavras = (s) => sem(s).replace(/&/g, ' e ').replace(/['´`’]/g, '').split(/[^a-z0-9]+/).filter(Boolean);
const LIXO = new Set(['ltda', 'me', 'epp', 'eireli', 'sa', 'comercio', 'com', 'cia', 'unipessoal', 'mei', 'ss']);
const fone = (s) => String(s ?? '').replace(/\D/g, '').replace(/^55/, '').slice(-8);
// h = com hífen; j = junto; M = junto em maiúsculas
const PLATAFORMAS = {
  goomer: ['h', (s) => `https://${s}.goomer.app/`, (h, s) => h.includes(`webmenu/${s}/menu/`)],
  olaclick: ['j', (s) => `https://${s}.ola.click/products`], menudino: ['j', (s) => `https://${s}.menudino.com/`],
  kyte: ['j', (s) => `https://${s}.kyte.site/`], stoqui: ['j', (s) => `https://${s}.stoqui.shop/`],
  vendizap: ['j', (s) => `https://${s}.vendizap.com/`], cardapioweb: ['j', (s) => `https://app.cardapioweb.com/${s}`, (h) => !/<title>Cardápio Web</.test(h)],
  instadelivery: ['j', (s) => `https://app.instadelivery.com.br/${s}`], meucomercio: ['M', (s) => `https://www.meucomercio.com.br/${s}`],
};
function csv(t) { // aspas simples, o bastante para o arquivo da Receita
  const L = t.split(/\r?\n/).filter(Boolean).map((l) => [...l.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map((m) => m[1].replace(/^"|"$/g, '')));
  return L.slice(1).map((l) => Object.fromEntries(L[0].map((k, i) => [k, l[i] ?? ''])));
}
const nomes = new Map(); // palavras do nome -> telefones
const por = (nome, ...tels) => {
  const p = palavras(nome).filter((x) => !LIXO.has(x));
  if (!p.length || p.join('').length < 4 || /^\d+$/.test(p.join(''))) return;
  const k = p.join('-');
  nomes.set(k, new Set([...(nomes.get(k) || []), ...tels.map(fone).filter((x) => x.length === 8)]));
};
for (const f of fontes) {
  const t = fs.readFileSync(f, 'utf8');
  if (f.endsWith('.csv')) { for (const l of csv(t)) if (l.cidade === cidade) { por(l.nome_fantasia, l.telefone, l.telefone2); if (!/^\d|\d{11}$/.test(l.razao_social)) por(l.razao_social, l.telefone, l.telefone2); } }
  else for (const l of t.split('\n').filter(Boolean).map((x) => JSON.parse(x))) { por(l.nome, l.tel); por(String(l.nome).split(/ [-|–] /)[0], l.tel); }
}
const cid = palavras(cidade).join('');
const alvos = new Map();
for (const [k, tels] of nomes) {
  for (const v of [k, `${k}-${palavras(cidade).join('-')}`]) if (v.length <= 45 && !(v !== k && k.endsWith(palavras(cidade).join('-')))) alvos.set(v, tels);
}
console.log(`${cidade}: ${nomes.size} nomes, ${alvos.size} endereços por plataforma`);
const feitos = new Set(fs.existsSync(saida + '.feitos') ? fs.readFileSync(saida + '.feitos', 'utf8').split('\n') : []);
const reCidade = new RegExp(`\\b${sem(cidade).replace(/ /g, '[ -]')}\\b`);
async function plataforma(nome, [tipo, url, existe]) {
  const fila = [...alvos].filter(([k]) => !feitos.has(`${nome}|${k}`));
  let achadas = 0, daqui = 0, erros = 0, seguidos = 0;
  const op = async () => {
    while (fila.length && seguidos < 25) {
      const [k, tels] = fila.shift();
      const s = tipo === 'h' ? k : tipo === 'j' ? k.replace(/-/g, '') : k.replace(/-/g, '').toUpperCase();
      const r = await fetch(url(s), { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(20000) }).catch(() => null);
      if (!r || r.status === 429 || r.status === 403 || r.status >= 500) { erros++; seguidos++; await new Promise((x) => setTimeout(x, 3000)); continue; }
      seguidos = 0;
      fs.appendFileSync(saida + '.feitos', `${nome}|${k}\n`);
      if (!r.ok) continue;
      const h = await r.text().catch(() => '');
      if (existe && !existe(h, s)) continue;
      achadas++;
      const txt = sem(h).replace(/\\u00e1/g, 'a').replace(/\\u00e3/g, 'a');
      const soFone = h.replace(/[\s().+-]/g, '');
      const porFone = [...tels].some((t) => soFone.includes(t));
      const porCidade = reCidade.test(txt.replaceAll(sem(s), ' ').replaceAll(cid + '.', ' '));
      if (!porFone && !porCidade) continue;
      daqui++;
      fs.appendFileSync(saida, JSON.stringify({ plataforma: nome, url: url(s), titulo: (h.match(/<title[^>]*>([^<]*)/) || [])[1] || '', porFone, porCidade, nome: k }) + '\n');
    }
  };
  await Promise.all(Array.from({ length: Number(process.env.ABAS || 3) }, op)); // plataforma que recusou: ABAS=1 SO=<nome>
  console.log(`${nome}: ${achadas} páginas existentes, ${daqui} com a cidade ou o telefone, ${erros} sem resposta${seguidos >= 25 ? ' (PAROU: bloqueio)' : ''}, faltaram ${fila.length}`);
}
await Promise.all(Object.entries(PLATAFORMAS).filter(([n]) => !process.env.SO || process.env.SO.split(',').includes(n)).map(([n, p]) => plataforma(n, p)));
