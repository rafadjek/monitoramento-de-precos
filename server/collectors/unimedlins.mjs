// Farmácia Unimed Lins (R. Floriano Peixoto, 1040): loja online própria (plataforma VSM), com retirada ou entrega.
// A API do site (/api/produto/sku/filtro) exige um código gerado pela própria página a cada chamada (cabeçalho x-app),
// e o servidor não responde a pedido alterado; então o coletor abre o site no Chrome, como um visitante, entra em cada
// departamento (/products/<Departamento>) e clica em "Próximo" página por página, lendo os produtos que a página
// recebe (36 por página, o máximo do seletor "Exibir"). Sem login, uma página por vez. Achado na varredura de Lins (08/12/2026); coletor desde 09/12/2026.
// O servidor às vezes responde 502: cada departamento tem novas tentativas.
// Uso: node collectors/unimedlins.mjs (a partir de server/); UNIMED_PAGINAS=N para amostra (N páginas por
// departamento, grava no temporário).
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const BASE = 'https://www.farmaciaunimedlins.com.br';
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const AMOSTRA = Number(process.env.UNIMED_PAGINAS) || 0;
const FORA = /vacina/i; // serviço, não produto
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const SUPLEMENTO = /vitamin|suplement|polivit|multivit|complexo b|melaton|col[aá]geno|[oô]mega ?3|pr[oó]polis|whey|creatina|lavitan|centrum|cabelos e unhas/i;
const HIGIENE = /perfum|higiene|beleza|cabelo|bucal|banho|fralda|beb[eê]|infantil|m[aã]os e p[eé]s|protetor solar|dermocosm|tintura|desodorante/i;
/** Linha no formato dos coletores a partir do produto da API (função pura, testada). */
export function linha(p, { departamento, collectedAt }) {
  const price = Number(p.newPrice);
  if (!(price > 0)) return null;
  if (!(Number(p.availibilityCount) > 0) && !p.venderSemEstoque) return null; // esgotado
  const old = Number(p.oldPrice);
  const name = String(p.nomeCompleto || p.name || '').replace(/\s+/g, ' ').trim();
  if (!name) return null;
  // receita: tarja 1 vem com o aviso "este produto possui venda controlada" na página (Glifage, Dexametasona)
  const aviso = (p.produtoRestricao?.mensagem ?? []).map((m) => `${m.titulo ?? ''} ${m.mensagem ?? ''}`).join(' ');
  // Receita: tarja 1 (com o aviso "venda controlada") só em item classificado como medicamento (M; o prendedor
  // "Piranha Grande" vinha com tarja 1). O resto do campo não é confiável (09/12/2026: Pantoprazol e Bisoprolol com
  // tarja 0, Ondansetrona e Domperidona com tarja vazia, Engov com 0), então todo outro medicamento vira 'talvez':
  // fica fora das ofertas como o de receita e o site diz "confira se precisa de receita". Vitamina e suplemento não.
  const certo = p.tipoClassificacao !== 'O' && (Number(p.tarja) === 1 || /venda controlada|sob prescri/i.test(aviso));
  // vitamina D de dose alta (7.000 UI ou mais) costuma pedir receita: não sai como suplemento
  const ui = Number(name.replace(/\./g, '').match(/(\d+)\s*UI\b/i)?.[1]);
  const vitDAlta = /vitamina d|\bd3\b/i.test(name) && ui >= 7000;
  const medicamento = (p.tipoClassificacao === 'M' || /^medicamentos/i.test(departamento)) && (!SUPLEMENTO.test(name) || vitDAlta);
  const rx = certo ? true : medicamento ? 'talvez' : null;
  const sizeM = [...name.matchAll(/(\d+(?:[.,]\d+)?)\s?(kg|g|mg|ml|l|un)\b/gi)].pop();
  // data sem fuso é horário de Brasília (no GitHub o relógio é UTC)
  const vig = p.precoPromoVigenciaFim ? String(p.precoPromoVigenciaFim) : null;
  const fim = vig ? new Date(/T\d{2}:\d{2}(:\d{2})?(\.\d+)?$/.test(vig) ? `${vig}-03:00` : /^\d{4}-\d{2}-\d{2}$/.test(vig) ? `${vig}T23:59:59-03:00` : vig) : null;
  const sub = Array.isArray(p.subcategorias) && p.subcategorias[0]?.name ? ` > ${p.subcategorias[0].name}` : '';
  const categoryRaw = `${departamento}${sub}`;
  return {
    market: 'Farmácia Unimed Lins',
    segment: 'farmacia',
    externalId: String(p.id),
    name,
    brand: p.fabricante ? String(p.fabricante).trim() : null,
    ean: p.barras ? String(p.barras).trim() || null : null,
    size: sizeM ? `${sizeM[1].replace(',', '.')}${sizeM[2].toLowerCase()}` : null,
    price,
    listPrice: old > price ? old : null,
    category: HIGIENE.test(categoryRaw) ? 'higiene' : 'outros',
    categoryRaw,
    ...(rx ? { rx } : {}),
    ...(p.tipoMedicamento === 'G' ? { generic: true } : {}), // R referência, G genérico, S similar
    stores: ['Lins'],
    imageUrl: p.images?.[0]?.medium || p.images?.[0]?.big || null,
    productUrl: `${BASE}/products/p/${p.id}/${encodeURIComponent(name.replace(/\s+/g, '_'))}`,
    validFrom: null,
    validUntil: fim && !Number.isNaN(+fim) && fim > new Date() ? fim.toISOString() : null,
    validityNote: fim ? 'promoção com prazo no site' : 'o site não informa até quando o preço vale',
    storeScope: 'Farmácia Unimed Lins: preço da loja online (retirada na loja da R. Floriano Peixoto, 1040, ou entrega)',
    collectedAt,
  };
}

