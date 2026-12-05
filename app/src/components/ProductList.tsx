import { brl, each, type Group, type Indexed } from '../lib';
import { keyOf } from '../cart';
import { Icon, MarketLogo, Price, Thumb, Validity } from './Parts';
import { useState } from 'react';
import { ScrollRow } from './ScrollRow';
import { HistoryPanel } from './HistoryPanel';
import type { HistMeta } from '../history';
import { isRx, RX_AVISO } from '../pharma';

// Linha de produto: só os mercados que têm o produto, lado a lado, do mais barato ao mais caro.
// Cada etiqueta tem o carrinho ao lado do preço, e tocar em qualquer ponto dela faz o mesmo; o ícone no canto abre o
// produto no site do mercado. Etiqueta já na lista fica marcada (verde no mais barato, dourada nas outras).
// cartQty: quantidade na lista por linha (chave keyOf: grupo@mercado; sem mercado = o carrinho escolhe)
type Props = {
  groups: Group[]; only: string[]; favs: Set<string>; onFav: (id: string) => void;
  cartQty: Map<string, number>; onAdd: (id: string, market?: string) => void;
  hist: HistMeta | null; base: string; className?: string;
};

// peça de peso variável (carne da Swift, Tony BRJ...): o preço mostrado é o do kg, não o da peça
export const ehPorKg = (o: Indexed) => !!o.condition && /por kg/i.test(o.condition);
const byQty = (o: Indexed) => !!o.condition && /levando|a partir|leve \d/i.test(o.condition);

// Texto da condição da oferta, mostrado ao passar o mouse (ou tocar) no asterisco
export function conditionText(it: Indexed, g: Group): string | null {
  const parts: string[] = [];
  if (it.condition) parts.push(it.condition.replace(/^R\$\s*[\d.,]+\s*/, ''));
  if (byQty(it) && it.listPrice) parts.push(`1 unidade sai por ${brl(it.listPrice)}`);
  const u = it._u ?? 1;
  if (g.perUnit && u > 1) parts.push(`preço de cada unidade; a embalagem com ${u} custa ${brl(it.price)}`);
  return parts.length ? parts.join(' · ') : null;
}

export function Star({ text }: { text: string }) {
  return (
    <span title={text} aria-label={text} tabIndex={0} className="ml-0.5 inline-grid h-4 w-4 cursor-help place-items-center rounded-full bg-gold text-night"><Icon name="alert" className="h-3 w-3" /></span>
  );
}

function Tag({ g, it, best, qty, onAdd }: { g: Group; it: Indexed; best: boolean; qty: number; onAdd: () => void }) {
  const odd = g.odd.includes(it.id);
  const value = g.perUnit ? each(it) : it.price;
  const strike = !isRx(it) && it.listPrice && it.listPrice > it.price && !byQty(it) && !(g.perUnit && (it._u ?? 1) > 1) ? it.listPrice : null;
  const cond = conditionText(it, g);
  const cls = best ? 'border-neon/80 bg-neon/10 shadow-neon'
    : qty ? 'border-gold bg-gold/10 shadow-[0_0_0_1px_rgba(255,194,26,.55),0_0_16px_rgba(255,194,26,.25)]'
    : odd ? 'border-dashed border-signal/70 opacity-80 hover:opacity-100' : 'border-edge bg-panel2 hover:border-sky/70 hover:bg-sky/5';
  // carrinho ao lado do preço: o do mais barato deixa o Carrinho Inteligente comparar os mercados;
  // o de outra etiqueta fixa o item naquele mercado
  const label = best ? `Pôr na lista (mais barato: ${it.market} ${brl(value)})` : `Pôr na lista: ${it.market} ${brl(value)}`;
  return (
    // tocar no corpo da etiqueta põe na lista (o botão segue como o controle do teclado e do leitor de tela)
    <div onClick={(e) => { if (!(e.target as HTMLElement).closest('a,button,[tabindex]')) onAdd(); }}
      className={`relative min-w-[8.75rem] cursor-pointer select-none rounded-xl border px-3 py-2 transition-colors ${cls}`}>
      <div className="pr-8"><MarketLogo name={it.market} h="h-7" /></div>
      {it.productUrl && (
        <a href={it.productUrl} target="_blank" rel="noopener noreferrer" aria-label={`Ver no site do ${it.market}`} title={`Ver no site do ${it.market}`}
          className="absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-lg text-muted hover:bg-sky/15 hover:text-sky">
          <Icon name="external" className="h-4 w-4" />
        </a>
      )}
      {strike ? <s className="num mt-1 block text-[0.7rem] text-muted">{brl(strike)}</s> : <span className="mt-1 block h-[1.05rem]" aria-hidden />}
      <div className="flex items-center gap-2">
        <span className={`flex items-start ${best ? 'text-neon' : 'text-ink'}`}>
          <Price value={value} size={best ? 'lg' : 'md'} />
          {cond && <Star text={cond} />}
        </span>
        <button type="button" data-add onClick={onAdd} aria-label={qty ? `${label}. Já tem ${qty} na lista` : label} title={label}
          className={`relative ml-auto grid h-10 w-10 shrink-0 place-items-center rounded-xl transition-[filter,transform] active:scale-95 ${
            qty ? (best ? 'bg-neon text-night' : 'bg-gold text-night') : best ? 'bg-neon text-night hover:brightness-110' : 'border border-sky/70 bg-sky/10 text-sky hover:bg-sky hover:text-night'}`}>
          <Icon name={qty ? 'check' : 'cartPlus'} className="h-5 w-5" />
          {qty > 0 && <span className="num absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full border-2 border-night bg-gold px-1 text-[0.65rem] font-black text-night">{qty}</span>}
        </button>
      </div>
      <span className={`mt-0.5 block min-h-[1rem] text-[0.72rem] ${best ? 'font-bold text-neon' : 'text-muted'}`}>
        {odd ? <b className="text-signal">preço fora do padrão</b> : ehPorKg(it) ? <b className="text-[0.82rem] text-gold">preço do kg</b> : best ? 'mais barato' : qty ? <b className="text-gold">na sua lista</b> : ''}
      </span>
    </div>
  );
}

