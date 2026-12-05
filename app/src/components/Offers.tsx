import { brl, type Indexed } from '../lib';
import { Icon, MarketLogo, Price, Thumb } from './Parts';
import { ScrollRow } from './ScrollRow';

// A escolha das ofertas (mais comprados primeiro, variedade, teto de farmácia) fica em ../offers.ts, testada à parte.
export { pickOffers } from '../offers';

// Faixa no meio da lista (depois dos primeiros produtos): cartões lado a lado que arrastam, com o carrinho ao lado do preço.
export function Offers({ offers, onAdd, inList }: { offers: Indexed[]; onAdd: (o: Indexed) => void; inList: (o: Indexed) => boolean }) {
  if (!offers.length) return null;
  return (
    <section id="ofertas" className="border-y border-fire/30 bg-gradient-to-b from-fire/[.07] to-transparent px-3 py-4 sm:px-4" aria-labelledby="ofertas-t">
      <h2 id="ofertas-t" className="flex flex-wrap items-baseline gap-x-2 gap-y-1 font-display text-2xl font-bold leading-none">
        <Icon name="flame" className="h-7 w-7 self-center text-fire" fill />Ofertas do Dia
        <span className="basis-full font-sans text-xs font-normal text-muted sm:basis-auto">o que mais se compra, com desconto de verdade</span>
      </h2>
      <ScrollRow as="ul" label="Ofertas do Dia" className="mt-3 gap-2.5 pb-1">
        {offers.map((o) => {
          const on = inList(o);
          const pct = Math.round((1 - o.price / o.listPrice!) * 100);
          return (
            <li key={o.id} className="relative flex w-[10.5rem] shrink-0 snap-start flex-col rounded-xl bg-white p-2 text-night">
              <span className="absolute right-2 top-2 rounded-md bg-signal px-1.5 py-0.5 text-[0.7rem] font-bold text-white">-{pct}%</span>
              <div className="flex justify-center"><Thumb src={o.imageUrl} name={o.name} size={76} /></div>
              <p className="mt-1 line-clamp-2 min-h-[2.1em] text-[0.78rem] font-bold leading-tight" title={o.name}>{o.name}</p>
              <div className="mt-1"><MarketLogo name={o.market} h="h-5" /></div>
              <div className="mt-auto flex items-end justify-between gap-2 pt-1">
                <span>
                  <s className="num block text-[0.68rem] text-[#5f6880]">{brl(o.listPrice!)}</s>
                  <Price value={o.price} size="sm" className="text-night" />
                </span>
                <button type="button" onClick={() => onAdd(o)} disabled={on} aria-label={on ? `${o.name}: já está na sua lista` : `Pôr na lista: ${o.name}, ${brl(o.price)} no ${o.market}`} title={on ? 'Já está na sua lista' : 'Pôr na lista'}
                  className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl active:scale-95 ${on ? 'bg-gold text-night' : 'bg-sky text-white hover:brightness-110'}`}>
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
