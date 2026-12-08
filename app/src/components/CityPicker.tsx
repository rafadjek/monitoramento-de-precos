import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from './Parts';
import { cityLabel, isAll, isChecked, toggleAll, toggleCity, type Regiao, type Sel } from '../cities';

type Props = {
  available: string[];
  selected: Sel;
  onChange: (cities: Sel) => void;
  /** classes do contêiner (cada lugar da tela ajusta a largura) */
  className?: string;
  /** painel alinhado à esquerda ou à direita do botão */
  align?: 'left' | 'right';
  /** regiões (uma por vez): cada uma compara só as cidades dela */
  regioes?: Regiao[];
  regiao?: Regiao;
  onRegiao?: (r: Regiao) => void;
};

// Botão em forma de etiqueta da barra de filtros e o painel que abre embaixo. O painel fica preso à barra
// (o contêiner da barra é o `relative`), para não sair da tela no celular.
export const CHIP = 'inline-flex h-11 w-full min-w-0 items-center gap-1 rounded-full border border-edge bg-panel2/60 pl-2 pr-1.5 text-[0.82rem] font-bold text-ink hover:border-sky/60 fila:gap-2 fila:pl-3.5 fila:pr-2.5 fila:text-sm lado:w-auto';
export const CHIP_ICON = 'h-4 w-4 shrink-0 text-sky fila:h-[1.1rem] fila:w-[1.1rem]';
export const CHIP_CHEV = 'hidden h-4 w-4 shrink-0 text-ink/70 transition-transform fila:block fila:h-5 fila:w-5'; // sem seta no celular estreito: cabem os 3 nomes
// cada etiqueta divide a largura quando os filtros ocupam uma linha só (celular e lista estreita)
export const CHIP_ROOT = 'min-w-0 flex-auto lado:flex-none';
export const PANEL = 'absolute top-full z-40 mt-2 max-w-[calc(100vw-2rem)] rounded-2xl border border-edge bg-panel p-2 shadow-[0_14px_36px_rgba(21,32,51,.18)]';

/** Botão "Minha região" com painel: a região (uma por vez) e, se ela tiver mais de uma cidade, as caixinhas das cidades.
 *  Cidades: null = todas; lista vazia = nenhuma. */
export function CityPicker({ available, selected, onChange, className = '', align = 'left', regioes = [], regiao, onRegiao }: Props) {
  const [open, setOpen] = useState(false);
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

  const row = 'flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-bold hover:bg-sky/10 focus-within:bg-sky/10';
  const box = 'h-5 w-5 shrink-0 accent-gold';
  const escolheRegiao = regioes.length > 1 && !!regiao && !!onRegiao;
  const variasCidades = available.length > 1;
  const rotulo = cityLabel(selected, available.length);
  // região de uma cidade só mostra o nome dela; com várias, "Cidades" quando estão todas marcadas
  const texto = !variasCidades && regiao ? regiao.nome : rotulo === 'Todas as cidades' ? 'Cidades' : rotulo;

  return (
    <div ref={root} className={`${CHIP_ROOT} ${className}`}>
      <button
        ref={btn}
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={id}
        aria-label={`Minha região: ${regiao && !variasCidades ? regiao.nome : rotulo}`}
        className={`${CHIP} ${open ? 'border-sky/70 bg-sky/10' : ''}`}
      >
        <Icon name="pin" className={CHIP_ICON} />
        <span className="min-w-0 flex-1 truncate text-left">{texto}</span>
        <Icon name="chev" className={`${CHIP_CHEV} ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div
          id={id}
          role="group"
          aria-label="Escolha as cidades"
          className={`${PANEL} w-72 ${align === 'right' ? 'right-0' : 'left-0'}`}
        >
          {escolheRegiao && (
            <div role="radiogroup" aria-label="Região">
              <p className="px-3 pb-1 pt-1.5 text-xs font-bold text-muted">Região</p>
              {regioes.map((r) => (
                <label key={r.id} className={row}>
                  <input type="radio" name={`${id}-regiao`} className={box} checked={r.id === regiao!.id} onChange={() => { onRegiao!(r); if (r.cidades.length === 1) setOpen(false); }} />
                  {r.nome}
                </label>
              ))}
              {variasCidades && <div className="my-1 h-px bg-edge" />}
            </div>
          )}
          {variasCidades && (
            <>
              {escolheRegiao && <p className="px-3 pb-1 pt-1.5 text-xs font-bold text-muted">Cidades de {regiao!.nome}</p>}
              <label className={row}>
                <input type="checkbox" className={box} checked={isAll(selected, available)} onChange={() => onChange(toggleAll(selected, available))} />
                Todas
              </label>
              <div className="my-1 h-px bg-edge" />
              <div className="max-h-[50vh] overflow-y-auto">
                {available.map((c) => (
                  <label key={c} className={row}>
                    <input type="checkbox" className={box} checked={isChecked(selected, c)} onChange={() => onChange(toggleCity(selected, c, available))} />
                    {c}
                  </label>
                ))}
              </div>
            </>
          )}
          <div className="my-1 h-px bg-edge" />
          <a href="#/sua-cidade" onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2.5 text-sm font-bold text-gold-ink hover:bg-gold/10 focus:bg-gold/10 focus:outline-none">
            Quero o Bate Ofertas na minha cidade →
          </a>
        </div>
      )}
    </div>
  );
}