export function ProductList({ groups, only, favs, onFav, cartQty, onAdd, hist, base, className = '' }: Props) {
  const [openHist, setOpenHist] = useState<Set<string>>(new Set());
  return (
    <ul className={`divide-y divide-edge/80 ${className}`}>
      {groups.map((g) => {
        const best = g.items[0];
        const alone = g.items.length === 1;
        // com mercados marcados no filtro, as etiquetas deles vêm primeiro (as outras continuam para comparar)
        const items = only.length ? [...g.items.filter((i) => only.includes(i.market)), ...g.items.filter((i) => !only.includes(i.market))] : g.items;
        const fav = favs.has(g.id);
        const melhor = (it: Indexed) => it === g.items[0] && !alone && !g.suspect && !g.odd.includes(it.id);
        // o mais barato (ou o único) entra sem mercado fixo: o Carrinho Inteligente compara; os outros ficam fixos no mercado
        const solto = (it: Indexed) => melhor(it) || alone;
        const qtyOf = (it: Indexed) => cartQty.get(keyOf({ g: g.id, m: solto(it) ? undefined : it.market })) ?? 0;
        return (
          <li key={g.id} className="p-3 sm:flex sm:gap-4 sm:p-4">
            <div className="hidden sm:block"><Thumb src={g.image} name={g.name} size={104} /></div>
            <div className="min-w-0 flex-1">
              <div className="flex items-start gap-2">
                <div className="sm:hidden"><Thumb src={g.image} name={g.name} size={64} /></div>
                <h3 className="min-w-0 flex-1 text-base font-bold leading-snug">{g.name}</h3>
                <button onClick={() => onFav(g.id)} aria-pressed={fav} aria-label={fav ? 'Tirar dos favoritos' : 'Favoritar'} className={`shrink-0 p-0.5 ${fav ? 'text-signal' : 'text-muted hover:text-ink'}`}>
                  <Icon name="heart" className="h-5 w-5" fill={fav} />
                </button>
              </div>
              {(g.items.some(isRx) || g.items.some((i) => i.generic)) && (
                <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                  {g.items.some((i) => i.generic) && <span className="rounded-md border border-sky/60 px-1.5 py-0.5 font-bold text-sky">Genérico</span>}
                  {g.items.some(isRx) && <span className="inline-flex items-center gap-1 text-muted" title={RX_AVISO}><Icon name="alert" className="h-3.5 w-3.5 text-gold" />{RX_AVISO}</span>}
                </p>
              )}
              {(alone || g.suspect || g.saving <= 0.004) && (
                <p className="mt-0.5 text-sm text-muted">
                  {alone ? `Por enquanto só achei no ${best.market}`
                    : g.suspect ? <b className="text-gold">Preços muito diferentes: um deles pode ser caixa ou fardo. Confira.</b>
                    : `Mesmo preço em ${g.items.length - g.odd.length} mercados`}
                </p>
              )}
              {/* no celular: etiquetas lado a lado numa linha que arrasta (a mais barata primeiro); no computador quebram linha */}
              <div className="mt-2">
                <ScrollRow as="ul" label={`Mercados de ${g.name}`} wrapOnWide className="gap-2 pb-1 sm:pb-0">
                  {items.map((it) => (
                    <li key={it.id} className="shrink-0 snap-start"><Tag g={g} it={it} best={melhor(it)} qty={qtyOf(it)} onAdd={() => onAdd(g.id, solto(it) ? undefined : it.market)} /></li>
                  ))}
                </ScrollRow>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                {hist && (
                  <button onClick={() => setOpenHist((s) => { const n = new Set(s); if (n.has(g.id)) n.delete(g.id); else n.add(g.id); return n; })}
                    aria-expanded={openHist.has(g.id)} className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-bold ${openHist.has(g.id) ? 'border-neon/70 text-neon' : 'border-edge text-muted hover:text-ink'}`}>
                    <Icon name="chart" className="h-4 w-4" />Histórico
                  </button>
                )}
                <span className="text-muted">
                  {best.validUntil ? <><Validity o={best} /> no {best.market}</> : null}
                </span>
              </div>
              {hist && openHist.has(g.id) && <HistoryPanel g={g} meta={hist} base={base} />}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
