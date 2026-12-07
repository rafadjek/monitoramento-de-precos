import { useEffect, useRef, useState } from 'react';
import { brl, type Group } from '../lib';
import { bateu, lerValor, mais, menorPreco, menos, sugestao, type Achado, type Aviso } from '../alerts';
import { Icon, MarketLogo, Thumb } from './Parts';

// Aviso de preço, pensado para quem tem pouca paciência com tela cheia: um botão com texto em cada produto, uma janela
// com o valor já sugerido (botões grandes de − e +, ou digitar) e uma lista "Meus avisos" no cabeçalho.

const valorTxt = (v: number) => v.toFixed(2).replace('.', ',');

/** botão do produto: "Avisar" ou, com aviso criado, o valor escolhido */
export function AvisoBotao({ nome, aviso, onClick }: { nome: string; aviso?: Aviso; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={aviso ? `Aviso de preço de ${nome}: até ${brl(aviso.alvo)}. Mudar` : `Avisar quando ${nome} baixar de preço`}
      className={`inline-flex min-h-[2.5rem] shrink-0 items-center gap-1.5 rounded-xl border px-2.5 text-sm font-bold transition-colors ${
        aviso ? 'border-gold bg-gold/25 text-ink hover:bg-gold/40' : 'border-edge text-ink/85 hover:border-sky hover:bg-sky/10 hover:text-sky'}`}>
      <Icon name="bell" className="h-[1.1rem] w-[1.1rem]" fill={false} />
      {aviso ? <span className="num">até {brl(aviso.alvo)}</span> : 'Avisar'}
    </button>
  );
}

