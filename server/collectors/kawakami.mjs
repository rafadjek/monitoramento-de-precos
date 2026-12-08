// Coletor do Supermercados Kawakami (kawakami.com.br), loja de Lins (Rua João Moreira da Silva, 377).
// Mesma plataforma do Spani (VipCommerce): API pública com o login anônimo de visitante que o próprio site faz.
// A loja é escolhida pelo centro de distribuição de retirada da cidade (lista pública /centros_distribuicoes/retiradas).
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const MARKET = 'Kawakami';
const ORG = 100;
const DOMAIN = 'kawakami.com.br';
const API = 'https://services.vipcommerce.com.br/api-admin/v1';
const SITE = 'https://www.kawakami.com.br';
const IMG = 'https://produto-assets-vipcommerce-com-br.br-se1.magaluobjects.com/500x500/';
const FILIAL = 1;
const CIDADE = process.env.KAWAKAMI_CIDADE || 'Lins';
const MAX_REQ = 600;
const PAGE = 100;
const OUT = fileURLToPath(new URL('../data/extraido/', import.meta.url));

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
const base = { 'User-Agent': UA, Accept: 'application/json', 'Content-Type': 'application/json', Origin: SITE, Referer: SITE + '/', domainkey: DOMAIN, organizationid: String(ORG), 'accept-language': 'pt-BR' };
// Chave pública de visitante da VipCommerce (a mesma em todas as lojas da plataforma; vai no JavaScript do site).
const LOGIN = { domain: DOMAIN, username: 'loja', key: 'df072f85df9bf7dd71b6811c34bdbaa4f219d98775b56cff9dfa5f8ca1bf8469' };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
let reqs = 0;
let headers = null;
class Blocked extends Error {}

