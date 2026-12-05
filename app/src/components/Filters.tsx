import { useState } from 'react';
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
  idPrefix: string;
  className?: string;
};

const CURTA = 8;

export function Filters({ groups, products, selected, onChange, sort, sorts, onSort, cities, idPrefix, className = 'rounded-2xl border border-edge bg-panel p-3' }: Props) {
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