/** janela para criar, mudar ou apagar o aviso de um produto */
export function AvisoDialog({ g, aviso, app, semLicenca, onLigar, onSave, onDelete, onClose }: {
  g: Group; aviso?: Aviso; app: boolean; semLicenca: boolean; onLigar: () => void; onSave: (a: Aviso) => void; onDelete: () => void; onClose: () => void;
}) {
  const dlg = useRef<HTMLDialogElement>(null);
  useEffect(() => { dlg.current?.showModal(); }, []);
  const hoje = menorPreco(g);
  const [valor, setValor] = useState(() => aviso?.alvo ?? (hoje ? sugestao(hoje.preco) : 1));
  const [texto, setTexto] = useState(() => valorTxt(aviso?.alvo ?? (hoje ? sugestao(hoje.preco) : 1)));
  const mudar = (v: number) => { setValor(v); setTexto(valorTxt(v)); };
  const digitado = lerValor(texto);
  const ok = digitado !== null;
  const jaBate = ok && hoje && hoje.preco <= digitado + 1e-9;
  const fechar = () => dlg.current?.close();
  const salvar = () => {
    if (!ok) return;
    onSave({ g: g.id, nome: g.name, alvo: digitado, ...(g.perUnit ? { unidade: true } : {}) });
    fechar();
  };
  return (
    <dialog ref={dlg} onClose={onClose} onClick={(e) => { if (e.target === dlg.current) fechar(); }} aria-labelledby="aviso-t"
      className="m-auto w-[min(94vw,28rem)] max-w-none rounded-2xl border border-edge bg-panel p-0 text-ink shadow-[0_24px_60px_rgba(20,32,51,.28)] backdrop:bg-ink/45">
      <form method="dialog" onSubmit={(e) => { e.preventDefault(); salvar(); }} className="p-5">
        <div className="flex items-start gap-3">
          <Thumb src={g.image} name={g.name} size={56} />
          <div className="min-w-0 flex-1">
            <h2 id="aviso-t" className="text-xl font-bold leading-tight">Avisar quando baixar</h2>
            <p className="mt-1 text-base leading-snug text-ink/85">{g.name}</p>
          </div>
          <button type="button" onClick={fechar} aria-label="Fechar" className="-mr-2 -mt-2 grid h-11 w-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-panel2 hover:text-ink">
            <Icon name="x" className="h-5 w-5" />
          </button>
        </div>

        {hoje && (
          <p className="mt-4 rounded-xl bg-panel2 px-4 py-3 text-base">
            Hoje o mais barato é <b className="num text-neon">{brl(hoje.preco)}</b>{g.perUnit ? ' cada unidade' : ''} no <b>{hoje.mercado}</b>.
          </p>
        )}

        <label htmlFor="aviso-valor" className="mt-5 block text-lg font-bold">Me avise quando custar até:</label>
        <div className="mt-2 flex items-stretch gap-2">
          <button type="button" onClick={() => mudar(menos(ok ? digitado : valor))} aria-label="Diminuir o valor"
            className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl border-2 border-edge text-ink hover:border-sky hover:text-sky active:scale-95">
            <Icon name="minus" className="h-7 w-7" />
          </button>
          <div className="flex min-w-0 flex-1 items-center rounded-2xl border-2 border-ink/70 bg-panel px-3 focus-within:border-sky">
            <span className="text-xl font-bold text-muted" aria-hidden>R$</span>
            <input id="aviso-valor" inputMode="decimal" autoComplete="off" value={texto} onChange={(e) => setTexto(e.target.value)}
              onBlur={() => { if (ok) mudar(digitado); }}
              aria-describedby="aviso-dica" aria-invalid={!ok}
              className="num h-14 w-full min-w-0 bg-transparent text-center font-display text-[2.1rem] font-bold text-ink outline-none" />
          </div>
          <button type="button" onClick={() => mudar(mais(ok ? digitado : valor))} aria-label="Aumentar o valor"
            className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl border-2 border-edge text-ink hover:border-sky hover:text-sky active:scale-95">
            <Icon name="plus" className="h-7 w-7" />
          </button>
        </div>
        <p id="aviso-dica" className="mt-2 min-h-[1.5rem] text-sm text-muted">
          {!ok ? <b className="text-signal">Escreva um valor, por exemplo 3,29.</b>
            : jaBate ? <b className="text-gold-ink">Hoje já está nesse valor ou menos. O aviso aparece logo.</b>
            : 'Use os botões − e + ou escreva o valor.'}
        </p>

        <p className="mt-3 flex gap-2.5 rounded-xl border border-edge px-3.5 py-3 text-[0.9375rem] leading-snug text-ink/85">
          <Icon name="bell" className="mt-0.5 h-5 w-5 shrink-0 text-sky" />
          {app
            ? <span>Chega como <b>notificação no celular</b>, mesmo com o app fechado. Os preços são conferidos todos os dias.</span>
            : <span>O aviso aparece <b>aqui no site</b> quando você abrir. No app Bate Ofertas para Android ele chega como notificação no celular.</span>}
        </p>
        {app && semLicenca && <SemLicenca onLigar={onLigar} />}

        <div className="mt-5 flex flex-col gap-2 sm:flex-row-reverse">
          <button type="submit" disabled={!ok} className="min-h-[3.25rem] flex-1 rounded-xl bg-sky px-5 text-lg font-bold text-white hover:brightness-110 disabled:opacity-50">
            {aviso ? 'Salvar aviso' : 'Criar aviso'}
          </button>
          {aviso
            ? <button type="button" onClick={() => { onDelete(); fechar(); }} className="inline-flex min-h-[3.25rem] items-center justify-center gap-2 rounded-xl border border-signal/60 px-5 font-bold text-signal hover:bg-signal/10">
                <Icon name="trash" className="h-5 w-5" />Apagar aviso
              </button>
            : <button type="button" onClick={fechar} className="min-h-[3.25rem] rounded-xl border border-edge px-5 font-bold text-ink hover:bg-panel2">Cancelar</button>}
        </div>
      </form>
    </dialog>
  );
}

