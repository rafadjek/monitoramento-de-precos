import { useMemo, useState, type ReactNode } from 'react';
import { bestPair, buildPlan, encodeCart, keyOf, rankMarkets, semFixos, shareText, type CartItem } from '../cart';
import { brl, type Group } from '../lib';
import { Icon, MarketLogo } from './Parts';
import { isApp, isNative, nativeShare } from '../native';
import { Star, conditionText, ehPorKg } from './ProductList';

// open/onToggle: no celular o painel fica no topo, fechado num resumo de uma linha; no computador fica sempre aberto
type Props = { cart: CartItem[]; setCart: (c: CartItem[]) => void; groups: Map<string, Group>; markets: string[]; open: boolean; onToggle: () => void };
type View = 'lista' | 'um' | 'dois';

// um resumo: título, detalhe curto, total e a seta; abre/fecha o detalhe logo abaixo dele
function Row({ id, title, sub, total, view, setView, cheapest, children }: {
  id: View; title: string; sub: ReactNode; total: number | null; view: View | null; setView: (v: View | null) => void; cheapest: View | null; children: ReactNode;
}) {
  const on = view === id;
  return (
    <li className={`rounded-xl border transition-colors ${on ? 'border-edge bg-panel2/60' : 'border-edge/70 hover:border-edge'}`}>
      <button type="button" onClick={() => setView(on ? null : id)} aria-expanded={on} aria-controls={`cart-${id}`}
        className="flex min-h-[3.25rem] w-full items-center gap-2 px-3 py-2 text-left">
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-sm font-bold">{title}</span>
          <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-muted">{sub}</span>
        </span>
        {total !== null && <span className={`num shrink-0 font-display text-xl font-bold ${cheapest === id ? 'text-neon' : 'text-ink'}`}>{brl(total)}</span>}
        <Icon name="chev" className={`h-5 w-5 shrink-0 text-muted transition-transform ${on ? 'rotate-180' : ''}`} />
      </button>
      {on && <div id={`cart-${id}`} className="border-t border-edge/70 px-3 pb-3 pt-2">{children}</div>}
    </li>
  );
}

