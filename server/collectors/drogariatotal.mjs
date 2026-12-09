// Drogaria Total (rede de farmácias associadas, Grupo Total): 4 lojas em Lins no mapa de lojas do site
// (wp-json/matrixmap/v1/locations.geojson, conferido em 09/12/2026). O site publica um jornal de ofertas por mês, em PDF
// só de imagem, na página /ofertas/ (leitor dFlip, campo "source"). O jornal é da rede inteira e diz "consulte as
// unidades participantes"; o storeScope avisa isso. Validade: a impressa no jornal ("Ofertas válidas de 01 a 31 de
// dezembro de 2026"), lida pelo readers/folheto.mjs (sem validade, nada entra).
// Remédio fica de fora (semRemedio): o jornal não diz qual é de receita, e remédio de receita não pode virar destaque.
// Grava o manifesto data/extraido/drogariatotal-encartes.json.
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const OUT = fileURLToPath(new URL('../data/extraido/drogariatotal-encartes.json', import.meta.url));
const PAGINA = 'https://www.drogariatotal.com.br/ofertas/';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';

/** Endereço do PDF do jornal na página de ofertas (função pura, testada). */
export function pdfDoJornal(html) {
  const m = html.match(/"source":"(https:[^"]+?\.pdf)"/i);
  return m ? m[1].replace(/\\\//g, '/') : null;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const r = await fetch(PAGINA, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(45000) }).catch((e) => ({ ok: false, status: e.message }));
  if (!r.ok) { console.error(`drogariatotal: HTTP ${r.status}`); process.exit(1); }
  const pdf = pdfDoJornal(await r.text());
  if (!pdf) { console.error('drogariatotal: jornal não encontrado na página de ofertas (o site mudou?)'); process.exit(1); }
  const nome = decodeURIComponent(pdf.split('/').pop()).replace(/\.pdf$/i, '');
  const manifesto = [{
    market: 'Drogaria Total',
    offerId: `jornal-${pdf.match(/uploads\/(\d{4}\/\d{2})/)?.[1]?.replace('/', '-') ?? ''}-${nome}`.slice(0, 120),
    segment: 'farmacia',
    semRemedio: true,
    validFrom: null,
    validUntil: null, // vale a impressa no jornal
    validityNote: 'jornal de ofertas do mês da rede Drogaria Total',
    stores: ['Drogaria Total (4 lojas em Lins)'],
    storeScope: 'Jornal de ofertas da rede Drogaria Total (4 lojas em Lins); o jornal pede para consultar as lojas participantes',
    referer: PAGINA,
    link: PAGINA,
    images: [pdf],
    imageKeys: [`drogariatotal:${nome}`],
    collectedAt: new Date().toISOString(),
  }];
  fs.writeFileSync(OUT, JSON.stringify(manifesto, null, 2));
  console.log(`drogariatotal: jornal ${pdf}`);
}