/** lista "Meus avisos" (cabeçalho): o que já baixou primeiro */
export function AvisosPainel({ avisos, byId, semLicenca, onLigar, onEdit, onDelete, onRestore, onVer, onClose }: {
  avisos: Aviso[]; byId: Map<string, Group>; semLicenca: boolean; onLigar: () => void; onEdit: (g: Group) => void; onDelete: (id: string) => void;
  onRestore: (a: Aviso) => void; onVer: (g: Group) => void; onClose: () => void;
}) {
  const dlg = useRef<HTMLDialogElement>(null);
  useEffect(() => { dlg.current?.showModal(); }, []);
  const fechar = () => dlg.current?.close();
  // apagado fica na lista com "Desfazer" enquanto a janela estiver aberta (toque errado não perde o aviso)
  const [apagados, setApagados] = useState<Aviso[]>([]);
  const apagar = (a: Aviso) => { setApagados((x) => [...x, a]); onDelete(a.g); };
  const desfazer = (a: Aviso) => { setApagados((x) => x.filter((y) => y.g !== a.g)); onRestore(a); };
  const linhas = avisos.map((a) => ({ a, g: byId.get(a.g), hit: bateu(a, byId.get(a.g)) }))
    .sort((x, y) => Number(!!y.hit) - Number(!!x.hit) || x.a.nome.localeCompare(y.a.nome, 'pt-BR'));
  return (
    <dialog ref={dlg} onClose={onClose} onClick={(e) => { if (e.target === dlg.current) fechar(); }} aria-labelledby="avisos-t"
      className="m-auto max-h-[min(90dvh,44rem)] w-[min(94vw,32rem)] max-w-none flex-col overflow-hidden rounded-2xl border border-edge bg-panel p-0 text-ink shadow-[0_24px_60px_rgba(20,32,51,.28)] backdrop:bg-ink/45 open:flex">
      <div className="flex items-center gap-3 border-b border-edge px-5 py-4">
        <Icon name="bell" className="h-6 w-6 text-sky" />
        <h2 id="avisos-t" className="flex-1 text-xl font-bold">Meus avisos de preço</h2>
        <button type="button" onClick={fechar} aria-label="Fechar" className="-mr-2 grid h-11 w-11 place-items-center rounded-xl text-muted hover:bg-panel2 hover:text-ink">
          <Icon name="x" className="h-5 w-5" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {semLicenca && avisos.length > 0 && <div className="px-5 pt-4"><SemLicenca onLigar={onLigar} /></div>}
        {apagados.length > 0 && (
          <ul className="space-y-2 px-5 pt-4">
            {apagados.map((a) => (
              <li key={a.g} role="status" className="flex items-center gap-3 rounded-xl bg-panel2 px-4 py-2.5">
                <span className="min-w-0 flex-1 text-base">Aviso de <b>{a.nome}</b> apagado.</span>
                <button type="button" onClick={() => desfazer(a)} className="min-h-[2.75rem] shrink-0 rounded-xl border border-sky/60 px-4 font-bold text-sky hover:bg-sky/10">Desfazer</button>
              </li>
            ))}
          </ul>
        )}
        {!linhas.length && !apagados.length && (
          <div className="px-5 py-8 text-center">
            <p className="text-lg font-bold">Você ainda não tem avisos.</p>
            <p className="mx-auto mt-2 max-w-[22rem] text-base text-ink/85">Em qualquer produto, toque em <b className="inline-flex items-center gap-1 align-middle"><Icon name="bell" className="h-4 w-4" />Avisar</b> e escolha o valor. Quando o preço chegar lá, a gente avisa.</p>
          </div>
        )}
        <ul className="divide-y divide-edge">
          {linhas.map(({ a, g, hit }) => (
            <li key={a.g} className="px-5 py-4">
              <div className="flex items-start gap-3">
                {g && <Thumb src={g.image} name={a.nome} size={48} />}
                <div className="min-w-0 flex-1">
                  <p className="font-bold leading-snug">{a.nome}</p>
                  <p className="num mt-0.5 text-base text-ink/85">Avisar até <b>{brl(a.alvo)}</b>{a.unidade ? ' cada' : ''}</p>
                  <Situacao g={g} hit={hit} />
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 sm:pl-[3.75rem]">
                {g && <button type="button" onClick={() => { onVer(g); fechar(); }} className="min-h-[2.75rem] rounded-xl border border-sky/60 px-4 font-bold text-sky hover:bg-sky/10">Ver preços</button>}
                {g && <button type="button" onClick={() => onEdit(g)} className="inline-flex min-h-[2.75rem] items-center gap-1.5 rounded-xl border border-edge px-4 font-bold hover:bg-panel2"><Icon name="pencil" className="h-4 w-4" />Mudar valor</button>}
                <button type="button" onClick={() => apagar(a)} className="inline-flex min-h-[2.75rem] items-center gap-1.5 rounded-xl border border-edge px-4 font-bold text-signal hover:border-signal/60 hover:bg-signal/10"><Icon name="trash" className="h-4 w-4" />Apagar</button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </dialog>
  );
}

/** notificação desligada no aparelho: explica e oferece ligar */
function SemLicenca({ onLigar }: { onLigar: () => void }) {
  return (
    <div role="alert" className="mt-3 rounded-xl border border-signal/50 bg-signal/[.06] px-3.5 py-3 text-[0.9375rem] leading-snug">
      <p><b className="text-signal">As notificações do app estão desligadas.</b> Sem elas o aviso só aparece quando você abrir o app.</p>
      <button type="button" onClick={onLigar} className="mt-2 min-h-[2.75rem] rounded-xl bg-sky px-4 font-bold text-white hover:brightness-110">Ligar notificações</button>
      <p className="mt-2 text-sm text-muted">Se nada acontecer: Configurações do celular, Apps, Bate Ofertas, Notificações, e ligue.</p>
    </div>
  );
}

function Situacao({ g, hit }: { g?: Group; hit: Achado | null }) {
  if (!g) return <p className="mt-1 text-sm text-muted">Não está à venda nos mercados da sua região agora.</p>;
  if (hit) return <p className="mt-1.5 inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-neon/10 px-2.5 py-1 text-base font-bold text-neon"><Icon name="check" className="h-4 w-4" />Baixou! <span className="num">{brl(hit.preco)}</span> no <MarketLogo name={hit.mercado} h="h-6" /></p>;
  const m = menorPreco(g);
  return m ? <p className="num mt-1 text-sm text-muted">Hoje: {brl(m.preco)} no {m.mercado}</p> : null;
}

/** faixa ao abrir o site/app: produtos que chegaram no valor pedido e ainda não foram vistos */
export function AvisosFaixa({ hits, onVerTodos, onFechar }: { hits: { a: Aviso; hit: Achado }[]; onVerTodos: () => void; onFechar: () => void }) {
  if (!hits.length) return null;
  const mostra = hits.slice(0, 3);
  return (
    <section role="status" aria-label="Avisos de preço" className="mx-auto mt-3 max-w-[1920px] px-4">
      <div className="rounded-2xl border border-neon/40 bg-neon/[.07] px-4 py-3 sm:flex sm:items-center sm:gap-4">
        <div className="flex min-w-0 flex-1 gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-neon text-white"><Icon name="bell" className="h-5 w-5" /></span>
          <div className="min-w-0">
            <p className="text-lg font-bold leading-tight">{hits.length === 1 ? 'Baixou o preço que você pediu!' : `${hits.length} produtos chegaram no preço que você pediu!`}</p>
            <ul className="mt-1 space-y-0.5 text-base">
              {mostra.map(({ a, hit }) => (
                <li key={a.g} className="num"><b>{a.nome}</b>: <b className="text-neon">{brl(hit.preco)}</b> no {hit.mercado} <span className="text-muted">(você pediu até {brl(a.alvo)})</span></li>
              ))}
              {hits.length > mostra.length && <li className="text-muted">e mais {hits.length - mostra.length}.</li>}
            </ul>
          </div>
        </div>
        <div className="mt-3 flex gap-2 sm:mt-0 sm:shrink-0">
          <button type="button" onClick={onVerTodos} className="min-h-[2.75rem] flex-1 rounded-xl bg-neon px-4 font-bold text-white hover:brightness-110 sm:flex-none">Ver avisos</button>
          <button type="button" onClick={onFechar} className="min-h-[2.75rem] flex-1 rounded-xl border border-edge bg-panel px-4 font-bold hover:bg-panel2 sm:flex-none">Entendi</button>
        </div>
      </div>
    </section>
  );
}
