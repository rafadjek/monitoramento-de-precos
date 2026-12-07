import { useEffect } from 'react';
import { Icon } from '../components/Parts';
import { Logo } from '../components/Logo';
import { activeEvent, endLabel, PLANS_DATA } from './sua-cidade/content';
import { CITY_ICON, PROPOSTAS } from './sua-cidade/Propostas';
import { PLANOS_MERCADO } from './seu-mercado/conteudo';

// Página do anúncio unificado ("Sua cidade ou seu mercado não está aqui?"): primeiro a pessoa escolhe o que procura,
// depois vê a proposta feita para ela (#/sua-cidade ou #/seu-mercado).
const TITLE = 'Anuncie no Bate Ofertas';

export default function Anuncie() {
  const ev = activeEvent();
  useEffect(() => {
    const old = document.title;
    document.title = `${TITLE} | Bate Ofertas`;
    return () => { document.title = old; };
  }, []);
  const extra: Record<string, string> = {
    cidade: ev ? `${ev.nome}: planos a partir de R$ ${ev.precos.start.setup}, até ${endLabel(ev)}` : `Planos a partir de R$ ${PLANS_DATA[0].setup} + mensalidade`,
    mercado: `Planos a partir de R$ ${PLANOS_MERCADO[0].mensal} por mês, sem taxa de implantação`,
  };

  return (
    <div className="min-h-screen bg-night">
      <header className="border-b border-edge/80 bg-night">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-2">
          <Logo href="#" label="Bate Ofertas, voltar ao comparador" />
          <a href="#" className="ml-auto inline-flex min-h-[2.75rem] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-edge px-3 text-sm font-bold text-ink/90 hover:border-sky hover:text-ink">
            <Icon name="arrow" className="h-4 w-4 rotate-180" /><span>Voltar<span className="hidden sm:inline"> ao comparador</span></span>
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-16 pt-8 sm:pt-14">
        <h1 id="venda-h1" tabIndex={-1} className="max-w-3xl font-display text-[2.4rem] font-extrabold italic uppercase leading-[0.92] tracking-tight outline-none [text-wrap:balance] sm:text-6xl">
          Sua cidade ou seu mercado <span className="title-fire">não está aqui?</span>
        </h1>
        <p className="mt-4 max-w-2xl text-base text-ink/85 sm:text-xl">Escolha o que você procura e veja a proposta feita para você.</p>

        <ul className="mt-8 grid gap-4 md:grid-cols-2">
          {PROPOSTAS.map((p) => (
            <li key={p.id}>
              <a href={p.href} className="group flex h-full flex-col rounded-2xl border-2 border-edge bg-panel p-5 transition-[border-color,transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-gold hover:shadow-[0_10px_28px_rgba(0,0,0,.45)] sm:p-6">
                <span className="grid h-12 w-12 place-items-center rounded-xl bg-gold/15 text-gold-ink">
                  {p.id === 'cidade'
                    ? <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d={CITY_ICON} /></svg>
                    : <Icon name="store" className="h-7 w-7" />}
                </span>
                <span className="mt-4 font-display text-[1.75rem] font-extrabold uppercase leading-[0.95] sm:text-3xl">{p.titulo}</span>
                <span className="mt-2 flex-1 text-ink/80">{p.texto}</span>
                <span className="mt-4 text-sm font-bold text-gold-ink">{extra[p.id]}</span>
                <span className="mt-4 inline-flex min-h-[3rem] items-center justify-between gap-2 rounded-xl bg-gold px-4 font-bold text-ink transition-[filter] group-hover:brightness-110">
                  Ver a proposta<Icon name="arrow" className="h-5 w-5 transition-transform group-hover:translate-x-1" />
                </span>
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-8 max-w-2xl text-sm text-muted">O ranking do comparador é só pelo preço: ninguém compra posição, nem os parceiros.</p>
      </main>
    </div>
  );
}
