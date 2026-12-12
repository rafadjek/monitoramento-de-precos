# Cidade nova no Bate Ofertas: procedimento completo

Quando o Rafael (ou um cliente) pedir uma cidade, ele informa **só o nome**. Todo o resto é meu, **de uma vez e sem perguntar de novo**: varredura completa e tudo o que tem fonte já no ar na mesma entrega, inclusive Instagram e Facebook das lojas (pedido do Rafael em 08/12/2026). Todo o resto: achar todas as lojas de todas as categorias do site, achar a fonte de preço de cada uma e pôr a cidade no ar no mesmo padrão de Mauá e Ribeirão Pires. Feito em 05/12/2026 (Mauá + Ribeirão Pires, `docs/varredura-maua-rp.md`) e 08/12/2026 (Lins, `docs/varredura-lins.md`).

Categorias do site (o que procurar): mercados e supermercados, atacarejos, minimercados, hortifrutis/sacolões, açougues e peixarias, empórios e cerealistas, farmácias, pet shops, adegas e distribuidoras de bebidas.

## 1. Lista oficial de lojas (Receita Federal, 15 a 20 min)

```
python -I server/recon/cnpj_cidade.py --cidade "Cidade/UF" [--cidade "Outra/UF"] --saida varreduras/<cidade>/cnpj.csv
```

- Tudo da varredura (CSV, OpenStreetMap, buscas) fica em `varreduras/<cidade>/`, fora do Git (dados pessoais de MEI; repositório público).
- Lê o cadastro aberto de CNPJ (todo mês, ~7 GB). Baixa uma vez por mês para `D:\Cache\cnpj\<AAAA-MM>`; outra cidade no mesmo mês sai do cache. Pode apagar meses antigos.
- Filtra a atividade principal (CNAE) dos tipos de loja acima (`TIPOS` no script) e situação ativa. Traz nome fantasia, razão social, endereço, telefone, e-mail, porte (ME, EPP, demais) e quantas lojas a empresa tem na região.
- Se a Receita mudar o endereço da pasta, achar o novo código (`RFB_SHARE_TOKEN`) em https://arquivos.receitafederal.gov.br (Dados > Cadastros > CNPJ).
- Referência de tamanho: Mauá + RP = 2.897 estabelecimentos ativos, 2.562 microempresas.

## 2. Triagem

1. Agrupar por empresa (8 primeiros dígitos do CNPJ). Separar o que já está no site e o que não é loja (indústria, distribuidora que não vende ao público).
2. **Redes** (várias lojas ou porte "demais"): conferir se a rede tem site com preço por loja (VTEX, VipCommerce, OSuper, GPA, Salesforce...) ou encarte. A maioria das redes já tem coletor no projeto: só falta acrescentar a loja da cidade (CEP, `regionId`, filial).
3. **E-mail com domínio próprio** (fora gmail/hotmail/uol/terra/contabilidade) costuma ser o site da loja: testar.
4. **OpenStreetMap**: trocar CIDADE em `server/recon/osm_cidade.overpass` e enviar com `curl --data-urlencode data@server/recon/osm_cidade.overpass https://overpass-api.de/api/interpreter`. Traz site e Instagram de algumas lojas; complemento, cobre pouco.

## 3. Presença online de cada loja

- Lojas EPP/"demais" e redes: uma busca por nome + cidade (Instagram, Facebook, site, cardápio online).
- Microempresas: buscas de descoberta por categoria + bairro ("adega <cidade> cardápio", "site:olaclick.com <cidade>", "açougue <bairro> instagram ofertas").
- **Goomer** (cardápio de entrega de comércio de bairro): as páginas são `noindex` e não há lista pública de lojas, então busca não acha. Rodar `node server/recon/goomer.mjs varreduras/<cidade>/cnpj.csv > varreduras/<cidade>/goomer.jsonl` (~3 min por 500 lojas): testa o endereço `<nome>.goomer.app` de cada loja e confere a cidade na página; usar só as linhas com `"daCidade":true` e `"ativa":true` (sem assinatura ativa é cardápio abandonado, com preço de anos atrás; em Mauá, Adega Pit Stop e Parada 33 tinham fotos de 2020/2021). Abrir o cardápio e descartar lanchonete, sorveteria e cardápio vazio ("[Goomer] Produto Exemplo"). Complementar com a busca `"goomer.app" <cidade>`, porque loja com nome diferente do cadastro escapa (a CLB Hortifruti de Mauá foi achada assim).
- Dá para dividir em 3 ajudantes em paralelo (mercados/atacados/hortifruti/empórios; açougues/pet/farmácias; adegas), cada um com o seu CSV, gravando `presenca-X.jsonl`.
- Fontes **bloqueadas** (registrar, não contornar): iFood (desafio da Cloudflare), Drogasil/Raia/Onofre/Panvel/Araujo (Akamai), Petz (403 fora do navegador; ver a varredura). 99Food responde 429 com pouco uso.

## 3a. Ferramentas da varredura completa (desde 12/12/2026)

Rodar todas, nesta ordem; a última é que diz se terminou. Tudo grava em `varreduras/` (fora do Git).

