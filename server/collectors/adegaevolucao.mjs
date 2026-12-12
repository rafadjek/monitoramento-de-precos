// Adega Evolução (Mauá): cardápio no site próprio (catalogo.js traz window.PRODUTOS com nome, grupo e preço em
// centavos). Achada no Google Maps na varredura de 12/12/2026. Filtros de adega: os do MenuDino.
// Uso: node collectors/adegaevolucao.mjs (a partir de server/)
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { lerItens } from './menudino.mjs';

const SITE = 'https://adega-evolucao.vercel.app/';
const LOJA = { market: 'Adega Evolução', scope: 'Adega Evolução, Av. Barão de Mauá, 4197, Jd. Itapeva, Mauá (cardápio do site)', site: SITE };

/** Lista do catalogo.js no formato dos coletores (função pura, testada). */
export function lerCatalogo(js, collectedAt) {
  const m = js.match(/window\.PRODUTOS\s*=\s*(\[[\s\S]*?\n\])/);
  if (!m) return [];
  return JSON.parse(m[1]).flatMap((p) => lerItens([{ id: `adegaevolucao:${p.id}`, name: p.nome, salePrice: p.centavos / 100, isPaused: p.esgotado }], p.grupo, { ...LOJA, collectedAt }).rows);
}

async function main() {
  try {
    const r = await fetch(`${SITE}catalogo.js`, { signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const rows = lerCatalogo(await r.text(), new Date().toISOString());
    if (rows.length < 50) throw new Error(`só ${rows.length} itens`);
    fs.writeFileSync(fileURLToPath(new URL('../data/extraido/adegaevolucao.json', import.meta.url)), JSON.stringify(rows, null, 2));
    console.log(`adegaevolucao: ${rows.length} itens`);
  } catch (e) { console.error('adegaevolucao:', e.message, '; mantendo arquivo anterior'); process.exit(1); }
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
