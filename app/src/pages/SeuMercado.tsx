import { useEffect, useState, type ReactNode } from 'react';
import { Icon, MarketLogo } from '../components/Parts';
import { Logo } from '../components/Logo';
import { TrocaProposta } from './sua-cidade/Propostas';
import { loadStats, type SiteStats } from './stats';
import { EMAIL, WHATSAPP_TEXT, waLink } from './sua-cidade/contact';
import { DUVIDAS_MERCADO, MSG_MERCADO, PASSOS_MERCADO, PLANOS_MERCADO, type PlanoMercado } from './seu-mercado/conteudo';
import { FormMercado } from './seu-mercado/Form';
import { DATA_BASE } from '../native';

// Página para donos de mercado (#/seu-mercado), aberta pelo anúncio "Sua cidade ou seu mercado não está aqui?".
// Mesma estrutura da página de cidade: abertura com a disputa de etiquetas (o seu mercado passa para o primeiro lugar
// quando o preço ganha), números reais e os concorrentes que já estão no site (lidos de data/index.json), ganhos,
// regra do ranking, passos, planos, dúvidas, formulário. Texto e preços em seu-mercado/conteudo.ts.
const BASE = import.meta.env.BASE_URL;
const TITLE = 'Coloque seu mercado no Bate Ofertas';
const DESC = 'Seu mercado lado a lado com Atacadão, Extra, Nagumo e os outros de Mauá e Ribeirão Pires. Planos a partir de R$ 59 por mês.';
const MENOR = PLANOS_MERCADO[0].mensal;

