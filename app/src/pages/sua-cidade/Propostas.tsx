import { Icon } from '../../components/Parts';

// As duas propostas da página de anúncio (#/anuncie). Cada uma tem a sua página; a faixa logo abaixo do cabeçalho
// mostra qual está aberta e troca para a outra sem voltar ao começo.
export const PROPOSTAS = [
  { id: 'cidade', href: '#/sua-cidade', icon: 'city', curto: 'Para a sua cidade', titulo: 'Quero o Bate Ofertas na minha cidade', texto: 'Um comparador de preços seu, com a sua marca e os mercados da sua cidade.' },
  { id: 'mercado', href: '#/seu-mercado', icon: 'store', curto: 'Para o seu mercado', titulo: 'Tenho um mercado e quero aparecer', texto: 'As ofertas da sua loja lado a lado com as outras de Mauá e Ribeirão Pires.' },
] as const;
export type PropostaId = (typeof PROPOSTAS)[number]['id'];

export const CITY_ICON = 'M3 21V9l6-3v15M9 21V4l8 3v14M17 21V11l4 2v8M12 10h2M12 14h2M6 12h1M6 16h1';

// largura: a mesma do conteúdo da página (SuaCidade max-w-6xl, SeuMercado max-w-5xl), para alinhar com o logo
export function TrocaProposta({ atual, largura = 'max-w-6xl' }: { atual: PropostaId; largura?: string }) {
  return (
    <nav aria-label="Propostas" className="border-b border-edge/80 bg-panel/80">
      <div className={`mx-auto flex ${largura} flex-wrap items-center gap-x-1 gap-y-1 px-4 py-1.5 text-sm`}>
        <a href="#/anuncie" className="inline-flex min-h-[2.5rem] items-center gap-1.5 rounded-lg px-2 font-bold text-muted hover:text-ink">
          <Icon name="arrow" className="h-4 w-4 rotate-180" />Propostas
        </a>
        <span aria-hidden className="text-edge">/</span>
        {PROPOSTAS.map((p) => (
          <a key={p.id} href={p.href} aria-current={p.id === atual ? 'page' : undefined}
            className={`inline-flex min-h-[2.5rem] items-center rounded-lg px-2.5 font-bold ${p.id === atual ? 'bg-gold/10 text-gold-ink' : 'text-ink/75 hover:bg-panel2 hover:text-ink'}`}>
            {p.curto}
          </a>
        ))}
      </div>
    </nav>
  );
}
