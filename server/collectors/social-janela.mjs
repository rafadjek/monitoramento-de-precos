// Posts pelas janelas de incorporação da própria Meta (as que qualquer site usa para mostrar um perfil): sem login, sem
// chave e sem cota. Achado na pesquisa de 12/12/2026; funciona nos servidores do GitHub, onde a página do perfil é recusada.
//   Instagram: instagram.com/<perfil>/embed/ -> os 6 últimos posts, com data, legenda e todas as imagens do carrossel (1080 px).
//     Só vem preenchida para navegador de verdade: abre no Chrome, um perfil por vez, baixando só o documento (1 pedido).
//   Facebook: plugins/page.php (Page Plugin) -> os 5 últimos posts, com data, legenda e foto (~640 px). Álbum vem em
//     miniatura ilegível (315 px) e fica fora: preço lido errado é pior que post a menos.
// Sem disfarce: nada de conta, proxy ou identificação falsa. Pediu login ou veio vazia 5 vezes seguidas = recusou, para.
// Página do Facebook que aparece sem as publicações (a loja ou a Meta fechou para visitante: 17 de 52 em 12/12/2026) não é recusa.
const IG = (u) => `https://www.instagram.com/${u}/embed/`;
/** Endereço que o Page Plugin aceita: facebook.com/people/<nome>/<id> volta em branco, profile.php?id=<id> abre. */
export const enderecoFb = (u) => u.replace(/\/people\/[^/]+\/(\d+)\/?$/, '/profile.php?id=$1');
const FB = (u) => `https://www.facebook.com/plugins/page.php?href=${encodeURIComponent(enderecoFb(u))}&tabs=timeline&width=500&height=1500&locale=pt_BR`;
const MIN_LADO = 480; // menor lado da foto do Facebook
const iso = (s) => new Date(s * 1000).toISOString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Janela do Instagram -> lista de posts, ou null se a página não traz o perfil (recusa, login, perfil inexistente). Pura, testada. */
export function lerInstagram(html) {
  const s = String(html ?? '').match(/"contextJSON":("(?:[^"\\]|\\.)*")/)?.[1];
  if (!s) return null;
  let c;
  try { c = JSON.parse(JSON.parse(s)).context; } catch { return null; }
  if (!Array.isArray(c?.graphql_media)) return null;
  return c.graphql_media.map((x) => x?.shortcode_media).filter((m) => m?.shortcode && m.taken_at_timestamp && m.__typename !== 'GraphVideo' && !m.is_video).map((m) => {
    const filhos = (m.edge_sidecar_to_children?.edges ?? []).map((e) => e.node).filter((n) => n && !n.is_video);
    return { code: m.shortcode, when: iso(m.taken_at_timestamp), link: `https://www.instagram.com/p/${m.shortcode}/`, images: (filhos.length ? filhos : [m]).map((n) => n.display_url).filter(Boolean) };
  });
}

/** Page Plugin do Facebook -> lista de posts, ou null se a página não é mostrada a visitante. Pura, testada. */
export function lerFacebook(html, pagina) {
  const s = String(html ?? ''); const i = s.indexOf('"timelinePosts":');
  if (i < 0) return null;
  const ini = s.indexOf('[', i);
  let n = 0, aspas = false, fim = -1;
  for (let k = ini; k < s.length; k++) { // fim da lista: conta colchetes fora de texto
    const ch = s[k];
    if (aspas) { if (ch === '\\') k++; else if (ch === '"') aspas = false; } else if (ch === '"') aspas = true; else if (ch === '[') n++; else if (ch === ']' && --n === 0) { fim = k + 1; break; }
  }
  let posts;
  try { posts = JSON.parse(s.slice(ini, fim)); } catch { return null; }
  return posts.filter((p) => p?.attachmentType === 'photo' && p.photoURL && p.createdTime && Math.min(p.photoWidth, p.photoHeight) >= MIN_LADO).map((p) => {
    const [, pasta, foto] = p.photoURL.match(/\/v\/(t\d+)[^/]*\/\d+_(\d+)_/) ?? []; // t39 = foto do Facebook: o número é o endereço dela
    return { code: foto ?? String(p.createdTime), when: iso(p.createdTime), link: pasta === 't39' ? `https://www.facebook.com/photo/?fbid=${foto}` : pagina, images: [p.photoURL] };
  });
}

/** Page Plugin que mostra a loja (nome e seguidores) sem as publicações. Pura, testada. */
export const paginaFechada = (html) => { const s = String(html ?? ''); return !s.includes('"timelinePosts":') && /\d\s+(seguidor|curtida|pessoa)/i.test(s.replace(/<[^>]+>/g, ' ')); };

/** Lê os perfis um a um. alvos = { mercado: { ig, fb } }; jaFechados = quem já não abria antes (não conta como recusa).
 *  Devolve { posts, lidos, vazios, recusou }; lança erro (com .vazios) se a Meta recusou todos. abrirTeste: só para teste. */
export async function coletarJanela(net, alvos, chrome, { jaFechados = new Set(), abrirTeste, pausa = 2500 } = {}) {
  const posts = [], lidos = [], vazios = [];
  let browser, seguidas = 0, recusas = 0, fechada = false;
  try {
    let abrir = abrirTeste;
    if (abrir) ; else if (net === 'ig') {
      const { chromium } = await import('playwright-core');
      browser = await chromium.launch({ executablePath: chrome, headless: true, args: ['--disable-gpu'] });
      const page = await (await browser.newContext({ locale: 'pt-BR' })).newPage();
      await page.route('**/*', (r) => (r.request().resourceType() === 'document' ? r.continue() : r.abort()));
      abrir = async (m) => lerInstagram(await (await page.goto(IG(m.ig), { waitUntil: 'commit', timeout: 30000 })).text());
    } else {
      abrir = async (m) => { const h = await (await fetch(FB(m.fb), { signal: AbortSignal.timeout(30000) })).text(); fechada ||= paginaFechada(h); return lerFacebook(h, m.fb); };
    }
    for (const [market, m] of Object.entries(alvos)) {
      fechada = jaFechados.has(market);
      const r = await abrir(m).catch(() => null);
      if (r) { seguidas = 0; lidos.push(market); for (const p of r) posts.push({ ...p, market, net, owner: net === 'ig' ? `@${m.ig}` : market }); }
      else { vazios.push(market); if (!fechada) { recusas++; if (++seguidas >= 5) break; } }
      await sleep(pausa);
    }
  } finally { await browser?.close().catch(() => {}); }
  if (!lidos.length && recusas) throw Object.assign(new Error(`a janela não mostrou nenhum dos ${vazios.length} perfis pedidos`), { vazios });
  return { posts, lidos, vazios, recusou: seguidas >= 5 };
}
