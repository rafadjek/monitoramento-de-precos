# Conferência final da varredura: junta Receita, Google Maps, Solutudo, OpenStreetMap e a lista anterior, e dá UM destino
# a cada loja. Nenhuma pode ficar em "VERIFICAR". Uso, na raiz do projeto: python -X utf8 server/recon/razao.py
# Entrada: varreduras/ (fora do Git). Saída: varreduras/razao-<cidade>.csv e a contagem na tela.
import collections, csv, glob, json, os, re, sys, unicodedata
from datetime import date, timedelta

sem = lambda s: unicodedata.normalize('NFD', str(s or '')).encode('ascii', 'ignore').decode().lower()
LIXO = set('ltda me epp eireli sa comercio com cia mei de da do das dos e em o a loja unidade maua lins ribeirao pires sp'.split())
pal = lambda s: [w for w in re.split(r'[^a-z0-9]+', re.sub(r"['´`’]", '', sem(s))) if w and w not in LIXO]
fone = lambda s: re.sub(r'\D', '', str(s or ''))[-8:]
FORA = re.compile(r'restaurante|lanchon|pizz|hambur|posto d|academia|salao|roupa|tecido|estetica|constru|hotel|escola|sorvet|acai|padaria|confeitaria|doceria|veterin|banho|tosa|cafe|\bbar\b|bares|choperia|\bpub\b|cabelei|barbear|presente|manipula|cosm|lingerie|bijut|move[il]|churrascaria|pastel|espet|buffet|eventos|embalagen|suplement|agua|gas\b|quimic|industri|fabrica|transport|floricult|tabacaria|utilidades|papelaria|informatica|centro comercial|prefeitura|feira|galeria|perfumaria|laboratorio|servico|adestra|hospital|clinica|marcenaria|lavanderia|oficina|auto|moda|calcado|quiosque|cesta|turist|igreja|banco|imobili')
OK = re.compile(r'mercad|mercear|acoug|carne|horti|fruta|sacol|quitand|adega|bebid|farmac|drogaria|pet ?shop|\bpet|racao|racoes|animais|peix|pescad|frio|latic|queij|empori|conveni|atacad|naturais|aliment|delicat|mantiment|vinho|distribui|agropec|cereal|verdur|ovos|frango|armaz|casa do norte|varejao')
BLOQ = {'anota.ai': 'Anota AI', 'ifood': 'iFood', '99app': '99Food', 'kyte': 'Kyte', 'drogasil': 'Drogasil', 'drogaraia': 'Raia', 'petz.com': 'Petz', 'drogariascampea': 'Campeã', 'miniloumercado': 'Mini Lou'}

def urlnorm(u):
    u = u.strip().replace('http://', 'https://')
    m = re.search(r'instagram\.com/(?:_u/)?([\w.]+)', u)
    if m: return None if m[1] in ('p', 'reel', 'explore', 'stories') else 'ig:' + m[1].lower()
    m = re.search(r'(?:facebook|fb)\.com/(.+)', u)
    if m:
        if re.match(r'(sharer|share|groups|photo|story|permalink|login|events|marketplace)', m[1]): return None
        i = re.search(r'\d{10,}', m[1])
        return 'fb:' + (i[0] if i else re.split(r'[/?]', re.sub(r'^pages/(?:category/[^/]+/)?', '', m[1]))[0].lower())
    return None

def jl(f): return [json.loads(l) for l in open(f, encoding='utf8') if l.strip()] if os.path.exists(f) else []

# perfis conferidos, sites abertos, lojas das redes e lojas do site
PERF = {}
for f in glob.glob('varreduras/perfis/*.jsonl'):
    for x in jl(f):
        k = urlnorm(x['url'])
        if k and (k not in PERF or not x.get('falha')): PERF[k] = x
SITES = {x['url'].rstrip('/'): x for x in jl('varreduras/sites/sites.jsonl')}
t = open('server/collectors/social.mjs', encoding='utf8').read(); t = t[t.index('const MARKETS'):]; t = t[:t.index('\n};')]
SOC = {}; SOCNOME = {}
for m in re.finditer(r"^\s+(?:'((?:[^'\\]|\\.)+)'|(\w+)): \{ ig: (?:null|'([^']+)'), fb: (?:null|'([^']+)')(.*)$", t, re.M):
    n = (m[1] or m[2]).replace("\\'", "'"); c = re.search(r'cidades: \[([^\]]*)', m[5])
    SOCNOME[n] = re.findall(r"'([^']+)'", c[1]) if c else ['Mauá', 'Ribeirão Pires']
    if m[3]: SOC['ig:' + m[3].lower()] = n
    if m[4]: SOC[urlnorm(m[4])] = n
IDX = json.load(open('app/public/data/index.json', encoding='utf8'))['markets']
PRECO = {m['name']: m for m in IDX if m['products'] > 0}
mud = json.load(open('varreduras/perfis/mudanca.json', encoding='utf8')) if os.path.exists('varreduras/perfis/mudanca.json') else {'sai': {}}
MANUAL = json.load(open('server/recon/motivos.json', encoding='utf8')) if os.path.exists('server/recon/motivos.json') else {}
ATIVO = (date.today() - timedelta(days=183)).isoformat()