// Carrinho em três resumos de uma linha (sua lista, tudo em 1 mercado, dividido em 2); um clique abre o detalhe de um
// deles por vez. Só o menor dos três totais fica verde (o verde do site é só do menor preço).
export function CartPanel({ cart, setCart, groups, markets, open, onToggle }: Props) {
  const [copied, setCopied] = useState(false);
  const [view, setView] = useState<View | null>('lista');
  const items = cart.filter((c) => groups.has(c.g));
  const key = items.map((c) => keyOf(c) + c.qty).join();
  // ranking e divisão em 2 olham a lista toda como se nada estivesse fixo ("e se eu comprasse tudo lá?"): assim nunca somem
  // quando a pessoa escolhe mercados nas etiquetas; a linha de cada item e o total seguem a escolha dela
  const rank = useMemo(() => rankMarkets(groups, semFixos(items), markets), [groups, key, markets]); // eslint-disable-line react-hooks/exhaustive-deps
  const pair = useMemo(() => bestPair(groups, semFixos(items), markets), [groups, key, markets]); // eslint-disable-line react-hooks/exhaustive-deps
  const plan = useMemo(() => buildPlan(groups, items, markets, !isApp()), [groups, key, markets]); // eslint-disable-line react-hooks/exhaustive-deps
  const best = rank.find((r) => r.missing.length === 0);
  const pairGain = best && pair ? best.total - pair.total : 0;
  const showPair = !isApp() && !!pair && (!best || pairGain > 0.009);
  const setQty = (k: string, q: number) => setCart(q <= 0 ? cart.filter((c) => keyOf(c) !== k) : cart.map((c) => (keyOf(c) === k ? { ...c, qty: Math.min(99, q) } : c)));
  const name = (g: string) => groups.get(g)?.name ?? '';

  // o menor total entre os três caminhos (só conta caminho que cobre a lista inteira)
  const totals: [View, number][] = [];
  if (plan && plan.lines.length === items.length) totals.push(['lista', plan.total]);
  if (best) totals.push(['um', best.total]);
  if (showPair && pair) totals.push(['dois', pair.total]);
  const cheapest = totals.length > 1 ? totals.reduce((a, b) => (b[1] < a[1] - 0.009 ? b : a))[0] : null;
  const rp = { view, setView, cheapest };
  const economia = plan && cheapest && cheapest !== 'lista' ? plan.total - totals.find((t) => t[0] === cheapest)![1] : 0;

  // abre o WhatsApp direto com a lista pronta (o "Compartilhar" do Windows não mostra o WhatsApp);
  // no celular abre o app, no computador o WhatsApp Web ou o app instalado. O texto também vai para a área de transferência.
  const share = async () => {
    if (!plan) return;
    const text = shareText(plan, name);
    // dentro do app: menu nativo de compartilhar, com o link da lista (abre no site com a mesma lista)
    if (await nativeShare({ title: 'Minha lista de compras', text, url: `https://bate-ofertas.pages.dev/?lista=${encodeCart(items)}` })) return;
    window.open('https://api.whatsapp.com/send?text=' + encodeURIComponent(text), '_blank', 'noopener');
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 3000); } catch { /* sem permissão */ }
  };

  return (
    <section id="carrinho" className="rounded-2xl border border-edge bg-panel" aria-label="Carrinho Inteligente">
      <button type="button" onClick={onToggle} aria-expanded={open} aria-controls="carrinho-corpo" className="flex w-full items-center gap-3 px-3 py-3 text-left lg:pointer-events-none lg:px-4">
        <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gold/15 text-gold">
          <Icon name="cart" className="h-5 w-5" />
          {items.length > 0 && <span className="num absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 text-[0.68rem] font-bold text-night">{items.length}</span>}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-[1.35rem] font-bold uppercase leading-none tracking-wide" role="heading" aria-level={2}>Carrinho inteligente</span>
          {/* resumo de uma linha, só no celular com o painel fechado */}
          {!open && (
            <span className="mt-1 block truncate text-xs text-muted lg:hidden">
              {!items.length ? 'Toque no carrinho ao lado do preço e veja onde sai mais barato'
                : best ? <>{items.length} {items.length === 1 ? 'item' : 'itens'} · melhor no <b className="text-ink">{best.market}</b> <b className="num text-ink">{brl(best.total)}</b></>
                : plan ? <>{items.length} {items.length === 1 ? 'item' : 'itens'} · total <b className="num text-ink">{brl(plan.total)}</b></>
                : `${items.length} itens`}
            </span>
          )}
          {open && <span className="mt-1 hidden text-xs text-muted lg:block">onde a sua lista sai mais barata</span>}
        </span>
        <Icon name="chev" className={`h-5 w-5 shrink-0 text-muted transition-transform lg:hidden ${open ? 'rotate-180' : ''}`} />
      </button>

      <div id="carrinho-corpo" className={`px-3 pb-3 lg:px-4 lg:pb-4 ${open ? '' : 'hidden lg:block'}`}>
      {!items.length ? (
        <p className="rounded-xl border border-dashed border-edge p-4 text-sm text-muted">
          Toque no <span className="inline-grid h-6 w-6 place-items-center rounded-md border border-edge align-middle text-ink"><Icon name="cartPlus" className="h-4 w-4" /></span> ao lado do preço. Aqui aparece onde a sua lista inteira sai mais barata.
        </p>
      ) : (
        <>
          <ul className="space-y-2">
            {/* 1. a lista como a pessoa montou (cada item no mercado escolhido ou no mais barato) */}
            <Row {...rp} id="lista" title="Sua lista" total={plan?.total ?? null}
              sub={<>{items.length} {items.length === 1 ? 'item' : 'itens'}{plan?.split ? ' · em mais de um mercado' : ''}</>}>
              <ul className="divide-y divide-edge/60">
                {items.map((c) => {
                  const line = plan?.lines.find((l) => l.key === keyOf(c));
                  const g = groups.get(c.g)!;
                  const it = line && g.items.find((i) => i.market === line.market);
                  const cond = it ? conditionText(it, g) : null;
                  return (
                    <li key={keyOf(c)} className="py-2 text-sm first:pt-0.5 last:pb-0">
                      <div className="flex items-center gap-1.5">
                        <span className="min-w-0 flex-1 truncate font-bold" title={g.name}>{g.name}</span>
                        <button onClick={() => setQty(keyOf(c), c.qty - 1)} aria-label={`Menos ${g.name}`} className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-edge hover:text-ink"><Icon name="minus" className="h-3.5 w-3.5" /></button>
                        <span className="num w-5 text-center font-bold">{c.qty}</span>
                        <button onClick={() => setQty(keyOf(c), c.qty + 1)} aria-label={`Mais ${g.name}`} className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-edge hover:text-ink"><Icon name="plus" className="h-3.5 w-3.5" /></button>
                        <button onClick={() => setQty(keyOf(c), 0)} aria-label={`Tirar ${g.name} da lista`} className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-signal/10 hover:text-signal"><Icon name="x" className="h-4 w-4" /></button>
                      </div>
                      {line ? (
                        <div className="mt-1 flex items-center gap-2 text-xs text-muted">
                          <MarketLogo name={line.market} h="h-5" />
                          {line.pinned && <span title="Você escolheu este mercado para este item" className="inline-flex items-center gap-1"><Icon name="pin" className="h-3.5 w-3.5" />escolhido</span>}
                          <span className="num ml-auto inline-flex items-center font-bold text-ink">{brl(line.total)}{it && ehPorKg(it) && <span className="ml-1 text-[0.8rem] font-bold text-gold">/kg</span>}{cond && <Star text={cond} />}</span>
                        </div>
                      ) : <p className="mt-1 text-xs text-gold">nenhum mercado da lista tem este item</p>}
                    </li>
                  );
                })}
              </ul>
            </Row>

            {/* 2. tudo num mercado só: o ranking dos 5 melhores */}
            {rank.length > 0 && (
              <Row {...rp} id="um" title="Tudo em 1 mercado" total={best?.total ?? null}
                sub={best ? <>melhor: <b className="truncate text-ink">{best.market}</b></> : 'nenhum tem a lista inteira'}>
                <ol className="space-y-1">
                  {rank.slice(0, 5).map((r, i) => (
                    <li key={r.market} className="flex min-h-[2.25rem] items-center gap-2.5">
                      <span className={`num grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${r === best ? 'bg-ink text-night' : 'border border-edge text-muted'}`}>{i + 1}</span>
                      <MarketLogo name={r.market} h="h-6" />
                      <span className="ml-auto text-right leading-tight">
                        <span className="num block font-bold">{brl(r.total)}</span>
                        {r.missing.length > 0 && <span className="block text-[0.7rem] text-gold">tem {r.have} de {items.length}</span>}
                      </span>
                    </li>
                  ))}
                </ol>
              </Row>
            )}

            {/* 3. dividida em 2 mercados (só quando compensa) */}
            {showPair && pair && (
              <Row {...rp} id="dois" title="Dividida em 2 mercados" total={pair.total}
                sub={<span className="truncate">{pair.a} + {pair.b}</span>}>
                <div className="space-y-2">
                  {[pair.a, pair.b].map((m) => {
                    const ls = pair.picks.filter((p) => p.market === m);
                    return (
                      <div key={m}>
                        <div className="flex items-center"><MarketLogo name={m} h="h-5" /><span className="num ml-auto text-sm font-bold">{brl(ls.reduce((s, p) => s + p.cost, 0))}</span></div>
                        <ul className="mt-1 text-xs text-muted">{ls.map((p) => <li key={p.key} className="truncate">{name(p.g)}</li>)}</ul>
                      </div>
                    );
                  })}
                </div>
              </Row>
            )}
          </ul>

          {economia > 0.009 && (
            <p className="mt-3 flex items-start gap-2 text-xs text-ink/85">
              <Icon name="bolt" className="mt-px h-4 w-4 shrink-0 text-gold" />
              <span>Economize <b className="num text-neon">{brl(economia)}</b> {cheapest === 'um' ? <>comprando tudo no <b>{best!.market}</b></> : <>dividindo entre <b>{pair!.a}</b> e <b>{pair!.b}</b></>}.</span>
            </p>
          )}

          <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
            <button onClick={share} disabled={!plan} className="inline-flex min-h-[2.75rem] items-center justify-center gap-2 rounded-xl bg-sky px-3 font-bold text-night hover:brightness-110 disabled:opacity-50">
              <Icon name="share" className="h-4 w-4" />{copied ? 'Abrindo o WhatsApp…' : isNative() ? 'Compartilhar a lista' : 'Mandar no WhatsApp'}
            </button>
            <button onClick={() => setCart([])} className="min-h-[2.75rem] rounded-xl border border-edge px-3 text-sm font-bold text-muted hover:text-ink">Limpar</button>
          </div>
        </>
      )}
      </div>
    </section>
  );
}
