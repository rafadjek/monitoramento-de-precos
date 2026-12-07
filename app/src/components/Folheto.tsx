import { useEffect, useRef } from 'react';
import { brl, type Indexed } from '../lib';
import { Icon, MarketLogo, Validity, imgSrc } from './Parts';

// Página do folheto com o produto marcado. O link original (post do Instagram/Facebook, imagem do encarte) nem sempre
// mostra a oferta: carrossel abre na 1ª imagem, imagem do Instagram expira. Aqui a pessoa vê de onde veio o preço.
export function Folheto({ it, value, onClose }: { it: Indexed; value: number; onClose: () => void }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const mark = useRef<HTMLDivElement>(null);
  useEffect(() => { dlg.current?.showModal(); }, []);
  const [y0, x0, y1, x1] = it.box ?? [0, 0, 1000, 1000];
  const pad = 8; // folga em volta do produto (milésimos)
  const pos = {
    top: `${Math.max(0, y0 - pad) / 10}%`, left: `${Math.max(0, x0 - pad) / 10}%`,
    height: `${(Math.min(1000, y1 + pad) - Math.max(0, y0 - pad)) / 10}%`, width: `${(Math.min(1000, x1 + pad) - Math.max(0, x0 - pad)) / 10}%`,
  };
  const social = it.productUrl && /instagram\.com|facebook\.com/.test(it.productUrl);
  return (
    <dialog ref={dlg} onClose={onClose} onClick={(e) => { if (e.target === dlg.current) dlg.current?.close(); }} aria-labelledby="folheto-t"
      className="m-auto h-[min(94dvh,64rem)] w-[min(96vw,52rem)] max-w-none flex-col overflow-hidden rounded-2xl border border-edge bg-panel p-0 text-ink shadow-[0_24px_60px_rgba(21,32,51,.28)] backdrop:bg-ink/55 open:flex">
      <div className="flex items-center gap-3 border-b border-edge px-3 py-2.5 sm:px-4">
        <MarketLogo name={it.market} h="h-7" />
        <div className="min-w-0 flex-1">
          <p id="folheto-t" className="truncate text-sm font-bold">{it.name}</p>
          <p className="text-xs text-muted"><b className="num text-neon">{brl(value)}</b> · <Validity o={it} /> · marcado no folheto</p>
        </div>
        <button type="button" onClick={() => dlg.current?.close()} aria-label="Fechar folheto" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-edge hover:text-ink">
          <Icon name="x" className="h-5 w-5" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto bg-night">
        <div className="relative mx-auto w-full max-w-[52rem] overflow-hidden">
          <img src={imgSrc(it.page!)} alt={`Folheto do ${it.market}`} className="block h-auto w-full"
            onLoad={() => mark.current?.scrollIntoView({ block: 'center' })} />
          <div ref={mark} aria-hidden className="pointer-events-none absolute rounded-md border-[3px] border-gold shadow-[0_0_0_9999px_rgba(21,32,51,.5)]" style={pos} />
        </div>
      </div>
      {it.productUrl && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-edge px-3 py-2.5 text-xs text-muted sm:px-4">
          <span>{social ? 'Publicado pelo mercado nas redes sociais.' : 'Folheto publicado pelo mercado.'}</span>
          <a href={it.productUrl} target="_blank" rel="noopener noreferrer" className="ml-auto inline-flex min-h-[2.5rem] items-center gap-1.5 rounded-lg border border-sky/60 px-3 font-bold text-sky hover:bg-sky/10">
            {social ? 'Abrir o post original' : 'Abrir o original'}<Icon name="external" className="h-4 w-4" />
          </a>
        </div>
      )}
    </dialog>
  );
}
