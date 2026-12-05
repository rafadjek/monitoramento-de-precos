import { useEffect, useState } from 'react';
import { Icon } from '../components/Parts';
import { Logo } from '../components/Logo';
import { TrocaProposta } from './sua-cidade/Propostas';
import { loadStats, type SiteStats } from './stats';
import { EMAIL, WHATSAPP_TEXT, waLink } from './sua-cidade/contact';
import { DATA_BASE } from '../native';

// Página para donos de mercado (#/seu-mercado), aberta pelo anúncio do filtro de mercados.
// Regra do texto de venda: só número real dos dados, nada de cliente inventado; parceiro não compra posição no ranking.
// Preço: a combinar (nenhum valor definido pelo Rafael para mercados).
const TITLE = 'Coloque seu mercado no Bate Ofertas';
const DESC = 'Seu mercado lado a lado com os outros da cidade, para quem compara preço antes de sair de casa.';
const WA_TEXT = 'Olá! Tenho um mercado e quero que ele apareça no Bate Ofertas.\n\nNome do mercado:\nCidade:';

const GANHOS = [
  { icon: 'store', t: 'Suas ofertas na comparação', d: 'Os preços do seu mercado aparecem ao lado dos outros, em cada produto, para quem procura antes de sair de casa.' },
  { icon: 'flyer', t: 'Folheto lido todo dia', d: 'Publicou o folheto no site ou no Instagram? As ofertas entram no comparador, com a página do folheto a um toque.' },
  { icon: 'external', t: 'Cliente indo até você', d: 'Cada etiqueta leva ao produto no seu site ou ao seu folheto, e a lista de compras sai pronta no WhatsApp.' },
];
const PASSOS = [
  { t: 'Você chama', d: 'Conte o nome do mercado e a cidade.' },
  { t: 'A gente vê a fonte', d: 'Site da loja ou folheto: o que você já publica.' },
  { t: 'Entra no ar', d: 'Seu mercado passa a disputar o menor preço.' },
];

function WaIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="currentColor">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3Z" />
    </svg>
  );
}

const btnWa = 'inline-flex min-h-[3.25rem] items-center justify-center gap-2 rounded-xl bg-neon px-6 text-lg font-bold text-night hover:brightness-110';

