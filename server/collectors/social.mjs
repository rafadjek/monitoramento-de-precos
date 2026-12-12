// Jornais de ofertas que só saem no Instagram e no Facebook (Nevada, STUK, Lourencini).
// Decisão do Rafael em 10/11/2026: usar serviços de coleta (planos grátis) mesmo sabendo que a coleta automática
// contraria os termos da Meta. Nenhuma conta pessoal é usada: os serviços acessam sem login, com a infraestrutura deles.
// 12/12/2026: a 1ª opção é a janela de incorporação da própria Meta (social-janela.mjs): sem login, sem chave e sem cota;
// os serviços abaixo viraram reserva para quando ela recusar.
// Cadeia de reserva, separada para Instagram e Facebook: Apify -> Bright Data -> ScrapeCreators -> SocialCrawl (só Instagram) -> Crawlbase. Cada serviço só entra
// se a chave dele existir (APIFY_TOKEN, BRIGHTDATA_TOKEN, SCRAPECREATORS_KEY) e passa a vez se falhar
// (crédito acabou, bloqueio, erro) ou não trouxer nada.
// Pega os posts dos últimos 3 dias; post já lido não é lido de novo (cache pelo código do post) e jornal vencido
// é descartado pela validade impressa. Grava data/extraido/social-encartes.json para readers/folheto.mjs.
// Comércio de bairro (segment: 'bairro'): antes de gastar crédito do serviço, uma pré-checagem grátis abre o perfil
// público do Instagram (sem login, 1 perfil por vez, pausa de 1,5 s) e olha os 12 posts recentes e a data de cada um
// (texto alternativo da foto). Só chama o serviço pago se houver post novo desde a última coleta; se a pré-checagem
// falhar (bloqueio, página mudou, sem Chrome), segue como antes e chama o serviço. Estado em data/extraido/social-vistos.json.
// Lojas com teste: true saem em social-encartes-teste.json (o workflow não lê), até o Rafael aprovar.
// 04/12: cada mercado é lido em TODAS as redes que tem (antes o Facebook só valia para quem não tinha Instagram).
// Para caber nas franquias grátis com mais mercados, a coleta paga é incremental: (1) cada rede é consultada no máximo
// a cada SOCIAL_MIN_HORAS (4 h); (2) só pede os posts desde a última coleta com resultado (menos 12 h de folga), não os
// 7 dias inteiros; (3) os posts das coletas anteriores ficam no manifesto até 7 dias depois de publicados (o leitor
// usa o cache e o site, as páginas já baixadas). Mercado novo na lista ou SOCIAL_FORCE=1: janela inteira de 7 dias.
// Estado em social-status.json (campo "ultima"). 12/12: cada perfil tem o seu ritmo (social-vez.mjs; estado no campo
// "perfis"): quem teve oferta lida é consultado todo dia; quem só posta, a cada 5 dias; quem está parado, a cada 14. Na nuvem a pré-checagem grátis do Instagram falha sempre (o
// Instagram recusa os servidores do GitHub), então é a coleta incremental que segura o gasto.
import { dataDoCodigo } from './instagram-data.mjs';
import { vez } from './social-vez.mjs';
import { coletarJanela } from './social-janela.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// SOCIAL_OUT_DIR e SOCIAL_MOCK existem só para testar sem chaves nem serviço pago (SOCIAL_MOCK = JSON com posts prontos)
const DIR = process.env.SOCIAL_OUT_DIR || fileURLToPath(new URL('../data/extraido/', import.meta.url));
const OUT = path.join(DIR, 'social-encartes.json');
const OUT_TESTE = path.join(DIR, 'social-encartes-teste.json');
const VISTOS = path.join(DIR, 'social-vistos.json');
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SEM_VALIDADE_DIAS = 3; // arte de bairro sem data impressa vale até 3 dias após o post
const DAYS = 7; // o Lourencini posta com menos frequência; com 6 posts por perfil o custo diário fica parecido com 3 dias x 12
const SINCE = Date.now() - DAYS * 86400e3;
const MIN_HORAS = Number(process.env.SOCIAL_MIN_HORAS || 4); // intervalo mínimo entre coletas pagas da mesma rede
const FORCE = !!process.env.SOCIAL_FORCE;
let JANELA = SINCE; // início da janela pedida ao serviço nesta rede (muda em collect)
let VEZ = {}; // mercado -> { dias, posts } desta rede nesta rodada (social-vez.mjs)
const postsDe = (market) => VEZ[market]?.posts ?? 6; // serviço que cobra por post (Bright Data)
const KEYS = { apify: process.env.APIFY_TOKEN, brightdata: process.env.BRIGHTDATA_TOKEN, scrapecreators: process.env.SCRAPECREATORS_KEY, socialcrawl: process.env.SOCIALCRAWL_KEY, crawlbase: process.env.CRAWLBASE_TOKEN };
// STUK: o próprio site diz que sai um jornal novo por dia, então vale no dia do post.
const MARKETS = {
  Nevada: { ig: 'redenevada', fb: 'https://www.facebook.com/redenevada/', daily: false },
  STUK: { ig: 'supermercadostuk', fb: 'https://www.facebook.com/SuperMercadoStuk/', daily: true },
  Lourencini: { ig: 'lourencinisupermercados', fb: 'https://www.facebook.com/LourenciniSupermercados/', daily: false },
  // Comércio de bairro: segment 'bairro' vai ao manifesto; cidades = onde ficam as lojas.
  'Família Lima': { ig: 'supermercadofamilialima', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá', 'Ribeirão Pires'] },
  'Mercado Capital': { ig: 'mercadocapitalmaua', fb: 'https://www.facebook.com/profile.php?id=61572556502031', /* Mercado Capital Itapark */ daily: false, segment: 'bairro', cidades: ['Mauá'] },
  'Mercadinho Parceiro': { ig: 'mercadinhoparceiro', fb: 'https://www.facebook.com/p/mercadinho-Parceiro-61560723461690/', daily: false, segment: 'bairro', cidades: ['Mauá'] },
  'Mercado Baratinho': { ig: 'mercadobaratinhooficial', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // 3 lojas
  'Carnes Santana': { ig: '_carnessantanamaua', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] },
  // 29/11: só Facebook (sem Instagram conhecido). O Facebook só volta posts por serviço pago (Apify renova em 01/12; ScrapeCreators sem crédito)
  'Mercado Tudo Bom': { ig: null, fb: 'https://www.facebook.com/MERCADOTUDOBOM/', daily: false, segment: 'bairro', cidades: ['Mauá'] },
  'Max Carnes Oratório': { ig: null, fb: 'https://www.facebook.com/p/Max-Carnes-Oratorio-100063569021119/', daily: false, segment: 'bairro', cidades: ['Mauá'] },
  // Em teste (saem à parte, não vão para o site):
  'Sacolão São Jorge': { ig: 'sacolaosaojorge', fb: 'https://www.facebook.com/100402335788177/', daily: false, segment: 'bairro', cidades: ['Mauá'] }, // Guapituba
  'Consulado do Churrasco': { ig: 'consuladodochurrascopremium', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] },
  // 02/12: empórios, adegas e casas do norte com post no Instagram nos últimos 30 dias (pré-checagem do kit). Em teste até
  // conferir se as artes trazem preço legível.
  'Hammel Distribuidora': { ig: 'hammel.distribuidora', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // bebidas, Av. Ayrton Senna da Silva, 541
  'Santa Adega': { ig: 'santa.adegaa', fb: null, daily: false, segment: 'bairro', cidades: ['Ribeirão Pires'] },
  'Cheirin Bão Mauá': { ig: 'cheirinbaomaua', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // empório mineiro
  'Cheirin Bão Ribeirão Pires': { ig: 'cheirinbaoribeiraopires', fb: null, daily: false, segment: 'bairro', cidades: ['Ribeirão Pires'] },
  'Casa do Norte Abençoado': { ig: 'casadonorteabencoado', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // R. Havana, 14
  'Cerealista Oliveira': { ig: 'oliveiracerealista', fb: null, daily: false, segment: 'bairro', cidades: ['Ribeirão Pires'] }, // Av. Francisco Monteiro, 145
  'Empório FHG': { ig: 'emporio_fhg', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // empório de carnes
  // 05/12 (varredura pela base de CNPJ, docs/varredura-maua-rp.md): atacadista com 2 lojas e casa de carnes com 3, ambos em Mauá
  'São Jorge Atacadista': { ig: 'saojorgeatacadista', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] },
  // Farmácia: o robots.txt da Campeã (plataforma Convertiez) proíbe agentes de IA e /api/; fica só o Instagram (loja Av. Barão de Mauá, 244)
  // segment 'bairro' só para passar pela pré-checagem grátis (sem post novo, não gasta crédito); ao aprovar, tratar como farmácia
  'Drogarias Campeã': { ig: 'drogariascampea', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] },
  // Lins (varredura de 08/12/2026, docs/varredura-lins.md): comércio local com Instagram/Facebook. Direto no site, sem
  // fase de teste (pedido do Rafael): perfil cujas artes não trazem preço simplesmente não gera oferta.
  'Serve Mais Lins': { ig: 'servemais_lins', fb: null, daily: false, segment: 'bairro', cidades: ['Lins'] }, // mercado
  'Supermercado Schiavon': { ig: 'schiavonsupermercado', fb: null, daily: false, segment: 'bairro', cidades: ['Lins'] }, // mercado
  'Bandeirantes Supermercados': { ig: 'bandeirantessupermercadoslins', fb: 'https://www.facebook.com/BandeirantesSupermercadosLins/', daily: false, segment: 'bairro', cidades: ['Lins'] }, // mercado
  'Casa Hirata': { ig: 'casahirata', fb: 'https://www.facebook.com/casahirata/', daily: false, segment: 'bairro', cidades: ['Lins'] }, // mercado
  'Bom Preço Lins': { ig: 'bomprecolins', fb: null, daily: false, segment: 'bairro', cidades: ['Lins'] }, // mercado
  'Mercado Soberano': { ig: 'soberanolins', fb: null, daily: false, segment: 'bairro', cidades: ['Lins'] }, // mercado
  'Supermercado Yasi': { ig: 'supermercadoyasi', fb: null, daily: false, segment: 'bairro', cidades: ['Lins'] }, // mercado
  'Armazém Cravo e Canela': { ig: 'armazem_cravoecanela', fb: null, daily: false, segment: 'bairro', cidades: ['Lins'] }, // empório
  'Shopping dos Frios': { ig: 'shoppingdosfrios', fb: 'https://www.facebook.com/people/Shopping-dos-Frios/100063765781189/', daily: false, segment: 'bairro', cidades: ['Lins'] }, // atacado
  'Mercearia do Marcinho': { ig: null, fb: 'https://www.facebook.com/61557732777452', daily: false, segment: 'bairro', cidades: ['Lins'] }, // mercado
  'Mercado Renascer': { ig: null, fb: 'https://www.facebook.com/Leviresnascer/', daily: false, segment: 'bairro', cidades: ['Lins'] }, // mercado
  'Quitanda Casa das Frutas': { ig: null, fb: 'https://www.facebook.com/quitandacasadasfrutas/', daily: false, segment: 'bairro', cidades: ['Lins'] }, // hortifruti
  'Frutaria Lins': { ig: null, fb: 'https://www.facebook.com/frutarialins/', daily: false, segment: 'bairro', cidades: ['Lins'] }, // hortifruti
  'Drogaria Vida Lins': { ig: 'drogariavidalins', fb: null, daily: false, segment: 'bairro', cidades: ['Lins'] }, // farmácia
  'Farmelhor Lins': { ig: 'farmelhorlins', fb: null, daily: false, segment: 'bairro', cidades: ['Lins'] }, // farmácia
  'Drogaria Total Boa Vista': { ig: null, fb: 'https://www.facebook.com/DrogariaTotalUnidadeBoaVista/', daily: false, segment: 'bairro', cidades: ['Lins'] }, // farmácia
  'Carne e Cia Lins': { ig: 'carneecialins', fb: 'https://www.facebook.com/carneecialins/', daily: false, segment: 'bairro', cidades: ['Lins'] }, // açougue
  'Diabase Casa de Carnes': { ig: null, fb: 'https://www.facebook.com/DiabaseCasaDeCarnes/', daily: false, segment: 'bairro', cidades: ['Lins'] }, // açougue
  'Pavoni Carnes': { ig: null, fb: 'https://www.facebook.com/pavonicarneslins/', daily: false, segment: 'bairro', cidades: ['Lins'] }, // açougue
  'Casa de Carnes Nelore': { ig: null, fb: 'https://www.facebook.com/CasaDeCarneNelore/', daily: false, segment: 'bairro', cidades: ['Lins'] }, // açougue
  'Boi Brabo Lins': { ig: null, fb: 'https://www.facebook.com/boibrabolins/', daily: false, segment: 'bairro', cidades: ['Lins'] }, // açougue
  'Frangolândia Lins': { ig: null, fb: 'https://www.facebook.com/p/Frangol%C3%A2ndia-delivery-Lins-100054308659371/', daily: false, segment: 'bairro', cidades: ['Lins'] }, // açougue
  'Garramax Pet Shop': { ig: 'garramaxlins', fb: null, daily: false, segment: 'bairro', cidades: ['Lins'] }, // pet
  'Parada Animal': { ig: 'paradaanimal.petshop', fb: 'https://www.facebook.com/p/Parada-Animal-Pet-Shop-100041766527592/', daily: false, segment: 'bairro', cidades: ['Lins'] }, // pet
  'Mundo Animal Pet Store': { ig: 'mundoanimalpetstorelins', fb: null, daily: false, segment: 'bairro', cidades: ['Lins'] }, // pet
  'Animal Mix Lins': { ig: 'animalmixlins', fb: null, daily: false, segment: 'bairro', cidades: ['Lins'] }, // pet
  'Ponto Pet Lins': { ig: 'ponto_pet_lins', fb: null, daily: false, segment: 'bairro', cidades: ['Lins'] }, // pet
  'Pet Shop Curupira': { ig: null, fb: 'https://www.facebook.com/PetShopCurupiraLins/', daily: false, segment: 'bairro', cidades: ['Lins'] }, // pet
  'Pet Mais Lins': { ig: null, fb: 'https://www.facebook.com/petmaislins/', daily: false, segment: 'bairro', cidades: ['Lins'] }, // pet
  'Multimarcas Rações': { ig: null, fb: 'https://www.facebook.com/people/Multimarcas-Ra%C3%A7%C3%B5es/100063481089455/', daily: false, segment: 'bairro', cidades: ['Lins'] }, // pet
  'Armazém das Bebidas': { ig: null, fb: 'https://www.facebook.com/armazemdasbebidas.lins/', daily: false, segment: 'bairro', cidades: ['Lins'] }, // bebidas
  'SOS Meia Noite': { ig: null, fb: 'https://www.facebook.com/people/SOS-MEIA-NOITE/100047683226609/', daily: false, segment: 'bairro', cidades: ['Lins'] }, // bebidas
  'Mega Chopp Lins': { ig: null, fb: 'https://www.facebook.com/megachopplins/', daily: false, segment: 'bairro', cidades: ['Lins'] }, // bebidas
  'Disk Chopp Colina': { ig: null, fb: 'https://www.facebook.com/choppcolinalins/', daily: false, segment: 'bairro', cidades: ['Lins'] }, // bebidas
  // Varredura de 12/12/2026 (varreduras/maua-rp/presenca-rp.jsonl): Ribeirão Pires
  'Sacolão do Mineiro': { ig: 'sacolaomineiro', fb: null, daily: false, segment: 'bairro', cidades: ['Ribeirão Pires'] }, // hortifruti
  'Sacolão Santa Luzia': { ig: 'sacolaosantaluziaoficial', fb: null, daily: false, segment: 'bairro', cidades: ['Ribeirão Pires'] }, // hortifruti
  'Drogaria Polyana': { ig: 'drogaria_polyana', fb: 'https://www.facebook.com/DROGARIAPOLYANARP/', daily: false, segment: 'bairro', cidades: ['Ribeirão Pires'] }, // farmácia
  'Hortifruti Du\'s Meninos': { ig: null, fb: 'https://www.facebook.com/HortifrutiDusmeninos/', daily: false, segment: 'bairro', cidades: ['Ribeirão Pires'] }, // hortifruti
  'Quatá Alimentos': { ig: null, fb: 'https://www.facebook.com/people/Quat%C3%A1-Alimentos/100090275342524/', daily: false, segment: 'bairro', cidades: ['Ribeirão Pires'] }, // mercado
  'Izzo Carnes': { ig: null, fb: 'https://www.facebook.com/IzzoCarnesRP/', daily: false, segment: 'bairro', cidades: ['Ribeirão Pires'] }, // açougue
  'Peixaria Rejamar': { ig: null, fb: 'https://www.facebook.com/peixariarejamar/', daily: false, segment: 'bairro', cidades: ['Ribeirão Pires'] }, // peixaria
  'Adega Barreto': { ig: null, fb: 'https://www.facebook.com/adegabarretoo/', daily: false, segment: 'bairro', cidades: ['Ribeirão Pires'] }, // adega
  'Adega Di Pelle': { ig: null, fb: 'https://www.facebook.com/adegadipelle/', daily: false, segment: 'bairro', cidades: ['Ribeirão Pires'] }, // adega
  'Big Beer': { ig: null, fb: 'https://www.facebook.com/bigbeer.adega/', daily: false, segment: 'bairro', cidades: ['Ribeirão Pires'] }, // adega
  'LigChopp Germânia': { ig: null, fb: 'https://www.facebook.com/people/LigChopp-Germ%C3%A2nia-Ribeir%C3%A3o-Pires-SP/61553470223831/', daily: false, segment: 'bairro', cidades: ['Ribeirão Pires'] }, // adega
  // Varredura de 12/12/2026 (varreduras/lins/presenca-D.jsonl): Lins, o que faltava
  'Supermercado Bom Viver': { ig: 'super_mercadobomviver', fb: null, daily: false, segment: 'bairro', cidades: ['Lins'] }, // mercado
  'Casa Pet Lins': { ig: 'casa.petlins', fb: 'https://www.facebook.com/people/Casa-Pet/100054455141024/', daily: false, segment: 'bairro', cidades: ['Lins'] }, // pet shop
  'Supermercado RedePas Confiança': { ig: null, fb: 'https://www.facebook.com/redepas.confianca/', daily: false, segment: 'bairro', cidades: ['Lins'] }, // mercado
  'Mercearia do Zezão': { ig: null, fb: 'https://www.facebook.com/merceariadozezao/', daily: false, segment: 'bairro', cidades: ['Lins'] }, // mercado
  'Peixes & Cia': { ig: null, fb: 'https://www.facebook.com/peixes.cia10/', daily: false, segment: 'bairro', cidades: ['Lins'] }, // peixaria
  'Stilo Agropet': { ig: null, fb: 'https://www.facebook.com/stiloagropet/', daily: false, segment: 'bairro', cidades: ['Lins'] }, // pet shop
  'Pet Center Lins': { ig: null, fb: 'https://www.facebook.com/people/Petcenterlins/61552181679554/', daily: false, segment: 'bairro', cidades: ['Lins'] }, // pet shop
  // Mauá: varredura de Instagram/Facebook de 12/12/2026 (Google Maps + busca por nome; varreduras/maua-rp/presenca-maua.jsonl)
  'Hortifruti Em Família': { ig: 'emfamiliahortifruti', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // hortifruti
  'Hortifruti Du\'s Meninos Mauá': { ig: 'dusmeninos_hortifruti', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // hortifruti
  'Empório Hortifruti da Fazenda': { ig: 'emporioehortifrutidafazenda', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // hortifruti
  'Mercado Super Loucura': { ig: 'mercadosuperloucura', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // mercado
  'Atacadão do Ovo': { ig: 'atacado_do_ovo_distribuidora', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // atacado
  'Drogarias Bueno Mauá': { ig: 'drogariasbueno', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // farmácia
  'Comércio de Carnes Boi de Raça': { ig: null, fb: 'https://www.facebook.com/comerciodecarnesboideraca', daily: false, segment: 'bairro', cidades: ['Mauá'] }, // açougue
  'Drogaria da Pátria': { ig: 'drogariadapatria', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // farmácia
  'SR Mercado': { ig: 'srmercado.maua', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // mercado
  'Mercado Ciane': { ig: 'mercado_ciane', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // mercado
  'Casa do Cão & Gato': { ig: 'casadocaoegato_', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // pet shop
  'Adega Caribe': { ig: 'aadegacaribe', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // adega
  'Empório Pai e Filho': { ig: 'emporiopaiefilhomaua', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // empório
  'Drogaria Pharma Ultra': { ig: 'drogariapharmaultra', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // farmácia
  '4 Patas Casa de Ração': { ig: '4patascasa', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // pet shop
  'Papa Léguas Agropet': { ig: 'agropetpapaleguas', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // pet shop
  'YamaPets': { ig: 'yamapets.oficial', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // pet shop
  'Adega Santa Rosa': { ig: 'adega_santarosa', fb: 'https://www.facebook.com/SANTAROSAADEGA/', daily: false, segment: 'bairro', cidades: ['Mauá'] }, // adega
  'Hello Miar Casa de Ração': { ig: 'hellomiarloja', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // pet shop
  'Servi Farma': { ig: 'servi_farma2023', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // farmácia
  'Empório Tony': { ig: 'emporio_tony', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // adega
  'Peixaria Monte Sião': { ig: 'peixaria.monte.siao', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // peixaria
  'Casa do Norte Asa Branca': { ig: 'casa.asabranca', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // empório
  'Ponto Express': { ig: 'p.ontoexpress', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // mercado
  'Mimo\'s Pets': { ig: 'mimos_pet____', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // pet shop
  'Adega do Parque': { ig: 'aadegadoparque', fb: 'https://www.facebook.com/p/Adega-do-Parque-100085346660543/', daily: false, segment: 'bairro', cidades: ['Mauá'] }, // adega
  'Top Carnes Nova Mauá': { ig: 'topcarnesmaua', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // açougue
  'Mercado Fonte Nova': { ig: 'mercado_fontenova', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // mercado
  'Mercado do Vale': { ig: 'mercado_dovale', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // mercado
  'Ovos da Fazenda': { ig: 'ovosdafazenda2023', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // empório
  // Varredura de 12/12/2026, fechamento (mapa, guia e sites; só perfil com publicação nos últimos 6 meses, conferido por recon/perfis.mjs)
  'Supermercado Souza': { ig: '_mercadosouza', fb: null, daily: false, segment: 'bairro', cidades: ['Lins'] }, // mercado
  'Hortifruti Schiavon': { ig: 'hortifrutischiavon', fb: null, daily: false, segment: 'bairro', cidades: ['Lins'] }, // hortifruti
  'Blend Beef': { ig: 'blendbeefoficial', fb: null, daily: false, segment: 'bairro', cidades: ['Lins'] }, // açougue
  'Empório Margarida': { ig: 'emporiomargarida_lins', fb: null, daily: false, segment: 'bairro', cidades: ['Lins'] }, // empório
  'Vila Pet Lins': { ig: 'vilapetlins', fb: null, daily: false, segment: 'bairro', cidades: ['Lins'] }, // pet
  'AnimaPet Lins': { ig: 'animapetlins', fb: null, daily: false, segment: 'bairro', cidades: ['Lins'] }, // pet
  'Bom Preço Gourmet Lins': { ig: 'bomprecogourmetlins', fb: null, daily: false, segment: 'bairro', cidades: ['Lins'] }, // mercado
  'Essências do Campo': { ig: 'essenciasdocampolins', fb: null, daily: false, segment: 'bairro', cidades: ['Lins'] }, // empório
  'Horta Santa Terezinha': { ig: 'hortasantaterezinha.lins', fb: null, daily: false, segment: 'bairro', cidades: ['Lins'] }, // hortifruti
  'Império das Carnes': { ig: null, fb: 'https://www.facebook.com/imperiodascarnes0/', daily: false, segment: 'bairro', cidades: ['Lins'] }, // açougue
  'Pet Folia Rações': { ig: null, fb: 'https://www.facebook.com/PetFoliaLins/', daily: false, segment: 'bairro', cidades: ['Lins'] }, // pet
  'Petland Lins': { ig: 'petlandlins', fb: null, daily: false, segment: 'bairro', cidades: ['Lins'] }, // pet
  'Master 014 Adega': { ig: 'master014adega', fb: null, daily: false, segment: 'bairro', cidades: ['Lins'] }, // adega
  'Tutty Atacadão das Fraldas': { ig: 'tuttyatacadao', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // atacado
  'PraBar Bebidas': { ig: 'prabarbebidas', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // bebidas
  'Drogaria Grande ABC': { ig: 'drogariagrandeabc', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // farmácia
  'Ultrafarma Zaíra': { ig: null, fb: 'https://www.facebook.com/61557625221965/', daily: false, segment: 'bairro', cidades: ['Mauá'] }, // farmácia
  'Estação 85 BBQ': { ig: 'estacao85bbq', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // açougue
  'Hortifruti Sabor da Terra': { ig: 'sabordaterra_psv', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // hortifruti
  'Adega Parada Louca': { ig: 'adega_paradalouca', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // adega
  'Adega J&J': { ig: 'adega__jj', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // adega
  'Adega Figueiredo': { ig: 'adega_figueiredo22', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // adega
  'ZM Rações': { ig: 'zm_racoes', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // pet
  'Drogaria Esperança': { ig: '_drogariaesperanca', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // farmácia
  'Drogaria Cortez': { ig: null, fb: 'https://www.facebook.com/drogariascortez/', daily: false, segment: 'bairro', cidades: ['Mauá'] }, // farmácia
  'Pequenos de Patas': { ig: 'pequenosdepatas', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // pet
  'Mercado GP': { ig: 'mercados_gp', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // mercado
  'Adega do Bigode Mauá': { ig: 'a_adega_do_bigode', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // adega
  'Vila Verde Produtos Naturais': { ig: 'oficialvilaverde', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // empório
  'Pet Primavera': { ig: 'pet_primavera', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // pet
  'Xinhos Pet Store': { ig: 'xinhos.petstore', fb: null, daily: false, segment: 'bairro', cidades: ['Mauá'] }, // pet
  'Agropecuária Guiu': { ig: 'agropecuariaguiu', fb: null, daily: false, segment: 'bairro', cidades: ['Ribeirão Pires'] }, // pet
  'Agropecuária Braqueara': { ig: 'braqueara', fb: null, daily: false, segment: 'bairro', cidades: ['Ribeirão Pires'] }, // pet
  'Romavi Nutri': { ig: 'romavinutri', fb: null, daily: false, segment: 'bairro', cidades: ['Ribeirão Pires'] }, // empório
  'Ribeirão Mundo Pet': { ig: 'ribeirao_mundo_pet', fb: null, daily: false, segment: 'bairro', cidades: ['Ribeirão Pires'] }, // pet
  'Frutaria Mirante': { ig: 'frutaria__mirante', fb: null, daily: false, segment: 'bairro', cidades: ['Ribeirão Pires'] }, // hortifruti
  'DoCampo Agro e Pet': { ig: 'docampo.23', fb: null, daily: false, segment: 'bairro', cidades: ['Ribeirão Pires'] }, // pet
};
let TARGETS = MARKETS; // perfis que o serviço pago vai consultar nesta rodada (muda depois da pré-checagem)
const MOCK = process.env.SOCIAL_MOCK;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const toIso = (t) => { if (t == null || t === '') return null; const n = Number(t); const d = Number.isFinite(n) ? new Date(n < 1e12 ? n * 1000 : n) : new Date(t); return isNaN(d) ? null : d.toISOString(); };
// data do post em qualquer campo com nome de data/hora (cada serviço usa um nome: taken_at, timestamp, created_time, date...)
function findWhen(p) {
  for (const [k, v] of Object.entries(p || {})) {
    if (!/time|date|taken|created|published|posted/i.test(k) || v == null || typeof v === 'object') continue;
    const iso = toIso(v);
    if (iso && Date.parse(iso) > Date.parse('2015-01-01') && Date.parse(iso) < Date.now() + 86400e3) return iso;
  }
  return null;
}
const recent = (iso) => iso && Date.parse(iso) >= SINCE;
const marketOfIg = (u) => Object.entries(MARKETS).find(([, v]) => v.ig === String(u || '').toLowerCase())?.[0];
// Chave da página: o número (links /p/nome-123 e profile.php?id=123) ou o nome em facebook.com/<nome>/.
const fbKey = (u) => (u.match(/\d{10,}/) || [u.split('/')[3]])[0].toLowerCase();
const marketOfFb = (s) => Object.entries(MARKETS).find(([, v]) => v.fb && String(s || '').toLowerCase().includes(fbKey(v.fb)))?.[0];
// imagens de post (CDN do Instagram/Facebook) achadas em qualquer campo; foto de perfil fica de fora
function findImages(obj, out = []) {
  if (typeof obj === 'string') { if (/^https:\/\/[^ ]*(cdninstagram|fbcdn|scontent)[^ ]*/.test(obj) && !/s150x150|p50x50|profile_pic|\/v\/t1\.30497/.test(obj)) out.push(obj); }
  else if (Array.isArray(obj)) obj.forEach((x) => findImages(x, out));
  else if (obj && typeof obj === 'object') for (const [k, v] of Object.entries(obj)) if (!/profile|avatar|owner|author|user_pic/i.test(k)) findImages(v, out);
  return out;
}

// ---------- serviços: cada um devolve posts no formato { market, net, code, when, link, images, owner } ----------
async function apify(net) {
  const actor = net === 'ig' ? 'apify~instagram-post-scraper' : 'apify~facebook-posts-scraper';
  // o filtro de data vale para o pedido inteiro: um pedido por tamanho de janela
  const janelas = new Map();
  for (const [k, m] of Object.entries(TARGETS)) { const d = VEZ[k]?.dias ?? DAYS; janelas.set(d, [...(janelas.get(d) || []), m]); }
  const items = [];
  for (const [dias, ms] of janelas) {
    const input = net === 'ig'
      ? { username: ms.map((m) => m.ig), resultsLimit: 6, onlyPostsNewerThan: `${dias} days` }
      : { startUrls: ms.map((m) => ({ url: m.fb })), resultsLimit: 6, onlyPostsNewerThan: `${dias} days` };
    const r = await fetch(`https://api.apify.com/v2/acts/${actor}/run-sync-get-dataset-items?token=${KEYS.apify}&timeout=280`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input), signal: AbortSignal.timeout(320000),
    });
    if (!r.ok) throw new Error(`HTTP ${r.status} ${(await r.text()).slice(0, 160)}`);
    const j = await r.json();
    if (Array.isArray(j)) items.push(...j);
  }
  return items.map((p) => {
    if (net === 'ig') {
      const imgs = [...(p.childPosts || []).filter((c) => c.type !== 'Video').map((c) => c.displayUrl), ...(p.images || [])];
      if (!imgs.length && p.type !== 'Video') imgs.push(p.displayUrl);
      const code = p.shortCode || p.id;
      return { market: marketOfIg(p.ownerUsername), net, code, when: toIso(p.timestamp), link: p.url || `https://www.instagram.com/p/${code}/`, images: imgs, owner: '@' + p.ownerUsername };
    }
    const imgs = (p.media || []).map((x) => x?.photo_image?.uri || x?.image?.uri || x?.thumbnail);
    return { market: marketOfFb(p.facebookUrl || p.inputUrl || p.pageName || p.url), net, code: p.postId || p.id, when: toIso(p.time || p.timestamp), link: p.url, images: imgs, owner: p.pageName };
  });
}

async function brightdata(net) {
  // Web Scraper API: posts recentes de cada perfil ("discover by url"); se demorar, vira snapshot e é consultado depois
  const ds = net === 'ig' ? 'gd_lk5ns7kz21pck8jpis' : 'gd_lkaxegm826bjpoo9m5';
  const pedidos = Object.entries(TARGETS).map(([k, m]) => ({ url: net === 'ig' ? `https://www.instagram.com/${m.ig}/` : m.fb, num_of_posts: postsDe(k) }));
  const H = { Authorization: `Bearer ${KEYS.brightdata}`, 'Content-Type': 'application/json' };
  // Pacote que não ficou pronto na rodada anterior: o Bright Data termina e cobra mesmo assim, então ele é buscado
  // antes de pedir outro (12/12/2026: o Facebook, com ~50 páginas, passava dos 2,7 min de espera todo dia e nada entrava)
  const pend = PENDENTES[net];
  if (pend?.id && Date.now() - Date.parse(pend.em) < 36 * 3600e3) {
    const rp = await fetch(`https://api.brightdata.com/datasets/v3/snapshot/${pend.id}?format=json`, { headers: H, signal: AbortSignal.timeout(60000) }).catch(() => null);
    if (rp?.status === 202) { (STATUS.pendentes ??= {})[net] = pend; throw new Error(`snapshot ${pend.id} da rodada anterior ainda em andamento; sem pedir outro`); }
    if (rp?.ok) { console.log(`  ${net}: brightdata, pacote pendente ${pend.id} (pedido em ${pend.em}) pronto`); PEDIDO_EM[net] = pend.em; PEDIDO_ALVOS[net] = pend.alvos; return postsBright(await rp.json(), net); }
  }
  // Instagram: descoberta por endereço do perfil, sempre assíncrona (/trigger + consulta do snapshot).
  // Facebook: o dataset de posts de página é "coleta por endereço" (/scrape). O formato de start_date não é documentado: o filtro de data fica do nosso lado.
  let r;
  if (net === 'ig') {
    r = await fetch(`https://api.brightdata.com/datasets/v3/trigger?dataset_id=${ds}&notify=false&include_errors=true&type=discover_new&discover_by=url`, {
      method: 'POST', headers: H, body: JSON.stringify({ input: pedidos, limit_per_input: null }), signal: AbortSignal.timeout(60000),
    });
    if (!r.ok) throw new Error(`HTTP ${r.status} ${(await r.text()).slice(0, 160)}`);
    const idIg = (await r.json()).snapshot_id;
    if (!idIg) throw new Error('trigger sem snapshot_id');
    r = { status: 202, json: async () => ({ snapshot_id: idIg }) };
  } else {
    r = await fetch(`https://api.brightdata.com/datasets/v3/scrape?dataset_id=${ds}&format=json&include_errors=true`, {
      method: 'POST', headers: H, body: JSON.stringify(pedidos), signal: AbortSignal.timeout(180000),
    });
  }
  if (r.status === 202) {
    const { snapshot_id: id } = await r.json();
    // espera limitada: coleta que não termina não pode segurar a publicação do site. Instagram (12 perfis) levou mais de 8 min em 30/11
    const tentativas = net === 'ig' ? 150 : 16;
    for (let i = 0; i < tentativas; i++) {
      await sleep(10000);
      r = await fetch(`https://api.brightdata.com/datasets/v3/snapshot/${id}?format=json`, { headers: H, signal: AbortSignal.timeout(20000) });
      if (r.status !== 202) break;
    }
    if (r.status === 202) { (STATUS.pendentes ??= {})[net] = { id, em: new Date().toISOString(), alvos: Object.keys(TARGETS) }; throw new Error(`snapshot ${id} ainda em andamento depois de ${Math.round(tentativas / 6)} min (fica para a próxima rodada)`); }
  }
  if (!r.ok) throw new Error(`HTTP ${r.status} ${(await r.text()).slice(0, 160)}`);
  return postsBright(await r.json(), net);
}
/** Posts do formato do Bright Data (Instagram ou Facebook) no formato do coletor. */
function postsBright(items, net) {
  return (Array.isArray(items) ? items : []).filter((p) => !p.error && !/reel|video|clips/i.test(String(p.content_type || p.product_type || p.post_type || ''))).map((p) => {
    const owner = p.user_posted || p.page_name || p.profile_name || '';
    const market = net === 'ig' ? marketOfIg(owner) || marketOfIg(String(p.input?.url || '').split('/')[3]) : marketOfFb(p.page_url || p.input?.url || p.url);
    const images = [...(p.photos || []), ...(p.attachments || []).filter((a) => !/video/i.test(a?.type || '')).map((a) => a.url || a.attachment_url || a.thumbnail_url), p.post_image]
      .filter((u) => typeof u === 'string' && /^https?:\/\/\S+(fbcdn|scontent|cdninstagram|\.(jpe?g|png|webp))/i.test(u));
    return { market, net, code: p.shortcode || p.post_id || p.id || String(p.url || '').split('/').filter(Boolean).pop(), when: toIso(p.date_posted || p.timestamp), link: p.url, images: images.length ? images : findImages(p), owner };
  });
}

async function scrapecreators(net) {
  const H = { 'x-api-key': KEYS.scrapecreators };
  const out = [];
  for (const [market, m] of Object.entries(TARGETS)) {
    if (net === 'fb' && !m.fb) continue;
    const url = net === 'ig'
      ? `https://api.scrapecreators.com/v2/instagram/user/posts?handle=${m.ig}&trim=false`
      : `https://api.scrapecreators.com/v1/facebook/profile/posts?url=${encodeURIComponent(m.fb)}`;
    const r = await fetch(url, { headers: H, signal: AbortSignal.timeout(90000) });
    if (!r.ok) throw new Error(`HTTP ${r.status} ${(await r.text()).slice(0, 160)}`);
    const j = await r.json();
    for (const p of j.items || j.posts || j.data || []) {
      if (net === 'ig') {
        if (p.media_type === 2) continue; // vídeo
        const media = p.carousel_media?.length ? p.carousel_media.filter((c) => c.media_type !== 2) : [p];
        const images = media.map((c) => c.image_versions2?.candidates?.[0]?.url || c.display_url).filter(Boolean);
        out.push({ market, net, code: p.code || p.shortcode || p.id, when: toIso(p.taken_at || p.taken_at_timestamp), link: `https://www.instagram.com/p/${p.code || p.shortcode}/`, images, owner: '@' + m.ig });
      } else {
        out.push({ market, net, code: p.id || p.post_id, when: toIso(p.publishTime || p.creation_time || p.timestamp), link: p.url || p.permalink, images: findImages(p), owner: market });
      }
    }
    await sleep(1000);
  }
  return out;
}

async function socialcrawl(net) {
  // só Instagram (não achei endpoint de posts de página do Facebook na documentação)
  if (net !== 'ig') return [];
  const out = [];
  for (const [market, m] of Object.entries(TARGETS)) {
    const since = new Date(SINCE).toISOString().slice(0, 10);
    const r = await fetch(`https://www.socialcrawl.dev/v1/instagram/profile/posts?handle=${m.ig}&since=${since}`, { headers: { 'x-api-key': KEYS.socialcrawl }, signal: AbortSignal.timeout(90000) });
    if (!r.ok) throw new Error(`HTTP ${r.status} ${(await r.text()).slice(0, 160)}`);
    const j = await r.json();
    const items = j.data?.items || j.items || j.data?.posts || [];
    for (const p of items) {
      if (/video|reel|clip/i.test(String(p.media_type ?? p.type ?? p.product_type ?? ''))) continue;
      const code = p.shortcode || p.code || p.id;
      const imgs = [...(p.carousel || p.carousel_media || p.children || []).map((c) => c.image_url || c.display_url || c.url || c.image_versions2?.candidates?.[0]?.url), p.image_url, p.display_url, p.thumbnail_url];
      const images = imgs.filter((u) => typeof u === 'string');
      out.push({ market, net, code, when: toIso(p.taken_at || p.timestamp || p.created_at || p.published_at) || findWhen(p), link: p.url || p.permalink || `https://www.instagram.com/p/${code}/`, images: images.length ? images : findImages(p), owner: '@' + m.ig });
    }
    await sleep(1000);
  }
  return out;
}

async function crawlbase(net) {
  if (net === 'fb') return []; // 29/11: o extrator de Facebook voltou 0 posts em todas as páginas e gastou a cota grátis (500 pedidos) do Instagram
  // Crawling API com os extratores prontos do Crawlbase (instagram-profile e facebook-page).
  // A documentação não detalha os campos: as imagens dos posts são achadas em qualquer campo (findImages).
  const out = [];
  for (const [market, m] of Object.entries(TARGETS)) {
    const page = net === 'ig' ? `https://www.instagram.com/${m.ig}/` : m.fb;
    if (!page) continue;
    const scraper = net === 'ig' ? 'instagram-profile' : 'facebook-page';
    // Perfil que volta vazio é comum (22/11: Família Lima, Mercado Capital e Carnes Santana vieram com 0 posts): uma segunda tentativa
    // Uma página que dá erro não derruba as demais (29/11: o erro de uma página do Facebook cortava a coleta das seguintes)
    let posts = [], tentativas = 0, erroPagina = null;
    while (!posts.length && tentativas < 2 && !erroPagina) {
      if (tentativas++) await sleep(5000);
      try {
        const r = await fetch(`https://api.crawlbase.com/?token=${KEYS.crawlbase}&scraper=${scraper}&url=${encodeURIComponent(page)}`, { signal: AbortSignal.timeout(120000) });
        if (!r.ok) throw new Error(`HTTP ${r.status} ${(await r.text()).slice(0, 160)}`);
        const j = await r.json();
        const body = j.body || j;
        posts = body.posts || body.feed || body.timeline || [];
      } catch (e) { erroPagina = String(e.message).slice(0, 160); }
    }
    // diagnóstico por perfil (vai para social-status.json): onde se perdem os posts de cada mercado
    const diag = { net, tentativas, recebidos: posts.length, video: 0, semCodigo: 0, semImagem: 0, aproveitados: 0, ...(erroPagina ? { erro: erroPagina } : {}) };
    (STATUS.crawlbasePerfis ??= {})[market + (net === 'fb' ? ' (fb)' : '')] = diag;
    for (const p of posts) {
      const link = p.link || p.url || p.postUrl || '';
      const code = (link.match(/\/(?:p|reel|posts)\/([^/?]+)/) || [])[1] || p.id || p.shortcode;
      if (!code) { diag.semCodigo++; continue; }
      if (/video|reel/i.test(String(p.type || p.mediaType || '')) || /\/reel\//.test(link)) { diag.video++; continue; }
      // sem data na resposta, conta como recente: a validade impressa no jornal decide se vale
      // o Crawlbase não manda a data: sai do código do post (instagram-data.mjs), sem custo
      const real = toIso(p.dateTime || p.date || p.timestamp || p.postDate || p.publishedAt) || findWhen(p) || (net === 'ig' ? dataDoCodigo(code) : null);
      const imgs = findImages(p);
      if (!imgs.length) diag.semImagem++; else diag.aproveitados++;
      out.push({ market, net, code, when: real || new Date().toISOString(), noDate: !real, link: link || page, images: imgs, owner: net === 'ig' ? '@' + m.ig : market });
    }
    await sleep(1500);
  }
  return out;
}

// ---------- pré-checagem grátis (Instagram público, sem login) ----------
const MESES = { january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
  janeiro: 1, fevereiro: 2, março: 3, marco: 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12 };
// "Photo by X on November 16, 2026." (inglês) ou "... 16 de novembro de 2026" (português) -> 'AAAA-MM-DD'
function dateOfAlt(alt) {
  const s = String(alt || '').toLowerCase();
  let m = s.match(/\bon ([a-zç]+) (\d{1,2}),? (\d{4})/), d, mo, y;
  if (m) { mo = MESES[m[1]]; d = +m[2]; y = +m[3]; }
  else if ((m = s.match(/(\d{1,2}) de ([a-zç]+)(?: de)? (\d{4})/))) { mo = MESES[m[2]]; d = +m[1]; y = +m[3]; }
  return mo ? `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}` : null;
}
const readJson = (f, fallback) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return fallback; } };
// Devolve { handle: { ok, posts: [{ code, date }], latest } }; ok:false quando não deu para ler (aí o serviço é chamado)
async function precheck(handles) {
  const out = {};
  let browser;
  try {
    const { chromium } = await import('playwright-core');
    browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--disable-gpu'] });
    const ctx = await browser.newContext({ locale: 'pt-BR', viewport: { width: 1200, height: 1000 } });
    let ruins = 0; // na nuvem o Instagram recusa todos: 4 falhas seguidas e desiste (antes eram ~12 min perdidos por rodada)
    for (const h of handles) {
      if (ruins >= 4) { out[h] = { ok: false, motivo: 'Instagram recusou os 4 anteriores' }; continue; }
      const page = await ctx.newPage();
      try {
        await page.goto(`https://www.instagram.com/${h}/`, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await page.waitForSelector('a[href*="/p/"]', { timeout: 10000 }).catch(() => {});
        const raw = await page.evaluate(() => [...document.querySelectorAll('a[href*="/p/"],a[href*="/reel/"]')].map((a) => ({ h: a.getAttribute('href'), alt: a.querySelector('img')?.alt || '' })));
        const posts = raw.map((r) => ({ code: (r.h.match(/\/(?:p|reel)\/([^/?]+)/) || [])[1], date: dateOfAlt(r.alt), video: /\/reel\//.test(r.h) || /^video by/i.test(r.alt) })).filter((p) => p.code);
        const dates = posts.map((p) => p.date).filter(Boolean).sort();
        // sem posts, ou nenhum com data legível: página bloqueada ou mudou -> não confiar
        out[h] = posts.length && dates.length ? { ok: true, posts, latest: dates[dates.length - 1] } : { ok: false, motivo: posts.length ? 'sem data no texto alternativo' : 'nenhum post visível (login/bloqueio?)' };
      } catch (e) { out[h] = { ok: false, motivo: String(e.message).slice(0, 100) }; }
      ruins = out[h].ok ? 0 : ruins + 1;
      await page.close();
      await sleep(1500);
    }
  } catch (e) { for (const h of handles) out[h] ??= { ok: false, motivo: 'navegador indisponível: ' + String(e.message).slice(0, 80) }; }
  finally { await browser?.close().catch(() => {}); }
  return out;
}
// Há post novo? Sem estado anterior ou sem leitura válida: sim (chama o serviço). Post antigo que só entrou na janela
// dos 12 (apagaram um mais novo) não conta: exige código não visto E data >= último visto. Vídeo/reel não conta (o coletor ignora vídeo).
function hasNew(res, state) {
  if (!res?.ok || !state) return true;
  const seen = new Set(state.codes || []);
  return res.posts.some((p) => !p.video && !seen.has(p.code) && (!p.date || p.date >= state.latest));
}
const vistos = readJson(VISTOS, {});
let PRE = {}; // resultado da pré-checagem desta rodada, por handle

// ---------- cadeia de reserva ----------
const SERVICES = [['apify', apify], ['brightdata', brightdata], ['scrapecreators', scrapecreators], ['socialcrawl', socialcrawl], ['crawlbase', crawlbase]];
// SOCIAL_SKIP=apify,brightdata pula serviços (para testar as reservas)
const STATUS = { em: new Date().toISOString(), servicos: [] };
const SKIP = new Set(String(process.env.SOCIAL_SKIP || '').split(',').map((x) => x.trim()).filter(Boolean));
// Apify e Bright Data filtram por data/quantidade: resposta sem erro e sem post é "nada novo", não passa a vez
// (antes, 0 posts chamava o próximo serviço e gastava a franquia dele à toa).
const CONFIAVEIS = new Set(['apify', 'brightdata']);
const STATUS_FILE = path.join(DIR, 'social-status.json');
const ULTIMA = readJson(STATUS_FILE, {}).ultima || {}; // { ig: { em, alvos }, fb: { em, alvos } }: última coleta com post
const ULTIMA_NOVA = {};
const PEDIDO_EM = {}, PEDIDO_ALVOS = {};
const PENDENTES = readJson(STATUS_FILE, {}).pendentes || {}; // { ig|fb: { id, em } }: pacote do Bright Data que não ficou pronto
// Estado de cada perfil: { 'ig|Mercado': { post, visto, oferta } }. "oferta" vem do relatório da última leitura.
const PERFIS = readJson(STATUS_FILE, {}).perfis || {};
{
  const leitura = readJson(path.join(DIR, 'encartes.leitura.json'), {});
  for (const [k, m] of Object.entries(MARKETS)) {
    if (!(leitura.porMercado?.[k]?.gravados > 0)) continue;
    for (const net of ['ig', 'fb']) if (m[net]) (PERFIS[`${net}|${k}`] ??= {}).oferta = leitura.finishedAt || new Date().toISOString();
  }
}
const vezDe = (net, k) => (FORCE ? { dias: DAYS, posts: 6 } : vez(PERFIS[`${net}|${k}`], { sempre: MARKETS[k].segment !== 'bairro', minHoras: MIN_HORAS, maxDias: DAYS }));
// Janela de incorporação: grátis, então todo perfil é lido uma vez por dia (redes de mercado, a cada MIN_HORAS).
// Devolve { posts, faltam }: faltam = quem ficou sem leitura porque a Meta recusou (aí vale a cadeia de reserva, no
// ritmo que cabe na cota dela). Começa pelas redes (o jornal do STUK vale um dia) e segue por quem está há mais tempo sem tentativa, para a recusa não cair sempre nos mesmos.
const USA_JANELA = !MOCK && !SKIP.has('janela');
async function pelaJanela(net, comPerfil) {
  const rede = net === 'ig' ? 'instagram' : 'facebook';
  const passou = (k) => { const s = PERFIS[`${net}|${k}`]; return (Date.now() - (Date.parse(s?.fechado ?? s?.janela) || 0)) / 3600e3; };
  const tentado = (k) => Date.parse(PERFIS[`${net}|${k}`]?.tentado) || 0;
  const naVez = Object.fromEntries(comPerfil.filter(([k, m]) => FORCE || passou(k) >= (m.segment === 'bairro' ? 16 : MIN_HORAS)).sort(([a, x], [b, y]) => (x.segment === 'bairro') - (y.segment === 'bairro') || tentado(a) - tentado(b)));
  const pedidos = Object.keys(naVez);
  const tentou = (ks, em) => { for (const k of ks) (PERFIS[`${net}|${k}`] ??= {}).tentado = em; };
  if (!pedidos.length) { console.log(`  ${rede}: todos os perfis lidos há pouco`); STATUS.servicos.push({ net, pulado: 'nenhum perfil na vez' }); return { posts: [], faltam: [] }; }
  try {
    const { posts, lidos, vazios, recusou } = await coletarJanela(net, naVez, CHROME, { jaFechados: new Set(pedidos.filter((k) => PERFIS[`${net}|${k}`]?.fechado)) });
    const em = new Date().toISOString();
    tentou([...lidos, ...vazios], em);
    for (const k of lidos) { const s = (PERFIS[`${net}|${k}`] ??= {}); s.janela = em; s.visto = em; delete s.fechado; }
    if (!recusou) for (const k of vazios) (PERFIS[`${net}|${k}`] ??= {}).fechado = em; // não mostrado a visitante: vai para a reserva
    for (const p of posts) { const s = PERFIS[`${net}|${p.market}`]; if (!(s.post >= p.when)) s.post = p.when; }
    const novos = posts.filter((p) => recent(p.when));
    if (lidos.length) ULTIMA_NOVA[net] = { em, alvos: lidos };
    console.log(`  ${rede}: janela leu ${lidos.length} de ${pedidos.length} perfis, ${novos.length} posts recentes${vazios.length ? `; sem conteúdo: ${vazios.join(', ')}` : ''}${recusou ? '; parou por recusa, o resto vai para as reservas' : ''}`);
    STATUS.servicos.push({ net, name: 'janela', posts: novos.length, perfis: lidos.length, pedidos: pedidos.length, vazios, ...(recusou ? { recusou } : {}) });
    return { posts: novos.map((p) => ({ ...p, via: 'janela' })), faltam: recusou ? pedidos.filter((k) => !lidos.includes(k)) : [] };
  } catch (e) {
    tentou(e.vazios ?? [], new Date().toISOString());
    console.warn(`  ${rede}: janela falhou (${e.message}); usando as reservas`);
    STATUS.servicos.push({ net, name: 'janela', erro: String(e.message).slice(0, 200) });
    return { posts: [], faltam: pedidos };
  }
}
async function collect(net) {
  // todos os mercados com perfil nesta rede; os de bairro no Instagram só se a pré-checagem achou post novo
  const comPerfil = Object.entries(MARKETS).filter(([, m]) => (net === 'ig' ? m.ig : m.fb));
  if (!USA_JANELA) return reserva(net, comPerfil);
  const { posts, faltam } = await pelaJanela(net, comPerfil);
  // perfil fechado a visitante, e sem a outra rede aberta: só esses gastam a cota dos serviços
  const outra = net === 'ig' ? 'fb' : 'ig';
  const fechados = comPerfil.filter(([k, m]) => faltam.includes(k) || PERFIS[`${net}|${k}`]?.fechado && !(m[outra] && !PERFIS[`${outra}|${k}`]?.fechado));
  const r = fechados.length ? await reserva(net, fechados) : [];
  TARGETS = Object.fromEntries(comPerfil);
  return [...posts, ...r];
}
async function reserva(net, comPerfil) {
  const rede = net === 'ig' ? 'instagram' : 'facebook';
  VEZ = Object.fromEntries(comPerfil.map(([k]) => [k, vezDe(net, k)]).filter(([, v]) => v));
  TARGETS = Object.fromEntries(comPerfil.filter(([k, m]) => VEZ[k] && (net !== 'ig' || m.segment !== 'bairro' || hasNew(PRE[m.ig], vistos[m.ig]))));
  const alvos = Object.keys(TARGETS);
  if (!alvos.length) { console.log(`  ${rede}: nenhum perfil na vez`); STATUS.servicos.push({ net, pulado: 'nenhum perfil na vez' }); return []; }
  JANELA = Date.now() - Math.max(...alvos.map((k) => VEZ[k].dias)) * 86400e3;
  console.log(`  ${rede}: ${alvos.length} de ${comPerfil.length} perfis na vez (${alvos.reduce((n, k) => n + VEZ[k].posts, 0)} posts no máximo)`);
  // pacote pendente: a coleta vale desde a hora em que foi pedido, e só para quem foi pedido nele
  // resposta sem erro de serviço confiável conta como consulta mesmo sem post: senão os mesmos perfis gastam cota toda rodada
  const marcar = (n, confiavel) => {
    if (!n && !confiavel) return;
    const em = PEDIDO_EM[net] || new Date().toISOString();
    const quem = PEDIDO_ALVOS[net] || alvos;
    if (n) ULTIMA_NOVA[net] = { em, alvos: quem };
    for (const k of quem) if (MARKETS[k]) (PERFIS[`${net}|${k}`] ??= {}).visto = em;
  };
  const anotar = (posts) => { for (const p of posts) if (p.market && p.when && !p.noDate) { const s = (PERFIS[`${net}|${p.market}`] ??= {}); if (!(s.post >= p.when)) s.post = p.when; } return posts; };
  if (MOCK) { const ps = readJson(MOCK, []).filter((p) => p.net === net && TARGETS[p.market] && recent(p.when) && Date.parse(p.when) >= JANELA).map((p) => ({ ...p, via: 'mock' })); marcar(ps.length); return ps; }
  for (const [name, fn] of SERVICES) {
    if (!KEYS[name] || SKIP.has(name)) continue;
    try {
      const posts = anotar(await fn(net)).filter((p) => p.market && recent(p.when));
      console.log(`  ${rede}: ${name} trouxe ${posts.length} posts recentes`);
      STATUS.servicos.push({ net, name, posts: posts.length, perfis: alvos.length });
      marcar(posts.length, CONFIAVEIS.has(name));
      if (posts.length || CONFIAVEIS.has(name)) return posts.map((p) => ({ ...p, via: name }));
    } catch (e) {
      console.warn(`  ${net === 'ig' ? 'instagram' : 'facebook'}: ${name} falhou (${e.message}); tentando o próximo`);
      STATUS.servicos.push({ net, name, erro: String(e.message).slice(0, 200) });
    }
  }
  return [];
}

const endOfDay = (iso) => { const d = new Date(new Date(iso).getTime() - 3 * 3600e3); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 2, 59, 59)).toISOString(); };
// Jornal diário: o STUK posta o jornal à tarde/noite da véspera do dia impresso. Usar o dia do post fazia
// todo jornal chegar vencido à coleta da madrugada (STUK com 0 itens). Post a partir das 12h (Brasília)
// vale até o fim do dia seguinte; antes disso, até o fim do próprio dia.
const dailyUntil = (iso) => {
  const t = new Date(iso).getTime();
  const horaBrt = new Date(t - 3 * 3600e3).getUTCHours();
  return endOfDay(new Date(t + (horaBrt >= 12 ? 24 * 3600e3 : 0)).toISOString());
};
// Pré-checagem dos perfis de bairro (grátis). SOCIAL_SEM_PRECHECK=1 desliga (volta a chamar o serviço sempre).
const bairroHandles = Object.entries(MARKETS).filter(([k, m]) => m.segment === 'bairro' && m.ig && vezDe('ig', k)).map(([, m]) => m.ig);
if (bairroHandles.length && (!USA_JANELA || process.env.SOCIAL_PRECHECK_ONLY) && !process.env.SOCIAL_SEM_PRECHECK) {
  PRE = await precheck(bairroHandles);
  for (const [market, m] of Object.entries(MARKETS)) {
    if (m.segment !== 'bairro' || !m.ig || !PRE[m.ig]) continue;
    const r = PRE[m.ig];
    const novo = hasNew(r, vistos[m.ig]);
    console.log(`  pré-checagem ${m.ig}: ${r.ok ? `${r.posts.length} posts, último ${r.latest}` : `falhou (${r.motivo})`} -> ${novo ? 'consultar serviço' : 'sem post novo, não gasta crédito'}`);
  }
}
if (process.env.SOCIAL_PRECHECK_ONLY) { console.log(JSON.stringify(PRE, null, 1)); process.exit(0); }

const dm = (iso) => { const d = new Date(new Date(iso).getTime() - 3 * 3600e3); return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`; };
const manifest = [], manifestTeste = [];
const calledIg = new Set(Object.values(MARKETS).filter((m) => m.ig && m.segment === 'bairro').map((m) => m.ig));
const igPosts = await collect('ig');
const calledNow = new Set(Object.values(TARGETS).map((m) => m.ig)); // quem o serviço consultou de fato
for (const p of [...igPosts, ...(await collect('fb'))]) {
  const m = MARKETS[p.market];
  const images = [...new Set(p.images.filter((u) => typeof u === 'string' && /^https?:/.test(u)))].slice(0, 12);
  if (!images.length || !p.code) continue;
  // jornal diário (STUK) sem data do post não entra: não dá para saber de que dia é
  if (m.daily && p.noDate) continue;
  const rede = p.net === 'ig' ? 'Instagram' : 'Facebook';
  const bairro = m.segment === 'bairro';
  const entry = {
    market: p.market, offerId: `${p.net}-${p.code}`, validFrom: null,
    validUntil: m.daily ? dailyUntil(p.when) : null, // os outros precisam da validade impressa na imagem
    validityNote: m.daily ? 'jornal de ofertas do dia' : bairro ? `post do ${rede} de ${dm(p.when)}` : `post de ofertas (${rede})`,
    // Bairro sem data impressa na arte: vale até o fim do 3º dia após o post. O leitor deve usar só se a arte não tiver
    // validade (ver relatório: readers/folheto.mjs precisa ler fallbackUntil/fallbackNote e repassar segment).
    ...(bairro && !p.noDate ? { fallbackUntil: endOfDay(new Date(Date.parse(p.when) + SEM_VALIDADE_DIAS * 86400e3).toISOString()), fallbackNote: `post de ${dm(p.when)}, sem validade impressa` } : {}),
    ...(bairro ? { segment: m.segment, cidades: m.cidades } : {}),
    // 29/11: posts de promoção têm faixas por dia (ex.: 'Sexta e sábado 27 e 28/11' x 'Sexta, sábado e domingo 27, 28 e 29/11'); o leitor dá a validade de cada bloco
    ...(m.daily ? {} : { blockValidity: true }),
    stores: [p.market], storeScope: `Ofertas publicadas no ${rede} ${p.owner || p.market}`,
    postedAt: p.noDate ? null : p.when,
    via: p.via, link: p.link, images, imageKeys: images.map((_, i) => `${p.net}:${p.code}:${i}`), collectedAt: new Date().toISOString(),
  };
  (m.teste ? manifestTeste : manifest).push(entry);
}
// Posts das coletas anteriores que não vieram agora (coleta incremental): ficam até 7 dias depois de publicados,
// na rede em que o mercado ainda tem perfil; teste ou site conforme a lista atual.
{
  const agora = new Set([...manifest, ...manifestTeste].map((e) => e.offerId));
  let mantidos = 0;
  for (const e of [...readJson(OUT, []), ...readJson(OUT_TESTE, [])]) {
    const m = MARKETS[e.market];
    const net = String(e.offerId).split('-')[0];
    if (!m || agora.has(e.offerId) || !(net === 'ig' ? m.ig : m.fb)) continue;
    if (!(Date.parse(e.postedAt || e.collectedAt) >= SINCE)) continue;
    if (e.validUntil && Date.parse(e.validUntil) < Date.now()) continue;
    agora.add(e.offerId);
    (m.teste ? manifestTeste : manifest).push(e);
    mantidos++;
  }
  if (mantidos) console.log(`  ${mantidos} posts de coletas anteriores mantidos`);
}
// Post do Facebook publicado no mesmo minuto que um do Instagram do mesmo mercado é a cópia automática da Meta
// (conferido em 04/12: Nevada, Lourencini, Mercado Capital e Parceiro). Fica só o do Instagram, que vem em
// resolução maior e com todas as fotos do carrossel; o do Facebook seria lido de novo à toa.
for (const lista of [manifest, manifestTeste]) {
  const ig = lista.filter((e) => e.offerId.startsWith('ig-') && e.postedAt);
  const copia = (e) => e.offerId.startsWith('fb-') && e.postedAt
    && ig.some((i) => i.market === e.market && Math.abs(Date.parse(i.postedAt) - Date.parse(e.postedAt)) <= 3 * 60e3);
  const antes = lista.length;
  lista.splice(0, lista.length, ...lista.filter((e) => !copia(e)));
  if (antes > lista.length) console.log(`  ${antes - lista.length} posts do Facebook iguais aos do Instagram (mesmo minuto), descartados`);
}
// Guarda o que a pré-checagem viu, só dos perfis que o serviço consultou nesta rodada com resposta, ou dos que não tinham novidade
if (igPosts.length || MOCK) {
  for (const h of calledIg) if (calledNow.has(h) && PRE[h]?.ok) vistos[h] = { latest: PRE[h].latest, codes: PRE[h].posts.map((x) => x.code), checkedAt: new Date().toISOString() };
}
for (const h of calledIg) if (!calledNow.has(h) && PRE[h]?.ok && vistos[h]) vistos[h].checkedAt = new Date().toISOString();
if (Object.keys(vistos).length) fs.writeFileSync(VISTOS, JSON.stringify(vistos, null, 1));
fs.mkdirSync(DIR, { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(manifest, null, 2));
fs.writeFileSync(OUT_TESTE, JSON.stringify(manifestTeste, null, 2));
// SOCIAL_TEST=socialcrawl,crawlbase: chama esses serviços à parte só para diagnóstico (não entram no resultado)
for (const name of String(process.env.SOCIAL_TEST || '').split(',').map((x) => x.trim()).filter(Boolean)) {
  const fn = SERVICES.find(([n]) => n === name)?.[1];
  if (!fn || !KEYS[name]) { STATUS.servicos.push({ teste: name, erro: 'sem chave ou serviço desconhecido' }); continue; }
  try { const ps = await fn('ig'); STATUS.servicos.push({ teste: name, net: 'ig', exemploData: ps[0]?.when ?? null, posts: ps.length, recentes: ps.filter((p) => recent(p.when)).length, comImagem: ps.filter((p) => p.images.length).length }); }
  catch (e) { STATUS.servicos.push({ teste: name, net: 'ig', erro: String(e.message).slice(0, 200) }); }
}
STATUS.ultima = { ...ULTIMA, ...ULTIMA_NOVA };
STATUS.perfis = Object.fromEntries(Object.entries(PERFIS).filter(([k]) => MARKETS[k.slice(3)]?.[k.slice(0, 2)]));
fs.writeFileSync(STATUS_FILE, JSON.stringify(STATUS, null, 1));
const by = manifest.reduce((acc, x) => ((acc[x.market] = (acc[x.market] || 0) + x.images.length), acc), {});
console.log(`social: ${manifest.length} posts com imagem`, JSON.stringify(by));
