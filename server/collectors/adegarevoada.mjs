// Adega Revoada (R. Victório Chiarotti, 753, Jd. Mauá, Mauá): cardápio no site próprio, achado no Google Maps na
// varredura de 12/12/2026. A página traz o cardápio em <script id="data"> e, ao abrir, troca pela versão mais nova do
// banco (Supabase, com a chave pública que vem na própria página). O coletor faz o mesmo, só leitura; se o banco não
// responder, sai com erro e fica o arquivo anterior. Filtros de adega (copão, combo, cigarro, dose): os do MenuDino.
// Uso: node collectors/adegarevoada.mjs (a partir de server/)
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { lerItens } from './menudino.mjs';

const SITE = 'https://adegarevoada.com.br/';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const LOJA = { market: 'Adega Revoada', scope: 'Adega Revoada, R. Victório Chiarotti, 753, Jd. Mauá, Mauá (cardápio do site, entrega e retirada)', site: SITE };

/** Cardápio da loja no formato dos coletores (função pura, testada). disp = tabela de estoque que o site usa para
 *  esconder o esgotado: { p22: { s: 0 } }; sem marca = à venda (disponibilidade.js do site). */
export function lerMenu(dados, collectedAt, disp = {}) {
  const rows = new Map();
  for (const s of dados?.menu ?? []) {
    if (s.hide || /promo/i.test(s.nome)) continue; // "promoções do dia" repete item do cardápio ou traz cigarro
    const itens = (s.itens ?? []).map((i) => ({ id: `adegarevoada:${i.id}`, name: i.n, salePrice: i.p, isPaused: i.off || i.cop || String(disp?.[i.id]?.s) === '0' }));
    for (const r of lerItens(itens, s.nome, { ...LOJA, collectedAt }).rows) rows.set(r.externalId, r);
  }
  return [...rows.values()];
}

async function main() {
  const op = { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30000) };
  try {
    const html = await (await fetch(SITE, op)).text();
    const api = html.match(/https:\/\/[a-z0-9]+\.supabase\.co/)?.[0];
    const chave = html.match(/"key":\s*"(eyJ[^"]+)"/)?.[1];
    if (!api || !chave) throw new Error('endereço do cardápio não achado na página (a página mudou?)');
    const ler = async (caminho) => {
      const r = await fetch(`${api}/rest/v1/${caminho}`, { headers: { 'User-Agent': UA, apikey: chave, Authorization: `Bearer ${chave}` }, signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw new Error(`${caminho.split('?')[0]} respondeu HTTP ${r.status}`);
      return (await r.json())[0];
    };
    const doc = await ler('docs?select=data,updated_at&col=eq.site&id=eq.cardapio');
    const disp = (await ler('rev_cardapio_disp?select=itens&id=eq.1'))?.itens?.itens; // coluna itens = { itens, mixers, gelos }
    if (!disp || !Object.keys(disp).length) throw new Error('tabela de estoque vazia: sem ela entraria item esgotado');
    const rows = lerMenu(doc?.data, new Date().toISOString(), disp);
    if (rows.length < 10) throw new Error(`só ${rows.length} itens`);
    fs.writeFileSync(fileURLToPath(new URL('../data/extraido/adegarevoada.json', import.meta.url)), JSON.stringify(rows, null, 2));
    console.log(`adegarevoada: ${rows.length} itens (cardápio de ${doc.updated_at})`);
  } catch (e) { console.error('adegarevoada:', e.message, '; mantendo arquivo anterior'); process.exit(1); }
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
