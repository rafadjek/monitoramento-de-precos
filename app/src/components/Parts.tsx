import { brl, brlParts, validity, type Indexed } from '../lib';
import { DATA_BASE } from '../native';

const BASE = import.meta.env.BASE_URL;
// miniaturas de produto (img/) vem de onde vem data/ (no app, da internet); logos e icones ficam no proprio site/app
export const imgSrc = (u: string) => (u.startsWith('http') ? u : (u.startsWith('img/') ? DATA_BASE : BASE) + u);

export function Price({ value, size = 'md', className = '' }: { value: number; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const { int, cents } = brlParts(value);
  const big = { sm: 'text-lg', md: 'text-2xl', lg: 'text-[2rem]' }[size];
  return (
    <span className={`num inline-flex items-start font-display font-bold leading-none ${className}`} aria-label={brl(value)}>
      <span className="mr-0.5 mt-[0.2em] text-[0.7rem] font-semibold opacity-80">R$</span>
      <span className={big}>{int}</span>
      <span className="mt-[0.1em] text-sm">,{cents}</span>
    </span>
  );
}

export function Thumb({ src, name, size = 56 }: { src: string | null; name: string; size?: number }) {
  return (
    <div className="flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white ring-1 ring-inset ring-edge" style={{ width: size, height: size }}>
      {src ? (
        <img src={imgSrc(src)} alt="" loading="lazy" width={size} height={size} className="max-h-full max-w-full object-contain p-0.5" />
      ) : (
        <span className="font-display text-2xl font-bold text-[#9aa6c4]" aria-hidden>{name.trim().charAt(0).toUpperCase()}</span>
      )}
    </div>
  );
}

export function Validity({ o }: { o: Pick<Indexed, 'validUntil'> }) {
  const v = validity(o);
  return <span className={v.urgent ? 'font-bold text-signal' : v.known ? 'text-ink' : 'text-muted'}>{v.text}</span>;
}

// Cada mercado aparece pela própria marca: logotipo quando ele publica um, letreiro nas cores dele quando não.
// Logotipo de fundo claro vai numa pastilha branca com borda (no tema claro ela se perderia no cartão).
// k = ampliação do chip em relação à altura pedida (logo quadrado ou com letra miúda precisa de mais altura para ler).
const LOGOS: Record<string, { src?: string; bg?: string; word?: string; wordCls?: string; chipCls?: string; k?: number }> = {
  'Atacadão': { src: 'logos/atacadao.svg' },
  'Atacadão Ribeirão Pires': { src: 'logos/atacadao.svg' },
  // Lins (desde 08/12/2026)
  Kawakami: { src: 'logos/kawakami.png', bg: '#005e1b', k: 1.2 },
  'Amigão': { src: 'logos/amigao.png' },
  Avenida: { src: 'logos/avenida.png' },
  'Assaí': { src: 'logos/assai.svg' },
  Coop: { src: 'logos/coop.png', bg: '#002846' },
  Baronesa: { src: 'logos/baronesa.png', word: 'Baronesa', wordCls: 'font-serif italic font-bold uppercase tracking-wide text-[#D7101A]' },
  Nagumo: { src: 'logos/nagumo.png', bg: '#D7182A' },
  Semar: { src: 'logos/semar.png' },
  Extra: { src: 'logos/extra.png' },
  Joanin: { src: 'logos/joanin.png' },
  Dia: { src: 'logos/dia.png', bg: '#E41E26' },
  Nevada: { src: 'logos/nevada.png', bg: '#1B8A2E' },
  Lourencini: { src: 'logos/lourencini.png', bg: '#141414' },
  'Roldão': { src: 'logos/roldao.svg', bg: '#082F63' },
  Spani: { word: 'SPANI', bg: '#E30613', wordCls: 'font-display text-lg font-extrabold italic tracking-wider text-[#FFD200] [text-shadow:1px_1px_0_#8a0410]' },
  // Comércio de bairro (Instagram): logo em arquivo; todos têm logo em arquivo.
  'Família Lima': { src: 'logos/familia-lima.png', bg: '#000000', k: 1.3 },
  'Mercado Capital': { src: 'logos/mercado-capital.png', k: 1.5 },
  'Mercadinho Parceiro': { src: 'logos/mercadinho-parceiro.png', k: 1.6 },
  'Mercado Baratinho': { src: 'logos/mercado-baratinho.png', k: 1.6 },
  'Carnes Santana': { src: 'logos/carnes-santana.png', bg: '#810102', k: 1.3 },
  // Farmácias, açougue e STUK (Fase 14), com logo em arquivo desde a Fase 16.
  STUK: { src: 'logos/stuk.png', bg: '#181310', k: 1.4 },
  'Drogaria São Paulo': { src: 'logos/drogaria-sao-paulo.png', k: 1.35 },
  'Drogaria São Paulo Lins': { src: 'logos/drogaria-sao-paulo.png', k: 1.35 },
  Drogal: { src: 'logos/drogal.png', k: 1.3 }, // logo do cabeçalho do site (08/12/2026)
  'Mix Granel': { src: 'logos/mix-granel.png', bg: '#000000', k: 1.3 },
  // Lins, coletores de 09/12/2026: logo do site (Nissei, Unimed, Drogaria Total) ou do cardápio UaiRango
  Nissei: { src: 'logos/nissei.png', k: 1.3 },
  'Farmácia Unimed Lins': { src: 'logos/farmacia-unimed-lins.png', bg: '#00995d', k: 1.3 },
  'Drogaria Total': { src: 'logos/drogaria-total.png', k: 1.3 },
  'Bardega Conveniência': { src: 'logos/bardega.png', k: 1.2 },
  'Geladão Bebidas': { src: 'logos/geladao.png', k: 1.2 },
  // Lins, Instagram/Facebook (08/12/2026): foto de perfil da própria página
  'Serve Mais Lins': { src: 'logos/serve-mais-lins.png', k: 1.2 },
  'Supermercado Schiavon': { src: 'logos/supermercado-schiavon.png', k: 1.2 },
  'Bandeirantes Supermercados': { src: 'logos/bandeirantes-supermercados.png', k: 1.2 },
  'Casa Hirata': { src: 'logos/casa-hirata.png', k: 1.2 },
  'Bom Preço Lins': { src: 'logos/bom-preco-lins.png', k: 1.2 },
  'Mercado Soberano': { src: 'logos/mercado-soberano.png', k: 1.2 },
  'Armazém Cravo e Canela': { src: 'logos/armazem-cravo-e-canela.png', k: 1.2 },
  'Shopping dos Frios': { src: 'logos/shopping-dos-frios.png', k: 1.2 },
  'Mercearia do Marcinho': { src: 'logos/mercearia-do-marcinho.png', k: 1.2 },
  'Mercado Renascer': { src: 'logos/mercado-renascer.png', k: 1.2 },
  'Quitanda Casa das Frutas': { src: 'logos/quitanda-casa-das-frutas.png', k: 1.2 },
  'Frutaria Lins': { src: 'logos/frutaria-lins.png', k: 1.2 },
  'Drogaria Vida Lins': { src: 'logos/drogaria-vida-lins.png', k: 1.2 },
  'Farmelhor Lins': { src: 'logos/farmelhor-lins.png', k: 1.2 },
  'Drogaria Total Boa Vista': { src: 'logos/drogaria-total-boa-vista.png', k: 1.2 },
  'Carne e Cia Lins': { src: 'logos/carne-e-cia-lins.png', k: 1.2 },
  'Diabase Casa de Carnes': { src: 'logos/diabase-casa-de-carnes.png', k: 1.2 },
  'Pavoni Carnes': { src: 'logos/pavoni-carnes.png', k: 1.2 },
  'Casa de Carnes Nelore': { src: 'logos/casa-de-carnes-nelore.png', k: 1.2 },
  'Boi Brabo Lins': { src: 'logos/boi-brabo-lins.png', k: 1.2 },
  'Frangolândia Lins': { src: 'logos/frangolandia-lins.png', k: 1.2 },
  'Garramax Pet Shop': { src: 'logos/garramax-pet-shop.png', k: 1.2 },
  'Parada Animal': { src: 'logos/parada-animal.png', k: 1.2 },
  'Mundo Animal Pet Store': { src: 'logos/mundo-animal-pet-store.png', k: 1.2 },
  'Animal Mix Lins': { src: 'logos/animal-mix-lins.png', k: 1.2 },
  'Ponto Pet Lins': { src: 'logos/ponto-pet-lins.png', k: 1.2 },
  'Pet Shop Curupira': { src: 'logos/pet-shop-curupira.png', k: 1.2 },
  'Pet Mais Lins': { src: 'logos/pet-mais-lins.png', k: 1.2 },
  'Armazém das Bebidas': { src: 'logos/armazem-das-bebidas.png', k: 1.2 },
  'SOS Meia Noite': { src: 'logos/sos-meia-noite.png', k: 1.2 },
  'Mega Chopp Lins': { src: 'logos/mega-chopp-lins.png', k: 1.2 },
  'Disk Chopp Colina': { src: 'logos/disk-chopp-colina.png', k: 1.2 },
  'Farma Conde': { src: 'logos/farma-conde.png', k: 1.35 },
  'Coop Drogaria': { src: 'logos/coop-drogaria.png', bg: '#162943', k: 1.3 }, // logo enviado pelo Rafael em 05/12
  'Tony BRJ Carnes': { src: 'logos/tony-brj.png', bg: '#000000', k: 1.5 },
  // Facebook (desde 04/12): foto de perfil da própria página, recortada
  'Mercado Tudo Bom': { src: 'logos/mercado-tudo-bom.png', k: 1.5 },
  'Max Carnes Oratório': { src: 'logos/max-carnes.png', bg: '#B5060C', k: 1.2 },
  // Adegas (cardápio OlaClick) e pet shop, desde 05/12/2026: logos do próprio cardápio e do site da Polipet
  'Adega Trindade': { src: 'logos/adega-trindade.png', k: 1.6 },
  'Adega Dublin': { src: 'logos/adega-dublin.png', bg: '#211d1e', k: 1.25 },
  Polipet: { src: 'logos/polipet.svg', k: 1.1 },
  // hortifruti de bairro (cardápio Goomer), desde 06/12/2026: logo do próprio cardápio, recortado
  'CLB Hortifruti': { src: 'logos/clb-hortifruti.png', bg: '#0a5537', k: 1.5 },
  // varredura da Goomer (08/12/2026): logo do próprio cardápio; a Jhoy não tem logo nem perfil público
  'Armazém Santa Terezinha': { src: 'logos/armazem-santa-terezinha.png', k: 1.15 },
  'A Queijaria Mineira': { src: 'logos/queijaria-mineira.png', bg: '#F2CB05', k: 1.2 },
  'Jhoy Pescados': { word: 'Jhoy', bg: '#0B4F6C', wordCls: 'font-display text-lg font-extrabold italic tracking-wide text-white' },
  Swift: { word: 'Swift', bg: '#C8102E', wordCls: 'font-display text-lg font-extrabold italic tracking-wide text-white' },
  'Swift Lins': { word: 'Swift', bg: '#C8102E', wordCls: 'font-display text-lg font-extrabold italic tracking-wide text-white' },
  'Adega Carvalho': { src: 'logos/adega-carvalho.png', k: 1.2 },
  'Frukasu Hortifruti': { src: 'logos/frukasu-hortifruti.png', k: 1.2 },
  'Adega Top Fest': { src: 'logos/adega-top-fest.png', k: 1.2 },
  'Pirata Adega': { src: 'logos/pirata-adega.png', k: 1.2 },
  'Nostravamos': { src: 'logos/nostravamos.png', k: 1.2 },
  'Adega Jeová': { src: 'logos/adega-jeova.png', k: 1.2 },
  'Adega Cabeça': { src: 'logos/adega-cabeca.png', k: 1.2 },
  'Vineteria': { src: 'logos/vineteria.png', k: 1.2 },
  'Boa Vista Conveniência': { src: 'logos/boa-vista-conveniencia.png', k: 1.2 },
  // 12/12/2026: logo do próprio site ou cardápio; Revoada e Doidera não publicam um, então letreiro
  'Adega Evolução': { src: 'logos/adega-evolucao.png', bg: '#F4E1CF', k: 1.4 },
  'Adega RW': { src: 'logos/adega-rw.png', k: 1.4 },
  'Mercado dos Doces': { src: 'logos/mercado-dos-doces.png', k: 1.4 },
  'Adega Revoada': { word: 'Revoada', bg: '#1b1b1f', wordCls: 'font-display text-lg font-extrabold italic tracking-wide text-white' },
  'Adega Doidera': { word: 'Doidera', bg: '#4A148C', wordCls: 'font-display text-lg font-extrabold italic tracking-wide text-white' },
  // 12/12/2026, fechamento da varredura: foto de perfil da própria página; Comercial Ribeirão e Santa Adega, do site
  'Supermercado Souza': { src: 'logos/supermercado-souza.png', k: 1.2 },
  'Hortifruti Schiavon': { src: 'logos/hortifruti-schiavon.png', k: 1.2 },
  'Blend Beef': { src: 'logos/blend-beef.png', k: 1.2 },
  'Empório Margarida': { src: 'logos/emporio-margarida.png', k: 1.2 },
  'Vila Pet Lins': { src: 'logos/vila-pet-lins.png', k: 1.2 },
  'AnimaPet Lins': { src: 'logos/animapet-lins.png', k: 1.2 },
  'Bom Preço Gourmet Lins': { src: 'logos/bom-preco-gourmet-lins.png', k: 1.2 },
  'Essências do Campo': { src: 'logos/essencias-do-campo.png', k: 1.2 },
  'Horta Santa Terezinha': { src: 'logos/horta-santa-terezinha.png', k: 1.2 },
  'Império das Carnes': { src: 'logos/imperio-das-carnes.png', k: 1.2 },
  'Pet Folia Rações': { src: 'logos/pet-folia-racoes.png', k: 1.2 },
  'Petland Lins': { src: 'logos/petland-lins.png', k: 1.2 },
  'Master 014 Adega': { src: 'logos/master-014-adega.png', k: 1.2 },
  'Tutty Atacadão das Fraldas': { src: 'logos/tutty-atacadao-das-fraldas.png', k: 1.2 },
  'PraBar Bebidas': { src: 'logos/prabar-bebidas.png', k: 1.2 },
  'Drogaria Grande ABC': { src: 'logos/drogaria-grande-abc.png', k: 1.2 },
  'Ultrafarma Zaíra': { src: 'logos/ultrafarma-zaira.png', k: 1.2 },
  'Estação 85 BBQ': { src: 'logos/estacao-85-bbq.png', k: 1.2 },
  'Hortifruti Sabor da Terra': { src: 'logos/hortifruti-sabor-da-terra.png', k: 1.2 },
  'Adega Parada Louca': { src: 'logos/adega-parada-louca.png', k: 1.2 },
  'Adega J&J': { src: 'logos/adega-j-e-j.png', k: 1.2 },
  'Adega Figueiredo': { src: 'logos/adega-figueiredo.png', k: 1.2 },
  'ZM Rações': { src: 'logos/zm-racoes.png', k: 1.2 },
  'Drogaria Esperança': { src: 'logos/drogaria-esperanca.png', k: 1.2 },
  'Drogaria Cortez': { src: 'logos/drogaria-cortez.png', k: 1.2 },
  'Pequenos de Patas': { src: 'logos/pequenos-de-patas.png', k: 1.2 },
  'Mercado GP': { src: 'logos/mercado-gp.png', k: 1.2 },
  'Adega do Bigode Mauá': { src: 'logos/adega-do-bigode-maua.png', k: 1.2 },
  'Vila Verde Produtos Naturais': { src: 'logos/vila-verde-produtos-naturais.png', k: 1.2 },
  'Pet Primavera': { src: 'logos/pet-primavera.png', k: 1.2 },
  'Xinhos Pet Store': { src: 'logos/xinhos-pet-store.png', k: 1.2 },
  'Agropecuária Guiu': { src: 'logos/agropecuaria-guiu.png', k: 1.2 },
  'Agropecuária Braqueara': { src: 'logos/agropecuaria-braqueara.png', k: 1.2 },
  'Romavi Nutri': { src: 'logos/romavi-nutri.png', k: 1.2 },
  'Ribeirão Mundo Pet': { src: 'logos/ribeirao-mundo-pet.png', k: 1.2 },
  'Frutaria Mirante': { src: 'logos/frutaria-mirante.png', k: 1.2 },
  'DoCampo Agro e Pet': { src: 'logos/docampo-agro-e-pet.png', k: 1.2 },
  'Estância Pet Shop': { src: 'logos/estancia-pet-shop.png', k: 1.2 },
  'Comercial Ribeirão': { src: 'logos/comercial-ribeirao.png', bg: '#1f2937', k: 1.2 },
  'Santa Adega Centro Alto': { src: 'logos/santa-adega.png', k: 1.2 },
  // 12/12/2026: lojas de bairro da varredura (foto de perfil da página; sem foto que sirva, letreiro na cor do tipo de loja)
  'Sacolão São Jorge': { src: 'logos/sacolao-sao-jorge.png', k: 1.2 },
  'Consulado do Churrasco': { src: 'logos/consulado-do-churrasco.png', k: 1.2 },
  'Hammel Distribuidora': { src: 'logos/hammel-distribuidora.png', k: 1.2 },
  'Santa Adega': { src: 'logos/santa-adega.png', k: 1.2 },
  'Cheirin Bão Mauá': { src: 'logos/cheirin-bao-maua.png', k: 1.2 },
  'Cheirin Bão Ribeirão Pires': { src: 'logos/cheirin-bao-ribeirao-pires.png', k: 1.2 },
  'Casa do Norte Abençoado': { src: 'logos/casa-do-norte-abencoado.png', k: 1.2 },
  'Cerealista Oliveira': { src: 'logos/cerealista-oliveira.png', k: 1.2 },
  'Empório FHG': { src: 'logos/emporio-fhg.png', k: 1.2 },
  'São Jorge Atacadista': { word: 'São Jorge', bg: '#00695C', wordCls: 'font-display text-lg font-extrabold italic tracking-wide text-white' },
  'Drogarias Campeã': { src: 'logos/drogarias-campea.png', k: 1.2 },
  'Supermercado Yasi': { word: 'Yasi', bg: '#00695C', wordCls: 'font-display text-lg font-extrabold italic tracking-wide text-white' },
  'Multimarcas Rações': { word: 'Multimarcas', bg: '#E65100', wordCls: 'font-display text-lg font-extrabold italic tracking-wide text-white' },
  'Sacolão do Mineiro': { src: 'logos/sacolao-do-mineiro.png', k: 1.2 },
  'Sacolão Santa Luzia': { src: 'logos/sacolao-santa-luzia.png', k: 1.2 },
  'Drogaria Polyana': { src: 'logos/drogaria-polyana.png', k: 1.2 },
  'Quatá Alimentos': { src: 'logos/quata-alimentos.png', k: 1.2 },
  'Izzo Carnes': { src: 'logos/izzo-carnes.png', k: 1.2 },
  'Peixaria Rejamar': { src: 'logos/peixaria-rejamar.png', k: 1.2 },
  'Adega Barreto': { src: 'logos/adega-barreto.png', k: 1.2 },
  'Adega Di Pelle': { src: 'logos/adega-di-pelle.png', k: 1.2 },
  'Big Beer': { src: 'logos/big-beer.png', k: 1.2 },
  'LigChopp Germânia': { src: 'logos/ligchopp-germania.png', k: 1.2 },
  'Supermercado Bom Viver': { src: 'logos/supermercado-bom-viver.png', k: 1.2 },
  'Casa Pet Lins': { src: 'logos/casa-pet-lins.png', k: 1.2 },
  'Supermercado RedePas Confiança': { src: 'logos/supermercado-redepas-confianca.png', k: 1.2 },
  'Mercearia do Zezão': { src: 'logos/mercearia-do-zezao.png', k: 1.2 },
  'Peixes & Cia': { src: 'logos/peixes-e-cia.png', k: 1.2 },
  'Stilo Agropet': { word: 'Stilo Agropet', bg: '#E65100', wordCls: 'font-display text-lg font-extrabold italic tracking-wide text-white' },
  'Pet Center Lins': { src: 'logos/pet-center-lins.png', k: 1.2 },
  'Hortifruti Du\'s Meninos': { src: 'logos/hortifruti-du-s-meninos.png', k: 1.2 },
  // Mauá, varredura de Instagram/Facebook de 12/12/2026
  'Hortifruti Em Família': { src: 'logos/hortifruti-em-familia.png', k: 1.2 },
  'Hortifruti Du\'s Meninos Mauá': { src: 'logos/hortifruti-du-s-meninos-maua.png', k: 1.2 },
  'Empório Hortifruti da Fazenda': { src: 'logos/emporio-hortifruti-da-fazenda.png', k: 1.2 },
  'Mercado Super Loucura': { src: 'logos/mercado-super-loucura.png', k: 1.2 },
  'Atacadão do Ovo': { src: 'logos/atacadao-do-ovo.png', k: 1.2 },
  'Drogarias Bueno Mauá': { src: 'logos/drogarias-bueno-maua.png', k: 1.2 },
  'Comércio de Carnes Boi de Raça': { src: 'logos/comercio-de-carnes-boi-de-raca.png', k: 1.2 },
  'Drogaria da Pátria': { src: 'logos/drogaria-da-patria.png', k: 1.2 },
  'SR Mercado': { src: 'logos/sr-mercado.png', k: 1.2 },
  'Mercado Ciane': { src: 'logos/mercado-ciane.png', k: 1.2 },
  'Casa do Cão & Gato': { src: 'logos/casa-do-cao-e-gato.png', k: 1.2 },
  'Adega Caribe': { src: 'logos/adega-caribe.png', k: 1.2 },
  'Empório Pai e Filho': { src: 'logos/emporio-pai-e-filho.png', k: 1.2 },
  'Drogaria Pharma Ultra': { src: 'logos/drogaria-pharma-ultra.png', k: 1.2 },
  '4 Patas Casa de Ração': { word: '4 Patas', bg: '#E65100', wordCls: 'font-display text-lg font-extrabold italic tracking-wide text-white' },
  'Papa Léguas Agropet': { src: 'logos/papa-leguas-agropet.png', k: 1.2 },
  'YamaPets': { src: 'logos/yamapets.png', k: 1.2 },
  'Adega Santa Rosa': { src: 'logos/adega-santa-rosa.png', k: 1.2 },
  'Hello Miar Casa de Ração': { src: 'logos/hello-miar-casa-de-racao.png', k: 1.2 },
  'Servi Farma': { src: 'logos/servi-farma.png', k: 1.2 },
  'Empório Tony': { src: 'logos/emporio-tony.png', k: 1.2 },
  'Peixaria Monte Sião': { word: 'Monte Sião', bg: '#0B4F6C', wordCls: 'font-display text-lg font-extrabold italic tracking-wide text-white' },
  'Casa do Norte Asa Branca': { src: 'logos/casa-do-norte-asa-branca.png', k: 1.2 },
  'Ponto Express': { src: 'logos/ponto-express.png', k: 1.2 },
  'Mimo\'s Pets': { src: 'logos/mimo-s-pets.png', k: 1.2 },
  'Adega do Parque': { src: 'logos/adega-do-parque.png', k: 1.2 },
  'Top Carnes Nova Mauá': { src: 'logos/top-carnes-nova-maua.png', k: 1.2 },
  'Mercado Fonte Nova': { src: 'logos/mercado-fonte-nova.png', k: 1.2 },
  'Mercado do Vale': { src: 'logos/mercado-do-vale.png', k: 1.2 },
  'Ovos da Fazenda': { word: 'Ovos da Fazenda', bg: '#6D4C41', wordCls: 'font-display text-lg font-extrabold italic tracking-wide text-white' },
};

const H_REM: Record<string, number> = { 'h-4': 1, 'h-5': 1.25, 'h-6': 1.5, 'h-7': 1.75, 'h-8': 2, 'h-9': 2.25, 'h-10': 2.5 };

// Mesma rede com preço por loja: o logo é igual, então a etiqueta diz qual é a loja.
const UNIDADE: Record<string, string> = {
  'Atacadão': 'Mauá', 'Atacadão Ribeirão Pires': 'Rib. Pires',
  'Santa Adega': 'Santa Luzia', 'Santa Adega Centro Alto': 'Centro Alto',
  'Cheirin Bão Mauá': 'Mauá', 'Cheirin Bão Ribeirão Pires': 'Rib. Pires',
  'Swift Lins': 'Lins', 'Drogaria São Paulo Lins': 'Lins',
};

export function MarketLogo({ name, h = 'h-8' }: { name: string; h?: string }) {
  const l = LOGOS[name];
  if (!l) return <span className="text-sm font-bold leading-tight">{name}</span>;
  const k = l.k ?? 1;
  const rem = (H_REM[h] ?? 2) * k;
  const un = UNIDADE[name];
  const logo = (
    <span
      role="img"
      aria-label={name}
      title={name}
      className={`inline-flex ${k === 1 ? h : ''} items-center gap-1 rounded-md px-1.5 ${l.bg ? '' : 'ring-1 ring-inset ring-edge'} ${l.chipCls ?? ''}`}
      style={{ background: l.bg ?? '#ffffff', ...(k === 1 ? {} : { height: `${rem}rem` }) }}
    >
      {l.src && <img src={imgSrc(l.src)} alt="" className="h-full w-auto object-contain py-0.5" style={{ maxWidth: `${6.5 * k}rem` }} />}
      {l.word && <span aria-hidden className={`leading-none ${l.wordCls ?? ''}`}>{l.word}</span>}
    </span>
  );
  if (!un) return logo;
  return <span className="inline-flex items-center gap-1.5">{logo}<span aria-hidden className="whitespace-nowrap text-xs font-semibold text-muted">{un}</span></span>;
}

// Miniatura do logo em caixa de tamanho fixo (lista de mercados do filtro): todas alinhadas, qualquer formato de logo.
export function MarketThumb({ name }: { name: string }) {
  const l = LOGOS[name];
  return (
    <span aria-hidden className={`grid h-7 w-[3.75rem] shrink-0 place-items-center overflow-hidden rounded-md px-1 ${l?.bg ? '' : 'ring-1 ring-inset ring-edge'}`} style={{ background: l?.bg ?? '#ffffff' }}>
      {l?.src ? <img src={imgSrc(l.src)} alt="" className="max-h-6 max-w-full object-contain" />
        : <span className={`truncate leading-none ${l?.wordCls ?? 'font-bold text-ink'}`} style={{ fontSize: '0.78rem' }}>{l?.word ?? name}</span>}
    </span>
  );
}

// "Todos" das categorias: quatro quadrados nas cores da marca (vale por todas as prateleiras juntas)
export function AllIcon({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <rect x="2.5" y="2.5" width="8.5" height="8.5" rx="2.4" fill="#ffc21a" />
      <rect x="13" y="2.5" width="8.5" height="8.5" rx="2.4" fill="#22e36b" />
      <rect x="2.5" y="13" width="8.5" height="8.5" rx="2.4" fill="#2f8bff" />
      <rect x="13" y="13" width="8.5" height="8.5" rx="2.4" fill="#ff8a1e" />
    </svg>
  );
}

// Ícones simples (traço), herdam a cor do texto.
const P: Record<string, string> = {
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm9 16-4.3-4.3',
  pin: 'M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12Zm0-9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  heart: 'M12 20s-7.5-4.6-9.2-9.3C1.6 7.2 4 4 7.3 4c2 0 3.4 1.1 4.7 2.7C13.3 5.1 14.7 4 16.7 4 20 4 22.4 7.2 21.2 10.7 19.5 15.4 12 20 12 20Z',
  cart: 'M3 4h2l2.4 11h11l2-8H6.3M9 20a1 1 0 1 0 0 .01M18 20a1 1 0 1 0 0 .01',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  crown: 'M3 8l4.5 4L12 5l4.5 7L21 8l-2 10H5L3 8Z',
  alert: 'M12 3.5 2.5 20.5h19L12 3.5Zm0 6.5v4.5m0 3.2v.3',
  flame: 'M12 3s5 4.5 5 10a5 5 0 0 1-10 0c0-2.6 1.6-4.2 2.6-5 .2 1.8 1.2 3 2.4 3.4C11.4 8.6 12 5.6 12 3Z',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  x: 'M6 6l12 12M18 6 6 18',
  share: 'M8.6 13.5l6.8 4M15.4 6.5l-6.8 4M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm12 7a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  trophy: 'M8 21h8m-4-4v4M7 4h10v5a5 5 0 0 1-10 0V4Zm10 1h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3',
  bolt: 'M13 2 4 14h7l-1 8 9-12h-7l1-8Z',
  external: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  chart: 'M4 4v16h16M7 15l4-4 3 3 5-6',
  down: 'M12 5v14m-6-6 6 6 6-6',
  cartPlus: 'M3 4h2l2.4 11h11l2-8H6.3M9 20a1 1 0 1 0 0 .01M18 20a1 1 0 1 0 0 .01M13 8.5v5M10.5 11h5',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  filter: 'M3 4.5h18l-7 8.2V19l-4 2v-8.3L3 4.5Z',
  flyer: 'M5 3h10l4 4v14H5V3Zm10 0v4h4M8.5 11h7M8.5 14.5h7M8.5 18h4',
  chev: 'M6 9l6 6 6-6',
  store: 'M4 9l1.5-5h13L20 9M4 9h16M4 9v11h16V9M9 20v-6h6v6',
  sort: 'M7 4v16m0 0-3-3m3 3 3-3M17 20V4m0 0-3 3m3-3 3 3',
  megafone: 'M3.5 9.5h3L15 5v14l-8.5-4.5h-3a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1ZM7 14.5l1.2 4.5h2.6l-1-3.6M18.5 9a3.5 3.5 0 0 1 0 6M20.5 6.5a7 7 0 0 1 0 11',
  split: 'M12 21v-8.5M12 12.5 5.5 6M12 12.5 18.5 6M5.5 6v4.5M5.5 6H10M18.5 6v4.5M18.5 6H14',
  bell: 'M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15l1.5-2ZM10 21h4M12 3v2',
  trash: 'M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5',
  pencil: 'M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4',
};
export function Icon({ name, className = 'h-5 w-5', fill = false }: { name: keyof typeof P | string; className?: string; fill?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={fill ? 0 : 2} strokeLinecap="round" strokeLinejoin="round">
      <path d={P[name]} />
    </svg>
  );
}
