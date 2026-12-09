import { brl, each, type Group, type Indexed } from '../lib';
import type { CartItem } from '../cart';
import { Folheto } from './Folheto';
import { Icon, MarketLogo, Price, Thumb } from './Parts';
import { useState } from 'react';
import { ScrollRow } from './ScrollRow';
import { HistoryPanel } from './HistoryPanel';
import type { HistMeta } from '../history';
import { avisoRx, isRx } from '../pharma';
import type { Aviso } from '../alerts';
import { AvisoBotao } from './Avisos';

// Linha de produto: só os mercados que têm o produto, lado a lado, do mais barato ao mais caro (rola de lado).
// Tocar na etiqueta só seleciona (borda amarela; o verde do mais barato apaga). Quem mexe na lista é o ícone do carrinho:
// põe 1 unidade, tira se tocar de novo, e o de outra etiqueta troca o mercado. O canto abre o folheto (oferta de folheto)
// ou o produto no site do mercado.
// line: a linha da lista de cada produto (um por produto); picked: etiqueta selecionada por produto ('' = nenhuma)
type Props = {
  groups: Group[]; only: string[]; favs: Set<string>; onFav: (id: string) => void;
  line: Map<string, CartItem>; onPick: (id: string, market?: string) => void;
  picked: Record<string, string>; onSelect: (id: string, market: string) => void;
  hist: HistMeta | null; base: string; className?: string;
  avisos: Map<string, Aviso>; onAviso: (g: Group) => void;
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
    <span title={text} aria-label={text} tabIndex={0} className="ml-0.5 inline-grid h-4 w-4 cursor-help place-items-center rounded-full bg-gold text-ink"><Icon name="alert" className="h-3 w-3" /></span>
  );
}

function Tag({ g, it, best, yellow, outra, inList, qty, onSelect, onPick, onFolheto }: {
  g: Group; it: Indexed; best: boolean; yellow: boolean; outra: boolean; inList: boolean; qty: number; onSelect: () => void; onPick: () => void; onFolheto: () => void;
}) {
  const odd = g.odd.includes(it.id);
  const value = g.perUnit ? each(it) : it.price;
  const strike = !isRx(it) && it.listPrice && it.listPrice > it.price && !byQty(it) && !(g.perUnit && (it._u ?? 1) > 1) ? it.listPrice : null;
  const cond = conditionText(it, g);
  // o verde do mais barato some quando outra etiqueta está selecionada (só uma em destaque por vez)
  const verde = best && !outra; // outra: alguma etiqueta deste produto está amarela
  const cls = yellow ? 'border-gold/80 bg-gold/[.07]'
    : verde ? 'border-neon/80 bg-neon/[.09] shadow-[0_4px_14px_rgba(10,122,58,.13)]'
    : odd ? 'border-dashed border-signal/60 opacity-80 hover:opacity-100' : 'border-edge/80 bg-panel2/50 hover:border-sky/50';
  const label = inList ? `Tirar da lista: ${g.name}` : best ? `Pôr na lista (mais barato: ${it.market} ${brl(value)})` : `Pôr na lista: ${it.market} ${brl(value)}`;
  const folheto = !!(it.page && it.box);
  return (
    // tocar no corpo seleciona (o botão do carrinho e o link do canto fazem só o que é deles)
    <div onClick={(e) => { if (!(e.target as HTMLElement).closest('a,button,[tabindex]')) onSelect(); }} aria-current={yellow || undefined}
      className={`relative h-full min-w-[8.75rem] cursor-pointer select-none rounded-xl border px-3 py-2 transition-colors ${cls}`}>
      <div className="pr-8"><MarketLogo name={it.market} h="h-7" /></div>
      {folheto ? (
        <button type="button" onClick={onFolheto} aria-label={`Ver no folheto do ${it.market}`} title={`Ver no folheto do ${it.market}`}
          className="absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-lg text-muted hover:bg-sky/15 hover:text-sky">
          <Icon name="flyer" className="h-4 w-4" />
        </button>
      ) : it.productUrl && (
        <a href={it.productUrl} target="_blank" rel="noopener noreferrer" aria-label={`Ver no site do ${it.market}`} title={`Ver no site do ${it.market}`}
          className="absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-lg text-muted hover:bg-sky/15 hover:text-sky">
          <Icon name="external" className="h-4 w-4" />
        </a>
      )}
      {strike ? <s className="num mt-1 block text-[0.7rem] text-muted">{brl(strike)}</s> : <span className="mt-1 block h-[1.05rem]" aria-hidden />}
      <div className="flex items-center gap-2">
        <span className={`flex items-start ${verde ? 'text-neon' : yellow ? 'text-gold-ink' : 'text-ink'}`}>
          <Price value={value} size={best ? 'lg' : 'md'} />
          {cond && <Star text={cond} />}
        </span>
        <button type="button" onClick={onPick} aria-pressed={inList} aria-label={label} title={label}
          className={`relative ml-auto grid h-10 w-10 shrink-0 place-items-center rounded-xl transition-[filter,transform] active:scale-95 ${
            inList ? 'bg-gold text-ink hover:brightness-110' : 'border border-edge text-ink/80 hover:border-sky hover:bg-sky/10 hover:text-sky'}`}>
          <Icon name={inList ? 'check' : 'cartPlus'} className="h-5 w-5" />
          {inList && qty > 1 && <span className="num absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full border-2 border-night bg-ink px-1 text-[0.65rem] font-black text-white">{qty}</span>}
        </button>
      </div>
      <span className={`mt-0.5 block min-h-[1rem] text-[0.72rem] ${verde ? 'font-bold uppercase tracking-wide text-neon' : 'text-muted'}`}>
        {odd ? <b className="text-signal">preço fora do padrão</b> : ehPorKg(it) ? <b className="text-[0.82rem] text-gold-ink">preço do kg</b> : inList ? <b className="text-gold-ink">na sua lista</b> : best ? 'mais barato' : ''}
      </span>
    </div>
  );
}

