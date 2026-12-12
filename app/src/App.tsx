import { lazy, startTransition, Suspense, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { buildGroups, each, norm, type Group, type Indexed, type Offer } from './lib';
import { migrateCart, migrateFavs, precisaMigrar, type Aliases } from './aliases';
import { decodeCart, limparLista, pickItem, umPorProduto, type CartItem } from './cart';
import { ProductList } from './components/ProductList';
import { CartPanel } from './components/CartPanel';
import { Offers, OffersColumn, pickOffers } from './components/Offers';
import { AllIcon, Icon } from './components/Parts';
import { comeca, haystack, match, parseQuery } from './search';
import type { HistMeta } from './history';
import { CityAdBanner, CityAdCard, CityAdChip } from './components/CityAd';
import { FilterBar } from './components/Filters';
import { Logo } from './components/Logo';
import { SortMenu } from './components/SortMenu';
import { DATA_BASE, isApp, licencaAvisos, pedirLicencaAvisos, sincronizarAvisos, useFromCache } from './native';
import { bateu, limparAvisos, migrarAvisos, novo, type Aviso } from './alerts';
import { AvisoDialog, AvisosFaixa, AvisosPainel } from './components/Avisos';
import { shardOf } from './history';
import { groupBySegment, splitLoad, type Segment } from './pharma';
import { cidadeDoLink, citiesText, effectiveCities, marketInCities, selecaoInicial, serializeCities, type Sel } from './cities';

const SuaCidade = lazy(() => import('./pages/SuaCidade'));
const SeuMercado = lazy(() => import('./pages/SeuMercado'));
const Anuncie = lazy(() => import('./pages/Anuncie'));
const PAGE = 30;

type MarketInfo = { name: string; file: string; products: number; storeScope: string | null; collectedAt: string; cities?: string[]; source?: 'site' | 'encarte'; segment?: Segment };

const CATEGORIES = [
  { id: '', label: 'Todos', icon: '' }, // ícone próprio (AllIcon), desenhado nas cores da marca
  { id: 'hortifruti', label: 'Hortifruti', icon: '🍎' },
  { id: 'carnes', label: 'Carnes', icon: '🥩' },
  { id: 'laticinios', label: 'Laticínios', icon: '🥛' },
  { id: 'bebidas', label: 'Bebidas', icon: '🍾' },
  { id: 'mercearia', label: 'Mercearia', icon: '🥫' },
  { id: 'limpeza', label: 'Limpeza', icon: '🧴' },
  { id: 'higiene', label: 'Higiene', icon: '🧻' },
  { id: 'farmacia', label: 'Farmácia', icon: '💊' },
  { id: 'pet', label: 'Pet', icon: '🐶' },
];
// Ofertas do Dia entram na lista depois destes primeiros produtos (os produtos aparecem logo ao abrir o site)
const OFERTAS_APOS = 4;
// Recomendado: sem busca, primeiro o que está em mais mercados (vitrine de comparação, não agulha de R$ 0,30);
// com busca, o mais barato primeiro
const SORTS = [
  { id: 'auto', label: 'Recomendado' },
  { id: 'preco', label: 'Menor preço' },
  { id: 'preco-desc', label: 'Maior preço' },
  { id: 'nome', label: 'Nome' },
];

// Caixa de busca com estado próprio: cada letra aparece na hora e a lista só é refeita quando a pessoa para de digitar.
// Antes cada tecla redesenhava a tela inteira e buscava em ~57 mil produtos: num celular médio, 0,5 a 0,9 s por letra
// (teste de stress de 12/12/2026). Limpar, "ver produto" e "limpar filtros" mudam a busca por fora e o campo acompanha.
function CampoBusca({ q, onQ }: { q: string; onQ: (s: string) => void }) {
  const [texto, setTexto] = useState(q);
  const enviado = useRef(q);
  useEffect(() => { if (q !== enviado.current) { enviado.current = q; setTexto(q); } }, [q]);
  useEffect(() => {
    if (texto === enviado.current) return;
    const t = setTimeout(() => { enviado.current = texto; startTransition(() => onQ(texto)); }, 220);
    return () => clearTimeout(t);
  }, [texto, onQ]);
  const limpar = () => { enviado.current = ''; setTexto(''); onQ(''); };
  return (
    <>
      <input type="search" enterKeyHint="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Busque arroz, café, sabão em pó…" className="h-full w-0 min-w-0 flex-1 bg-transparent text-lg font-bold text-ink outline-none placeholder:font-normal placeholder:text-ink/55 [&::-webkit-search-cancel-button]:hidden" />
      {texto && <button type="button" onClick={limpar} aria-label="Limpar busca" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-muted hover:bg-edge hover:text-ink"><Icon name="x" className="h-5 w-5" /></button>}
    </>
  );
}

// guardado no navegador de quem usa (sem login)
const load = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } };
const save = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* modo privado */ } };

