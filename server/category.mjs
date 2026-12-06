// Categoria fina do site: hortifruti, carnes, laticinios, bebidas, mercearia, limpeza, higiene, farmacia, pet, outros.
// Usa o departamento que o próprio mercado informa (categoryRaw) e, sem ele (encartes, Extra), o nome do produto.
const strip = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// departamento de remédio e saúde (farmácias de rede e seção de farmácia dos mercados que detalham assim)
const FARMACIA = /medicamento|remedio|genericos?\b|similares?\b|vitamina|suplemento|primeiros socorros|curativo|ortopedi|fitoterapic|homeopat|saude|termometro|pressao arterial|nebuliza|preservativ|contracep|anticoncep|teste de gravidez|incontinencia|dor e febre|gripe e resfriado/;

const DEPT = [
  // pet antes de higiene e de mercearia: "Pet > Tapete higiênico" e "Bazar > Pet Shop" são pet
  ['pet', /\bpet\b|petshop|pet shop|\bracao|animais de estimacao|para caes|para gatos/],
  ['higiene', /higiene|perfumaria|beleza|cuidados pessoais|farmacia|infantil > fralda|fralda|bebe e crianca/],
  ['limpeza', /limpeza|lavanderia|descartave|utilidades domesticas > limpeza/],
  ['hortifruti', /hortifruti|hortifrut|frutas|verduras|legumes|feira/],
  ['laticinios', /laticinio|lacteos|frios|embutido|queijo|iogurte|leite(?! em po)|manteiga|requeij|derivados do leite/],
  ['carnes', /acougue|carnes|aves|\bave\b|(?<!pao (de |para )?)hamburg|peixaria|peixes|suino|bovino|frango|linguica/],
  ['bebidas', /bebida|adega|cerveja|vinho|destilado|refrigerante|sucos|aguas|energetico|drinks/],
  ['mercearia', /mercearia|basicos|matinais|padaria|biscoito|doces|congelado|massas|graos|enlatado|conserva|tempero|molho|cereal|snack|salgadinho|chocolate|confeitaria|cafe|achocolatado|farinha|oleo|azeite|acucar|arroz|feij/],
  ['outros', /bazar|utilidades|eletro|textil|automotivo|papelaria|brinquedo|casa e decoracao|jardim|ferramenta/],
];
const NAME = [
  ['higiene', /\b(shampoo|condicionador|sabonete|creme dental|escova dental|fio dental|desodorante|absorvente|fralda|papel higienico|protetor (solar|diario)|hidratante|enxaguante|enxaguatorio|esmalte|aparelho de barbear|lenco umedecido|algodao|hastes)\b/],
  ['limpeza', /\b(sabao|detergente|amaciante|alvejante|agua sanitaria|desinfetante|limpador|multiuso|esponja|lava ?loucas|lava ?roupas|saco de lixo|papel toalha|inseticida|tira manchas|limpa)\b/],
  ['bebidas', /\b(cerveja|refrigerante|suco|nectar|agua mineral|agua de coco|vinho|espumante|vodka|whisky|cachaca|gin|licor|energetico|isotonico|cha (pronto|gelado)|cha matte(?=.*\d\s*(ml|l|litros?)\b)|powerade|gatorade|frisante|refresco|bebida(?! lactea))\b/],
  ['carnes', /\b(carne|picanha|alcatra|contrafile|costela|acem|patinho|cupim|frango|coxa|sobrecoxa|asa|peito|file de|linguica|bacon|lombo|pernil|bisteca|tilapia|salmao|peixe|camarao|hamburguer|almondega|nuggets|empanado|kani)\b/],
  ['laticinios', /\b(leite(?! em po| condensado)|queijo|mussarela|requeijao|iogurte|manteiga|margarina|creme de leite|bebida lactea|presunto|mortadela|salame|apresuntado|peito de peru|cream cheese)\b/],
  // a fruta ou o legume é a 1ª palavra ("Cenoura Granel", "Batata-doce"), não o sabor ("Bolo de Laranja", "Molho de
  // Tomate", "Farofa de Mandioca"), e o nome não diz que é processado ("Batata Frita Ruffles", "Uva Passa")
  ['hortifruti', { test: (name) => HORTI_1A.test(name.replace(/^(qa|hortifruti|horti|feira)\s+/, '')) && !PROCESSADO.test(name) && !PROCESSADO_NOME.test(name) }],
];
const HORTI_1A = /^(banana|maca|laranja|limao|mamao|melao|melancia|abacaxi|uva|manga|pera|tomate|batata|cebola|alho|cenoura|alface|chuchu|abobora|pepino|pimentao|mandioca|mandioquinha|beterraba|berinjela|abobrinha|repolho|couve|brocolis|quiabo|vagem|inhame|gengibre|morango|kiwi|maracuja|tangerina|mexerica|ponkan|abacate|goiaba|caqui|pessego|jilo|rucula|agriao|espinafre|salsinha|cebolinha|coentro|almeirao|escarola|acelga|rabanete)\b/;
// processado: vale também quando o departamento é de hortifrúti ("Alho Frito" e "Uva Passa" no Hortifrúti do Atacadão)
const PROCESSADO = /\b(congelad[oa]s?|pre[- ]?frit[oa]s?|pre[- ]?cozid[oa]s?|frit[oa]s?|palha|palito|chips|passas?|desidratad[oa]s?|tostad[oa]s?|em calda|polpa (de|congelada)|extrato|molho|pure|em conserva|em po)\b/;
// só pelo nome: embalagem e marca de industrializado ("Alho Picado Qualitá Pote", "Batata Smiles McCain", "Tomate Pelado Lata")
const PROCESSADO_NOME = /\b(cozid[oa]s?|airfryer|air fryer|smiles|noisettes|crinkle|swift|mccain|vapza|cremosa|lata|lt|sache|pouch|pote|vidro|frasco|tubo|ralad[oa]s?|granulad[oa]s?|agridoce|pelado|cubos|rodelas)\b/;
// departamento com nome de hortifrúti que não é a banca de frutas e legumes
const NAO_HORTI_DEPT = /congelad|conserva|sopa|compota|barra|doces|mercearia/;

