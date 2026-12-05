// Texto, planos e mensagem da página para donos de mercado (#/seu-mercado). Um lugar só para ajustar.
// Preços propostos em 05/12/2026 (o Rafael pediu valores e formato a critério; ajustar aqui se quiser outros).
// Regras do texto de venda: só número real dos dados (lidos na hora, stats.ts), nada de cliente inventado,
// e parceiro não compra posição: o ranking de cada produto é só pelo preço.

export type PlanoMercado = { id: string; nome: string; para: string; mensal: string; aPartir?: boolean; destaque?: boolean; itens: string[] };

export const PLANOS_MERCADO: PlanoMercado[] = [
  {
    id: 'vitrine', nome: 'Vitrine', para: 'Mercado de bairro, açougue, hortifrúti, adega', mensal: '59',
    itens: [
      'Suas ofertas na comparação, lidas todo dia do folheto, do Instagram ou do site',
      'Logo do mercado em cada etiqueta de preço',
      'Página da loja: endereço, horário, WhatsApp e entrega',
      'Selo de mercado parceiro',
    ],
  },
  {
    id: 'destaque', nome: 'Destaque', para: 'Quem quer ser visto e saber onde ganha', mensal: '149', destaque: true,
    itens: [
      'Tudo do Vitrine',
      'Suas ofertas da semana nas Ofertas do Dia, com o aviso de anúncio',
      'Relatório do mês: onde você é o mais barato da cidade e onde perde, produto a produto',
      'Cartaz com QR code para a loja: o cliente confere o preço na hora',
    ],
  },
  {
    id: 'rede', nome: 'Rede', para: 'Rede com várias lojas ou atacarejo', mensal: '390', aPartir: true,
    itens: [
      'Tudo do Destaque, para todas as lojas',
      'Relatório toda semana',
      'Aviso quando um concorrente baixar o preço dos seus produtos principais',
      'Atendimento direto pelo WhatsApp',
    ],
  },
];

export const PASSOS_MERCADO = [
  { t: 'Você chama', d: 'Manda o nome do mercado, a cidade e onde publica as ofertas.' },
  { t: 'A gente liga a leitura', d: 'Folheto, Instagram, Facebook ou site: o que você já publica.' },
  { t: 'Entra na disputa', d: 'Suas ofertas aparecem ao lado das outras lojas, todo dia.' },
];

export const DUVIDAS_MERCADO = [
  { q: 'Preciso ter site ou loja online?', a: 'Não. Se você publica o folheto no Instagram, no Facebook ou no WhatsApp, isso basta: as ofertas são lidas de lá todos os dias.' },
  { q: 'Pagando, meu mercado aparece em primeiro?', a: 'Não. Em cada produto o mais barato vem primeiro, sempre. É por isso que as pessoas confiam no comparador, e é essa confiança que leva o cliente até você quando o seu preço ganha.' },
  { q: 'E se o meu preço for mais caro em algum produto?', a: 'Ele aparece do mesmo jeito, ao lado dos outros. No plano Destaque, o relatório do mês mostra exatamente onde você perde e por quanto, para você decidir onde mexer.' },
  { q: 'Em quanto tempo entra no ar?', a: 'Em poucos dias depois de recebermos a fonte das ofertas. A data é combinada antes de qualquer pagamento.' },
  { q: 'Como é o pagamento? Tem fidelidade?', a: 'Mensal, sem taxa de implantação e sem fidelidade. Forma de pagamento e cancelamento ficam combinados por escrito antes de começar.' },
];

/** Plano escolhido no formulário (os nomes dos planos e "Ainda não sei"). */
export const PLANOS_FORM = [...PLANOS_MERCADO.map((p) => p.nome), 'Ainda não sei'] as const;

export type LeadMercado = { nome: string; mercado: string; cidade: string; plano: string; mensagem: string };
export type ErrosMercado = Partial<Record<keyof LeadMercado, string>>;

export function validarMercado(l: LeadMercado): ErrosMercado {
  const e: ErrosMercado = {};
  if (l.nome.trim().length < 2) e.nome = 'Escreva seu nome.';
  if (l.mercado.trim().length < 2) e.mercado = 'Escreva o nome do mercado.';
  if (l.cidade.trim().length < 2) e.cidade = 'Diga a cidade do mercado.';
  if (!(PLANOS_FORM as readonly string[]).includes(l.plano)) e.plano = 'Escolha um plano (ou "Ainda não sei").';
  if (l.mensagem.length > 600) e.mensagem = 'Mensagem muito longa (máximo 600 letras).';
  return e;
}

export function mensagemMercado(l: LeadMercado): string {
  const linhas = [
    'Olá! Tenho um mercado e quero que ele apareça no Bate Ofertas.',
    '',
    `Nome: ${l.nome.trim()}`,
    `Mercado: ${l.mercado.trim()}`,
    `Cidade: ${l.cidade.trim()}`,
    `Plano de interesse: ${l.plano}`,
  ];
  if (l.mensagem.trim()) linhas.push('', `Mensagem: ${l.mensagem.trim()}`);
  return linhas.join('\n');
}

export const MSG_MERCADO = 'Olá! Tenho um mercado e quero que ele apareça no Bate Ofertas.\n\nNome do mercado:\nCidade:';
