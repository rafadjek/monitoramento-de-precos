// Números reais da página de venda, lidos dos dados já publicados (data/index.json). Nada inventado:
// se a leitura falhar, a página some com a faixa de números em vez de mostrar valor chutado.
export type SiteStats = {
  markets: number; products: number; groups: number; updated: string;
  /** supermercados e atacarejos (sem segmento) com dados, do maior catálogo para o menor */
  redes: string[];
  /** mercados de bairro com dados */
  bairro: number;
};

type Idx = { generatedAt?: unknown; groups?: unknown; markets?: { products?: unknown; name?: unknown; segment?: unknown }[] };
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);

export function parseStats(idx: unknown): SiteStats | null {
  const i = (idx ?? {}) as Idx;
  if (!Array.isArray(i.markets)) return null;
  const withData = i.markets.map((m) => num(m?.products) ?? 0).filter((p) => p > 0);
  const groups = num(i.groups);
  const t = typeof i.generatedAt === 'string' ? new Date(i.generatedAt) : null;
  if (!withData.length || groups === null || !t || Number.isNaN(t.getTime())) return null;
  const comDados = i.markets.filter((m) => (num(m?.products) ?? 0) > 0 && typeof m?.name === 'string');
  const redes = comDados.filter((m) => m.segment == null).sort((a, b) => (num(b.products) ?? 0) - (num(a.products) ?? 0)).map((m) => m.name as string);
  const bairro = comDados.filter((m) => m.segment === 'bairro').length;
  return { markets: withData.length, products: withData.reduce((a, b) => a + b, 0), groups, updated: t.toLocaleDateString('pt-BR'), redes, bairro };
}

export async function loadStats(base: string): Promise<SiteStats | null> {
  try {
    const r = await fetch(`${base}data/index.json`);
    return r.ok ? parseStats(await r.json()) : null;
  } catch {
    return null;
  }
}