export default function SeuMercado() {
  const [stats, setStats] = useState<SiteStats | null>(null);
  useEffect(() => {
    const old = { title: document.title, desc: document.querySelector('meta[name="description"]')?.getAttribute('content') ?? null };
    let meta = document.querySelector('meta[name="description"]');
    const created = !meta;
    if (!meta) { meta = document.createElement('meta'); meta.setAttribute('name', 'description'); document.head.appendChild(meta); }
    document.title = `${TITLE} | Bate Ofertas`;
    meta.setAttribute('content', DESC);
    return () => {
      document.title = old.title;
      if (created) meta!.remove(); else if (old.desc !== null) meta!.setAttribute('content', old.desc);
    };
  }, []);
  useEffect(() => { let on = true; loadStats(DATA_BASE).then((s) => on && setStats(s)); return () => { on = false; }; }, []);

  return (
    <div className="min-h-screen bg-night pb-24 md:pb-0">
      <header className="border-b border-edge/80 bg-night">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-2">
          <Logo href="#" label="Bate Ofertas, voltar ao comparador" />
          <a href="#" className="ml-auto inline-flex min-h-[2.75rem] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-edge px-3 text-sm font-bold text-ink/90 hover:border-sky hover:text-ink">
            <Icon name="arrow" className="h-4 w-4 rotate-180" /><span>Voltar<span className="hidden sm:inline"> ao comparador</span></span>
          </a>
        </div>
      </header>
      <TrocaProposta atual="mercado" largura="max-w-5xl" />

      <main>
        <section className="mx-auto max-w-5xl px-4 pb-10 pt-8 sm:pt-14">
          <h1 id="venda-h1" tabIndex={-1} className="max-w-3xl font-display text-[2.4rem] font-extrabold uppercase leading-[0.95] tracking-tight outline-none [text-wrap:balance] sm:text-6xl">
            Coloque seu mercado na disputa pelo <span className="text-gold">menor preço</span>
          </h1>
          <p className="mt-4 max-w-2xl text-base text-ink/85 sm:text-xl">Quem compara preço em Mauá e Ribeirão Pires vê as ofertas do seu mercado lado a lado com as outras lojas da cidade.</p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
            <a href={waLink(WA_TEXT)} target="_blank" rel="noopener noreferrer" className={btnWa}><WaIcon className="h-6 w-6" />Quero meu mercado aqui</a>
            <a href="#" className="inline-flex min-h-[3.25rem] items-center justify-center rounded-xl border border-edge px-6 font-bold text-ink hover:border-sky">Ver o comparador</a>
          </div>
        </section>

        {stats && (
          <section aria-label="Números do comparador" className="border-y border-edge bg-panel">
            <dl className="mx-auto grid max-w-5xl grid-cols-2 gap-x-6 gap-y-5 px-4 py-6 sm:grid-cols-4">
              {[
                [stats.markets.toLocaleString('pt-BR'), 'lojas com preços no site'],
                [stats.products.toLocaleString('pt-BR'), 'preços coletados'],
                [stats.groups.toLocaleString('pt-BR'), 'produtos comparados'],
                [stats.updated, 'última atualização'],
              ].map(([n, t]) => (
                <div key={t}>
                  <dt className="text-sm text-muted">{t}</dt>
                  <dd className="num mt-1 font-display text-3xl font-bold leading-none sm:text-4xl">{n}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        <section aria-labelledby="ganhos-t" className="mx-auto max-w-5xl px-4 py-12">
          <h2 id="ganhos-t" className="font-display text-3xl font-bold uppercase leading-none sm:text-4xl">O que o seu mercado ganha</h2>
          <ul className="mt-6 grid gap-x-8 gap-y-6 md:grid-cols-3">
            {GANHOS.map((g) => (
              <li key={g.t}>
                <Icon name={g.icon} className="h-7 w-7 text-gold" />
                <h3 className="mt-3 text-lg font-bold">{g.t}</h3>
                <p className="mt-1 text-ink/80">{g.d}</p>
              </li>
            ))}
          </ul>
          <p className="mt-10 flex max-w-3xl items-start gap-3 rounded-2xl border border-edge bg-panel p-4 text-ink/90">
            <Icon name="alert" className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
            <span><b>O ranking é só pelo preço.</b> Mercado parceiro não compra posição: em cada produto o mais barato aparece primeiro, sempre. É isso que faz as pessoas confiarem no comparador.</span>
          </p>
        </section>

        <section aria-labelledby="passos-t" className="border-t border-edge bg-panel/60">
          <div className="mx-auto max-w-5xl px-4 py-12">
            <h2 id="passos-t" className="font-display text-3xl font-bold uppercase leading-none sm:text-4xl">Como entrar</h2>
            <ol className="mt-6 grid gap-6 sm:grid-cols-3">
              {PASSOS.map((p, i) => (
                <li key={p.t} className="flex gap-3">
                  <span aria-hidden className="num grid h-9 w-9 shrink-0 place-items-center rounded-full border border-gold/60 font-display text-xl font-bold text-gold">{i + 1}</span>
                  <div>
                    <h3 className="text-lg font-bold leading-tight">{p.t}</h3>
                    <p className="mt-1 text-ink/80">{p.d}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-8 text-sm text-muted">Valores e formato de parceria a combinar, conforme o tamanho do mercado.</p>
          </div>
        </section>

        <section className="border-t border-edge">
          <div className="mx-auto flex max-w-5xl flex-col items-start gap-4 px-4 py-10 sm:flex-row sm:items-center">
            <p className="flex-1 font-display text-2xl font-bold uppercase leading-tight sm:text-3xl">Bora colocar seu mercado na briga?</p>
            <a href={waLink(WA_TEXT)} target="_blank" rel="noopener noreferrer" className={btnWa}><WaIcon className="h-6 w-6" />WhatsApp {WHATSAPP_TEXT}</a>
            <a href={`mailto:${EMAIL}?subject=${encodeURIComponent('Meu mercado no Bate Ofertas')}`} className="text-sm text-sky underline">{EMAIL}</a>
          </div>
        </section>
      </main>

      {/* celular: botão fixo de WhatsApp */}
      <a href={waLink(WA_TEXT)} target="_blank" rel="noopener noreferrer" aria-label="Falar no WhatsApp" className="fixed inset-x-4 bottom-4 z-40 flex min-h-[3.5rem] items-center justify-center gap-2 rounded-2xl bg-neon text-lg font-bold text-night shadow-[0_6px_20px_rgba(0,0,0,.45)] md:hidden">
        <WaIcon className="h-6 w-6" />Quero meu mercado aqui
      </a>
    </div>
  );
}