async function login() {
  const r = await fetch(`${API}/org/${ORG}/auth/loja/login`, { method: 'POST', headers: base, body: JSON.stringify(LOGIN), signal: AbortSignal.timeout(45000) });
  reqs++;
  if (r.status === 403 || r.status === 429) throw new Blocked(`login ${r.status}`);
  const token = (await r.json()).data;
  await sleep(1000);
  const s = await fetch(`${API}/org/${ORG}/loja/sessao_cliente`, { headers: { ...base, Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(45000) });
  reqs++;
  headers = { ...base, Authorization: 'Bearer ' + token, 'sessao-id': (await s.json()).data.sessao_id };
}

async function get(path, tries = 3) {
  if (reqs++ >= MAX_REQ) throw new Error('teto de requisições atingido');
  await sleep(1000);
  let r;
  try { r = await fetch(API + path, { headers, signal: AbortSignal.timeout(45000) }); } catch (e) {
    if (tries > 1) { await sleep(5000); return get(path, tries - 1); }
    throw e;
  }
  if (r.status === 403 || r.status === 429) throw new Blocked(`${r.status} em ${path}`);
  if (r.status === 401 && tries > 1) { await login(); return get(path, tries - 1); }
  if (r.status >= 500 && tries > 1) { await sleep(5000); return get(path, tries - 1); }
  if (!r.ok) throw new Error(`${r.status} em ${path}`);
  return r.json();
}

function sizeFrom(name) {
  const m = [...name.matchAll(/(\d+(?:[.,]\d+)?)\s?(kg|g|mg|ml|l|lt|un|und|unid|m|cm|mm)\b/gi)];
  if (!m.length) return null;
  const last = m[m.length - 1];
  return `${last[1].replace(',', '.')}${last[2].toLowerCase()}`;
}

// Departamentos do Kawakami -> grupo do site (a categoria fina sai de categoryRaw em category.mjs)
const CAT = {
  alimenticios: ['bebidas', 'biscoito e chocolate', 'carnes', 'cereais e farinaceos', 'congelados', 'frios e laticinios', 'matinais e sobremesas', 'hortifruti', 'padaria', 'mercearia'],
  higiene: ['perfumaria e higiene'],
  limpeza: ['limpeza'],
  pet: ['animais'],
};
export const categoryOf = (dep) => Object.entries(CAT).find(([, v]) => v.includes(norm(dep)))?.[0] ?? 'outros';
const brl = (n) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

// Um produto da API -> oferta do site (null = sem preço). Exportada para o teste.
export function toOffer(p, { dep, sec, storeScope, collectedAt }) {
  const name = (p.descricao || '').trim();
  const regular = parseFloat(p.preco);
  if (!name || !(regular > 0)) return null;
  let price = regular;
  let listPrice = null;
  let condition = null;
  let note = 'O Kawakami não publica data de término das ofertas; o preço é o vigente no momento da coleta.';
  const o = p.em_oferta ? p.oferta : null;
  if (o) {
    const po = parseFloat(o.preco_oferta);
    const pa = parseFloat(o.preco_antigo);
    const minQ = Number(o.quantidade_minima) || 1;
    if (po > 0 && minQ <= 1) {
      price = po;
      if (pa > po) listPrice = pa;
      note = `Oferta (${o.nome}). ${note}`;
    } else if (po > 0) {
      note = `${o.nome}: ${brl(po)} cada na compra de ${minQ} ou mais unidades (preço de 1 unidade: ${brl(regular)}). ${note}`;
      condition = `${brl(po)} cada levando ${minQ} ou mais`;
    }
  }
  return {
    market: MARKET,
    externalId: String(p.produto_id),
    name,
    brand: null,
    ean: p.codigo_barras ? String(p.codigo_barras).trim() : null,
    size: sizeFrom(name),
    price: Math.round(price * 100) / 100,
    listPrice: listPrice ? Math.round(listPrice * 100) / 100 : null,
    unitPrice: null,
    category: categoryOf(dep),
    categoryRaw: sec ? `${dep} > ${sec}` : dep,
    imageUrl: p.imagem ? IMG + p.imagem : null,
    productUrl: `${SITE}/produto/${p.produto_id}/${p.link}`,
    validFrom: null,
    validUntil: null,
    validityNote: note,
    condition,
    storeScope,
    collectedAt,
  };
}

async function main() {
  const startedAt = new Date().toISOString();
  await login();
  const stores = (await get(`/org/${ORG}/filial/${FILIAL}/loja/centros_distribuicoes/retiradas`)).data;
  const store = stores.find((s) => s.ativo && norm(s.endereco?.cidade) === norm(CIDADE));
  if (!store) throw new Error(`loja de ${CIDADE} não encontrada na lista pública de lojas`);
  const cd = store.id;
  const e = store.endereco;
  const storeScope = `Kawakami ${store.nome_site || CIDADE} - ${e.logradouro}, ${e.numero}, ${e.bairro ?? ''}, ${e.cidade}/SP, CEP ${e.cep} (preço do site com retirada na loja; centro de distribuição ${cd})`;

  const root = `/org/${ORG}/filial/${FILIAL}/centro_distribuicao/${cd}/loja/classificacoes_mercadologicas/departamentos`;
  const tree = (await get(`${root}/arvore`)).data;
  const secName = new Map();
  for (const d of tree) for (const s of d.children || []) secName.set(s.classificacao_mercadologica_id, s.descricao);
  const wanted = tree.filter((d) => categoryOf(d.descricao) !== 'outros');
  const skipped = tree.filter((d) => categoryOf(d.descricao) === 'outros').map((d) => d.descricao);

  const out = new Map();
  const perDept = {};
  let unavailable = 0;
  let discarded = 0;
  const collectedAt = new Date().toISOString();
  for (const dep of wanted) {
    const depId = dep.classificacao_mercadologica_id;
    let page = 1;
    let totalPages = 1;
    perDept[dep.descricao] = 0;
    do {
      const r = await get(`${root}/${depId}/produtos?page=${page}&limit=${PAGE}`);
      totalPages = r.paginator?.total_pages ?? 1;
      for (const p of r.data) {
        if (p.disponivel === false) { unavailable++; continue; }
        const rec = toOffer(p, { dep: dep.descricao, sec: secName.get(p.secao_id ?? p.classificacao_mercadologica_id), storeScope, collectedAt });
        if (!rec) { discarded++; continue; }
        if (!out.has(rec.externalId)) { out.set(rec.externalId, rec); perDept[dep.descricao]++; }
      }
      page++;
    } while (page <= totalPages);
    console.log(`${dep.descricao}: ${perDept[dep.descricao]} produtos`);
  }

  const list = [...out.values()];
  if (!list.length) throw new Error('nenhum produto coletado');
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(OUT + 'kawakami.json', JSON.stringify(list, null, 2));
  const meta = { startedAt, finishedAt: new Date().toISOString(), total: list.length, perDept, skippedDepartments: skipped, unavailable, discarded, requests: reqs, storeScope, storeId: cd };
  fs.writeFileSync(OUT + 'kawakami.meta.json', JSON.stringify(meta, null, 2));
  console.log('TOTAL', list.length, JSON.stringify({ unavailable, discarded, requests: reqs }));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fileURLToPath(new URL(`file:///${process.argv[1].replace(/\\/g, '/')}`))) {
  main().catch((e) => {
    if (e instanceof Blocked) {
      fs.mkdirSync(OUT, { recursive: true });
      fs.writeFileSync(OUT + 'kawakami.bloqueio.txt', `${new Date().toISOString()} ${e.message}\n`);
      console.error('BLOQUEADO:', e.message);
    } else console.error('ERRO:', e.message);
    process.exit(1);
  });
}