const btnWa = 'inline-flex min-h-[3.25rem] items-center justify-center gap-2 rounded-xl bg-neon px-6 text-lg font-bold text-night shadow-neon hover:brightness-110';
const btnGhost = 'inline-flex min-h-[3.25rem] items-center justify-center rounded-xl border-2 border-ink/40 px-6 text-lg font-bold text-ink hover:border-gold hover:text-gold';
const h2 = 'font-display text-[1.9rem] font-extrabold italic uppercase leading-[0.95] tracking-tight sm:text-4xl';
// Âncora interna: a rota é por hash, então "#planos" tiraria o visitante desta página
const goTo = (id: string) => (e: { preventDefault: () => void }) => {
  e.preventDefault();
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  document.getElementById(id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
};

function WaIcon({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="currentColor">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3Z" />
    </svg>
  );
}
function WaButton({ text, children, className = btnWa }: { text?: string; children: ReactNode; className?: string }) {
  return <a href={waLink(text ?? MSG_MERCADO)} target="_blank" rel="noopener noreferrer" className={className}><WaIcon />{children}</a>;
}
const Tape = () => <div aria-hidden className="h-3" style={{ background: 'repeating-linear-gradient(-45deg, #ffc21a 0 14px, #060b1a 14px 28px)' }} />;

function Section({ id, tone = 'dark', children }: { id?: string; tone?: 'dark' | 'panel'; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-t` : undefined} className={`scroll-mt-16 ${tone === 'panel' ? 'border-y border-edge bg-panel/90' : ''}`}>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:py-14">{children}</div>
    </section>
  );
}

// A disputa: um produto com três etiquetas como no comparador. Ao abrir, a do "seu mercado" sai do último lugar e
// passa para o primeiro, verde (index.css: .disputa-*). Ilustração: preços e nomes de exemplo, sem mercado real.
function Disputa() {
  const tags = [
    { n: 'Seu mercado', p: '6,49', seu: true },
    { n: 'Mercado A', p: '6,99' },
    { n: 'Mercado B', p: '7,45' },
  ];
  return (
    <figure className="relative mx-auto w-full max-w-[30rem]">
      <div className="rounded-2xl border border-edge bg-panel p-3 shadow-[0_18px_44px_rgba(0,0,0,.5)] sm:p-4">
        <div className="flex items-center gap-3">
          <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white/95">
            <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" strokeWidth={1.6} strokeLinejoin="round">
              <path d="M9 2.5h6v2.5l2 2.5V20a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 20V7.5L9 5V2.5Z" fill="#ffd23a" stroke="#c48a00" />
              <path d="M7 11h10v6H7z" fill="#fff6c8" stroke="#c48a00" />
            </svg>
          </span>
          <div className="min-w-0">
            <p className="truncate font-bold leading-tight">Óleo de soja 900 ml</p>
            <p className="text-sm text-muted">3 mercados · o mais barato primeiro</p>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2" role="list" aria-label="Preços do produto, do mais barato ao mais caro">
          {tags.map((t) => (
            <div key={t.n} role="listitem" className={`flex min-w-0 flex-col justify-between rounded-xl border px-2 py-2 sm:px-3 ${t.seu ? 'disputa-seu border-neon/80 bg-[#0e2735]' : 'disputa-outro border-edge/80 bg-panel2'}`}>
              <p className={`text-[0.8125rem] font-bold leading-tight sm:text-sm ${t.seu ? 'text-gold' : 'text-ink/80'}`}>{t.n}</p>
              <p className={`num mt-1 flex items-start font-display font-bold leading-none ${t.seu ? 'text-neon' : 'text-ink'}`}>
                <span className="mt-0.5 text-[0.7rem]">R$</span><span className={t.seu ? 'text-[1.75rem] sm:text-3xl' : 'text-2xl sm:text-[1.65rem]'}>{t.p}</span>
              </p>
              <p className={`mt-1 text-[0.8125rem] font-bold leading-tight ${t.seu ? 'text-neon' : 'text-transparent'}`} aria-hidden={!t.seu}>{t.seu ? 'mais barato' : '-'}</p>
            </div>
          ))}
        </div>
      </div>
      <figcaption className="mt-2 text-center text-[0.8125rem] text-muted">Ilustração: é assim que o cliente vê o seu preço quando ele ganha.</figcaption>
    </figure>
  );
}

function Stat({ big, small }: { big: string; small: string }) {
  return (
    <div className="min-w-0">
      <div className="num font-display text-3xl font-extrabold italic leading-none text-neon sm:text-5xl">{big}</div>
      <div className="mt-1 text-sm text-ink/85">{small}</div>
    </div>
  );
}

function CartaoPlano({ p }: { p: PlanoMercado }) {
  const wa = `Olá! Tenho um mercado e quero o plano ${p.nome} do Bate Ofertas.\n\nNome do mercado:\nCidade:`;
  return (
    <article className={`relative flex flex-col rounded-3xl border-2 p-5 ${p.destaque ? 'border-gold bg-panel2 shadow-[0_0_0_1px_rgba(255,194,26,.5),0_10px_34px_rgba(255,194,26,.18)]' : 'border-edge bg-panel'}`}>
      {p.destaque && <span className="absolute -top-4 left-5 rounded-full bg-gold px-4 py-1 text-sm font-bold text-night">Mais escolhido</span>}
      <h3 className="font-display text-3xl font-extrabold italic uppercase leading-none">{p.nome}</h3>
      <p className="mt-1 text-sm text-muted">{p.para}</p>
      <div className="mt-4 border-t-2 border-dashed border-edge pt-3">
        <p className="text-sm text-muted">{p.aPartir ? 'Por mês, a partir de' : 'Por mês'}</p>
        <p className="num flex items-start font-display font-extrabold italic leading-none text-neon">
          <span className="mt-2 text-2xl">R$</span><span className="text-6xl">{p.mensal}</span>
        </p>
        <p className="mt-2 text-sm text-ink/80">Sem taxa de implantação</p>
      </div>
      <ul className="mt-4 flex-1 space-y-2 text-[0.95rem]">
        {p.itens.map((i) => (
          <li key={i} className="flex gap-2.5"><Icon name="check" className="mt-0.5 h-5 w-5 shrink-0 text-neon" /><span>{i}</span></li>
        ))}
      </ul>
      <WaButton text={wa} className={`mt-5 ${p.destaque ? btnWa : 'inline-flex min-h-[3.25rem] items-center justify-center gap-2 rounded-xl border-2 border-neon/70 px-5 font-bold text-neon hover:bg-neon/10'}`}>Quero o {p.nome}</WaButton>
    </article>
  );
}

const GANHOS = [
  { icon: 'cart', t: 'Cliente que já decidiu comprar', d: 'Quem abre o comparador está escolhendo onde fazer a compra de hoje. Quando o seu preço ganha, a etiqueta fica verde e o seu mercado vem primeiro.' },
  { icon: 'flyer', t: 'Seu folheto trabalhando todo dia', d: 'Publicou no Instagram, no Facebook ou no site? As ofertas entram sozinhas, com a página do folheto a um toque do cliente.' },
  { icon: 'split', t: 'Lista de compras apontando para você', d: 'O Carrinho Inteligente monta a lista no mercado mais barato. Quando é o seu, a pessoa sai de casa com a lista pronta para a sua loja.' },
  { icon: 'chart', t: 'Saber onde você ganha e onde perde', d: 'Com os preços de todos lado a lado, o relatório mostra produto a produto onde você é o mais barato da cidade e onde dá para ajustar.' },
];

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
  useEffect(() => { document.getElementById('venda-h1')?.focus({ preventScroll: true }); }, []);
  useEffect(() => { let on = true; loadStats(DATA_BASE).then((s) => on && setStats(s)); return () => { on = false; }; }, []);
  const redes = stats?.redes.slice(0, 8) ?? [];

  return (
    <div className="min-h-screen pb-24 md:pb-0" style={{ background: `linear-gradient(180deg, rgba(6,11,26,.35) 0, rgba(6,11,26,.85) 420px, #060b1a 620px), url(${BASE}fundo.webp) top center / max(1500px, 100%) auto no-repeat, #060b1a` }}>
      <header className="border-b border-edge/80 bg-night/90">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2">
          <Logo href="#" label="Bate Ofertas, voltar ao comparador" />
          <a href="#" className="ml-auto inline-flex min-h-[2.75rem] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-edge px-3 text-sm font-bold text-ink/90 hover:border-sky hover:text-ink">
            <Icon name="arrow" className="h-4 w-4 rotate-180" /><span>Voltar<span className="hidden sm:inline"> ao comparador</span></span>
          </a>
        </div>
      </header>
      <TrocaProposta atual="mercado" />

      <main>
        {/* abertura: a promessa e a disputa de etiquetas */}
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 pb-10 pt-6 sm:pt-10 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:gap-10">
          <div>
            <h1 id="venda-h1" tabIndex={-1} className="font-display text-[2.3rem] font-extrabold italic uppercase leading-[0.9] tracking-tight outline-none [text-wrap:balance] sm:text-6xl lg:text-7xl">
              Seu mercado na disputa pelo <span className="title-fire">menor preço</span>
            </h1>
            <p className="mt-4 max-w-xl text-base text-ink/90 sm:text-xl">Quem compara preço em Mauá e Ribeirão Pires vê o seu mercado lado a lado com os grandes. Se o seu preço é o menor, você aparece primeiro.</p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <WaButton>Quero meu mercado aqui</WaButton>
              <a href="#/seu-mercado" onClick={goTo('planos')} className={btnGhost}>Ver os planos</a>
            </div>
            <p className="mt-4 text-sm text-ink/80">A partir de <b className="text-gold">R$ {MENOR} por mês</b>, sem taxa de implantação e sem fidelidade.</p>
          </div>
          <Disputa />
        </div>
        <Tape />

        {/* números reais e concorrentes que já estão no site */}
        {stats && (
          <section aria-label="O comparador hoje" className="border-b border-edge bg-panel/90">
            <div className="mx-auto max-w-6xl px-4 py-6">
              <div className="grid grid-cols-2 gap-x-4 gap-y-5 lg:grid-cols-4">
                <Stat big={stats.markets.toLocaleString('pt-BR')} small="lojas com preços no site" />
                <Stat big={stats.products.toLocaleString('pt-BR')} small="preços lidos" />
                <Stat big={stats.groups.toLocaleString('pt-BR')} small="produtos comparados entre lojas" />
                <Stat big={stats.updated} small="última atualização" />
              </div>
              {redes.length > 0 && (
                <div className="mt-6 border-t border-edge pt-5">
                  <p className="font-bold">Seu cliente já compara você com:</p>
                  <ul className="mt-3 flex flex-wrap items-center gap-2" aria-label="Lojas que já estão no comparador">
                    {redes.map((n) => <li key={n}><MarketLogo name={n} h="h-9" /></li>)}
                    {stats.bairro > 0 && <li className="rounded-md border border-edge px-2.5 py-1.5 text-sm font-bold text-ink/85">+ {stats.bairro} mercados e lojas de bairro</li>}
                  </ul>
                </div>
              )}
              <p className="mt-4 text-sm text-muted">Números lidos agora dos dados publicados. <a href="#" className="text-sky underline">Abrir o comparador e conferir</a></p>
            </div>
          </section>
        )}

        {/* o que o mercado ganha */}
        <Section id="ganhos">
          <div className="grid gap-8 md:grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)] md:gap-12">
            <div className="md:sticky md:top-8 md:self-start">
              <h2 id="ganhos-t" className={h2}>Quem compara, compra de <span className="title-fire">quem ganha</span></h2>
              <p className="mt-4 max-w-md text-ink/85 sm:text-lg">O comparador não traz curioso: traz quem já vai fazer a compra e só quer saber onde. Estar fora da comparação é deixar esse cliente para o concorrente.</p>
            </div>
            <ul className="divide-y divide-edge border-y border-edge">
              {GANHOS.map((g) => (
                <li key={g.t} className="flex gap-4 py-5">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gold/15 text-gold"><Icon name={g.icon} className="h-6 w-6" /></span>
                  <div>
                    <h3 className="text-lg font-bold leading-tight">{g.t}</h3>
                    <p className="mt-1 text-ink/80">{g.d}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Section>

        {/* a regra que dá confiança */}
        <section aria-labelledby="regra-t" className="border-y border-gold/40 bg-gradient-to-r from-gold/[.08] via-panel to-panel">
          <div className="mx-auto grid max-w-6xl items-center gap-4 px-4 py-8 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-6">
            <Icon name="crown" className="h-12 w-12 text-gold" />
            <div>
              <h2 id="regra-t" className="font-display text-2xl font-extrabold uppercase leading-tight sm:text-3xl">O ranking é só pelo preço. Ninguém compra o primeiro lugar.</h2>
              <p className="mt-1 max-w-3xl text-ink/85">Nem os parceiros. É por isso que as pessoas confiam no comparador, e é essa confiança que leva o cliente até a sua loja quando o seu preço ganha.</p>
            </div>
          </div>
        </section>

        {/* como entrar */}
        <Section id="como" tone="panel">
          <h2 id="como-t" className={h2}>Como entrar</h2>
          <ol className="mt-6 grid gap-6 sm:grid-cols-3">
            {PASSOS_MERCADO.map((p, i) => (
              <li key={p.t} className="flex gap-3">
                <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gold font-display text-xl font-extrabold italic text-night">{i + 1}</span>
                <div>
                  <h3 className="font-display text-xl font-bold leading-none">{p.t}</h3>
                  <p className="mt-1 text-sm text-ink/90">{p.d}</p>
                </div>
              </li>
            ))}
          </ol>
        </Section>

        {/* planos */}
        <Section id="planos">
          <h2 id="planos-t" className={h2}>Planos</h2>
          <p className="mt-2 max-w-3xl text-sm text-ink/90 sm:text-base">Mensal, sem taxa de implantação e sem fidelidade. Em todos os planos o seu preço disputa de igual para igual: o plano muda o que você ganha em volta, nunca a posição.</p>
          <div className="mt-8 grid gap-8 lg:grid-cols-3 lg:items-stretch">
            {PLANOS_MERCADO.map((p) => <CartaoPlano key={p.id} p={p} />)}
          </div>
        </Section>

        {/* dúvidas */}
        <Section id="duvidas" tone="panel">
          <h2 id="duvidas-t" className={h2}>Perguntas rápidas</h2>
          <div className="mt-5 max-w-3xl divide-y divide-edge rounded-2xl border border-edge bg-night/60">
            {DUVIDAS_MERCADO.map((f) => (
              <details key={f.q} className="group px-4 py-2 open:bg-panel2/60">
                <summary className="flex min-h-[2.75rem] cursor-pointer list-none items-center justify-between gap-4 font-bold [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <Icon name="plus" className="h-5 w-5 shrink-0 text-gold transition-transform group-open:rotate-45" />
                </summary>
                <p className="mb-2 max-w-2xl text-sm text-ink/90 sm:text-base">{f.a}</p>
              </details>
            ))}
          </div>
        </Section>

        {/* formulário */}
        <Section id="contato">
          <h2 id="contato-t" className={h2}>Conte do seu mercado</h2>
          <div className="mt-5 rounded-3xl border-2 border-edge bg-panel/80 p-4 sm:p-6">
            <FormMercado />
          </div>
        </Section>

        {/* chamada final */}
        <div className="border-t-4 border-gold bg-gradient-to-b from-panel2 to-night">
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-center gap-4 px-4 py-8 text-center sm:flex-row sm:gap-6">
            <p className="font-display text-2xl font-extrabold italic uppercase leading-none sm:text-3xl">Bora colocar seu mercado <span className="title-fire">na briga?</span></p>
            <WaButton>WhatsApp {WHATSAPP_TEXT}</WaButton>
            <a href={`mailto:${EMAIL}?subject=${encodeURIComponent('Meu mercado no Bate Ofertas')}`} className="text-sm text-sky underline">{EMAIL}</a>
          </div>
        </div>
      </main>

      {/* celular: botão fixo de WhatsApp */}
      <a href={waLink(MSG_MERCADO)} target="_blank" rel="noopener noreferrer" aria-label="Falar no WhatsApp" className="fixed inset-x-4 bottom-4 z-40 flex min-h-[3.5rem] items-center justify-center gap-2 rounded-2xl bg-neon text-lg font-bold text-night shadow-[0_6px_28px_rgba(34,227,107,.5)] md:hidden">
        <WaIcon />Quero meu mercado aqui
      </a>
    </div>
  );
}