function Comparador() {
  const [all, setAll] = useState<Indexed[]>([]);
  const [markets, setMarkets] = useState<MarketInfo[]>([]);
  const [generatedAt, setGeneratedAt] = useState('');
  const [hist, setHist] = useState<HistMeta | null>(null);
  const [status, setStatus] = useState<'loading' | 'ok' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const offline = useFromCache(); // so no app: precos vindos da copia guardada no aparelho

  const params = new URLSearchParams(location.search);
  const [q, setQ] = useState(() => params.get('q') ?? '');
  const dq = useDeferredValue(q);
  // null = todas as cidades; lista = só essas; lista vazia = nenhuma. Cada cidade é independente (sem regiões).
  const [rawCities, setCities] = useState<Sel>(() => {
    try {
      return selecaoInicial(localStorage.getItem('bate-cidades3'), localStorage.getItem('bate-cidades2'), localStorage.getItem('bate-regiao'),
        localStorage.getItem('bate-cidades'), localStorage.getItem('bate-cidade'));
    } catch { return selecaoInicial(null); }
  });
  // link ?cidade=lins (ou o antigo ?regiao=lins): abre só essa cidade quando a lista de cidades chegar
  const linkCidade = useRef(params.get('cidade') ?? params.get('regiao'));
  useEffect(() => {
    if (params.has('regiao') || params.has('cidade')) {
      const u = new URL(location.href); u.searchParams.delete('regiao'); u.searchParams.delete('cidade');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // todas as cidades do site (do index, antes de baixar qualquer mercado)
  const [cityList, setCityList] = useState<string[]>([]);
  // mercados das cidades marcadas, pelo index (inclusive farmácias ainda carregando): a lista que vai para os avisos do app
  const [mercadosSel, setMercadosSel] = useState<string[]>([]);
  const [category, setCategory] = useState('');
  // mercados marcados no filtro (nenhum = todos)
  const [sel, setSel] = useState<string[]>([]);
  // etiqueta selecionada (borda amarela) por produto: só destaque, não mexe na lista; '' = nenhuma (volta o verde)
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [sort, setSort] = useState('auto');
  const [shown, setShown] = useState(PAGE);
  const [favs, setFavs] = useState<Set<string>>(() => { const f = load<unknown>('bate-favoritos', []); return new Set(Array.isArray(f) ? f.filter((x): x is string => typeof x === 'string') : []); });
  const [onlyFavs, setOnlyFavs] = useState(false);
  // avisos de preço (alerts.ts): guardados no aparelho; no app, uma cópia vai para o lado nativo
  const [avisos, setAvisosState] = useState<Aviso[]>(() => limparAvisos(load<unknown>('bate-avisos', [])));
  const setAvisos = (a: Aviso[]) => { setAvisosState(a); save('bate-avisos', a); };
  const [avisoDe, setAvisoDe] = useState<Group | null>(null); // janela de criar/mudar aviso
  const [painelAvisos, setPainelAvisos] = useState(false);
  const [avisoShards, setAvisoShards] = useState(64);
  // no app: false = a pessoa não deixou mostrar notificação (a janela e a lista avisam e oferecem ligar)
  const [podeNotificar, setPodeNotificar] = useState<boolean | null>(null);
  useEffect(() => { void licencaAvisos().then(setPodeNotificar); }, []);
  const ligarNotificacoes = () => { void pedirLicencaAvisos().then(setPodeNotificar); };
  const [cart, setCartState] = useState<CartItem[]>(() => {
    // lista recebida por link (?lista=...) se junta à que já está no navegador
    const mine = limparLista(load<unknown>('bate-lista', []));
    for (const c of decodeCart(params.get('lista'))) if (!mine.some((m) => m.g === c.g)) mine.push(c);
    return umPorProduto(mine); // listas antigas podiam ter o mesmo produto em 2 mercados

  });
  const setCart = (c: CartItem[]) => { setCartState(c); save('bate-lista', c); };
  // no celular o carrinho abre por toque (no computador fica sempre aberto); lista recebida por link já chega aberta
  // no app o carrinho já chega aberto quando a lista tem itens
  const [cartOpen, setCartOpen] = useState(() => !!params.get('lista') || (isApp() && limparLista(load<unknown>('bate-lista', [])).length > 0));
  useEffect(() => {
    if (params.get('lista')) { save('bate-lista', cart); history.replaceState(null, '', location.pathname + location.hash); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    try {
      localStorage.setItem('bate-cidades3', serializeCities(rawCities));
      for (const k of ['bate-cidades2', 'bate-regiao', 'bate-cidades', 'bate-cidade']) localStorage.removeItem(k); // chaves antigas, já migradas
    } catch { /* sem armazenamento */ }
  }, [rawCities]);

  // Carrega o arquivo de cada mercado; o que falhar é ignorado só quando `tolerant` (farmácia, em segundo plano).
  // o que já veio fica guardado: ligar e desligar cidade não baixa de novo o mesmo mercado
  const baixados = useRef(new Map<string, Offer[]>());
  const fetchMarket = async (m: MarketInfo) => {
    const chave = `${m.file}|${m.collectedAt}|${m.products}`;
    const ja = baixados.current.get(chave);
    if (ja) return ja;
    const r = await fetch(`${DATA_BASE}data/${m.file}`);
    if (!r.ok) throw new Error(m.name);
    const rows = (await r.json()) as Offer[];
    baixados.current.set(chave, rows);
    return rows;
  };
  // oferta vencida some (um folheto pode vencer antes da próxima leitura)
  const prepare = (parts: Offer[][]): Indexed[] => {
    const now = Date.now();
    return parts.flat().filter((o) => !o.validUntil || new Date(o.validUntil).getTime() > now).map((o) => ({ ...o, _n: norm(`${o.name} ${o.brand ?? ''}`) }));
  };
  // Cada recarga tem um número; uma recarga antiga que chega atrasada não sobrescreve a nova.
  const loadId = useRef(0);
  // silent: recarga em segundo plano (volta da internet no app): sem tela de carregando e sem mostrar erro
  const loadData = async (silent: boolean) => {
    const id = ++loadId.current;
    if (!silent) setStatus('loading');
    try {
      const idx = await (await fetch(`${DATA_BASE}data/index.json`)).json();
      // peso no celular: farmácias (dezenas de milhares de itens) só depois que a primeira tela já apareceu
      // só os mercados das cidades marcadas: preço de cidade desligada não entra na conta nem pesa no celular
      const todos = idx.markets as MarketInfo[];
      const disponiveis = [...new Set(todos.flatMap((m) => m.cities ?? []))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
      let escolha = rawCities;
      const doLink = cidadeDoLink(linkCidade.current, disponiveis);
      linkCidade.current = null;
      if (doLink && JSON.stringify(rawCities) !== JSON.stringify([doLink])) { setCityList(disponiveis); setCities([doLink]); return; } // recarrega já com a cidade do link
      escolha = effectiveCities(escolha, disponiveis);
      const marcados = todos.filter((m) => marketInCities(m.cities, escolha));
      const { first, later } = splitLoad<MarketInfo>(marcados);
      const parts = await Promise.all(first.map(fetchMarket));
      if (id !== loadId.current) return;
      setCityList(disponiveis);
      setMarkets(first);
      setMercadosSel(marcados.map((m) => m.name));
      setGeneratedAt(idx.generatedAt);
      setHist(idx.hist ?? null);
      if (idx.avisos?.shards) setAvisoShards(idx.avisos.shards);
      // grupos que se juntaram desde a última visita: troca os ids guardados (favoritos e lista) pelos novos
      const aliases: Aliases = idx.aliases ?? {};
      if (Object.keys(aliases).length) {
        setFavs((cur) => { if (!precisaMigrar([...cur], aliases)) return cur; const n = new Set(migrateFavs([...cur], aliases)); save('bate-favoritos', [...n]); return n; });
        setCartState((cur) => { if (!precisaMigrar(cur.map((c) => c.g), aliases)) return cur; const n = umPorProduto(migrateCart(cur, aliases)); save('bate-lista', n); return n; });
        setAvisosState((cur) => { if (!precisaMigrar(cur.map((a) => a.g), aliases)) return cur; const n = migrarAvisos(cur, aliases); save('bate-avisos', n); return n; });
      }
      setAll(prepare(parts));
      setStatus('ok');
      // uma farmácia por vez: a busca passa a incluí-la quando ela chega; falha numa não derruba as outras
      await new Promise((r) => setTimeout(r, 400));
      for (const m of later) {
        try {
          const rows = prepare([await fetchMarket(m)]);
          if (id !== loadId.current) return;
          startTransition(() => { setMarkets((cur) => [...cur.filter((x) => x.name !== m.name), m]); setAll((cur) => [...cur.filter((o) => o.market !== m.name), ...rows]); });
        } catch { /* farmácia fora do ar: o resto do site segue */ }
      }
    } catch {
      if (!silent && id === loadId.current) setStatus('error');
    }
  };
  useEffect(() => { void loadData(false); }, [attempt]); // eslint-disable-line react-hooks/exhaustive-deps
  // ligar ou desligar cidade: baixa só o que faltar, sem a tela de carregando
  const cidadesChave = serializeCities(rawCities);
  const primeiraCarga = useRef(true);
  useEffect(() => { if (primeiraCarga.current) { primeiraCarga.current = false; return; } void loadData(status === 'ok'); }, [cidadesChave]); // eslint-disable-line react-hooks/exhaustive-deps

  // so no app: com o aviso "sem internet" na tela, recarrega quando a rede volta e tenta de novo a cada ~20 s
  const refreshing = useRef(false);
  const loadRef = useRef(loadData); loadRef.current = loadData;
  useEffect(() => {
    if (!isApp() || !offline) return;
    const refresh = () => {
      if (refreshing.current) return;
      refreshing.current = true;
      void loadRef.current(true).finally(() => { refreshing.current = false; });
    };
    const onVisible = () => { if (document.visibilityState === 'visible') refresh(); };
    const t = setInterval(refresh, 20000);
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(t); window.removeEventListener('online', refresh); document.removeEventListener('visibilitychange', onVisible); };
  }, [offline]);

  useEffect(() => setShown(PAGE), [dq, category, sel, rawCities, sort, onlyFavs]);
  // cidades marcadas que existem de verdade (todas marcadas = sem filtro)
  const cities = useMemo(() => effectiveCities(rawCities, cityList), [rawCities, cityList]);
  useEffect(() => { document.title = `Bate Ofertas — Combate de preços em ${citiesText(cities === null ? cityList : cities)}`; }, [cities, cityList]);
  const none = cities !== null && cities.length === 0;
  const inCity = useMemo(() => new Set(markets.filter((m) => marketInCities(m.cities, cities)).map((m) => m.name)), [markets, cities]);
  // colunas: todos os mercados das cidades marcadas, do que tem mais produtos para o que tem menos
  const columns = useMemo(() => markets.filter((m) => inCity.has(m.name)).sort((a, b) => b.products - a.products).map((m) => m.name), [markets, inCity]);
  const colGroups = useMemo(() => groupBySegment(columns, markets), [columns, markets]);
  const scopeOf = useMemo(() => new Map(markets.map((m) => [m.name, m.storeScope])), [markets]);
  const productsOf = useMemo(() => new Map(markets.map((m) => [m.name, m.products])), [markets]);
  // mercado marcado cuja cidade foi desligada deixa de valer
  useEffect(() => { if (sel.some((m) => !inCity.has(m))) setSel(sel.filter((m) => inCity.has(m))); }, [inCity, sel]);

  const cityOffers = useMemo(() => (cities === null ? all : all.filter((o) => inCity.has(o.market))), [all, cities, inCity]);
  const groups = useMemo(() => buildGroups(cityOffers), [cityOffers]);
  const byId = useMemo(() => new Map(groups.map((g) => [g.id, g])), [groups]);
  const offers = useMemo(() => pickOffers(cityOffers, 24), [cityOffers]);
  const offerById = useMemo(() => new Map(cityOffers.map((o) => [o.id, o])), [cityOffers]);
  const terms = useMemo(() => parseQuery(dq), [dq]);
  // texto de busca de cada produto preparado uma vez (sem acento, sem hífen, palavras separadas)
  const hays = useMemo(() => new Map(groups.map((g) => [g.id, haystack(g._n)])), [groups]);

  const list = useMemo(() => {
    const lvl = new Map<string, number>();
    const hit = (g: Group) => { if (!terms.length) return true; const m = match(hays.get(g.id)!, terms); if (m) lvl.set(g.id, m); return m > 0; };
    const marcados = new Set(sel);
    const r = groups.filter((g) => (!category || g.items.some((i) => i.category === category)) && (!marcados.size || g.items.some((i) => marcados.has(i.market))) && (!onlyFavs || favs.has(g.id)) && hit(g));
    // ordem pelo preço em destaque; com mercados marcados, pelo mais barato entre eles
    const price = (g: Group) => {
      if (!marcados.size) return g.shown;
      return Math.min(...g.items.filter((i) => marcados.has(i.market)).map((it) => (g.perUnit ? each(it) : it.price)));
    };
    const modo = sort === 'auto' ? (terms.length ? 'preco' : 'mercados') : sort;
    const lojas = (g: Group) => g.items.length - g.odd.length;
    const by = modo === 'nome' ? (x: Group, y: Group) => x.name.localeCompare(y.name)
      : modo === 'preco-desc' ? (x: Group, y: Group) => price(y) - price(x)
      : modo === 'mercados' ? (x: Group, y: Group) => lojas(y) - lojas(x) || price(x) - price(y)
      : (x: Group, y: Group) => price(x) - price(y);
    // achados só com erro de digitação: entram só quando a busca exata acha pouco (menos de 5), e vão para o fim
    const exact = r.filter((g) => (lvl.get(g.id) ?? 1) === 1);
    const out = exact.length >= 5 ? exact : r;
    // com busca: primeiro os que começam pelo termo (o produto é o que foi buscado), depois a ordem escolhida
    const frente = (g: Group) => (terms.length && sort === 'auto' && !comeca(hays.get(g.id)!, terms) ? 1 : 0);
    return out.sort((x, y) => ((lvl.get(x.id) ?? 1) - (lvl.get(y.id) ?? 1)) || frente(x) - frente(y) || by(x, y));
  }, [groups, hays, terms, category, sel, sort, onlyFavs, favs]);

  const avisoMap = useMemo(() => new Map(avisos.map((a) => [a.g, a])), [avisos]);
  const salvarAviso = (a: Aviso) => {
    const primeiro = !avisos.length;
    setAvisos([...avisos.filter((x) => x.g !== a.g), a]);
    if (primeiro && isApp()) ligarNotificacoes(); // Android 13+: pergunta uma vez se pode mostrar notificação
  };
  const apagarAviso = (id: string) => setAvisos(avisos.filter((x) => x.g !== id));
  // avisos que bateram e ainda não foram vistos (a faixa some com "Entendi" e só volta se o preço baixar mais)
  const achados = useMemo(() => (status === 'ok' ? avisos.flatMap((a) => { const hit = bateu(a, byId.get(a.g)); return hit && novo(a, hit) ? [{ a, hit }] : []; }) : []), [avisos, byId, status]);
  const marcarVistos = () => setAvisos(avisos.map((a) => { const h = achados.find((x) => x.a.g === a.g); return h ? { ...a, visto: h.hit.preco } : a; }));
  // no app: a tarefa diária do Android confere estes avisos nos mercados das cidades marcadas
  useEffect(() => {
    if (!isApp() || status !== 'ok') return;
    void sincronizarAvisos(avisos.map((a) => ({ g: a.g, nome: a.nome, alvo: a.alvo, shard: shardOf(a.g, avisoShards), unidade: !!a.unidade })), mercadosSel);
  }, [avisos, status, avisoShards, mercadosSel]);
  const verProduto = (g: Group) => { clear(); setQ(g.name); requestAnimationFrame(() => results.current?.scrollIntoView({ behavior: 'smooth' })); };
  const toggleFav = (id: string) => { const n = new Set(favs); if (n.has(id)) n.delete(id); else n.add(id); setFavs(n); save('bate-favoritos', [...n]); };
  // ícone do carrinho na etiqueta: põe 1 unidade (m: mercado escolhido; sem m, o carrinho escolhe o mais barato),
  // tira se for a mesma etiqueta, troca o mercado se for outra. Mais unidades: no Carrinho Inteligente.
  const pick = (g: string, m?: string) => {
    const was = cart.some((c) => c.g === g);
    const next = pickItem(cart, g, m);
    setCart(next);
    setPicked((p) => { const n = { ...p }; delete n[g]; return n; }); // a seleção passa a seguir a lista
    if (!was && isApp()) setCartOpen(true); // no app o carrinho abre ao adicionar, mostrando o ranking
  };
  // Ofertas do Dia: só põe (tocar de novo não tira)
  const addOnce = (g: string) => { if (!cart.some((c) => c.g === g)) pick(g); };
  const select = (g: string, m: string) => setPicked((p) => ({ ...p, [g]: m }));
  const line = useMemo(() => new Map(cart.map((c) => [c.g, c])), [cart]);
  // cabeçalho fixo: a altura dele vira --hdr; a busca (fixa logo abaixo dele) vira --busca. As colunas que descem
  // junto e os saltos para #carrinho/#ofertas usam as duas para não ficarem escondidos atrás delas.
  const hdr = useRef<HTMLElement>(null);
  const busca = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = hdr.current, b = busca.current; if (!h || !b) return;
    const set = () => {
      document.documentElement.style.setProperty('--hdr', `${h.offsetHeight}px`);
      document.documentElement.style.setProperty('--busca', `${b.offsetHeight}px`);
    };
    set(); const ro = new ResizeObserver(set); ro.observe(h); ro.observe(b); return () => ro.disconnect();
  }, []);
  // ao buscar com a página rolada para baixo, volta ao começo dos resultados (logo abaixo da busca fixa)
  const results = useRef<HTMLDivElement>(null);
  const typed = useRef(false);
  const topo = () => (hdr.current?.offsetHeight ?? 0) + (busca.current?.offsetHeight ?? 0);
  useEffect(() => {
    if (!typed.current) { typed.current = true; return; }
    const el = results.current; const h = topo();
    if (el && el.getBoundingClientRect().top < h) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - h });
  }, [dq]); // eslint-disable-line react-hooks/exhaustive-deps
  const clear = () => { setQ(''); setCategory(''); setSel([]); setOnlyFavs(false); };
  // "Ofertas" do cabeçalho: a faixa só existe sem busca nem filtro; limpa tudo e rola até ela depois de redesenhar
  const irOfertas = useRef(false);
  const verOfertas = (e: { preventDefault: () => void }) => {
    // computador largo: as ofertas ficam na coluna da esquerda, sempre à vista; só leva o foco até elas
    if (window.matchMedia('(min-width: 1280px)').matches) { e.preventDefault(); document.getElementById('ofertas-col-t')?.focus(); return; }
    if (document.getElementById('ofertas')) return;
    e.preventDefault(); irOfertas.current = true; clear();
  };
  const app = isApp();
  const updated = generatedAt ? new Date(generatedAt).toLocaleDateString('pt-BR') : '';
  const pronto = status === 'ok' && !none;
  // Ofertas do Dia só na vitrine inicial (sem busca nem filtro), no meio da lista
  const comOfertas = pronto && !dq && !category && !sel.length && !onlyFavs && offers.length > 0;
  useEffect(() => {
    if (!comOfertas || !irOfertas.current) return;
    irOfertas.current = false;
    requestAnimationFrame(() => document.getElementById('ofertas')?.scrollIntoView({ behavior: 'smooth' }));
  }, [comOfertas]);
  const listProps = { only: sel, favs, onFav: toggleFav, line, onPick: pick, picked, onSelect: select, hist, base: DATA_BASE, avisos: avisoMap, onAviso: setAvisoDe };

  return (
    <div className="min-h-screen bg-night">
      <header ref={hdr} className="sticky top-0 z-30 border-b border-edge bg-panel shadow-[0_2px_10px_rgba(21,32,51,.07)]">
        <div className="mx-auto flex max-w-[1920px] items-center gap-1 px-3 py-2 min-[360px]:gap-2 min-[360px]:px-4 sm:gap-3">
          <div className="shrink-0"><Logo compact /></div>
          {/* celular: anúncio ao lado do nome (no computador o anúncio fica no cartão da coluna) */}
          {!app && <CityAdChip className="sm:hidden" />}
          {/* o título fica no cabeçalho (no celular só para leitor de tela), para os produtos subirem */}
          <div className={app ? 'sr-only' : 'sr-only min-w-0 md:not-sr-only md:border-l md:border-edge md:pl-4'}>
            <h1 id="comparador-h1" tabIndex={-1} className="font-display text-[1.7rem] font-extrabold italic uppercase leading-none tracking-tight outline-none">
              <span className="titulo-brilho items-center"><Icon name="bolt" className="mr-1.5 h-6 w-6 shrink-0 text-fire" fill />Combate de&nbsp;<span className="title-fire">preços</span></span>
            </h1>
            <p className="mt-1 hidden truncate text-xs font-bold uppercase tracking-wide text-ink/75 xl:block">Todos supermercados num duelo pelo menor preço: e quem ganha é você!</p>
          </div>
          <nav className="ml-auto flex shrink-0 items-center gap-0.5 min-[360px]:gap-1 sm:gap-3">
            <a href="#ofertas" onClick={verOfertas} className={`${app ? 'flex' : 'hidden sm:flex'} flex-col items-center px-2 text-xs text-muted hover:text-ink`}><Icon name="flame" className="h-6 w-6 text-fire" fill />Ofertas</a>
            <button type="button" onClick={() => setPainelAvisos(true)} aria-label={`Meus avisos de preço${avisos.length ? `: ${avisos.length}` : ''}`} className="relative flex flex-col items-center px-1 text-xs text-muted hover:text-ink sm:px-2">
              <Icon name="bell" className="h-6 w-6" /><span className={app ? '' : 'hidden sm:inline'}>Avisos</span>
              {avisos.length > 0 && <span className={`num absolute -top-1 right-0 grid h-5 min-w-5 place-items-center rounded-full px-1 text-[0.7rem] font-bold text-white ${achados.length ? 'bg-neon' : 'bg-sky'}`}>{avisos.length}</span>}
            </button>
            <button onClick={() => setOnlyFavs(!onlyFavs)} aria-pressed={onlyFavs} aria-label="Favoritos" className={`flex flex-col items-center px-1 text-xs sm:px-2 ${onlyFavs ? 'text-signal' : 'text-muted hover:text-ink'}`}>
              <Icon name="heart" className="h-6 w-6" fill={onlyFavs} /><span className={app ? '' : 'hidden sm:inline'}>Favoritos</span>
            </button>
            <a href="#carrinho" onClick={() => setCartOpen(true)} className="relative flex items-center gap-1.5 rounded-xl border border-gold/70 px-2 py-2 font-bold hover:bg-gold/10 min-[360px]:px-2.5 sm:gap-2 sm:px-3">
              <Icon name="cart" className="h-5 w-5 text-gold-ink" /><span className="hidden sm:inline">Minha lista</span>
              {cart.length > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 text-[0.7rem] font-bold text-ink">{cart.length}</span>}
            </a>
          </nav>
        </div>
      </header>

      {offline && status === 'ok' && (
        <p role="status" className="mx-auto mt-3 max-w-[1920px] px-4 text-xs text-muted">
          <span className="block rounded-lg border border-edge bg-panel2/70 px-3 py-1.5">Sem internet: mostrando os dados salvos{updated && <> de <b className="text-ink">{updated}</b></>}.</span>
        </p>
      )}

      <AvisosFaixa hits={achados} onVerTodos={() => { marcarVistos(); setPainelAvisos(true); }} onFechar={marcarVistos} />
      {avisoDe && <AvisoDialog g={avisoDe} aviso={avisoMap.get(avisoDe.id)} app={app} semLicenca={podeNotificar === false} onLigar={ligarNotificacoes} onSave={salvarAviso} onDelete={() => apagarAviso(avisoDe.id)} onClose={() => setAvisoDe(null)} />}
      {painelAvisos && <AvisosPainel avisos={avisos} byId={byId} semLicenca={podeNotificar === false} onLigar={ligarNotificacoes} onRestore={(a) => setAvisos([...avisos.filter((x) => x.g !== a.g), a])} onEdit={(g) => setAvisoDe(g)} onDelete={apagarAviso} onVer={verProduto} onClose={() => setPainelAvisos(false)} />}

      {/* Computador largo: filtros | busca + lista | carrinho. Telas médias: busca + lista | carrinho (filtros abrem acima
          da lista). Celular: busca (fixa), carrinho num resumo, lista. A busca é a tampa do cartão da lista: os dois
          formam um bloco só, e a busca fica presa logo abaixo do cabeçalho ao rolar. */}
      <div className="mx-auto grid max-w-[1920px] gap-4 px-4 pb-16 pt-3 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr] lg:gap-x-5 lg:gap-y-0 lg:pt-5 xl:grid-cols-[264px_minmax(0,1fr)_350px]">
        {/* computador largo: Ofertas do Dia na coluna da esquerda (em telas menores viram faixa no meio da lista) */}
        <aside aria-label="Ofertas do Dia" className="side-col hidden min-w-0 xl:sticky xl:col-start-1 xl:row-span-2 xl:row-start-1 xl:block xl:self-start">
          {pronto && offers.length > 0 && <OffersColumn offers={offers} inList={(o) => line.has(o.g ?? `p:${o.id}`)} onAdd={(o) => addOnce(o.g ?? `p:${o.id}`)} />}
        </aside>

        <div ref={busca} className="sticky top-[var(--hdr,0px)] z-20 -mx-4 min-w-0 self-start bg-night px-4 py-2 lg:col-start-1 lg:row-start-1 lg:mx-0 lg:bg-night lg:p-0 xl:col-start-2">
          <form role="search" onSubmit={(e) => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); results.current?.scrollIntoView({ behavior: 'smooth' }); }}
            className="flex gap-2 lg:rounded-t-2xl lg:border lg:border-b-0 lg:border-edge lg:bg-panel lg:px-4 lg:pb-3 lg:pt-4">
            <label className="search-box flex h-14 min-w-0 flex-1 items-center gap-3 rounded-xl pl-4 pr-1.5">
              <Icon name="search" className="h-6 w-6 shrink-0 text-gold-ink" />
              <span className="sr-only">Buscar produto</span>
              <CampoBusca q={q} onQ={setQ} />
              <button type="submit" className="hidden h-11 shrink-0 items-center rounded-lg bg-gold px-4 font-display text-lg font-bold uppercase tracking-wide text-ink hover:brightness-110 active:scale-[.98] sm:flex">Bater preço</button>
            </label>
          </form>
        </div>

        <aside aria-label="Sua lista" className="side-col min-w-0 space-y-4 lg:sticky lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start xl:col-start-3">
          <CartPanel cart={cart} setCart={setCart} groups={byId} markets={columns} open={cartOpen} onToggle={() => setCartOpen(!cartOpen)} />
          {/* no celular o anúncio sai do caminho dos produtos (a faixa grande no fim da página continua) */}
          <div className="hidden lg:block lg:empty:hidden"><CityAdCard /></div>
        </aside>

        <main className="min-w-0 lg:col-start-1 lg:row-start-2 xl:col-start-2">
          <div ref={results} className="rounded-2xl border border-edge bg-panel lg:rounded-t-none lg:border-t-0">
            <div role="group" aria-label="Categorias" className="scroll-hide flex gap-1 overflow-x-auto border-b border-edge/70 px-2 pb-2 pt-2 sm:px-3 lg:pt-1">
              {CATEGORIES.map((c) => (
                <button key={c.id} onClick={() => setCategory(c.id)} aria-pressed={category === c.id}
                  className={`relative flex min-w-[4.15rem] flex-1 shrink-0 flex-col items-center gap-1 rounded-xl px-1 py-2 text-[0.78rem] font-bold leading-none transition-colors lg:min-w-[3.85rem] lg:text-[0.74rem] xl:min-w-[4.15rem] xl:text-[0.78rem] ${
                    category === c.id ? 'bg-panel2 text-ink after:absolute after:inset-x-3 after:-bottom-2 after:h-0.5 after:rounded-full after:bg-sky' : 'text-ink/70 hover:bg-panel2/60 hover:text-ink'}`}>
                  {c.id ? <span className={`text-[1.3rem] leading-6 ${category === c.id ? '' : 'opacity-80'}`} aria-hidden>{c.icon}</span> : <AllIcon className="h-6 w-6" />}
                  {c.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 pb-3 pt-3.5 [container:topo_/_inline-size] sm:px-4">
              {/* título com a contagem embaixo (no celular, ao lado), para os filtros caberem na mesma linha */}
              <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 lado:block">
                <h2 className="min-w-0 font-display text-2xl font-bold leading-none">
                  {dq ? <>Resultados para <span className="text-gold-ink [overflow-wrap:anywhere]">“{dq}”</span></> : onlyFavs ? 'Seus favoritos' : category ? CATEGORIES.find((c) => c.id === category)?.label : 'Todos os produtos'}
                </h2>
                {pronto && <span className="num text-sm text-muted lado:mt-1 lado:block">{list.length.toLocaleString('pt-BR')} {list.length === 1 ? 'produto' : 'produtos'}</span>}
              </div>
              {/* cidades, mercados e ordem juntos no canto oposto ao título; no celular, uma linha só abaixo dele */}
              <FilterBar className="w-full lado:ml-auto lado:w-auto" groups={colGroups} products={productsOf} selected={sel} onChange={setSel}
                cities={{ available: cityList, selected: cities, onChange: setCities }}>
                <SortMenu value={sort} onChange={setSort}
                  options={SORTS.map((o) => (o.id === 'auto' ? { ...o, dica: terms.length ? 'Na busca, o mais barato primeiro' : 'Os que estão em mais mercados primeiro' } : o))} />
              </FilterBar>
            </div>

            {(sel.length > 0 || onlyFavs) && (
              <div className="flex flex-wrap items-center gap-1.5 px-3 pb-3 sm:px-4" aria-label="Filtros ligados">
                {sel.map((m) => (
                  <button key={m} type="button" onClick={() => setSel(sel.filter((x) => x !== m))} aria-label={`Tirar ${m} do filtro`}
                    className="inline-flex min-h-[2rem] items-center gap-1.5 rounded-full border border-gold/70 bg-gold/10 pl-3 pr-2 text-xs font-bold hover:bg-gold/20">
                    {m}<Icon name="x" className="h-3.5 w-3.5 text-gold-ink" />
                  </button>
                ))}
                {sel.length === 1 && scopeOf.get(sel[0]) && <span className="text-xs text-muted">{scopeOf.get(sel[0])}</span>}
                {onlyFavs && <button type="button" onClick={() => setOnlyFavs(false)} className="inline-flex min-h-[2rem] items-center gap-1.5 rounded-full border border-signal/70 bg-signal/10 pl-3 pr-2 text-xs font-bold">Só favoritos<Icon name="x" className="h-3.5 w-3.5 text-signal" /></button>}
              </div>
            )}


            {status === 'loading' && <div className="mx-3 mb-3 h-64 animate-pulse rounded-2xl bg-panel2 sm:mx-4" aria-label="Carregando preços" />}
            {status === 'error' && (
              <div role="alert" className="mx-3 mb-3 rounded-xl border border-signal/60 p-4 sm:mx-4">
                <p className="font-bold">Não consegui carregar os preços.</p>
                <button onClick={() => setAttempt((a) => a + 1)} className="mt-2 rounded-xl bg-sky px-4 py-2 font-bold text-white">Tentar de novo</button>
              </div>
            )}
            {status === 'ok' && none && (
              <div role="status" className="mx-3 mb-3 rounded-xl border border-gold/60 p-6 text-center sm:mx-4">
                <p className="font-bold">Nenhuma cidade selecionada. Marque uma cidade no filtro Cidades, ao lado do título da lista, para ver os preços.</p>
                <button onClick={() => setCities(null)} className="mt-3 rounded-xl bg-gold px-4 py-2 font-bold text-ink hover:brightness-110">Marcar todas</button>
              </div>
            )}
            {pronto && list.length === 0 && (
              <div className="mx-3 mb-3 rounded-xl border border-edge p-6 text-center sm:mx-4">
                <p className="font-bold [overflow-wrap:anywhere]">{dq ? `Não achei "${dq}".` : onlyFavs ? 'Você ainda não favoritou nenhum produto.' : 'Nada por aqui com esses filtros.'}</p>
                <button onClick={clear} className="mt-3 rounded-xl border border-sky/70 px-4 py-2 font-bold text-sky">Limpar busca e filtros</button>
              </div>
            )}
            {pronto && list.length > 0 && (
              <>
                <ProductList groups={list.slice(0, comOfertas ? Math.min(OFERTAS_APOS, shown) : shown)} {...listProps} className="border-t border-edge/80" />
                {comOfertas && <Offers className="xl:hidden" offers={offers} inList={(o) => line.has(o.g ?? `p:${o.id}`)} onAdd={(o) => addOnce(o.g ?? `p:${o.id}`)} />}
                {comOfertas && shown > OFERTAS_APOS && <ProductList groups={list.slice(OFERTAS_APOS, shown)} {...listProps} className="xl:border-t xl:border-edge/80" />}
              </>
            )}
            {pronto && shown < list.length && (
              <div className="border-t border-edge/80 p-3 sm:p-4">
                <button onClick={() => setShown((s) => s + PAGE)} className="w-full rounded-xl border border-sky/60 py-3 font-bold text-sky hover:bg-sky/10">
                  Mostrar mais ({shown} de {list.length.toLocaleString('pt-BR')})
                </button>
              </div>
            )}
            {pronto && updated && <p className="border-t border-edge/80 px-4 py-2.5 text-xs text-muted">Preços coletados dos sites e folhetos dos mercados, atualizados em <b className="text-ink">{updated}</b>. Confirme na loja antes de ir.</p>}
          </div>
        </main>
      </div>

      <CityAdBanner />
    </div>
  );
}

// Rota por hash, sem biblioteca: "#/anuncie" abre a escolha entre as duas propostas, "#/sua-cidade" a página de venda (carregada só quando pedida).
// O comparador fica montado (escondido) para não perder busca, filtros nem rolagem ao voltar.
export default function App() {
  const [hash, setHash] = useState(() => location.hash);
  const scrollBack = useRef(0);
  useEffect(() => {
    const on = () => setHash(location.hash);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  // baixa a página de venda em segundo plano (o service worker guarda, e ela abre sem internet)
  useEffect(() => { const t = setTimeout(() => { import('./pages/SuaCidade'); }, 4000); return () => clearTimeout(t); }, []);
  const sale = hash === '#/sua-cidade' || hash === '#/seu-mercado' || hash === '#/anuncie';
  const was = useRef(false);
  useEffect(() => {
    const focusH1 = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.focus({ preventScroll: true }));
    if (sale && !was.current) { scrollBack.current = window.scrollY; window.scrollTo(0, 0); focusH1('venda-h1'); }
    else if (sale && was.current) { window.scrollTo(0, 0); focusH1('venda-h1'); } // troca entre as páginas de venda: começa do topo
    else if (!sale && was.current) { const y = scrollBack.current; requestAnimationFrame(() => window.scrollTo(0, hash && hash !== '#' ? 0 : y)); focusH1('comparador-h1'); }
    was.current = sale;
  }, [sale, hash]);
  return (
    <>
      <div hidden={sale}><Comparador /></div>
      {sale && (
        <Suspense fallback={<div className="grid min-h-screen place-items-center bg-night text-muted" role="status">Carregando...</div>}>
          {hash === '#/seu-mercado' ? <SeuMercado /> : hash === '#/anuncie' ? <Anuncie /> : <SuaCidade />}
        </Suspense>
      )}
    </>
  );
}