| Passo | Ferramenta | O que faz |
|---|---|---|
| Google Maps | `server/recon/maps_cidade.mjs` | pesquisa cada tipo de loja por bairro e guarda nome, endereço, telefone e site (Mauá 1.494 fichas, RP 418, Lins 341). Roda sem 3D, senão desenha por software e esquenta a máquina |
| Solutudo | `server/recon/solutudo.mjs` | guia comercial com telefone e redes sociais das lojas pequenas |
| Plataformas de cardápio | `server/recon/plataformas.mjs` | testa o nome de cada loja nas plataformas conhecidas (Goomer, OlaClick, Cardápio Web, MenuDino etc.) e confere a cidade na página |
| Perfis | `server/recon/perfis.mjs` | abre cada Instagram/Facebook achado: existe? quando foi o último post? |
| Sites | `server/recon/sites.mjs` | abre o site e as páginas internas e conta os preços |
| **Conferência** | `python -X utf8 server/recon/razao.py` (na raiz, depois do `build-site`) | junta tudo e dá um destino a cada loja; só acabou quando não sobra nenhum `VERIFICAR`. Decisão tomada à mão vai em `server/recon/motivos.json` |

Regras que saíram dessa rodada:
- **Perfil entra** com post nos últimos 6 meses e **sai** depois de 12 meses parado ou quando a página não existe mais. Cadastro não é preço: informar os dois números separados.
- **Rede com loja em duas cidades:** comparar o preço das duas lojas com amostra de **todos os departamentos** antes de usar uma coleta só. Coop: 695 de 695 iguais, uma coleta serve às duas. Atacadão: igual na amostra pequena, até 15% de diferença em carnes, frios e hortifruti na maior, então cada loja tem a sua coleta.
- **Site que abre "bloqueado" pode ser a rede do PC, não a loja** (certificado da Fortinet no lugar do certificado do site). Anotar e ver de outra rede; não contornar.

## 4. Reconhecimento de cada fonte

`node server/recon/kit.mjs tudo <url>` (APIs, VTEX, sitemap, encartes, Instagram). Vários de uma vez: `node server/recon/varrer.mjs <alvos.json>`.

| Fonte achada | Como entra |
|---|---|
| Site VTEX | `vtex-farmacia.mjs` (farmácias) ou coletor VTEX de mercado, com a loja/CEP da cidade |
| Cardápio OlaClick | `collectors/olaclick.mjs` + um arquivo por loja (como `adegatrindade.mjs`) |
| Cardápio Goomer | `collectors/goomer.mjs` + um arquivo por loja (como `clbhortifruti.mjs`) |
| Cardápio UaiRango (`uairango.com/delivery/<cidade-uf>`, a página da cidade lista todas as lojas) | `collectors/uairango.mjs` + um arquivo por loja (como `bardega.mjs`) |
| Cardápio Web (`app.cardapioweb.com/<loja>`) | `collectors/cardapioweb.mjs` + um arquivo por loja (como `santaadega.mjs`) |
| Cardápio MenuDino (`<loja>.menudino.com`) | não entra: responde 403 aos servidores do GitHub (12/12/2026) |
| Loja virtual MeuComércio/Nextar (`meucomercio.com.br/<LOJA>`) | `collectors/meucomercio.mjs` + um arquivo por loja (como `adegacabeca.mjs`) |
| Cardápio Instadelivery (`app.instadelivery.com.br/<slug>`; o JSON traz Pix e telefone do dono: não guardar) | `collectors/instadelivery.mjs` + um arquivo por loja (como `boavista.mjs`) |
| Encarte no QR Ofertas (`portal.qrofertas.com/<loja>`) | `collectors/qrofertas.mjs` + um arquivo por loja (como `bomprecolins.mjs`) |
| Loja virtual Cumboo (pet; sitemap + JSON-LD) | `collectors/cumboo.mjs` + um arquivo por loja (como `estanciapet.mjs`) |
| Jornal de rede em PDF (WordPress: `wp-json/wp/v2/media?mime_type=application/pdf`) | manifesto como `drogariatotal.mjs`; farmácia com `semRemedio` |
| Site cuja API não aceita pedido de fora do navegador (ex.: VSM, cabeçalho `x-app`) | Chrome pelo Playwright, clicando nas páginas como visitante (`unimedlins.mjs`) |
| Encarte em imagem/PDF | manifesto `<loja>-encartes.json` + leitor `readers/folheto.mjs` |
| Instagram/Facebook com arte de oferta | `MARKETS` em `collectors/social.mjs`, direto no site (arte sem preço simplesmente não gera oferta). Lido de graça pelas janelas da Meta (`social-janela.mjs`); Facebook que aparece sem publicações para visitante depende da reserva com cota: preferir o Instagram da loja |
| Catálogo próprio (API pública) | coletor novo, no molde de `polipet.mjs` ou `tonybrj.mjs` |

## 5. No ar

- **Cidade:** cada cidade é independente (sem regiões): entra sozinha no filtro "Cidades" assim que algum mercado tiver ela em `CITIES` (`build-site.mjs`); o visitante liga e desliga as que quiser, e o site só baixa os mercados das cidades ligadas. Primeira visita: Mauá e Ribeirão Pires (`DEFAULT_CITIES` em `app/src/cities.ts`); o link `?cidade=<nome>` abre só aquela cidade.
- Rede que já tem coletor numa região e abre loja em outra precisa de outro nome de mercado (o arquivo e o filtro são por nome).
- Logo de toda loja nova (`app/public/logos` + `LOGOS` em `Parts.tsx`; onde achar: memória `feedback_logo_mercado_novo`).
- Rodar a coleta no PC, depois na nuvem; conferir no vigia e na conferência de preços.
- Atualizar a tabela "Mercados" do README e a varredura da cidade.