# cidades escritas no build-site.mjs: rede cadastrada que hoje está sem oferta vigente (Joanin, por exemplo) continua contando
bs = open('server/build-site.mjs', encoding='utf8').read(); bs = bs[bs.index('const CITIES'):]; bs = bs[:bs.index('\n};')]
CIDS = {(a or b): re.findall(r"'([^']+)'", c) for a, b, c in re.findall(r"(?:'([^']+)'|(\w+)): \[([^\]]*)\]", bs)}
SOCNOME = {n: CIDS.get(n, c) for n, c in SOCNOME.items()} # a cidade escrita no build-site vale mais (Nevada e Lourencini são só de Mauá)
OUTRA = MANUAL.pop('_outra_loja', {}) # nome parecido, loja diferente: mercado -> trechos do nome ou do endereço
NOMES = {**CIDS, **SOCNOME, **{m['name']: m['cities'] for m in IDX}}
GENERICO = set('supermercado supermercados mercado drogaria farmacia loja lojas atacado atacadista hipermercado hiper rede casa auto servico a o s'.split())

def lojas(cidade):
    L = []
    for f in glob.glob('varreduras/*/cnpj.csv'):
        for x in csv.DictReader(open(f, encoding='utf8')):
            if x['cidade'] == cidade:
                nome = x['nome_fantasia'] or re.sub(r'^[\d.]+ |\d{11}$', '', x['razao_social'])
                L.append({'f': 'receita', 'nome': nome, 'tipo': x['tipo'], 'end': x['endereco'], 'tels': [x['telefone'], x['telefone2']], 'links': [], 'cnpj': x['cnpj'], 'soRazao': not x['nome_fantasia']})
    pre = {'Lins': ('lins/maps', 'lins/solutudo', 'lins/osm'), 'Mauá': ('maua-rp/maps-maua', 'maua-rp/solutudo-maua', ''), 'Ribeirão Pires': ('maua-rp/maps-rp', 'maua-rp/solutudo-rp', '')}[cidade]
    for x in jl(f'varreduras/{pre[0]}.jsonl'):
        L.append({'f': 'maps', 'nome': x['nome'], 'tipo': ' / '.join(x['tipos'][:3]), 'end': x['endereco'], 'tels': [x['tel']], 'links': [x['site']] if x['site'] else [], 'fechada': x.get('fechada')})
    for x in jl(f'varreduras/{pre[1]}.jsonl'):
        L.append({'f': 'solutudo', 'nome': x['nome'], 'tipo': x['cat'].replace('+', ' '), 'end': x['endereco'], 'tels': [x['tel']], 'links': x['links']})
    if pre[2]:
        for e in json.load(open(f'varreduras/{pre[2]}.json', encoding='utf8'))['elements']:
            g = e.get('tags', {})
            if g.get('name'): L.append({'f': 'osm', 'nome': g['name'], 'tipo': g.get('shop', g.get('amenity', '')), 'end': g.get('addr:street', ''), 'tels': [g.get('phone')], 'links': [g[k] for k in ('website', 'contact:instagram', 'contact:facebook') if g.get(k)]})
    for f in glob.glob('varreduras/*/presenca*.jsonl'):
        for x in jl(f):
            if sem(x.get('cidade')).startswith(sem(cidade)): L.append({'f': 'busca', 'nome': x['nome'], 'tipo': x.get('tipo', ''), 'end': x.get('bairro_ou_endereco', ''), 'tels': [], 'links': re.findall(r'https?://[^\s",]+', json.dumps(x, ensure_ascii=False))})
    for n, cs in SOCNOME.items():
        if cidade in cs: L.append({'f': 'cadastro', 'nome': n, 'tipo': 'cadastrada', 'end': '', 'tels': [], 'links': [], 'mercado': n})
    for m in IDX:
        if cidade in m['cities']: L.append({'f': 'site', 'nome': m['name'], 'tipo': 'no site', 'end': '', 'tels': [], 'links': [], 'mercado': m['name']})
    return L

def juntar(L):
    pai = list(range(len(L)))
    def raiz(i):
        while pai[i] != i: pai[i] = pai[pai[i]]; i = pai[i]
        return i
    qt = collections.Counter(p for x in L if x['f'] == 'receita' for p in {fone(y) for y in x['tels']} if len(p) == 8)
    chave = {}
    for i, x in enumerate(L):
        ks = [('t', fone(y)) for y in x['tels'] if len(fone(y)) == 8 and qt[fone(y)] <= 1]  # telefone repetido é do contador
        p = pal(x['nome'])
        if len(''.join(p)) >= 6 and not x.get('soRazao'): ks.append(('n', ' '.join(sorted(set(p)))))
        ks += [('l', k) for k in map(urlnorm, x['links']) if k]
        if x.get('mercado'): ks += [('l', k) for k, n in SOC.items() if n == x['mercado']] + [('m', x['mercado'])]
        for k in ks:
            if k in chave: pai[raiz(i)] = raiz(chave[k])
            else: chave[k] = i
    G = collections.defaultdict(list)
    for i, x in enumerate(L): G[raiz(i)].append(x)
    return list(G.values())

