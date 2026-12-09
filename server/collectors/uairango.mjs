// Cardápio público do UaiRango (delivery de comércio de bairro). Não é um coletor: cada loja tem o seu arquivo
// (bardega.mjs, geladao.mjs), que chama coletarUaiRango, porque o run-all guarda e restaura um arquivo por coletor.
// A página www.uairango.com/delivery/<cidade-uf>/<loja> (liberada no robots.txt; /api/ não) traz o cardápio inteiro
// no fluxo de dados do React Router (turbo-stream: streamController.enqueue). Uma requisição por coleta, sem IA.
// Cada opção do item (350ml, 2L) é um produto. Mesmos filtros da OlaClick: tabacaria, copão, combo e caixa fechada saem.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SECAO_FORA, NOME_FORA, nomeComTipo } from './olaclick.mjs';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const SECAO_BEBIDA = /bebid|cervej|refri|energ|vinho|wh?isk|\bgin\b|vodka|cacha|destil|corote|suco|[aá]gua|dose|licor|tequila|\bru[mn]\b|chopp|drink/i;
const limpa = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

/** Decodifica o primeiro bloco turbo-stream da página (formato do React Router 7; função pura, testada). */
export function lerFluxo(html) {
  const m = html.match(/streamController\.enqueue\(("(?:[^"\\]|\\.)*")\)/);
  if (!m) return null;
  const arr = JSON.parse(JSON.parse(m[1]));
  const memo = new Map();
  const val = (i) => {
    if (i < 0) return i === -2 ? NaN : null; // -1 buraco, -5 null, -7 undefined
    if (memo.has(i)) return memo.get(i);
    const v = arr[i];
    if (Array.isArray(v)) {
      if (typeof v[0] === 'string') { memo.set(i, v); return v; } // tipos especiais (data, promessa): não usados aqui
      const out = []; memo.set(i, out);
      for (const x of v) out.push(val(x));
      return out;
    }
    if (v && typeof v === 'object') {
      const out = {}; memo.set(i, out);
      for (const [k, x] of Object.entries(v)) out[arr[Number(k.slice(1))]] = val(x);
      return out;
    }
    return v;
  };
  return val(0);
}

/** Linhas no formato dos coletores a partir da página da loja (função pura, testada). */
export function lerLoja(html, { market, scope, collectedAt, adega = true }) {
  const dados = lerFluxo(html);
  const rota = dados?.loaderData?.['routes/store'];
  if (!rota?.menu) return null;
  const base = `https://www.uairango.com${rota.path || ''}`;
  const rows = new Map();
  const fora = { secao: 0, nome: 0, indisponivel: 0, semPreco: 0 };
  for (const sec of rota.menu) {
    const secao = limpa(sec.nome);
    for (const p of sec.produtos ?? []) {
      if (sec.disponivel === false) { fora.indisponivel++; continue; }
      if (SECAO_FORA.test(secao)) { fora.secao++; continue; }
      const opcoes = p.opcoes ?? [];
      for (const o of opcoes) {
        // a opção é o tamanho ("350ml", "Lata 350ml"); opção única com nome genérico não entra no nome
        const extra = limpa(o.nome);
        const nomeBase = limpa(p.nome);
        const name = nomeComTipo(extra && !/^(unico|único|padr[aã]o|unidade)$/i.test(extra) && !nomeBase.toLowerCase().includes(extra.toLowerCase()) ? `${nomeBase} ${extra}` : nomeBase, secao);
        if (!nomeBase) continue;
        if (NOME_FORA.test(name)) { fora.nome++; continue; }
        const price = Number(o.valor);
        if (!(price > 0)) { fora.semPreco++; continue; }
        const original = Number(o.valor_original);
        const id = `${p.id}-${o.id}`;
        const t = [...name.matchAll(/(\d+(?:[.,]\d+)?)\s?(ml|l|kg|g)\b/gi)].pop();
        rows.set(id, {
          market,
          segment: 'bairro',
          externalId: id,
          name,
          brand: null,
          ean: null,
          size: t ? `${t[1].replace(',', '.')}${t[2].toLowerCase()}` : null,
          price,
          listPrice: original > price ? original : null,
          unitPrice: null,
          category: /descart[aá]v|\bcopos?\b|guardanapo|canudo|carv[aã]o|isqueiro/i.test(name) ? 'outros' : 'alimenticios',
          // adega: seção de bebida ganha o "Bebidas >"; "Diversos" e "Balas" ficam como estão e o nome decide (copo descartável)
          categoryRaw: adega && SECAO_BEBIDA.test(secao) ? `Bebidas > ${secao}` : secao,
          imageUrl: p.imagem || null,
          productUrl: `${base}?produto=${encodeURIComponent(p.id)}`,
          validFrom: null,
          validUntil: null,
          validityNote: 'o cardápio não informa até quando o preço vale',
          condition: /retorn/i.test(`${secao} ${name}`) ? 'garrafa retornável: precisa levar o casco' : null,
          storeScope: scope,
          collectedAt,
        });
      }
    }
  }
  return { rows: [...rows.values()], fora, loja: rota.store };
}

/** Baixa a página da loja e grava data/extraido/<arquivo>.json. Sai com erro (o run-all mantém o anterior) se falhar. */
export async function coletarUaiRango({ caminho, market, scope, arquivo, adega = true }) {
  const r = await fetch(`https://www.uairango.com/delivery/${caminho}`, { headers: { 'User-Agent': UA, Accept: 'text/html' }, signal: AbortSignal.timeout(45000) })
    .catch((e) => ({ ok: false, status: e.message }));
  if (!r.ok) { console.error(`${arquivo}: HTTP ${r.status}; mantendo arquivo anterior`); process.exit(1); }
  const lido = lerLoja(await r.text(), { market, scope, collectedAt: new Date().toISOString(), adega });
  if (!lido) { console.error(`${arquivo}: página sem cardápio (o site mudou?); mantendo arquivo anterior`); process.exit(1); }
  if (!lido.rows.length) { console.error(`${arquivo}: nenhum produto; mantendo arquivo anterior`); process.exit(1); }
  const dir = fileURLToPath(new URL('../data/extraido/', import.meta.url));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(`${dir}${arquivo}.json`, JSON.stringify(lido.rows, null, 2));
  const f = lido.fora;
  console.log(`${arquivo}: ${lido.rows.length} itens; fora: ${f.secao} de seção que não é mercado, ${f.nome} de tabacaria/combo, ${f.indisponivel} indisponíveis, ${f.semPreco} sem preço`);
}
