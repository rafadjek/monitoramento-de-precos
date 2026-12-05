import { useMemo, useState } from 'react';
import { bestPair, buildPlan, encodeCart, keyOf, rankMarkets, semFixos, shareText, type CartItem } from '../cart';
import { brl, type Group } from '../lib';
import { Icon, MarketLogo } from './Parts';
import { isApp, isNative, nativeShare } from '../native';
import { Star, conditionText, ehPorKg } from './ProductList';

// open/onToggle: no celular o painel fica no topo, fechado num resumo de uma linha; no computador fica sempre aberto
type Props = { cart: CartItem[]; setCart: (c: CartItem[]) => void; groups: Map<string, Group>; markets: string[]; open: boolean; onToggle: () => void };

export function CartPanel({ cart, setCart, groups, markets, open, onToggle }: Props) {
  const [copied, setCopied] = useState(false);
  const items = cart.filter((c) => groups.has(c.g));
  const key = items.map((c) => keyOf(c) + c.qty).join();
  // ranking e divisão em 2 olham a lista toda como se nada estivesse fixo ("e se eu comprasse tudo lá?"): assim nunca somem
  // quando a pessoa escolhe mercados nas etiquetas; a linha de cada item e o total seguem a escolha dela
  const rank = useMemo(() => rankMarkets(groups, semFixos(items), markets), [groups, key, markets]); // eslint-disable-line react-hooks/exhaustive-deps
  const pair = useMemo(() => bestPair(groups, semFixos(items), markets), [groups, key, markets]); // eslint-disable-line react-hooks/exhaustive-deps
  const plan = useMemo(() => buildPlan(groups, items, markets, !isApp()), [groups, key, markets]); // eslint-disable-line react-hooks/exhaustive-deps
  const best = rank.find((r) => r.missing.length === 0);
  const pairGain = best && pair ? best.total - pair.total : 0;
  const showPair = !isApp() && pair && (!best || pairGain > 0.009);
  const fixos = items.some((c) => c.m);
  const ganhoUm = best && plan && fixos ? plan.total - best.total : 0; // tudo no melhor mercado x a escolha da pessoa
  const setQty = (k: string, q: number) => setCart(q <= 0 ? cart.filter((c) => keyOf(c) !== k) : cart.map((c) => (keyOf(c) === k ? { ...c, qty: Math.min(99, q) } : c)));
  const name = (g: string) => groups.get(g)?.name ?? '';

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

  // dois blocos com cor própria: o carrinho em dourado e a divisão em 2 mercados em azul (o verde do site é só do menor preço)
  return (
    <>
    <section id="carrinho" className="overflow-hidden rounded-2xl border-2 border-gold/55 bg-panel shadow-[0_10px_30px_rgba(0,0,0,.45)]" aria-label="Carrinho Inteligente">
      <button type="button" onClick={onToggle} aria-expanded={open} aria-controls="carrinho-corpo" className="flex w-full items-center gap-3 border-b border-gold/25 bg-gradient-to-r from-gold/15 to-transparent px-3 py-3 text-left lg:pointer-events-none lg:px-4">
        <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gold text-night"><Icon name="cart" className="h-6 w-6" /><span className="num absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full border-2 border-panel bg-ink px-1 text-[0.68rem] font-black text-night">{items.length}</span></span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-[1.7rem] font-extrabold uppercase italic leading-none tracking-tight text-gold" role="heading" aria-level={2}>Carrinho Inteligente</span>
          {open && <span className="mt-0.5 hidden text-xs text-ink/80 lg:block">onde a sua lista sai mais barata</span>}
          {/* resumo de uma linha, só no celular com o painel fechado */}
          {!open && (
            <span className="mt-0.5 block truncate text-xs text-muted lg:hidden">
              {!items.length ? 'Toque no carrinho ao lado do preço e veja onde sai mais barato'
                : best ? <>{items.length} {items.length === 1 ? 'item' : 'itens'} · melhor no <b className="text-gold">{best.market}</b> <b className="num text-ink">{brl(best.total)}</b></>
                : plan ? <>{items.length} {items.length === 1 ? 'item' : 'itens'} · total <b className="num text-ink">{brl(plan.total)}</b></>
                : `${items.length} itens`}
            </span>
          )}
        </span>
        <Icon name={open ? 'minus' : 'plus'} className="h-5 w-5 shrink-0 text-sky lg:hidden" />
      </button>

      <div id="carrinho-corpo" className={`px-3 pb-3 lg:px-4 lg:pb-4 ${open ? '' : 'hidden lg:block'}`}>
      {!items.length ? (
        <p className="mt-3 rounded-xl border border-dashed border-edge p-4 text-sm text-muted">
          Toque no <span className="inline-grid h-6 w-6 place-items-center rounded-md border border-sky/70 bg-sky/10 align-middle text-sky"><Icon name="cartPlus" className="h-4 w-4" /></span> ao lado do preço. Aqui aparece o mercado onde a sua lista inteira sai mais barata.
        </p>
      ) : (
        <>
          {/* 1. itens, cada um com o mercado onde comprar (pelo plano mais barato) */}
          <ul className="mt-3 space-y-1">
            {items.map((c) => {
              const line = plan?.lines.find((l) => l.key === keyOf(c));
              const g = groups.get(c.g)!;
              const it = line && g.items.find((i) => i.market === line.market);
              const cond = it ? conditionText(it, g) : null;
              return (
                <li key={keyOf(c)} className="rounded-lg bg-panel2/70 px-2 py-1.5 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate font-bold" title={g.name}>{g.name}</span>
                    <button onClick={() => setQty(keyOf(c), c.qty - 1)} aria-label="Menos" className="rounded bg-edge p-1"><Icon name="minus" className="h-3 w-3" /></button>
                    <span className="num w-5 text-center font-bold">{c.qty}</span>
                    <button onClick={() => setQty(keyOf(c), c.qty + 1)} aria-label="Mais" className="rounded bg-edge p-1"><Icon name="plus" className="h-3 w-3" /></button>
                    <button onClick={() => setQty(keyOf(c), 0)} aria-label="Tirar da lista" className="p-0.5 text-muted hover:text-signal"><Icon name="x" className="h-4 w-4" /></button>
                  </div>
                  {line ? (
                    <div className="mt-1 flex items-center gap-2 text-xs text-muted">
                      <MarketLogo name={line.market} h="h-5" />
                      {line.pinned && <span title="Você escolheu este mercado para este item" className="text-[0.7rem] font-bold text-sky">📌 escolhido</span>}
                      {it && g.items.length > 1 && !g.suspect && !g.odd.includes(it.id) && it.market === g.items[0].market && (
                        <span className="inline-flex items-center gap-1 text-[0.7rem] font-bold text-neon"><Icon name="crown" className="h-3 w-3" fill />Menor preço</span>
                      )}
                      <span className="num ml-auto inline-flex items-center font-bold text-ink">{brl(line.total)}{it && ehPorKg(it) && <span className="ml-1 text-[0.8rem] font-bold text-gold">/kg</span>}{cond && <Star text={cond} />}</span>
                    </div>
                  ) : <p className="mt-1 text-xs text-gold">nenhum mercado da lista tem este item</p>}
                </li>
              );
            })}
          </ul>

          {/* 2. melhor mercado para a lista toda (comprar tudo num lugar só) */}
          {rank.length > 0 && <>
          <div className="mt-5 h-px bg-gradient-to-r from-transparent via-gold/70 to-transparent" />
          <h3 className="mt-4 flex items-center gap-2 font-display text-lg font-bold"><Icon name="trophy" className="h-5 w-5 text-gold" />Melhor mercado para a lista toda</h3>
          <ol className="mt-2 divide-y divide-edge/70 overflow-hidden rounded-xl border border-gold/40">
            {rank.slice(0, 5).map((r, i) => {
              const top = r === best;
              return (
                <li key={r.market} className={`flex items-center gap-3 px-3 py-2 ${top ? 'bg-gold/10' : ''}`}>
                  <span className={`num grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-black ${top ? 'bg-gold text-night' : 'border border-edge text-muted'}`}>{i + 1}</span>
                  <MarketLogo name={r.market} h="h-6" />
                  <span className="ml-auto text-right">
                    <span className={`num block font-display text-lg font-bold ${top ? 'text-neon' : ''}`}>{brl(r.total)}</span>
                    {r.missing.length > 0 && <span className="block text-[0.7rem] text-gold">tem {r.have} de {items.length}</span>}
                  </span>
                </li>
              );
            })}
          </ol>
          {!best && <p className="mt-2 text-xs text-gold">Nenhum mercado tem a lista inteira.</p>}
          {best && ganhoUm > 0.009 && <p className="mt-2 text-xs text-ink/85">Comprando tudo no <b>{best.market}</b> sai <b className="num text-neon">{brl(ganhoUm)}</b> mais barato que os mercados que você escolheu.</p>}
          </>}

          {/* 3. total da lista, com os mercados escolhidos */}
          {plan && (
            <p className="mt-4 flex items-center justify-between rounded-xl border border-gold/60 bg-gold/10 p-3 font-bold"><span>Total da lista</span><span className="num font-display text-2xl text-gold">{brl(plan.total)}</span></p>
          )}

          <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
            <button onClick={share} disabled={!plan} className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky px-3 py-2.5 font-bold text-night hover:brightness-110 disabled:opacity-50">
              <Icon name="share" className="h-4 w-4" />{copied ? 'Abrindo o WhatsApp…' : isNative() ? 'Compartilhar a lista' : 'Mandar no WhatsApp'}
            </button>
            <button onClick={() => setCart([])} className="rounded-xl border border-edge px-3 py-2.5 text-sm font-bold text-muted hover:text-ink">Limpar</button>
          </div>
        </>
      )}
      </div>
    </section>

    {/* divisão em 2 mercados: bloco à parte, em azul, para não se confundir com o carrinho */}
    {!isApp() && (
      <section aria-labelledby="dois-t" className={`overflow-hidden rounded-2xl border-2 border-sky/70 bg-panel shadow-[0_10px_30px_rgba(0,0,0,.45)] ${open ? '' : 'hidden lg:block'}`}>
        <div className="flex items-center gap-3 border-b border-sky/30 bg-gradient-to-r from-sky/20 to-sky/5 px-3 py-2.5 lg:px-4">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky text-night"><Icon name="split" className="h-6 w-6" /></span>
          <span className="min-w-0 flex-1">
            <span id="dois-t" className="block font-display text-[1.45rem] font-extrabold uppercase italic leading-none tracking-tight text-sky" role="heading" aria-level={2}>Divida em 2 mercados</span>
            <span className="mt-0.5 block text-xs text-ink/80">{showPair && pair ? (best ? <>sai <b className="num text-neon">{brl(pairGain)}</b> mais barato que um mercado só</> : 'assim a lista inteira fica coberta') : 'quando comprar em dois lugares compensa'}</span>
          </span>
        </div>
        <div className="px-3 pb-3 pt-1 lg:px-4 lg:pb-4">
          {showPair && pair ? (<>
            {[pair.a, pair.b].map((m) => {
              const ls = pair.picks.filter((p) => p.market === m);
              return (
                <div key={m} className="mt-2 rounded-lg bg-panel2/80 p-2">
                  <div className="flex items-center"><MarketLogo name={m} h="h-6" /><span className="num ml-auto font-bold">{brl(ls.reduce((s, p) => s + p.cost, 0))}</span></div>
                  <ul className="mt-1 text-xs text-muted">{ls.map((p) => <li key={p.key} className="truncate">• {name(p.g)}</li>)}</ul>
                </div>
              );
            })}
            <p className="mt-2 flex items-center justify-between font-bold"><span>Total nos 2</span><span className="num font-display text-2xl text-sky">{brl(pair.total)}</span></p>
          </>) : (
            <p className="mt-2 text-sm text-muted">{items.length < 2 ? 'Com 2 ou mais itens na lista, eu mostro se dividir a compra entre dois mercados sai mais barato.' : 'Para esta lista, um mercado só já sai mais barato.'}</p>
          )}
        </div>
      </section>
    )}
    </>
  );
}

