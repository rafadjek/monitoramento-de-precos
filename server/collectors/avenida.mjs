// Supermercados Avenida (supermercadosavenida.com.br): encarte em imagens por cidade, na página /ofertas/?cidade=<id>.
// Lins (id 11) tem 2 lojas. Cada pasta /uploads/ofertas/<n>/ é uma campanha (Feira Livre, Vigor, ofertas da semana...),
// com a validade impressa na própria arte. Grava o manifesto data/extraido/avenida-encartes.json; quem lê preços e
// validade é readers/folheto.mjs. O preço "Clube +amigo" só pede CPF no caixa (cadastro grátis): vira o preço principal.
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const OUT = fileURLToPath(new URL('../data/extraido/avenida-encartes.json', import.meta.url));
const BASE = 'https://supermercadosavenida.com.br';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const CIDADE = { id: 11, nome: 'Lins', lojas: ['Avenida Lins, loja 23 (R. Floriano Peixoto, 2074)', 'Avenida Lins, loja 28 (R. Emilce Junqueira Ferreira Villela, 101)'] };

// Imagens das campanhas na página, agrupadas pela pasta (uma campanha por pasta), na ordem da página.
export function campanhas(html) {
  const porPasta = new Map();
  for (const m of html.matchAll(/<img[^>]+src=["']([^"']*\/uploads\/ofertas\/(\d+)\/[^"']+\.(?:jpe?g|png|webp))["']/gi)) {
    const url = new URL(m[1], BASE).href;
    if (!porPasta.has(m[2])) porPasta.set(m[2], []);
    if (!porPasta.get(m[2]).includes(url)) porPasta.get(m[2]).push(url);
  }
  return [...porPasta].map(([id, images]) => ({ id, images }));
}

async function main() {
  const url = `${BASE}/ofertas/?cidade=${CIDADE.id}`;
  const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'pt-BR' }, signal: AbortSignal.timeout(45000) });
  if (!r.ok) { console.error(`avenida: HTTP ${r.status}`); process.exit(1); }
  const html = await r.text();
  const lista = campanhas(html);
  if (!lista.length) { console.error('avenida: nenhuma imagem de encarte encontrada'); process.exit(1); }
  const collectedAt = new Date().toISOString();
  const manifest = lista.map((c) => ({
    market: 'Avenida',
    offerId: `avenida-${CIDADE.nome.toLowerCase()}-${c.id}`,
    validFrom: null, validUntil: null, // impressas nas imagens; o leitor lê
    validityNote: 'ofertas do encarte, enquanto durarem os estoques',
    stores: CIDADE.lojas,
    storeScope: `Encarte das lojas de ${CIDADE.nome} (${CIDADE.lojas.length} lojas)`,
    referer: url,
    images: c.images,
    collectedAt,
  }));
  fs.writeFileSync(OUT, JSON.stringify(manifest, null, 2));
  console.log(`avenida: ${manifest.length} campanhas, ${manifest.reduce((n, m) => n + m.images.length, 0)} páginas de encarte (${CIDADE.nome})`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
