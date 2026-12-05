"""Lista oficial de estabelecimentos ativos de uma ou mais cidades, pelo cadastro aberto de CNPJ da Receita.

Uso:  python -I cnpj_cidade.py --cidade "Mauá/SP" --cidade "Ribeirão Pires/SP" --saida estabelecimentos.csv

- Baixa os arquivos do mês mais recente (WebDAV público da Receita) para D:\\Cache\\cnpj\\<AAAA-MM>, uma vez só:
  a próxima cidade no mesmo mês sai do cache em minutos.
- Filtra pela atividade principal (CNAE) dos tipos de loja que o Bate Ofertas compara (TIPOS abaixo) e situação ativa.
- Junta a razão social (arquivos Empresas) e grava um CSV em UTF-8.
"""
import argparse, csv, io, os, re, sys, unicodedata, urllib.request, zipfile, base64, threading
from concurrent.futures import ThreadPoolExecutor

TOKEN = os.environ.get('RFB_SHARE_TOKEN', 'gn672Ad4CF8N6TK')  # pasta pública Dados/Cadastros/CNPJ (muda raramente)
DAV = 'https://arquivos.receitafederal.gov.br/public.php/webdav/Dados/Cadastros/CNPJ/'
CACHE = os.environ.get('CNPJ_CACHE', r'D:\Cache\cnpj')

# CNAE principal -> tipo de loja no site
TIPOS = {
    '4711301': 'mercado', '4711302': 'mercado', '4712100': 'mercado',
    '4691500': 'atacado', '4639701': 'atacado', '4639702': 'atacado',
    '4722901': 'açougue', '4722902': 'peixaria',
    '4724500': 'hortifruti',
    '4723700': 'adega', '4635401': 'distribuidora de bebidas', '4635402': 'distribuidora de bebidas',
    '4635403': 'distribuidora de bebidas', '4635499': 'distribuidora de bebidas',
    '4729699': 'empório', '4729602': 'conveniência', '4721103': 'laticínios e frios',
    '4771701': 'farmácia', '4771702': 'farmácia', '4771703': 'farmácia',
    '4789004': 'pet shop',
}

def sem_acento(s):
    return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn').upper().strip()

def auth():
    return 'Basic ' + base64.b64encode(f'{TOKEN}:'.encode()).decode()

def propfind(url):
    req = urllib.request.Request(url, method='PROPFIND', headers={'Depth': '1', 'Authorization': auth()})
    with urllib.request.urlopen(req, timeout=60) as r:
        return re.findall(r'<d:href>([^<]+)</d:href>', r.read().decode())

def baixar(mes, nome):
    os.makedirs(os.path.join(CACHE, mes), exist_ok=True)
    dest = os.path.join(CACHE, mes, nome)
    if os.path.exists(dest):
        return dest
    req = urllib.request.Request(DAV + f'{mes}/{nome}', headers={'Authorization': auth()})
    tmp = dest + '.part'
    with urllib.request.urlopen(req, timeout=120) as r, open(tmp, 'wb') as f:
        while True:
            b = r.read(1 << 20)
            if not b:
                break
            f.write(b)
    os.replace(tmp, dest)
    print('  baixado', nome, flush=True)
    return dest

