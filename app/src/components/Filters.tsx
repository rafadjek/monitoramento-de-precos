import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon, MarketThumb } from './Parts';
import { CityPicker } from './CityPicker';
import type { Sel } from '../cities';

// Painel de filtros (coluna da esquerda no computador; no celular abre pelo botão "Filtros" acima da lista).
// Mercados com caixinha: nenhuma marcada = todos. A lista começa curta (os maiores) e "Ver mais" mostra o resto;
// mercado marcado aparece sempre, mesmo com a lista curta.
type Group = { id: string; title: string; names: string[] };
type Props = {
  groups: Group[];
  products: Map<string, number>;
  selected: string[];
  onChange: (sel: string[]) => void;
  sort: string;
  sorts: { id: string; label: string }[];
  onSort: (s: string) => void;
  cities: { available: string[]; selected: Sel; onChange: (c: Sel) => void };
  favs: { on: boolean; count: number; onChange: (on: boolean) => void };
  idPrefix: string;
  className?: string;
};

const CURTA = 8;

export function Filters({ groups, products, selected, onChange, sort, sorts, onSort, cities, favs, idPrefix, className = 'rounded-2xl border border-edge bg-panel p-3' }: Props) {
  const [all, setAll] = useState(false);
  const sel = new Set(selected);
  const total = groups.reduce((n, g) => n + g.names.length, 0);
  // lista curta: os primeiros CURTA na ordem dos grupos (cada grupo já vem do maior para o menor) + os marcados
  let vistos = 0;
  const visiveis = groups.map((g) => ({ ...g, names: g.names.filter((n) => all || vistos++ < CURTA || sel.has(n)) })).filter((g) => g.names.length);
  const toggle = (m: string) => onChange(sel.has(m) ? selected.filter((x) => x !== m) : [...selected, m]);
  const row = 'flex min-h-[2.5rem] cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1 text-sm hover:bg-sky/10 has-[:focus-visible]:bg-sky/10';
  const box = 'h-[1.15rem] w-[1.15rem] shrink-0 cursor-pointer accent-gold';

  return (
    <section aria-labelledby={`${idPrefix}-t`} className={className}>
      <div className="flex items-center gap-2 px-1">
        <h2 id={`${idPrefix}-t`} className="flex items-center gap-2 font-display text-xl font-bold leading-none"><Icon name="filter" className="h-5 w-5 text-gold" />Filtros</h2>
        {selected.length > 0 && (
          <button type="button" onClick={() => onChange([])} className="ml-auto rounded-md px-1.5 py-1 text-xs font-bold text-sky hover:bg-sky/10">Limpar mercados</button>
        )}
      </div>

      <CityPicker available={cities.available} selected={cities.selected} onChange={cities.onChange} className="mt-3" />

      <label className={`${row} mt-2 ${favs.on ? 'bg-signal/10' : ''}`}>
        <input type="checkbox" className={box} checked={favs.on} onChange={() => favs.onChange(!favs.on)} />
        <Icon name="heart" className="h-4 w-4 text-signal" fill={favs.on} />
        <span className="min-w-0 flex-1 font-bold">Só os meus favoritos</span>
        <span className="num text-[0.7rem] text-muted">{favs.count}</span>
      </label>

      <fieldset className="mt-4">
        <legend className="px-1 text-sm font-bold text-ink">Mercados</legend>
        <div className="mt-1.5">
          <label className={row}>
            <input type="checkbox" className={box} checked={selected.length === 0} onChange={() => onChange([])} />
            <span className="font-bold">Todos os mercados</span>
          </label>
          {visiveis.map((g) => (
            <div key={g.id} role="group" aria-label={g.title}>
              {groups.length > 1 && <p className="mt-2 px-2 text-[0.68rem] font-bold uppercase tracking-wide text-muted">{g.title}</p>}
              {g.names.map((m) => (
                <label key={m} className={`${row} ${sel.has(m) ? 'bg-gold/10' : ''}`}>
                  <input type="checkbox" className={box} checked={sel.has(m)} onChange={() => toggle(m)} />
                  <MarketThumb name={m} />
                  <span className="min-w-0 flex-1 truncate font-bold" title={m}>{m}</span>
                  <span className="num text-[0.7rem] text-muted">{(products.get(m) ?? 0).toLocaleString('pt-BR')}</span>
                </label>
              ))}
            </div>
          ))}
          {total > CURTA && (
            <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="mt-1 flex min-h-[2.25rem] items-center gap-2 rounded-lg px-2 text-sm font-bold text-sky hover:bg-sky/10">
              <Icon name={all ? 'minus' : 'plus'} className="h-4 w-4" />{all ? 'Ver menos' : `Ver mais (${total - CURTA})`}
            </button>
          )}
        </div>
      </fieldset>

      <label className="mt-4 block px-1 text-sm font-bold" htmlFor={`${idPrefix}-ordem`}>Ordenar por</label>
      <select id={`${idPrefix}-ordem`} value={sort} onChange={(e) => onSort(e.target.value)} className="mt-1.5 w-full rounded-xl border border-edge bg-panel2 px-3 py-2.5 font-bold text-ink">
        {sorts.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
      </select>
    </section>
  );
}

// Gaveta dos filtros no celular e em telas médias: sobe de baixo (celular) ou abre à esquerda (tablet).
// Esc, toque fora ou o botão de baixo fecham; o botão mostra quantos produtos sobram.
export function FilterSheet({ onClose, result, children }: { onClose: () => void; result: string; children: ReactNode }) {
  const dlg = useRef<HTMLDialogElement>(null);
  useEffect(() => { dlg.current?.showModal(); }, []);
  const close = () => dlg.current?.close();
  return (
    <dialog ref={dlg} onClose={onClose} onClick={(e) => { if (e.target === dlg.current) close(); }} aria-label="Filtros"
      className="mb-0 mt-auto max-h-[88dvh] w-full max-w-none flex-col overflow-hidden rounded-t-2xl border border-edge bg-panel p-0 text-ink shadow-[0_-12px_40px_rgba(0,0,0,.55)] backdrop:bg-night/80 open:flex sm:my-0 sm:ml-0 sm:mr-auto sm:h-[100dvh] sm:max-h-none sm:w-[24rem] sm:rounded-none sm:rounded-r-2xl">
      <div className="mx-auto mt-2 h-1.5 w-12 shrink-0 rounded-full bg-edge sm:hidden" aria-hidden />
      <button type="button" onClick={close} aria-label="Fechar filtros" className="absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-xl text-muted hover:bg-edge hover:text-ink">
        <Icon name="x" className="h-5 w-5" />
      </button>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3 pt-2">{children}</div>
      <div className="shrink-0 border-t border-edge p-3">
        <button type="button" onClick={close} className="h-12 w-full rounded-xl bg-gold font-display text-lg font-bold uppercase tracking-wide text-night hover:brightness-110">{result}</button>
      </div>
    </dialog>
  );
}
