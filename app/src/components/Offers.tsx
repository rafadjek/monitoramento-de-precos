import { brl, type Indexed } from '../lib';
import { Icon, MarketLogo, Price, Thumb } from './Parts';
import { ScrollRow } from './ScrollRow';

// A escolha das ofertas (mais comprados primeiro, variedade, teto de farmácia) fica em ../offers.ts, testada à parte.
export { pickOffers } from '../offers';

// Faixa no meio da lista (depois dos primeiros produtos): cartões lado a lado que arrastam, com o carrinho ao lado do preço.
type Props = { offers: Indexed[]; onAdd: (o: Indexed) => void; inList: (o: Indexed) => boolean; className?: string };

export function Offers({ offers, onAdd, inList, className = '' }: Props) {
  if (!offers.length) return null;
  return (
    <section id="ofertas" className={`border-y border-edge/80 bg-panel2/30 px-3 py-4 sm:px-4 ${className}`} aria-labelledby="ofertas-t">
      <h2 id="ofertas-t" className="flex flex-wrap items-baseline gap-x-2 gap-y-1 font-display text-2xl font-bold leading-none">
        <Icon name="flame" className="h-7 w-7 self-center text-fire" fill />Ofertas do Dia
        <span className="basis-full font-sans text-xs font-normal text-muted sm:basis-auto">o que mais se compra, com desconto de verdade</span>
      </h2>
      <ScrollRow as="ul" label="Ofertas do Dia" className="mt-3 gap-2.5 pb-1">
        {offers.map((o) => {
          const on = inList(o);
          const pct = Math.round((1 - o.price / o.listPrice!) * 100);
          return (
            <li key={o.id} className="relative flex w-[10.5rem] shrink-0 snap-start flex-col rounded-xl border border-edge bg-panel2/60 p-2">
              <span className="absolute right-2 top-2 rounded-md bg-fire px-1.5 py-0.5 text-[0.7rem] font-bold text-night">-{pct}%</span>
              <div className="flex justify-center"><Thumb src={o.imageUrl} name={o.name} size={76} /></div>
              <p className="mt-1 line-clamp-2 min-h-[2.1em] text-[0.78rem] font-bold leading-tight" title={o.name}>{o.name}</p>
              <div className="mt-1"><MarketLogo name={o.market} h="h-5" /></div>
              <div className="mt-auto flex items-end justify-between gap-2 pt-1">
                <span>
                  <s className="num block text-[0.68rem] text-muted">{brl(o.listPrice!)}</s>
                  <Price value={o.price} size="sm" />
                </span>
                <button type="button" onClick={() => onAdd(o)} disabled={on} aria-label={on ? `${o.name}: já está na sua lista` : `Pôr na lista: ${o.name}, ${brl(o.price)} no ${o.market}`} title={on ? 'Já está na sua lista' : 'Pôr na lista'}
                  className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl active:scale-95 ${on ? 'bg-gold text-night' : 'border border-edge text-ink/80 hover:border-sky hover:text-sky'}`}>
                  <Icon name={on ? 'check' : 'cartPlus'} className="h-5 w-5" />
                </button>
              </div>
            </li>
          );
        })}
      </ScrollRow>
    </section>
  );
}

// Computador largo: as mesmas ofertas numa coluna à esquerda, em linhas compactas (foto, nome, mercado, preço).
export function OffersColumn({ offers, onAdd, inList }: Omit<Props, 'className'>) {
  if (!offers.length) return null;
  return (
    <section aria-labelledby="ofertas-col-t" className="rounded-2xl border border-edge bg-panel">
      <h2 id="ofertas-col-t" tabIndex={-1} className="flex items-center gap-2 px-3.5 pb-1 pt-3.5 font-display text-xl font-bold leading-none outline-none focus-visible:text-gold">
        <Icon name="flame" className="h-5 w-5 text-fire" fill />Ofertas do Dia
      </h2>
      <p className="px-3.5 text-xs text-muted">o que mais se compra, com desconto de verdade</p>
      <ul className="mt-2 divide-y divide-edge/60">
        {offers.map((o) => {
          const on = inList(o);
          const pct = Math.round((1 - o.price / o.listPrice!) * 100);
          return (
            <li key={o.id} className="flex items-center gap-2.5 px-3 py-2.5">
              <Thumb src={o.imageUrl} name={o.name} size={48} />
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-[0.78rem] font-bold leading-tight" title={o.name}>{o.name}</p>
                <div className="mt-1 flex items-center gap-1.5">
                  <MarketLogo name={o.market} h="h-4" />
                  <span className="text-[0.7rem] font-bold text-fire">-{pct}%</span>
                </div>
                <p className="mt-0.5 flex items-baseline gap-1.5">
                  <Price value={o.price} size="sm" />
                  <s className="num text-[0.68rem] text-muted">{brl(o.listPrice!)}</s>
                </p>
              </div>
              <button type="button" onClick={() => onAdd(o)} disabled={on} aria-label={on ? `${o.name}: já está na sua lista` : `Pôr na lista: ${o.name}, ${brl(o.price)} no ${o.market}`} title={on ? 'Já está na sua lista' : 'Pôr na lista'}
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg active:scale-95 ${on ? 'bg-gold text-night' : 'border border-edge text-ink/80 hover:border-sky hover:text-sky'}`}>
                <Icon name={on ? 'check' : 'cartPlus'} className="h-[1.1rem] w-[1.1rem]" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