def linhas(path, trechos=None):
    """Linhas do CSV dentro do zip. trechos: só interpreta as linhas brutas que contêm algum desses bytes (bem mais rápido)."""
    with zipfile.ZipFile(path) as z:
        with z.open(z.namelist()[0]) as f:
            if trechos is None:
                yield from csv.reader(io.TextIOWrapper(f, encoding='latin-1', newline=''), delimiter=';')
                return
            for raw in f:
                if any(t in raw for t in trechos):
                    yield next(csv.reader([raw.decode('latin-1')], delimiter=';'))

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--cidade', action='append', required=True, help='Nome/UF, ex.: "Mauá/SP"')
    ap.add_argument('--saida', required=True)
    ap.add_argument('--mes', help='AAAA-MM (padrão: o mais recente)')
    a = ap.parse_args()
    os.makedirs(os.path.dirname(os.path.abspath(a.saida)), exist_ok=True)

    mes = a.mes or sorted(m for m in (h.rstrip('/').split('/')[-1] for h in propfind(DAV)) if re.match(r'\d{4}-\d{2}$', m))[-1]
    print('mês da base:', mes, flush=True)
    nomes = [h.split('/')[-1] for h in propfind(DAV + mes + '/')]
    estab = sorted(n for n in nomes if n.startswith('Estabelecimentos'))
    empresas = sorted(n for n in nomes if n.startswith('Empresas'))

    alvo = {}  # (NOME, UF) -> cidade original
    for c in a.cidade:
        nome, uf = c.rsplit('/', 1)
        alvo[(sem_acento(nome), uf.upper())] = nome
    codigos = {}
    for row in linhas(baixar(mes, 'Municipios.zip')):
        codigos.setdefault(sem_acento(row[1]), []).append(row[0])
    cod_alvo = {}  # codigo -> (NOME, UF) candidatos
    for (nome, uf) in alvo:
        if nome not in codigos:
            sys.exit(f'cidade não encontrada na tabela da Receita: {nome}')
        for cod in codigos[nome]:
            cod_alvo.setdefault(cod, []).append((nome, uf))

    achados, trava = [], threading.Lock()

    def filtra(nome):
        local = []
        for r in linhas(baixar(mes, nome), [f';"{c}";'.encode() for c in cod_alvo]):
            if len(r) < 28 or r[5] != '02' or r[11] not in TIPOS or r[20] not in cod_alvo:
                continue
            if not any(uf == r[19] for (_, uf) in cod_alvo[r[20]]):
                continue
            local.append(r)
        with trava:
            achados.extend(local)
        print(f'  {nome}: {len(local)}', flush=True)

    with ThreadPoolExecutor(3) as ex:
        list(ex.map(filtra, estab))

    basicos = {r[0] for r in achados}
    razao = {}
    def filtra_emp(nome):
        with zipfile.ZipFile(baixar(mes, nome)) as z, z.open(z.namelist()[0]) as f:
            for raw in f:
                if raw[1:9].decode('latin-1') in basicos:
                    r = next(csv.reader([raw.decode('latin-1')], delimiter=';'))
                    razao[r[0]] = (r[1], {'00': 'não informado', '01': 'ME', '03': 'EPP', '05': 'demais'}.get(r[5], r[5]), r[4])
    with ThreadPoolExecutor(3) as ex:
        list(ex.map(filtra_emp, empresas))

    nome_cidade = {}
    for cod, lst in cod_alvo.items():
        for (n, uf) in lst:
            nome_cidade[(cod, uf)] = alvo[(n, uf)]
    with open(a.saida, 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f)
        w.writerow(['cidade', 'tipo', 'cnae', 'nome_fantasia', 'razao_social', 'cnpj', 'matriz', 'inicio',
                    'endereco', 'bairro', 'cep', 'telefone', 'telefone2', 'email', 'porte', 'capital_social', 'filiais_na_regiao', 'cnae_secundarias'])
        filiais = {}
        for r in achados:
            filiais[r[0]] = filiais.get(r[0], 0) + 1
        for r in sorted(achados, key=lambda r: (r[20], TIPOS[r[11]], r[4] or razao.get(r[0], ('',))[0])):
            end = ' '.join(x for x in (r[13], r[14]) if x).strip() + (', ' + r[15] if r[15] else '') + (' ' + r[16] if r[16] else '')
            tel = lambda d, t: f'({d}) {t}' if t else ''
            w.writerow([nome_cidade.get((r[20], r[19]), r[20]), TIPOS[r[11]], r[11], r[4], razao.get(r[0], ('', '', ''))[0],
                        r[0] + r[1] + r[2], 'matriz' if r[3] == '1' else 'filial', r[10], end, r[17], r[18],
                        tel(r[21], r[22]), tel(r[23], r[24]), r[27].lower(), razao.get(r[0], ('', '', ''))[1],
                        razao.get(r[0], ('', '', ''))[2], filiais[r[0]], r[12]])
    por_cidade = {}
    for r in achados:
        c = nome_cidade.get((r[20], r[19]), r[20]); por_cidade[c] = por_cidade.get(c, 0) + 1
    for (n, uf), original in alvo.items():
        if not por_cidade.get(original):
            print(f'ATENÇÃO: nenhum estabelecimento em {original}/{uf} (UF certa?)')
    print(f'{len(achados)} estabelecimentos -> {a.saida}', por_cidade)

if __name__ == '__main__':
    main()
