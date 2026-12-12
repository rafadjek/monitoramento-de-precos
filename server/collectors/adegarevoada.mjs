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

/** Cardápio da loja no formato dos coletores (função pura, testada). */
export function lerMenu(dados, collectedAt) {
  const rows = new Map();
  for (const s of dados?.menu ?? []) {
    if (s.hide || /promo/i.test(s.nome)) continue; // "promoções do dia" repete item do cardápio ou traz cigarro
    const itens = (s.itens ?? []).map((i) => ({ id: `adegarevoada:${i.id}`, name: i.n, salePrice: i.p, isPaused: i.off || i.cop }));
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
    const r = await fetch(`${api}/rest/v1/docs?select=data,updated_at&col=eq.site&id=eq.cardapio`, { headers: { 'User-Agent': UA, apikey: chave, Authorization: `Bearer ${chave}` }, signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error(`cardápio respondeu HTTP ${r.status}`);
    const [doc] = await r.json();
    const rows = lerMenu(doc?.data, new Date().toISOString());
    if (rows.length < 20) throw new Error(`só ${rows.length} itens`);
    fs.writeFileSync(fileURLToPath(new URL('../data/extraido/adegarevoada.json', import.meta.url)), JSON.stringify(rows, null, 2));
    console.log(`adegarevoada: ${rows.length} itens (cardápio de ${doc.updated_at})`);
  } catch (e) { console.error('adegarevoada:', e.message, '; mantendo arquivo anterior'); process.exit(1); }
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
