import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Icon } from './Parts';
import { CHIP_CHEV, PANEL } from './CityPicker';

type Opcao = { id: string; label: string; dica?: string };

// Botão "Ordenar" da linha do título e o painel com as ordens (no lugar da lista nativa do navegador, que saía com
// contorno e cores do sistema). "Ordenar" escrito enquanto vale a ordem padrão; escolhida outra, aparece o nome dela
// com borda dourada. Setas sobem e descem, Enter escolhe, Esc fecha. O painel fica preso à barra de filtros (relative).
export function SortMenu({ value, options, onChange, padrao = 'auto' }: { value: string; options: Opcao[]; onChange: (id: string) => void; padrao?: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const itens = useRef<(HTMLButtonElement | null)[]>([]);
  const id = useId();
  const atual = options.find((o) => o.id === value);

  useEffect(() => {
    if (!open) return;
    itens.current[Math.max(0, options.findIndex((o) => o.id === value))]?.focus();
    const down = (e: Event) => { if (root.current && !root.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', down);
    return () => document.removeEventListener('pointerdown', down);
  }, [open, options, value]);

  const fechar = () => { setOpen(false); btn.current?.focus(); };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); fechar(); return; }
    const k = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0; if (!k) return;
    e.preventDefault();
    const i = itens.current.findIndex((el) => el === document.activeElement);
    itens.current[(i + k + options.length) % options.length]?.focus();
  };

  return (
    <div ref={root} className="shrink-0" onKeyDown={onKey}>
      <button ref={btn} type="button" onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open} aria-controls={id}
        aria-label={`Ordenar por: ${atual?.label ?? ''}`} title="Ordenar"
        className={`inline-flex h-11 items-center gap-1 rounded-full border bg-panel2/60 pl-2 pr-2 text-[0.82rem] font-bold text-ink hover:border-sky/60 fila:gap-1.5 fila:pl-3 fila:pr-2.5 fila:text-sm ${
          open ? 'border-sky/70 bg-sky/10' : value === padrao ? 'border-edge' : 'border-gold/60'}`}>
        <Icon name="sort" className="h-[1.1rem] w-[1.1rem] shrink-0 text-sky" />
        <span className="whitespace-nowrap">{value === padrao ? 'Ordenar' : atual?.label}</span>
        <Icon name="chev" className={`${CHIP_CHEV} ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div id={id} role="menu" aria-label="Ordenar por" className={`${PANEL} right-0 w-64`}>
          <p className="px-3 pb-1 pt-1.5 text-[0.8125rem] font-bold text-muted">Ordenar por</p>
          {options.map((o, i) => {
            const sel = o.id === value;
            return (
              <button key={o.id} ref={(el) => { itens.current[i] = el; }} type="button" role="menuitemradio" aria-checked={sel}
                onClick={() => { onChange(o.id); fechar(); }}
                className={`flex min-h-[2.75rem] w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm outline-none hover:bg-sky/10 focus-visible:bg-sky/10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold ${sel ? 'text-ink' : 'text-ink/85'}`}>
                <span className="grid h-5 w-5 shrink-0 place-items-center">{sel && <Icon name="check" className="h-5 w-5 text-gold-ink" />}</span>
                <span className="min-w-0 flex-1">
                  <span className={`block ${sel ? 'font-bold' : ''}`}>{o.label}</span>
                  {o.dica && <span className="block text-[0.8125rem] text-muted">{o.dica}</span>}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