async function main() {
  const { chromium } = await import('playwright-core');
  const started = Date.now();
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const page = await browser.newPage();
  page.setDefaultTimeout(60000);
  // cada resposta do filtro vai para a fila; quem pediu a página espera a próxima
  let fila = [];
  page.on('response', async (r) => {
    if (!/\/api\/produto\/sku\/filtro$/.test(r.url()) || r.request().method() !== 'POST') return;
    try { if (r.ok()) fila.push(await r.json()); else falhas.push(r.status()); } catch { falhas.push('corte'); }
  });
  const falhas = [];
  // página atual pelo indicador "5 / 55" da paginação
  const atual = async () => Number((await page.locator('.ngx-pagination li.small-screen').first().textContent().catch(() => ''))?.match(/(\d+)\s*\//)?.[1]) || null;
  const clicar = async (sel) => { const b = page.locator(sel).first(); if (!(await b.count())) return false; fila = []; await b.click(); return true; };
  const proxima = async (ms = 45000) => {
    for (let t = 0; t < ms / 250; t++) { if (fila.length) return fila.shift(); await sleep(250); }
    return null;
  };

  const produtos = new Map(); // id -> { p, departamento }
  const resumo = [];
  try {
    let deps = [], semPagina = '';
    for (let t = 0; t < 5 && !deps.length; t++) {
      semPagina = '';
      await page.goto(`${BASE}/`, { waitUntil: 'networkidle', timeout: 90000 }).catch((e) => { semPagina = e.message.split('\n')[0]; });
      deps = await page.$$eval('a[href^="/products/"]', (as) => [...new Set(as.map((a) => a.getAttribute('href')))].filter((h) => /^\/products\/[^/]+$/.test(h) && !/^\/products\/(p|b|default|unavailable)$/.test(h))).catch(() => []);
      if (!deps.length) await sleep(5000 * (t + 1));
    }
    deps = deps.filter((h) => !FORA.test(decodeURIComponent(h)) && (!process.env.UNIMED_DEP || decodeURIComponent(h).includes(process.env.UNIMED_DEP)));
    if (!deps.length) throw new Error(`nenhum departamento no menu (${semPagina || 'o site mudou?'})`);
    for (const href of deps) {
      const departamento = decodeURIComponent(href.split('/').pop()).replace(/_/g, ' ');
      let total = null, paginas = 0, lidos = 0;
      for (let t = 0; t < 4 && total === null; t++) {
        fila = [];
        await page.goto(`${BASE}${href}`, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {});
        let j = await proxima();
        // "Exibir 36 registros por página" (o máximo do site): um terço das páginas
        if (j?.content && (j.totalPages ?? 1) > 1) {
          const menu = page.getByText(/Exibir \d+ registros/).first();
          if (await menu.count()) {
            await menu.click().catch(() => {});
            const op = page.locator('[role=menuitem]', { hasText: /^\s*36\s*$/ }).first();
            if (await op.count()) { fila = []; await op.click().catch(() => {}); const j36 = await proxima(); if (j36?.content) j = j36; }
          }
        }
        if (j?.content) { total = j.totalPages ?? 1; paginas = 1; for (const p of j.content) { produtos.set(p.id, { p, departamento }); lidos++; } }
        else await sleep(5000 * (t + 1));
      }
      if (total === null) throw new Error(`${departamento}: a página não carregou os produtos`);
      const ate = AMOSTRA ? Math.min(AMOSTRA, total) : total;
      while (paginas < ate) {
        if (!(await clicar('li.pagination-next a'))) break;
        let j = await proxima();
        // sem resposta (502 do servidor): se a página já avançou, volta e avança de novo para pedir outra vez
        for (let t = 0; t < 4 && !j?.content; t++) {
          await sleep(8000 * (t + 1));
          if ((await atual()) === paginas + 1) { await clicar('li.pagination-previous a'); await proxima(20000); await clicar('li.pagination-next a'); }
          else await clicar('li.pagination-next a');
          j = await proxima();
        }
        if (!j?.content) throw new Error(`${departamento}: página ${paginas + 1} de ${total} não veio (respostas com erro: ${falhas.slice(-5).join(', ') || 'nenhuma'})`);
        for (const p of j.content) { if (!produtos.has(p.id)) produtos.set(p.id, { p, departamento }); lidos++; }
        paginas++;
        await sleep(700);
      }
      resumo.push(`${departamento} ${paginas}/${total} páginas, ${lidos} itens`);
      console.log(`${departamento}: ${paginas} de ${total} páginas, ${lidos} itens (${produtos.size} no total)`);
    }
  } catch (e) {
    await browser.close();
    console.error('unimedlins: coleta interrompida:', e.message, '; mantendo arquivo anterior');
    process.exit(1);
  }
  await browser.close();
  const collectedAt = new Date().toISOString();
  const rows = [...produtos.values()].map(({ p, departamento }) => linha(p, { departamento, collectedAt })).filter(Boolean);
  if (rows.length < (AMOSTRA ? 1 : 500)) { console.error(`unimedlins: só ${rows.length} itens; mantendo arquivo anterior`); process.exit(1); }
  const dir = AMOSTRA ? `${os.tmpdir()}/` : fileURLToPath(new URL('../data/extraido/', import.meta.url));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(`${dir}unimedlins.json`, JSON.stringify(rows));
  console.log(`unimedlins: ${rows.length} itens à venda (de ${produtos.size}) | rx ${rows.filter((r) => r.rx === true).length} | talvez ${rows.filter((r) => r.rx === 'talvez').length} | genéricos ${rows.filter((r) => r.generic).length} | ${Math.round((Date.now() - started) / 6000) / 10} min`);
  if (AMOSTRA) console.log(`amostra gravada em ${dir}unimedlins.json`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
