import fs from 'node:fs';
import { fineCategory } from '../category.mjs';
const d = 'D:/Temp/claude/s/294796982682/scratchpad';
const isC = (o) => /^(campanhas|ofertas)/i.test(o.categoryRaw ?? '');
for (const m of ['semar', 'nagumo']) {
  const antes = JSON.parse(fs.readFileSync(`${d}/${m}-antes.json`, 'utf8'));
  const depois = JSON.parse(fs.readFileSync(`data/extraido/${m}.json`, 'utf8'));
  const conta = (arr) => arr.reduce((a, o) => ((a[fineCategory(o)] = (a[fineCategory(o)] || 0) + 1), a), {});
  console.log(`\n${m}: antes ${antes.length} (campanha ${antes.filter(isC).length}), depois ${depois.length} (campanha ${depois.filter(isC).length})`);
  console.log(' categorias antes ', JSON.stringify(conta(antes)));
  console.log(' categorias depois', JSON.stringify(conta(depois)));
  const porId = new Map(antes.map((o) => [o.externalId, o]));
  const mudou = depois.filter((o) => porId.has(o.externalId) && fineCategory(porId.get(o.externalId)) !== fineCategory(o));
  const resumo = {};
  for (const o of mudou) { const k = `${fineCategory(porId.get(o.externalId))}->${fineCategory(o)}`; (resumo[k] ||= []).push(`${o.name} [${o.categoryRaw}]`); }
  for (const [k, v] of Object.entries(resumo).sort((a, b) => b[1].length - a[1].length)) console.log(`  ${k}: ${v.length} | ${v.slice(0, 6).join(' | ')}`);
  console.log(' ainda campanha:', depois.filter(isC).slice(0, 15).map((o) => o.name).join(' | '));
}