export function ProductList({ groups, only, favs, onFav, line, onPick, picked, onSelect, hist, base, avisos, onAviso, className = '' }: Props) {
  const [openHist, setOpenHist] = useState<Set<string>>(new Set());
  const [folheto, setFolheto] = useState<{ it: Indexed; value: number } | null>(null);
  return (
    <>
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
        const ln = line.get(g.id);
        const naLista = (it: Indexed) => !!ln && (ln.m ? ln.m === it.market : solto(it));
        // selecionada: a que a pessoa tocou; sem toque, a do mercado escolhido na lista
        const sel = g.id in picked ? picked[g.id] : ln?.m ?? '';
        return (
          <li key={g.id} className="p-3 sm:flex sm:gap-4 sm:p-4">
            <div className="hidden sm:block"><Thumb src={g.image} name={g.name} size={104} /></div>
            <div className="min-w-0 flex-1">
              <div className="flex items-start gap-2">
                <div className="sm:hidden"><Thumb src={g.image} name={g.name} size={64} /></div>
                <h3 className="min-w-0 flex-1 text-base font-bold leading-snug">{g.name}</h3>
                <AvisoBotao nome={g.name} aviso={avisos.get(g.id)} onClick={() => onAviso(g)} />
                <button onClick={() => onFav(g.id)} aria-pressed={fav} aria-label={fav ? 'Tirar dos favoritos' : 'Favoritar'} className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${fav ? 'text-signal' : 'text-muted hover:text-ink'}`}>
                  <Icon name="heart" className="h-5 w-5" fill={fav} />
                </button>
              </div>
              {(g.items.some(isRx) || g.items.some((i) => i.generic)) && (
                <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                  {g.items.some((i) => i.generic) && <span className="rounded-md border border-sky/60 px-1.5 py-0.5 font-bold text-sky">Genérico</span>}
                  {avisoRx(g.items) && <span className="inline-flex items-center gap-1 text-muted" title={avisoRx(g.items) ?? ''}><Icon name="alert" className="h-3.5 w-3.5 text-gold-ink" />{avisoRx(g.items)}</span>}
                </p>
              )}
              {(alone || g.suspect || g.saving <= 0.004) && (
                <p className="mt-0.5 text-sm text-muted">
                  {alone ? `Por enquanto só achei no ${best.market}`
                    : g.suspect ? <b className="text-gold-ink">Preços muito diferentes: um deles pode ser caixa ou fardo. Confira.</b>
                    : `Mesmo preço em ${g.items.length - g.odd.length} mercados`}
                </p>
              )}
              {/* etiquetas lado a lado numa linha que rola de lado (a mais barata primeiro), no celular e no computador */}
              <div className="mt-2">
                <ScrollRow as="ul" label={`Mercados de ${g.name}`} className="gap-2 pb-1">
                  {items.map((it) => (
                    <li key={it.id} className="shrink-0 snap-start"><Tag g={g} it={it} best={melhor(it)} yellow={!!sel && sel === it.market && !melhor(it)} outra={!!sel && items.some((x) => x.market === sel && !melhor(x))} inList={naLista(it)} qty={ln?.qty ?? 0}
                      onSelect={() => onSelect(g.id, melhor(it) || sel === it.market ? '' : it.market)}
                      onPick={() => onPick(g.id, naLista(it) ? ln!.m : solto(it) ? undefined : it.market)} /* já na lista: tira (mesmo se o fixo virou o mais barato) */
                      onFolheto={() => setFolheto({ it, value: g.perUnit ? each(it) : it.price })} /></li>
                  ))}
                </ScrollRow>
              </div>
              {hist && (
                <div className="mt-2">
                  <button onClick={() => setOpenHist((s) => { const n = new Set(s); if (n.has(g.id)) n.delete(g.id); else n.add(g.id); return n; })}
                    aria-expanded={openHist.has(g.id)} className={`inline-flex min-h-[2.25rem] items-center gap-2 rounded-lg border px-3 text-[0.8125rem] font-bold transition-colors ${openHist.has(g.id) ? 'border-sky/70 bg-sky/10 text-ink' : 'border-edge text-ink/80 hover:border-sky/60 hover:text-ink'}`}>
                    <HistIcon className="h-4 w-4" />Histórico de preços do produto
                    <Icon name="chev" className={`h-4 w-4 text-muted transition-transform ${openHist.has(g.id) ? 'rotate-180' : ''}`} />
                  </button>
                </div>
              )}
              {hist && openHist.has(g.id) && <HistoryPanel g={g} meta={hist} base={base} />}
            </div>
          </li>
        );
      })}
    </ul>
    {folheto && <Folheto it={folheto.it} value={folheto.value} onClose={() => setFolheto(null)} />}
    </>
  );
}

// eixos do gráfico na cor do texto e só a linha do preço em verde
function HistIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}>
      <path d="M4 4v16h16" stroke="currentColor" />
      <path d="M7 15l4-4 3 3 5-6" stroke="#0A7A3A" />
    </svg>
  );
}
