// Confere perfis de Instagram e Facebook como visitante, sem login: existe? de que cidade? último post quando?
// Uso (no PC; o Instagram recusa a nuvem): node server/recon/perfis.mjs <lista.txt> <saida.jsonl>
// lista: um endereço por linha (https://www.instagram.com/x/ ou https://www.facebook.com/y). Uma aba por rede, com pausa.
// Retoma de onde parou. Oito falhas seguidas numa rede = bloqueio: para aquela rede e avisa, sem insistir.
import fs from 'node:fs';
import { chromium } from 'playwright-core';

const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MESEN = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const iso = (a, m, d) => `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
/** Datas dos posts citadas no texto da página ou no texto alternativo das fotos, da mais nova para a mais antiga. */
export function datas(txt) {
  const out = new Set();
  const t = String(txt).toLowerCase();
  for (const m of t.matchAll(/(\d{1,2}) de ([a-zç]+) de (\d{4})/g)) if (MES.includes(m[2])) out.add(iso(m[3], MES.indexOf(m[2]) + 1, m[1]));
  for (const m of t.matchAll(/\bon ([a-z]+) (\d{1,2}), (\d{4})/g)) if (MESEN.includes(m[1])) out.add(iso(m[3], MESEN.indexOf(m[1]) + 1, m[2]));
  return [...out].sort().reverse();
}

async function ler(ctx, url, ig) {
  const p = await ctx.newPage();
  try {
    await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 40000 });
    await (ig ? p.waitForSelector('a[href*="/p/"] img, a[href*="/reel/"] img', { timeout: 9000 }) : p.waitForSelector('[role=main]', { timeout: 9000 })).catch(() => {});
    await p.waitForTimeout(ig ? 800 : 2500);
    const r = await p.evaluate(() => ({ t: document.body.innerText.replace(/\s+/g, ' '), posts: [...document.querySelectorAll('a[href*="/p/"],a[href*="/reel/"]')].map((a) => ({ h: a.getAttribute('href'), alt: a.querySelector('img')?.alt || '' })) }));
    if (/\/(accounts\/)?login/.test(p.url())) return { falha: 'pediu login' };
    const t = r.t;
    if (ig) {
      if (/não está disponível|isn't available/i.test(t)) return { existe: false };
      const fim = t.search(/Mostrar mais posts|Meta Sobre/);
      const bio = t.replace(/^Entrar Cadastre-se /, '').slice(0, fim > 0 ? Math.min(fim, 500) : 400);
      const d = datas(r.posts.map((x) => x.alt).join(' '));
      if (!/seguidor/i.test(bio) && !r.posts.length) return { falha: 'página vazia' };
      return { existe: true, bio, ultimo: d[0] || null, datas: d.slice(0, 8), posts: r.posts.length, comTexto: r.posts.filter((x) => /texto|text/i.test(x.alt)).length };
    }
    if (/não está disponível no momento|isn't available/i.test(t)) return { existe: false };
    if (!/seguidor|curtida|Página ·|Apresentação/i.test(t)) return { falha: 'página vazia' };
    const ini = t.indexOf('Apresentação');
    const bio = t.slice(0, 120) + ' … ' + (ini > 0 ? t.slice(ini + 12, ini + 500).split(/Fotos Ver todas|Privacidade ·/)[0] : '');
    const corpo = t.slice(Math.max(0, t.indexOf('Privacidade ·')));
    const d = datas(corpo);
    return { existe: true, bio: bio.replace('Entrar Esqueceu a conta? ', ''), ultimo: d[0] || null, datas: d.slice(0, 5), trecho: corpo.slice(60, 400) };
  } catch (e) { return { falha: String(e.message).slice(0, 80) }; } finally { await p.close().catch(() => {}); }
}

if (process.argv[1]?.endsWith('perfis.mjs')) {
  const [lista, saida] = process.argv.slice(2);
  const feitos = new Set(fs.existsSync(saida) ? fs.readFileSync(saida, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((x) => !x.falha).map((x) => x.url) : []);
  const urls = [...new Set(fs.readFileSync(lista, 'utf8').split(/\r?\n/).map((s) => s.trim()).filter(Boolean))].filter((u) => !feitos.has(u));
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--disable-gpu'] });
  const rede = async (ig) => {
    const ctx = await b.newContext({ locale: 'pt-BR', viewport: { width: 1200, height: 1400 } });
    let ruins = 0, ok = 0;
    const fila = urls.filter((u) => u.includes('instagram.com') === ig);
    for (const [i, u] of fila.entries()) {
      const r = await ler(ctx, u, ig);
      ruins = r.falha ? ruins + 1 : 0;
      if (!r.falha) ok++;
      fs.appendFileSync(saida, JSON.stringify({ url: u, ...r }) + '\n');
      if (ruins >= 8) { console.log(`${ig ? 'instagram' : 'facebook'}: PAROU por bloqueio, faltaram ${fila.length - i - 1}`); return; }
      await new Promise((x) => setTimeout(x, 2000));
    }
    console.log(`${ig ? 'instagram' : 'facebook'}: ${ok} de ${fila.length} lidos`);
  };
  await Promise.all([rede(true), rede(false)]);
  await b.close();
}
