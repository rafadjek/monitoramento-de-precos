// temporário: por que a janela do Facebook volta vazia
import fs from 'node:fs';
const t = fs.readFileSync('collectors/social.mjs', 'utf8');
const pag = [...t.matchAll(/^\s+(?:'([^']+)'|(\w+)): \{ ig: (?:null|'[^']+'), fb: '([^']+)'/gm)].map((m) => [m[1] ?? m[2], m[3]]);
const W = (u) => `https://www.facebook.com/plugins/page.php?href=${encodeURIComponent(u)}&tabs=timeline&width=500&height=1500&locale=pt_BR`;
const ler = async (u) => {
  const r = await fetch(W(u), { signal: AbortSignal.timeout(30000) }).catch((e) => ({ status: e.name, text: async () => '' }));
  const h = await r.text();
  const n = [...h.matchAll(/"createdTime":(\d+)/g)].map((m) => new Date(m[1] * 1000).toISOString().slice(0, 10));
  return { st: r.status, kb: Math.round(h.length / 1024), n: n.length, ult: n.sort().pop() ?? '', tp: /"timelinePosts"/.test(h), msg: h.replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 130) };
};
const p = (n, u, r) => console.log(`@@ ${n} | ${u.slice(25)} | ${r.st} ${r.kb}KB tp=${r.tp} n=${r.n} ${r.ult} | ${r.n ? '' : r.msg}`);
const ctl = 'https://www.facebook.com/redenevada/';
p('CONTROLE', ctl, await ler(ctl));
for (const [n, u] of pag.reverse()) {
  let r = await ler(u); p(n, u, r);
  const id = u.match(/(\d{10,})/)?.[1];
  if (!r.n && id) { await new Promise((k) => setTimeout(k, 2500)); const v = `https://www.facebook.com/${u.includes('profile.php') ? '' : 'profile.php?id='}${id}`; r = await ler(v); p('  de novo', v, r); }
  await new Promise((k) => setTimeout(k, 2500));
}
p('CONTROLE', ctl, await ler(ctl));
