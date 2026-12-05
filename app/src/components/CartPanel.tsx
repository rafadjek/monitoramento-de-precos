import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { bestPair, buildPlan, encodeCart, keyOf, rankMarkets, semFixos, shareText, type CartItem } from '../cart';
import { brl, type Group } from '../lib';
import { Icon, MarketLogo } from './Parts';
import { isApp, isNative, nativeShare } from '../native';
import { Star, conditionText, ehPorKg } from './ProductList';

// open/onToggle: no celular o painel fica no topo, fechado num resumo de uma linha; no computador fica sempre aberto
type Props = { cart: CartItem[]; setCart: (c: CartItem[]) => void; groups: Map<string, Group>; markets: string[]; open: boolean; onToggle: () => void };
type View = 'lista' | 'um' | 'dois';

// Carrinho em três abas (sua lista, tudo em 1 mercado, dividida em 2), cada uma com o total à vista; o conteúdo da
// aba escolhida fica logo abaixo, sem caixas dentro de caixas. Só o menor dos totais fica verde (o verde do site é só
// do menor preço).
export function CartPanel({ cart, setCart, groups, markets, open, onToggle }: Props) {
  const [copied, setCopied] = useState(false);
  const [view, setView] = useState<View>('lista');
  const tabsRef = useRef<HTMLDivElement>(null);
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
  // abas que existem agora (a de 2 mercados só quando compensa); aba que sumiu volta para "Sua lista"
  const tabs: { id: View; label: string; total: number | null }[] = [{ id: 'lista', label: 'Sua lista', total: plan?.total ?? null }];
  if (rank.length > 0) tabs.push({ id: 'um', label: '1 mercado', total: best?.total ?? null });
  if (showPair && pair) tabs.push({ id: 'dois', label: '2 mercados', total: pair.total });
  const aba: View = tabs.some((t) => t.id === view) ? view : 'lista';
  // a escolha guardada acompanha a tela: a aba que sumiu não volta escolhida sozinha quando reaparece
  useEffect(() => { if (aba !== view) setView(aba); }, [aba, view]);
  // setas do teclado andam entre as abas
  const onTabKey = (e: KeyboardEvent) => {
    const k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!k) return;
    const i = (tabs.findIndex((t) => t.id === aba) + k + tabs.length) % tabs.length;
    setView(tabs[i].id); requestAnimationFrame(() => tabsRef.current?.querySelector<HTMLElement>(`#cart-tab-${tabs[i].id}`)?.focus());
  };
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
          {/* abas: o total de cada caminho à vista, sem precisar abrir nada */}
          <div ref={tabsRef} role="tablist" aria-label="Como comprar a lista" onKeyDown={onTabKey}
            className="grid gap-1 rounded-xl border border-edge/80 bg-night/70 p-1" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
            {tabs.map((t) => {
              const on = t.id === aba;
              return (
                <button key={t.id} type="button" role="tab" id={`cart-tab-${t.id}`} aria-selected={on} aria-controls="cart-aba" tabIndex={on ? 0 : -1}
                  onClick={() => setView(t.id)}
                  className={`min-w-0 rounded-lg px-1.5 py-1.5 text-center leading-tight transition-colors ${on ? 'bg-panel2 shadow-[0_1px_0_rgba(255,255,255,.06)_inset,0_2px_8px_rgba(0,0,0,.35)] ring-1 ring-sky/45' : 'hover:bg-panel2/50'}`}>
                  <span className={`block truncate text-[0.8125rem] font-bold ${on ? 'text-ink' : 'text-muted'}`}>{t.label}</span>
                  <span className={`num mt-0.5 block font-display text-[1.15rem] font-bold ${cheapest === t.id ? 'text-neon' : on ? 'text-ink' : 'text-ink/75'}`}>
                    {t.total !== null ? brl(t.total) : <span className="text-sm text-muted">falta item</span>}
                  </span>
                </button>
              );
            })}
          </div>

          <div id="cart-aba" role="tabpanel" aria-labelledby={`cart-tab-${aba}`} className="mt-2">
            {/* 1. a lista como a pessoa montou (cada item no mercado escolhido ou no mais barato) */}
            {aba === 'lista' && (
              <ul className="divide-y divide-edge/60">
                {items.map((c) => {
                  const line = plan?.lines.find((l) => l.key === keyOf(c));
                  const g = groups.get(c.g)!;
                  const it = line && g.items.find((i) => i.market === line.market);
                  const cond = it ? conditionText(it, g) : null;
                  return (
                    <li key={keyOf(c)} className="py-2.5 text-sm">
                      <div className="flex items-start gap-2">
                        <span className="line-clamp-2 min-w-0 flex-1 font-bold leading-snug" title={g.name}>{g.name}</span>
                        {line && <span className="num inline-flex shrink-0 items-center font-bold">{brl(line.total)}{it && ehPorKg(it) && <span className="ml-1 text-[0.8rem] font-bold text-gold">/kg</span>}{cond && <Star text={cond} />}</span>}
                      </div>
                      <div className="mt-1.5 flex items-center gap-2 text-xs text-muted">
                        {line ? <MarketLogo name={line.market} h="h-5" /> : <span className="text-gold">nenhum mercado tem este item</span>}
                        {line?.pinned && <span title="Você escolheu este mercado para este item" className="inline-flex shrink-0 items-center"><Icon name="pin" className="h-3.5 w-3.5" /><span className="sr-only">escolhido</span></span>}
                        <span className="ml-auto inline-flex items-center rounded-lg border border-edge/80">
                          <button onClick={() => setQty(keyOf(c), c.qty - 1)} aria-label={`Menos ${g.name}`} className="grid h-8 w-8 place-items-center rounded-l-lg text-muted hover:bg-edge hover:text-ink"><Icon name="minus" className="h-3.5 w-3.5" /></button>
                          <span className="num w-6 text-center text-sm font-bold text-ink">{c.qty}</span>
                          <button onClick={() => setQty(keyOf(c), c.qty + 1)} aria-label={`Mais ${g.name}`} className="grid h-8 w-8 place-items-center rounded-r-lg text-muted hover:bg-edge hover:text-ink"><Icon name="plus" className="h-3.5 w-3.5" /></button>
                        </span>
                        <button onClick={() => setQty(keyOf(c), 0)} aria-label={`Tirar ${g.name} da lista`} className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-signal/10 hover:text-signal"><Icon name="x" className="h-4 w-4" /></button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {/* 2. tudo num mercado só: o ranking dos 5 melhores */}
            {aba === 'um' && (
              <>
                <p className="px-0.5 pb-1.5 pt-1 text-xs text-muted">{best ? 'A lista inteira em um mercado só:' : 'Nenhum mercado tem a lista inteira. Os que têm mais itens:'}</p>
                <ol className="space-y-1">
                  {rank.slice(0, 5).map((r, i) => (
                    <li key={r.market} className={`flex min-h-[2.75rem] items-center gap-2.5 rounded-lg px-2 ${r === best ? 'bg-panel2' : ''}`}>
                      <span className={`num grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${r === best ? 'bg-ink text-night' : 'border border-edge text-muted'}`}>{i + 1}</span>
                      <MarketLogo name={r.market} h="h-6" />
                      <span className="ml-auto text-right leading-tight">
                        <span className={`num block font-bold ${r === best && cheapest === 'um' ? 'text-neon' : ''}`}>{brl(r.total)}</span>
                        {r.missing.length > 0 && <span className="block text-[0.7rem] text-gold">tem {r.have} de {items.length}</span>}
                      </span>
                    </li>
                  ))}
                </ol>
              </>
            )}

            {/* 3. dividida em 2 mercados (só quando compensa) */}
            {aba === 'dois' && pair && (
              <div className="divide-y divide-edge/60">
                {[pair.a, pair.b].map((m) => {
                  const ls = pair.picks.filter((p) => p.market === m);
                  return (
                    <div key={m} className="py-2.5 first:pt-1">
                      <div className="flex items-center gap-2"><MarketLogo name={m} h="h-6" /><span className="text-xs text-muted">{ls.length} {ls.length === 1 ? 'item' : 'itens'}</span><span className="num ml-auto font-bold">{brl(ls.reduce((s, p) => s + p.cost, 0))}</span></div>
                      <ul className="mt-1.5 space-y-0.5 text-sm text-ink/80">
                        {ls.map((p) => <li key={p.key} className="flex gap-2"><span className="min-w-0 flex-1 truncate">{name(p.g)}</span><span className="num shrink-0 text-ink/70">{brl(p.cost)}</span></li>)}
                      </ul>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {economia > 0.009 && (
            <button type="button" onClick={() => setView(cheapest!)} disabled={aba === cheapest}
              className="mt-3 flex w-full items-start gap-2.5 rounded-xl border border-edge bg-panel2/70 px-3 py-2.5 text-left text-sm text-ink/90 enabled:hover:border-sky/50">
              <Icon name="bolt" className="mt-0.5 h-4 w-4 shrink-0 text-gold" fill />
              <span>Economize <b className="num text-neon">{brl(economia)}</b> {cheapest === 'um' ? <>comprando tudo no <b className="text-ink">{best!.market}</b></> : <>dividindo entre <b className="text-ink">{pair!.a}</b> e <b className="text-ink">{pair!.b}</b></>}{aba !== cheapest && <span className="text-sky"> · ver</span>}</span>
            </button>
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
