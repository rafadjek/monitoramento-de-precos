// Acha lojas da cidade com cardápio na Goomer (<loja>.goomer.app). A Goomer marca as páginas como "noindex" e
// não tem lista pública de lojas, então buscador não acha: aqui o endereço é adivinhado pelo nome de cada loja
// do CSV da Receita (cnpj_cidade.py) e conferido na própria Goomer (a página traz cidade e tipo da loja).
// Uso:  node server/recon/goomer.mjs varreduras/<cidade>/cnpj.csv [mais.csv ...] > varreduras/<cidade>/goomer.jsonl
// Grava uma linha JSON por loja achada; no fim, na saída de erro, o resumo. Uma requisição por endereço testado.
import fs from 'node:fs';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const PARALELO = 3; // educado com a Goomer: ~7 mil endereços numa cidade grande levam ~20 min

const sem = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const slug = (s) => sem(s).replace(/&/g, ' e ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const LIXO = /\b(ltda|me|epp|eireli|s\/?a|s\.a\.?|comercio( de)?|com\.?|ind(ustria)?|e cia|cia|unipessoal)\b/g;
const PREFIXO = {
  adega: ['adega', 'distribuidora'], 'distribuidora de bebidas': ['distribuidora', 'adega'],
  hortifruti: ['hortifruti', 'sacolao', 'distribuidora'], açougue: ['acougue', 'casa-de-carnes'],
  mercado: ['mercado', 'supermercado'], empório: ['emporio'], 'pet shop': ['pet-shop'],
};

/** CSV simples com aspas (o do cnpj_cidade.py). */
function lerCsv(texto) {
  const linhas = [];
  let campo = '', linha = [], aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; } else if (c === '"') aspas = false; else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === ',') { linha.push(campo); campo = ''; }
    else if (c === '\n') { linha.push(campo.replace(/\r$/, '')); linhas.push(linha); linha = []; campo = ''; }
    else campo += c;
  }
  if (campo || linha.length) { linha.push(campo); linhas.push(linha); }
  const [cab, ...resto] = linhas;
  return resto.filter((l) => l.length > 1).map((l) => Object.fromEntries(cab.map((k, j) => [k, l[j] ?? ''])));
}

/** Endereços prováveis de uma loja na Goomer (função pura). */
export function candidatos(loja) {
  const nomes = [];
  if (loja.nome_fantasia) nomes.push(loja.nome_fantasia);
  // razão social de MEI começa com o CNPJ e o nome da pessoa: não vira endereço de loja
  if (loja.razao_social && !/^\d/.test(loja.razao_social)) nomes.push(sem(loja.razao_social).replace(LIXO, ' '));
  const out = new Set();
  for (const n of nomes) {
    const s = slug(n);
    if (s.length < 3) continue;
    out.add(s);
    out.add(`${s}-${slug(loja.cidade)}`);
    for (const p of PREFIXO[loja.tipo] || []) if (!s.includes(p)) out.add(`${p}-${s}`);
  }
  return [...out];
}

async function testar(s) {
  for (let t = 0; t < 2; t++) {
    try {
      const r = await fetch(`https://${s}.goomer.app/`, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(15000) });
      const html = await r.text();
      if (!html.includes(`webmenu/${s}/menu/`)) return null;
      const titulo = (html.match(/<title[^>]*>([^<]*)/) || [])[1] || '';
      const cidade = (html.match(/"address":\{[^}]*?"city":"([^"]*)"/) || [])[1] || '';
      const rua = (html.match(/"address":\{[^}]*?"street":"([^"]*)"/) || [])[1] || '';
      const tipo = (html.match(/"specialty_name":"([^"]*)"/) || [])[1] || '';
      // cardápio abandonado (fotos de 2020/2021, preço velho) não tem assinatura ativa; os que estão em uso têm
      const ativa = /"mm_feature_subscription_status":"active"/.test(html);
      return { slug: s, url: `https://${s}.goomer.app/`, titulo, cidade, rua, tipo, ativa };
    } catch { await new Promise((ok) => setTimeout(ok, 3000)); }
  }
  return { slug: s, erro: true };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop())) {
  const lojas = process.argv.slice(2).flatMap((f) => lerCsv(fs.readFileSync(f, 'utf8')));
  const fila = new Map(); // endereço -> lojas que o geraram
  for (const l of lojas) for (const c of candidatos(l)) fila.set(c, [...(fila.get(c) || []), l]);
  const todos = [...fila.keys()];
  const cidades = new Set(lojas.map((l) => sem(l.cidade)));
  let feitos = 0, achados = 0, erros = 0;
  const trabalhador = async () => {
    while (todos.length) {
      const s = todos.shift();
      const r = await testar(s);
      feitos++;
      if (r?.erro) erros++;
      else if (r) {
        achados++;
        const origem = fila.get(s).map((l) => `${l.nome_fantasia || l.razao_social} (${l.cnpj}, ${l.tipo})`);
        process.stdout.write(JSON.stringify({ ...r, daCidade: cidades.has(sem(r.cidade)), origem }) + '\n');
      }
      if (feitos % 500 === 0) process.stderr.write(`${feitos}/${fila.size} testados, ${achados} achados\n`);
    }
  };
  await Promise.all(Array.from({ length: PARALELO }, trabalhador));
  process.stderr.write(`fim: ${lojas.length} lojas, ${fila.size} endereços testados, ${achados} achados, ${erros} sem resposta\n`);
}
