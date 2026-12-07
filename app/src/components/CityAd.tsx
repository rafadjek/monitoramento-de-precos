import { useState } from 'react';
import { Icon } from './Parts';
import { activeEvent, endLabel } from '../pages/sua-cidade/content';

const KEY = 'bo:cityad-fechado';
const HREF = '#/anuncie'; // escolha entre as duas propostas (cidade ou mercado)
const TAPE = 'repeating-linear-gradient(-45deg, #ffc21a 0 14px, #152033 14px 28px)';

function wasClosed() { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } }

// Cartão de anúncio ao lado da lista (compacto no celular, fechável e lembrado no navegador)
export function CityAdCard() {
  const [closed, setClosed] = useState(wasClosed);
  if (closed) return null;
  const ev = activeEvent();
  const close = () => { setClosed(true); try { localStorage.setItem(KEY, '1'); } catch { /* sem armazenamento: some só nesta visita */ } };
  return (
    <aside aria-label="Anúncio: Bate Ofertas para a sua cidade ou o seu mercado" className="relative rounded-2xl border border-edge bg-panel p-4 pr-10">
      <p className="text-[0.68rem] font-bold uppercase tracking-wider text-muted">Anúncio{ev && <span className="text-fire"> · {ev.nome} até {endLabel(ev)}</span>}</p>
      <p className="mt-1 font-display text-xl font-bold uppercase leading-tight text-ink">Sua cidade ou seu mercado não está aqui?</p>
      <p className="mt-1 text-sm text-ink/75">Leve o Bate Ofertas para a sua cidade ou coloque as ofertas da sua loja na comparação.{ev && <b className="text-fire"> Planos de {ev.nome} a partir de R$ {ev.precos.start.setup}, até {endLabel(ev)}.</b>}</p>
      <a href={HREF} className="mt-3 inline-flex min-h-[2.5rem] items-center gap-1.5 rounded-xl border border-gold/60 px-3 text-sm font-bold text-gold-ink hover:bg-gold/10">
        Ver as propostas<Icon name="arrow" className="h-4 w-4" />
      </a>
      <button type="button" onClick={close} aria-label="Fechar anúncio" className="absolute right-1 top-1 grid h-10 w-10 place-items-center rounded-lg text-muted hover:text-ink">
        <Icon name="x" className="h-4 w-4" />
      </button>
    </aside>
  );
}

// Chamada curta no cabeçalho do celular, logo ao lado do nome: megafone e "Anuncie" (abaixo de 360 px, só o megafone, para caber até em 320 px)
export function CityAdChip({ className = '' }: { className?: string }) {
  return (
    <a href={HREF} aria-label="Anuncie no Bate Ofertas: sua cidade ou seu mercado" className={`flex h-11 min-w-[2.5rem] shrink-0 flex-col items-center justify-center rounded-lg border border-gold/50 px-1.5 leading-none text-gold-ink hover:bg-gold/10 ${className}`}>
      <Icon name="megafone" className="h-5 w-5" />
      <span className="mt-0.5 text-[0.8125rem] font-bold max-[359px]:hidden">Anuncie</span>
    </a>
  );
}

// Faixa grande antes do rodapé
export function CityAdBanner() {
  const ev = activeEvent();
  return (
    <section aria-labelledby="cityad-t" className="mt-2">
      <div aria-hidden className="h-3" style={{ background: TAPE }} />
      <div className="border-b border-edge bg-panel/95">
        <div className="mx-auto grid max-w-[1400px] items-center gap-6 px-4 py-10 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:py-14">
          <div>
            <p className="inline-block rounded-full border border-gold/60 px-3 py-0.5 text-xs font-bold uppercase tracking-wider text-gold-ink">Anúncio</p>
            <h2 id="cityad-t" className="mt-3 font-display text-[2.4rem] font-extrabold italic uppercase leading-[0.9] tracking-tight sm:text-6xl">
              Sua cidade ou seu mercado <span className="title-fire">não está aqui?</span>
            </h2>
            <p className="mt-4 max-w-xl text-lg text-ink/90">Escolha o seu caminho: um comparador de preços seu, na sua cidade, ou as ofertas da sua loja aqui, lado a lado com as outras.</p>
            {ev && <p className="mt-3 inline-block rounded-full bg-fire px-3 py-1 text-sm font-bold text-white">🔥 {ev.nome}: planos a partir de R$ {ev.precos.start.setup}, oferta até {endLabel(ev)}</p>}
            <a href={HREF} className="mt-6 inline-flex min-h-[3.25rem] items-center justify-center gap-2 rounded-xl bg-gold px-6 text-lg font-bold text-ink hover:brightness-110">
              Ver as propostas <Icon name="arrow" className="h-5 w-5" />
            </a>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 md:grid-cols-1">
            {[
              { href: '#/sua-cidade', t: 'Para a sua cidade', d: 'Um site seu, com a sua marca, que vira o lugar onde a cidade confere preço.' },
              { href: '#/seu-mercado', t: 'Para o seu mercado', d: 'As ofertas da sua loja na comparação, para quem procura antes de sair de casa.' },
            ].map((o) => (
              <li key={o.href}>
                <a href={o.href} className="group flex items-center gap-4 rounded-xl border border-edge bg-night/40 p-4 transition-colors hover:border-gold">
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-2xl font-extrabold italic uppercase leading-none text-ink">{o.t}</span>
                    <span className="mt-1 block text-sm text-ink/80">{o.d}</span>
                  </span>
                  <Icon name="arrow" className="h-5 w-5 shrink-0 text-gold-ink transition-transform group-hover:translate-x-1" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
