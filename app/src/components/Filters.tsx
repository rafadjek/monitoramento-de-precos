import { useEffect, useId, useRef, useState } from 'react';
import { Icon, MarketThumb } from './Parts';
import { CHIP, CHIP_ROOT, CityPicker, PANEL } from './CityPicker';
import type { Sel } from '../cities';

// Barra de filtros acima das categorias: duas etiquetas lado a lado (região e mercados), cada uma abre um painel.
// Mercados com caixinha: nenhuma marcada = todos. A lista começa curta (os maiores) e "Ver mais" mostra o resto;
// mercado marcado aparece sempre, mesmo com a lista curta. No fim do painel, o anúncio para donos de mercado.
type Group = { id: string; title: string; names: string[] };
type Props = {
  groups: Group[];
  products: Map<string, number>;
  selected: string[];
  onChange: (sel: string[]) => void;
  cities: { available: string[]; selected: Sel; onChange: (c: Sel) => void };
  className?: string;
};

const CURTA = 5;

function MarketPicker({ groups, products, selected, onChange }: Omit<Props, 'cities' | 'className'>) {
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const down = (e: Event) => { if (root.current && !root.current.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus(); } };
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('keydown', key); };
  }, [open]);

  const sel = new Set(selected);
  const total = groups.reduce((n, g) => n + g.names.length, 0);
  let vistos = 0; // lista curta: os primeiros CURTA na ordem dos grupos (cada grupo já vem do maior para o menor) + os marcados
  const visiveis = groups.map((g) => ({ ...g, names: g.names.filter((n) => all || vistos++ < CURTA || sel.has(n)) })).filter((g) => g.names.length);
  const toggle = (m: string) => onChange(sel.has(m) ? selected.filter((x) => x !== m) : [...selected, m]);
  const label = !selected.length ? 'Todos' : selected.length === 1 ? selected[0] : `${selected.length} escolhidos`;
  const row = 'flex min-h-[2.75rem] cursor-pointer items-center gap-3 rounded-lg px-2.5 py-1 text-sm hover:bg-sky/10 has-[:focus-visible]:bg-sky/10';
  const box = 'h-[1.15rem] w-[1.15rem] shrink-0 cursor-pointer accent-gold';

  return (
    <div ref={root} className={`${CHIP_ROOT} sm:relative`}>
      <button ref={btn} type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={id}
        className={`${CHIP} ${open ? 'border-sky/70 bg-sky/10' : selected.length ? 'border-gold/60' : ''}`}>
        <Icon name="store" className="h-[1.1rem] w-[1.1rem] shrink-0 text-sky" />
        <span className="min-w-0 flex-1 truncate text-left">{selected.length ? <><span className="hidden font-normal text-ink/70 sm:inline">Mercados: </span>{label}</> : <><span className="sm:hidden">Mercados</span><span className="hidden sm:inline"><span className="font-normal text-ink/70">Mercados:</span> Todos</span></>}</span>
        <Icon name="chev" className={`h-5 w-5 shrink-0 text-ink/70 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div id={id} role="group" aria-label="Escolha os mercados" className={`${PANEL} left-0 flex max-h-[min(34rem,70vh)] w-[23rem] flex-col`}>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <label className={`${row} font-bold`}>
              <input type="checkbox" className={box} checked={selected.length === 0} onChange={() => onChange([])} />
              Todos os mercados
            </label>
            {visiveis.map((g) => (
              <div key={g.id} role="group" aria-label={g.title}>
                {groups.length > 1 && <p className="mt-2 px-2.5 text-[0.7rem] font-bold uppercase tracking-wide text-muted">{g.title}</p>}
                {g.names.map((m) => (
                  <label key={m} className={`${row} ${sel.has(m) ? 'bg-gold/[.07]' : ''}`}>
                    <input type="checkbox" className={box} checked={sel.has(m)} onChange={() => toggle(m)} />
                    <MarketThumb name={m} />
                    <span className="min-w-0 flex-1 truncate font-bold" title={m}>{m}</span>
                    <span className="num text-xs text-muted">{(products.get(m) ?? 0).toLocaleString('pt-BR')}</span>
                  </label>
                ))}
              </div>
            ))}
            {total > CURTA && (
              <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="mt-1 flex min-h-[2.5rem] w-full items-center gap-2 rounded-lg px-2.5 text-sm font-bold text-sky hover:bg-sky/10">
                <Icon name="chev" className={`h-5 w-5 transition-transform ${all ? 'rotate-180' : ''}`} />{all ? 'Ver menos' : `Ver mais (${total - CURTA})`}
              </button>
            )}
          </div>
          {/* anúncio para quem tem mercado: leva à página própria (#/seu-mercado) */}
          <a href="#/seu-mercado" onClick={() => setOpen(false)} className="mt-2 flex shrink-0 items-center gap-3 rounded-xl border border-dashed border-gold/50 px-3 py-2.5 hover:bg-gold/[.06]">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-gold/15 text-gold"><Icon name="store" className="h-5 w-5" /></span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block text-[0.68rem] font-bold uppercase tracking-wide text-muted">Anúncio</span>
              <span className="block text-sm font-bold">Seu mercado aqui</span>
              <span className="block text-xs text-ink/70">Apareça para quem compara preço na cidade</span>
            </span>
            <Icon name="arrow" className="h-4 w-4 shrink-0 text-gold" />
          </a>
          {selected.length > 0 && (
            <button type="button" onClick={() => onChange([])} className="mt-1 min-h-[2.5rem] shrink-0 rounded-lg text-sm font-bold text-sky hover:bg-sky/10">Limpar mercados</button>
          )}
        </div>
      )}
    </div>
  );
}

export function FilterBar({ cities, className = '', ...markets }: Props) {
  return (
    <div role="group" aria-label="Filtros" className={`relative flex items-center gap-2 ${className}`}>
      <CityPicker available={cities.available} selected={cities.selected} onChange={cities.onChange} />
      <MarketPicker {...markets} />
    </div>
  );
}
