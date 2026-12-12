// Aviso de preço: a pessoa escolhe um produto e um valor; quando o menor preço ficar igual ou abaixo, avisamos.
// Fica guardado só no aparelho (localStorage 'bate-avisos'). No app Android, uma cópia vai para o lado nativo,
// que confere uma vez por dia o arquivo data/avisos/N.json (gerado pelo build-site com o mesmo cálculo do site).
import { each, type Group } from './lib.ts';
import { resolve, type Aliases } from './aliases.ts';

export type Aviso = {
  g: string; // id do produto (grupo)
  nome: string; // nome mostrado na notificação
  alvo: number; // avisa quando custar este valor ou menos
  unidade?: boolean; // o preço comparado é o de cada unidade (embalagens diferentes)
  visto?: number; // menor preço já mostrado no aviso do site (não repete o mesmo aviso)
};

export type Achado = { preco: number; mercado: string };

/** Avisos guardados no aparelho, do jeito que vierem: só ficam os válidos (valor estranho deixava o site em branco). */
export function limparAvisos(x: unknown): Aviso[] {
  if (!Array.isArray(x)) return [];
  return x.flatMap((a) => {
    if (!a || typeof a !== 'object') return [];
    const { g, nome, alvo, unidade, visto } = a as Aviso;
    if (typeof g !== 'string' || !g || !(Number(alvo) > 0) || !Number.isFinite(Number(alvo))) return [];
    const ok: Aviso = { g, nome: typeof nome === 'string' ? nome : '', alvo: Number(alvo) };
    if (unidade === true) ok.unidade = true;
    if (Number(visto) > 0 && Number.isFinite(Number(visto))) ok.visto = Number(visto);
    return [ok];
  });
}

/** menor preço do produto como aparece no site (por unidade quando as embalagens diferem), sem preço fora do padrão */
export function menorPreco(g: Group): Achado | null {
  let best: Achado | null = null;
  for (const it of g.items) {
    if (g.odd.includes(it.id)) continue;
    const v = Math.round((g.perUnit ? each(it) : it.price) * 100) / 100;
    if (!best || v < best.preco) best = { preco: v, mercado: it.market };
  }
  return best;
}

/** o aviso disparou? (preço igual ou abaixo do valor escolhido) */
export function bateu(a: Aviso, g: Group | undefined): Achado | null {
  if (!g) return null;
  const m = menorPreco(g);
  return m && m.preco <= a.alvo + 1e-9 ? m : null;
}

/** aparece no site: disparou e ainda não foi visto por esse preço (ou baixou mais desde então) */
export const novo = (a: Aviso, m: Achado) => a.visto === undefined || m.preco < a.visto - 1e-9;

/** passo dos botões − e +: 10 centavos até R$ 10, 50 centavos até R$ 50, R$ 1 acima disso */
export const passo = (v: number) => (v < 10 ? 0.1 : v < 50 ? 0.5 : 1);

const desce = (v: number, p: number) => Math.floor(v / p + 1e-9) * p;

/** valor sugerido: uns 5% abaixo do menor preço de hoje, arredondado para baixo no passo (sempre abaixo de hoje) */
export function sugestao(hoje: number): number {
  const p = passo(hoje);
  let v = desce(hoje * 0.95, p);
  if (v >= hoje - 1e-9) v = desce(hoje - p, p);
  return Math.max(p, Math.round(v * 100) / 100);
}

export const mais = (v: number) => Math.round((v + passo(v)) * 100) / 100;
export function menos(v: number) {
  const p = passo(v - 0.001);
  return Math.max(0.1, Math.round((v - p) * 100) / 100);
}

/** lê o que a pessoa digitou ("3,29", "R$ 3.29", "3") */
export function lerValor(s: string): number | null {
  const t = s.replace(/[^\d,.]/g, '');
  if (!t) return null;
  // vírgula é o separador de centavos; ponto sozinho com 1 ou 2 casas no fim também
  const n = t.includes(',') ? Number(t.replace(/\./g, '').replace(',', '.')) : /\.\d{1,2}$/.test(t) ? Number(t) : Number(t.replace(/\./g, ''));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
}

/** grupos que se juntaram desde a última visita: troca o id antigo pelo novo (e não duplica) */
export function migrarAvisos(as: Aviso[], aliases: Aliases): Aviso[] {
  const out = new Map<string, Aviso>();
  for (const a of as) {
    const g = resolve(a.g, aliases);
    const cur = out.get(g);
    out.set(g, cur ? { ...cur, alvo: Math.max(cur.alvo, a.alvo) } : { ...a, g });
  }
  return [...out.values()];
}