def destino(g, cidade):
    nomes = [x['nome'] for x in g]; tipos = sem(' '.join(x['tipo'] for x in g)); tudo = tipos + ' ' + sem(' '.join(nomes))
    links = {u for x in g for u in x['links']}; ks = {k for k in map(urlnorm, links) if k}
    merc = {x['mercado'] for x in g if x.get('mercado')} | {SOC[k] for k in ks if k in SOC}
    # filial de rede ou loja com o nome do cadastro; nome de uma palavra só ("Avenida") tem de abrir o nome da loja
    toks = [[w for w in re.split(r'[^a-z0-9]+', re.sub(r"['´`’]", '', sem(x))) if w] for x in nomes]
    for n, cs in NOMES.items():
        a = [w for w in re.split(r'[^a-z0-9]+', re.sub(r"['´`’]", '', sem(n))) if w and w not in ('e', 'de', 'do', 'da', 'dos', 'lins', 'maua')]
        if cidade not in cs or not a: continue
        if len(a) > 1 and any(set(a) <= set(x) for x in toks): merc.add(n)
        if len(a) == 1 and any(next((w for w in x if w not in GENERICO), '') == a[0] for x in toks): merc.add(n)
    onde = [sem(x['nome'] + ' ' + x['end']) for x in g if x['f'] not in ('site', 'cadastro')]
    merc = {n for n in merc if not any(sem(p) in o for p in OUTRA.get(n, []) for o in onde)}
    com = sorted(n for n in merc if n in PRECO and cidade in NOMES.get(n, []))
    if com: return 'com preço no site', com[0]
    for n in nomes: # pendência anotada à mão aparece mesmo se o Instagram da loja estiver cadastrado
        for k, v in MANUAL.items():
            if v[0] == 'falta fazer' and set(pal(k)) <= set(pal(n)): return v[0], v[1]
    if merc: return 'cadastrada, sem preço agora', sorted(merc)[0]
    for n in nomes:
        for k, v in MANUAL.items():
            if k != '_' and set(pal(k)) <= set(pal(n)): return v[0] if v[0] == 'falta fazer' else 'fora: ' + v[0], v[1]
    if any(x.get('fechada') for x in g): return 'fora: fechou', 'Google Maps marca como fechada'
    if not OK.search(tudo) or (FORA.search(tipos) and not OK.search(tipos)): return 'fora: não é do ramo', tipos[:60]
    mot = []
    for k in ks:
        x = PERF.get(k)
        if x is None: mot.append((0, 'perfil sem conferência: ' + k)); continue
        d = x.get('ultimo')
        if x.get('existe') is False: mot.append((3, 'a página não existe mais'))
        elif x.get('falha'): mot.append((3, 'a página não abre para visitante'))
        elif not d: mot.append((3, 'perfil sem publicação'))
        elif d < ATIVO: mot.append((2, f'última publicação em {d[5:7]}/{d[:4]}'))
        else: mot.append((1, f'perfil ativo não cadastrado: {k}'))
    for u in links:
        if urlnorm(u) or re.search(r'solutudo|wa\.me|whats|instagram|facebook|google', u): continue
        b = next((v for k, v in BLOQ.items() if k in u), None)
        if b: mot.append((2, f'preço só no {b}, que bloqueia robô')); continue
        s = SITES.get(u.rstrip('/'))
        n = (s.get('precos') or 0) + sum(f.get('precos') or 0 for f in s.get('filhos') or []) if s else 0
        mot.append((1, f'site com preço: {u}') if n >= 3 else (3, 'site fora do ar ou barrado pela rede' if s and s.get('erro') else 'site sem preço'))
    if mot:
        p, m = min(mot)
        return ('VERIFICAR' if p < 2 else 'fora: página parada ou sem preço'), m
    return 'fora: sem página na internet', 'nenhum link na Receita, Maps, Solutudo ou busca; nome testado nas plataformas de cardápio'

for cidade in sys.argv[1:] or ['Mauá', 'Ribeirão Pires', 'Lins']:
    G = juntar(lojas(cidade)); C = collections.Counter(); ver = []
    with open(f'varreduras/razao-{sem(cidade).replace(" ", "-")}.csv', 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.writer(f, delimiter=';'); w.writerow(['loja', 'tipo', 'endereço', 'fontes', 'destino', 'detalhe'])
        for g in G:
            d, m = destino(g, cidade); C[d] += 1
            b = next((x for x in g if x['f'] == 'maps'), g[0])
            w.writerow([b['nome'], b['tipo'], b['end'], '+'.join(sorted({x['f'] for x in g})), d, m])
            if d == 'VERIFICAR': ver.append(f"{b['nome'][:40]} | {b['tipo'][:30]} | {m}")
    print(f'\n{cidade}: {len(G)} lojas'); [print(f'  {n:5} {d}') for d, n in C.most_common()]
    print('\n'.join('    ' + v for v in ver))