export function fineCategory(o) {
  // no Extra o "departamento" é o termo de busca usado pelo coletor: não serve
  // nem as seções de campanha/ofertas do dia (Semar "Campanhas", Nagumo "ofertas-dia"), que misturam de tudo
  // tabloide Drogarias Joanin: o departamento é só 'Farmácia (Drogarias Joanin)'; decide pelo nome, como farmácia
const dept = /^(busca:|campanhas|ofertas)/i.test(o.categoryRaw ?? '') || o.section === 'farmacia' ? '' : strip(o.categoryRaw);
  const name = strip(o.name);
  // Farmácia (Fase 14): remédio de receita, ou o que o coletor já marcou como farmácia, ou departamento de
  // medicamento/saúde. Higiene e beleza vendidas em farmácia seguem para "higiene" e comparam com os mercados.
  if (o.rx || o.category === 'farmacia') return 'farmacia';
  if (dept && FARMACIA.test(dept) && !/^(higiene|beleza|perfumaria)/.test(dept)) return 'farmacia'; // 'Higiene > Saúde Bucal' é higiene
  // higiene e limpeza que o coletor já separou continuam (os coletores acertam bem essas duas)
  if (o.category === 'higiene' || o.category === 'limpeza' || o.category === 'pet') return o.category;
  // o departamento varia de mercado para mercado e separava o mesmo produto: linguiça ficava em Laticínios quando a
  // loja a põe em "Embutidos" (Nagumo, Semar, Spani), e ovo ia ora para Hortifrúti, ora para Mercearia (o de chocolate,
  // com "leite" no nome, para Laticínios)
  if (o.segment !== 'farmacia' && o.section !== 'farmacia') {
    if (/^linguica\b/.test(name)) return 'carnes';
    if (/^ovos?\b/.test(name)) return 'mercearia'; // de galinha, de codorna e de chocolate
  }
  if (dept) {
    // congelados dentro de "Frios e congelados" (Atacadão) e de "frios-e-laticinios" (Nagumo): decide o que vem depois
    // (antes pizza, sorvete e hambúrguer congelados iam para laticínios); o que sobrar é mercearia
    const d = dept.replace(/^frios e congelados > /, '').replace(/^frios-e-laticinios > (?=(congelados|prato-pronto-congelado)\b)/, '');
    for (const [c, re] of DEPT) {
      if (c === 'hortifruti' && (NAO_HORTI_DEPT.test(dept) || PROCESSADO.test(name))) continue;
      if (re.test(d)) return c;
    }
    if (d !== dept) return 'mercearia';
  }
  // não é comida nem higiene/limpeza, mesmo com "carne", "laranja" ou "pão" no nome (ração, vela, semente, utensílio)
  // ("copo", "pote", "garrafa" e "prato" ficam de fora: são embalagem de comida ou marca, como Prato Fino)
  // ração, petisco e areia de gato vão para o chip Pet (comparam a Polipet com a prateleira pet dos mercados)
  if (/\b(p\/? ?(caes|gatos?|cao)|para (caes|gatos?|cao)|caes|gatos|racao|petiscos?|bifinhos?|areia (sanitaria|higienica))\b/.test(name)) return 'pet';
  if (/\b(velas?|sementes? (feltrin|isla|topseed)|forma para|assadeira|frigideira|tigela|vasilha|caneca|espuma para|tacas?|colher|faca|espatula|espremedor|triturador|decanter|brinquedo|bolha de sabao|saboneteira)\b/.test(name)) return 'outros';
  // farmácia de rede: a folha do departamento ("Antihipertensivo") nem sempre diz que é remédio. O nome só tira do
  // chip Farmácia o que é claramente higiene, limpeza ou bebida (as regras de comida pegariam "Sal de Fruta", "Alho
  // em cápsulas"); Conveniência é a prateleira de comida; o resto é remédio ou saúde.
  if (o.segment === 'farmacia' || o.section === 'farmacia') {
    for (const [c, re] of NAME) if (['higiene', 'limpeza', 'bebidas'].includes(c) && re.test(name)) return c;
    // prateleira de beleza/acessórios (a Drogaria São Paulo dá só a folha: "Elástico de Cabelo", "Pente", "Cera")
    if (/cabelo|pente|cilios|pincel|maquiagem|\bcera\b|depilat|leave-in|talco|protetor labial|bloqueador de odor|esmalte|unha|perfume|colonia/.test(dept)) return 'higiene';
    // prateleira de comida e bebida (Conveniência na Farma Conde; folhas como "Bala", "Sorvete", "Adoçante" na DSP)
    if (/conveniencia|chocolate|bombom|\bbalas?\b|chiclete|pastilha|sorvete|picole|biscoito|cereal|\bcha\b|adocante|\bagua\b|papinha|alimento|snack/.test(dept)) {
      // sabor no nome não é hortifruti nem carne ("Bala Limão", "Chá de Maçã")
      for (const [c, re] of NAME) if (c !== 'hortifruti' && c !== 'carnes' && re.test(name)) return c;
      return /\bagua\b/.test(dept) ? 'bebidas' : 'mercearia';
    }
    return 'farmacia';
  }
  for (const [c, re] of NAME) if (re.test(name)) return c;
  if (/\b(azeite|oleo|arroz|feijao|acucar|cafe|farinha|macarrao|massa|biscoito|bolacha|chocolate|molho|tempero|achocolatado|cereal|aveia|fermento|sal|pao|torrada|bolo|salgadinho|pipoca|amendoim|bala|balas|chiclete|gelatina|doce|leite em po|leite condensado|barra de cereal|bolinho|maionese|ketchup|catchup|mostarda|extrato|farofa|fuba|sagu|nhoque|gnocchi|pacoca|pacoquita|bombom|wafer|panettone|pudim|chia|granola|noodles|lamen|cracker|sequilhos?|bruschetta|vinagre|azeitona|sumo|torteleta|polpa|mistura (para|lactea))\b/.test(name)) return 'mercearia';
  // fruta ou legume processado ("Batata Pré Frita", "Pepino Agridoce") é comida, mesmo quando o coletor marcou "outros"
  if (HORTI_1A.test(name)) return 'mercearia';
  return o.category === 'alimenticios' ? 'mercearia' : 'outros';
}
