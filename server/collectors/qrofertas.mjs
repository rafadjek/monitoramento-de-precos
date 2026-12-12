// Encartes do QR Ofertas (portal.qrofertas.com/<loja>; varredura de plataformas de 12/12/2026). Não é um coletor:
// cada loja tem o seu arquivo (bomprecolins.mjs), que chama coletarQROfertas. A página traz no payload do Next.js a
// lista "ofertas": cada arte (encarte) com datas (regras.art_data_ini/fim), aviso da loja e produtos com preço em
// centavos (pem_preco_oferta), preço cortado e unidade (Kilo/Unidade). O JSON-LD da mesma página só mostra 100.
// Arte sem data é deixada de fora (não dá para saber se ainda vale). Uma consulta por loja, sem login.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';

/** A lista "ofertas" escondida no payload do Next.js da página (função pura, testada). */
export function lerArtes(html) {
  const txt = [...String(html).matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)].map((m) => { try { return JSON.parse(m[1]); } catch { return ''; } }).join('');
  const i = txt.indexOf('"ofertas":[');
  if (i < 0) return [];
  let d = 0, k = i + 10;
  for (; k < txt.length; k++) { const c = txt[k]; if (c === '[') d++; else if (c === ']') { d--; if (!d) break; } }
  try { return JSON.parse(txt.slice(i + 10, k + 1)); } catch { return []; }
}

/** Produtos das artes vigentes no formato dos coletores (função pura, testada). */
export function lerOfertas(artes, { market, scope, site, collectedAt, hoje = new Date(collectedAt).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }) }) {
  const vistos = new Map();
  for (const a of Array.isArray(artes) ? artes : []) {
    const ini = a?.regras?.art_data_ini, fim = a?.regras?.art_data_fim;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fim ?? '') || fim < hoje || (ini && ini > hoje)) continue;
    const aviso = String(a.art_mensagem_personalizada ?? '').trim();
    for (const p of Array.isArray(a.produtos) ? a.produtos : []) {
      const name = String(p?.pem_nome ?? '').replace(/\s+/g, ' ').trim();
      const price = Number(p?.pem_preco_oferta) / 100;
      if (!name || !(price > 0) || (Number(p.pem_leve_pague_quantidade) || 1) > 1) continue;
      const cortado = Number(p.pem_preco_cortado) / 100;
      const kg = /kilo|kg/i.test(String(p.pem_unidade ?? ''));
      const limite = String(p.pem_limite ?? '').replace(/\s+/g, ' ').trim();
      const nota = [limite, /loja \d/i.test(aviso) ? aviso : ''].filter(Boolean).join(' · ');
      const key = `${name.toLowerCase()}|${price}`;
      if (vistos.has(key)) continue;
      const t = [...name.matchAll(/(\d+(?:[.,]\d+)?)\s?(ml|l|lt|kg|g)\b/gi)].pop();
      vistos.set(key, {
        market,
        segment: 'bairro',
        externalId: String(p.pem_id ?? key),
        name: kg && !/\bkg\b/i.test(name) ? `${name} (kg)` : name,
        brand: null,
        ean: null,
        size: kg ? '1kg' : t ? `${t[1].replace(',', '.')}${t[2].toLowerCase() === 'lt' ? 'l' : t[2].toLowerCase()}` : null,
        price,
        listPrice: cortado > price ? cortado : null,
        unitPrice: kg ? price : null,
        category: 'alimenticios',
        categoryRaw: null,
        imageUrl: p.pem_image ? `https://i1.wp.com${String(p.pem_image).replace(/^\/+/, '/')}?w=400&h=400` : null,
        productUrl: site,
        validFrom: ini ? `${ini}T03:00:00.000Z` : null,
        validUntil: new Date(`${fim}T23:59:59-03:00`).toISOString(),
        validityNote: `encarte de ${ini ? ini.split('-').reverse().join('/') + ' a ' : 'até '}${fim.split('-').reverse().join('/')}`,
        condition: nota ? nota.slice(0, 200) : null,
        storeScope: scope,
        source: 'encarte',
        collectedAt,
      });
    }
  }
  return [...vistos.values()];
}

/** Baixa a página e grava data/extraido/<arquivo>.json. Sai com erro (o run-all mantém o anterior) se falhar. */
export async function coletarQROfertas({ loja, market, scope, arquivo }) {
  const site = `https://portal.qrofertas.com/${loja}`;
  try {
    const r = await fetch(site, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const artes = lerArtes(await r.text());
    if (!artes.length) throw new Error('nenhuma arte na página (a página mudou?)');
    const rows = lerOfertas(artes, { market, scope, site, collectedAt: new Date().toISOString() });
    if (!rows.length) throw new Error(`${artes.length} artes, nenhuma vigente`);
    const dir = fileURLToPath(new URL('../data/extraido/', import.meta.url));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(`${dir}${arquivo}.json`, JSON.stringify(rows, null, 2));
    console.log(`${arquivo}: ${rows.length} ofertas de ${artes.length} artes`);
  } catch (e) {
    console.error(`${arquivo}: ${e.message}; mantendo arquivo anterior`);
    process.exit(1);
  }
}
