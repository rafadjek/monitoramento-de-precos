import { useState, type FormEvent } from 'react';
import { mailLink, waLink } from '../sua-cidade/contact';
import { mensagemMercado, PLANOS_FORM, validarMercado, type ErrosMercado, type LeadMercado } from './conteudo';

const vazio: LeadMercado = { nome: '', mercado: '', cidade: '', plano: '', mensagem: '' };
const campo = 'mt-1 w-full rounded-xl border-2 border-edge bg-night px-3 py-3 text-base text-ink placeholder:text-muted/80 focus:border-gold';
const ORDEM = ['nome', 'mercado', 'cidade', 'plano', 'mensagem'] as const;

// Formulário do dono de mercado: sem servidor, só monta a mensagem e abre o WhatsApp (ou o e-mail)
export function FormMercado({ plano = '' }: { plano?: string }) {
  const [lead, setLead] = useState<LeadMercado>({ ...vazio, plano });
  const [erros, setErros] = useState<ErrosMercado>({});
  const [enviado, setEnviado] = useState<'' | 'whatsapp' | 'email'>('');
  const set = (k: keyof LeadMercado) => (e: { target: { value: string } }) => { setLead({ ...lead, [k]: e.target.value }); setEnviado(''); };

  const ir = (como: 'whatsapp' | 'email') => {
    const e = validarMercado(lead);
    setErros(e);
    const primeiro = ORDEM.find((k) => e[k]);
    if (primeiro) { document.getElementById(`m-${primeiro}`)?.focus(); return; }
    const texto = mensagemMercado(lead);
    if (como === 'whatsapp') window.open(waLink(texto), '_blank', 'noopener,noreferrer');
    else window.location.href = mailLink(texto, 'Meu mercado no Bate Ofertas');
    setEnviado(como);
  };
  const enviar = (e: FormEvent) => { e.preventDefault(); ir('whatsapp'); };

  const Erro = ({ k }: { k: keyof LeadMercado }) => (erros[k] ? <p id={`me-${k}`} className="mt-1 text-sm font-bold text-signal">{erros[k]}</p> : null);
  const a11y = (k: keyof LeadMercado) => ({ 'aria-invalid': !!erros[k], 'aria-describedby': erros[k] ? `me-${k}` : undefined });

  return (
    <form onSubmit={enviar} noValidate className="grid gap-3 sm:grid-cols-2" aria-label="Quero meu mercado no Bate Ofertas">
      <div>
        <label htmlFor="m-nome" className="font-bold">Seu nome</label>
        <input id="m-nome" name="nome" autoComplete="name" maxLength={80} value={lead.nome} onChange={set('nome')} className={campo} {...a11y('nome')} />
        <Erro k="nome" />
      </div>
      <div>
        <label htmlFor="m-mercado" className="font-bold">Nome do mercado</label>
        <input id="m-mercado" name="mercado" autoComplete="organization" maxLength={80} value={lead.mercado} onChange={set('mercado')} className={campo} {...a11y('mercado')} />
        <Erro k="mercado" />
      </div>
      <div>
        <label htmlFor="m-cidade" className="font-bold">Cidade</label>
        <input id="m-cidade" name="cidade" autoComplete="address-level2" maxLength={80} value={lead.cidade} onChange={set('cidade')} placeholder="Ex.: Mauá" className={campo} {...a11y('cidade')} />
        <Erro k="cidade" />
      </div>
      <div>
        <label htmlFor="m-plano" className="font-bold">Plano de interesse</label>
        <select id="m-plano" name="plano" value={lead.plano} onChange={set('plano')} className={campo} {...a11y('plano')}>
          <option value="">Escolha...</option>
          {PLANOS_FORM.map((p) => <option key={p}>{p}</option>)}
        </select>
        <Erro k="plano" />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="m-mensagem" className="font-bold">Onde você publica as ofertas? <span className="font-normal text-muted">(opcional)</span></label>
        <textarea id="m-mensagem" name="mensagem" rows={2} maxLength={600} value={lead.mensagem} onChange={set('mensagem')} placeholder="Ex.: folheto toda quinta no Instagram @meumercado" className={campo} {...a11y('mensagem')} />
        <Erro k="mensagem" />
      </div>
      <div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row sm:items-center">
        <button type="submit" className="inline-flex min-h-[3.25rem] items-center justify-center rounded-xl bg-neon px-6 text-lg font-bold text-white shadow-neon hover:brightness-110">
          Enviar pelo WhatsApp
        </button>
        <button type="button" onClick={() => ir('email')} className="inline-flex min-h-[3.25rem] items-center justify-center rounded-xl border-2 border-sky/70 px-5 font-bold text-sky hover:bg-sky/10">
          Prefiro e-mail
        </button>
      </div>
      <p className="text-sm text-muted sm:col-span-2" role="status">
        {enviado === 'whatsapp' && <b className="text-neon">WhatsApp aberto com a mensagem pronta: é só apertar enviar. </b>}
        {enviado === 'email' && <b className="text-neon">Seu programa de e-mail abriu com a mensagem pronta. </b>}
      </p>
    </form>
  );
}
