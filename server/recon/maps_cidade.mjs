// Varredura do Google Maps como visitante (sem login): acha as lojas de uma cidade e o link que cada uma pôs na ficha
// (site, Instagram, Facebook, cardápio). Uso, dentro de server/:
//   node recon/maps_cidade.mjs "Lins" SP <lat> <lon> <saida.jsonl> [abas=3]
// Cada termo começa num quadro que cobre a cidade e é dividido em 4 enquanto bate no teto (~100 fichas) ou ainda traz
// loja nova (nos quadros pequenos, pelo menos 2), então pouco fica escondido atrás do limite do Maps. Retoma de onde parou (as buscas feitas ficam em <saida>.feitas).
// Se o Google pedir verificação humana, para e avisa: não contornar.
import fs from 'node:fs';
import { chromium } from 'playwright-core';

const TERMOS = ['supermercado', 'mercado', 'minimercado', 'mercearia', 'atacadista de alimentos', 'hortifruti', 'sacolão',
  'quitanda', 'açougue', 'casa de carnes', 'peixaria', 'ovos e aves', 'empório', 'casa do norte', 'cerealista',
  'produtos naturais', 'frios e laticínios', 'adega', 'distribuidora de bebidas', 'depósito de bebidas',
  'loja de conveniência', 'farmácia', 'drogaria', 'pet shop', 'casa de ração', 'agropecuária'];
const TETO = 100;
const ZOOM_MAX = 16;

// A ficha é uma lista longa: 11 nome, 13 categorias, 7 site, 18 endereço, 178 telefone, 10 código, 9 posição
export function fichas(texto) {
  let t = texto.split('/*""*/')[0];
  if (t.startsWith(")]}'")) t = t.slice(t.indexOf('\n') + 1);
  let raiz;
  try { raiz = JSON.parse(t); } catch { return []; }
  if (raiz?.d) return fichas(raiz.d);
  const out = [];
  const anda = (o) => {
    if (!Array.isArray(o)) return;
    if (o.length > 78 && typeof o[11] === 'string' && typeof o[10] === 'string') {
      out.push({ nome: o[11], tipos: o[13] || [], site: o[7]?.[0] || '', endereco: String(o[18] || '').replace(`${o[11]} - `, ''), tel: o[178]?.[0]?.[0] || '',
        id: o[10], lat: o[9]?.[2], lon: o[9]?.[3], aval: o[4]?.[8] || 0, fechada: /Permanentemente fechad|"CLOSED"/.test(JSON.stringify(o)) });
      return;
    }
    for (const x of o) anda(x);
  };
  anda(raiz);
  return out;
}

async function buscar(ctx, termo, lat, lon, z) {
  const p = await ctx.newPage();
  const achados = new Map();
  const pend = [];
  p.on('response', (r) => { if (/tbm=map/.test(r.url())) pend.push(r.text().then((t) => { for (const f of fichas(t)) achados.set(f.id, f); }).catch(() => {})); });
  try {
    await p.goto(`https://www.google.com/maps/search/${encodeURIComponent(termo)}/@${lat},${lon},${z}z?hl=pt-BR`, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await p.waitForTimeout(3500);
    if (/\/sorry\//.test(p.url())) throw new Error('VERIFICACAO HUMANA');
    let parado = 0, antes = -1;
    for (let i = 0; i < 40 && parado < 4; i++) {
      const fim = await p.evaluate(() => { const f = document.querySelector('div[role=feed]'); if (!f) return 'sem'; f.scrollTop = f.scrollHeight; return /chegou ao final/.test(f.innerText) ? 'fim' : ''; });
      await p.waitForTimeout(1100);
      if (fim) break;
      parado = achados.size === antes ? parado + 1 : 0;
      antes = achados.size;
    }
    await Promise.all(pend);
  } finally { await p.close().catch(() => {}); }
  return [...achados.values()];
}

async function main() {
  const [cidade, uf, lat0, lon0, saida, abas = '3'] = process.argv.slice(2);
  const daCidade = (f) => f.endereco.includes(`${cidade} - ${uf}`);
  const vistos = new Map();
  const linhas = (a) => (fs.existsSync(a) ? fs.readFileSync(a, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
  for (const f of linhas(saida)) vistos.set(f.id, f);
  const feitas = new Map(linhas(saida + '.feitas').map((x) => [x.k, x]));
  const fila = TERMOS.map((t) => [t, Number(lat0), Number(lon0), 13]);
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--disable-gpu', '--disable-software-rasterizer', '--disable-webgl', '--disable-webgl2', '--disable-3d-apis'] }); // sem 3D: a lista vem igual e não pesa no PC
  const ctx = await b.newContext({ locale: 'pt-BR', viewport: { width: 1200, height: 900 } });
  await ctx.route('**/*', (r) => (['image', 'media', 'font'].includes(r.request().resourceType()) ? r.abort() : r.continue()));
  let parar = false, ocupados = 0;
  const falhas = new Map();
  // divide enquanto o quadro bate no teto ou ainda traz loja nova (no zoom aberto o Maps omite loja pequena)
  const dividir = ([t, la, lo, z], total, dentro, novas) => {
    if (!dentro || z >= ZOOM_MAX || !(z < 14 || novas > (z > 14 ? 1 : 0) || (z < 15 && total >= TETO))) return;
    const passo = (156543 * Math.cos((la * Math.PI) / 180)) / 2 ** z / 111320; // graus por pixel
    const dy = (passo * 900) / 4, dx = (passo * 1200) / 4 / Math.cos((la * Math.PI) / 180);
    for (const a of [-1, 1]) for (const c of [-1, 1]) fila.push([t, +(la + a * dy).toFixed(5), +(lo + c * dx).toFixed(5), z + 1]);
  };
  const operario = async () => {
    while (!parar) {
      const q = fila.shift();
      if (!q) { if (ocupados === 0) return; await new Promise((r) => setTimeout(r, 1000)); continue; }
      const k = q.join('|');
      if (feitas.has(k)) { const d = feitas.get(k); dividir(q, d.total, d.dentro, d.novas); continue; }
      ocupados++;
      try {
        let r = await buscar(ctx, ...q);
        if (!r.length) r = await buscar(ctx, ...q); // página que não abriu: mais uma vez
        const dentro = r.filter(daCidade);
        let novas = 0;
        for (const f of dentro) if (!vistos.has(f.id)) { vistos.set(f.id, f); fs.appendFileSync(saida, JSON.stringify({ ...f, termo: q[0] }) + '\n'); novas++; }
        fs.appendFileSync(saida + '.feitas', JSON.stringify({ k, total: r.length, dentro: dentro.length, novas }) + '\n');
        console.log(`${k}: ${r.length} fichas, ${dentro.length} da cidade, ${novas} novas (total ${vistos.size}, fila ${fila.length})`);
        dividir(q, r.length, dentro.length, novas);
      } catch (e) {
        console.log(`FALHOU ${k}: ${String(e.message).slice(0, 120)}`);
        if (/VERIFICACAO/.test(e.message)) parar = true;
        const n = (falhas.get(k) || 0) + 1; falhas.set(k, n);
        if (n < 3) fila.push(q); else console.log(`DESISTIU ${k}`);
      }
      ocupados--;
    }
  };
  await Promise.all(Array.from({ length: Number(abas) }, operario));
  await b.close();
  console.log(parar ? 'PAROU: o Google pediu verificação humana' : `FIM: ${vistos.size} lojas em ${cidade}`);
}
if (process.argv[1]?.endsWith('maps_cidade.mjs')) await main();
