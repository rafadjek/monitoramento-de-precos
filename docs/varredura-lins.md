# Varredura: Lins/SP (08/12/2026)

Procedimento em `docs/nova-cidade.md`. Dados brutos em `varreduras/lins/` (fora do Git). Lins é uma cidade do filtro "Cidades" (cada cidade liga e desliga sozinha). Link direto: https://bate-ofertas.pages.dev/?cidade=lins

## 1. Quantas lojas existem (Receita Federal, CNPJ ativo, base de nov/2026)

538 estabelecimentos: mercados 141, adegas 110, pet shops 93, empórios 47, farmácias 44, hortifrutis 28, açougues 27, conveniências 26, atacados 15, outros 7. 470 são microempresas (ME), 68 são EPP ou maiores.

## 2. No site desde 08/12/2026

| Loja | Fonte | Coletor |
|---|---|---|
| **Kawakami** (R. João Moreira da Silva, 377) | site VipCommerce (mesma plataforma do Spani), loja de retirada de Lins (centro de distribuição 10) | `collectors/kawakami.mjs`, ~8.500 produtos, ~5 min; conferência de preços 8 de 8 iguais |
| **Amigão** (R. Olavo Bilac, 62) | loja VTEX FastStore, vendedor `amigao041`; simulação com o CEP da própria loja (16400-075), senão só aparece entrega | `collectors/amigao.mjs` (usa `vtex-farmacia.mjs` com `segment: null`) |
| **Avenida** (2 lojas: R. Floriano Peixoto, 2074 e R. Emilce J. F. Villela, 101) | encarte em imagens por cidade (`/ofertas/?cidade=11`), validade impressa; "Clube +amigo" é cadastro grátis com CPF, vira o preço principal | `collectors/avenida.mjs` + `readers/folheto.mjs` |

## 3. Entraram em 08/12/2026 (varredura completa, à noite)

| Loja | Fonte | Coletor |
|---|---|---|
| **Drogaria São Paulo Lins** (R. XV de Novembro, 234) | mesmo site da DSP, vendedor `drogariasplins`, ponto `drogariasplins_566` | `drogariasaopaulolins.mjs` (DSP com `DSP_LOJA=lins`), 4.471 itens, ~10 min |
| **Drogal** (4 lojas) | site VTEX sem retirada em Lins; entrega grátis no CEP de Lins | `drogal.mjs` (`vtex-farmacia.mjs` com `entrega: true`) |
| **Swift Lins** | loja da Swift com vendedor local `swiftbrlins5003` (região pedida pelo CEP 16400-050) | `swiftlins.mjs` (Swift com `SWIFT_LOJA=lins`), 798 itens |
| **Mix Granel** (R. General Osório, 404) | cardápio OlaClick, preço por 100 g | `mixgranel.mjs`, 629 itens |
| **62 perfis de Instagram/Facebook** (mercados, quitandas, açougues, farmácias, pet shops, adegas) | `MARKETS` em `social.mjs`, direto no site (sem `teste`) | lista e motivo de cada um em `varreduras/lins/presenca-*.jsonl` |

Varredura de presença online (3 lotes): 33 lojas do lote de mercados, 48 de farmácias/açougues/pet shops e 13 de adegas acharam presença online. Instagram e Facebook não mostram posts sem login: a data do último post e se a arte traz preço só aparecem quando o coletor (serviço pago) ler.

## 4. Entraram em 09/12/2026 (coletores novos)

| Loja | Fonte | Coletor |
|---|---|---|
| **Nissei** (R. Floriano Peixoto, 733) | loja online sem escolha de região: um preço só, com retirada nas lojas. Páginas `/categorias/...` (até 1.000 por categoria, então desce às subcategorias) + `POST /pegar/preco` (60 ids por vez). Club Nissei (CPF) vira o preço principal; receita pela árvore do site (Medicamentos, menos isentos de prescrição e vitaminas) ou pelo preço (controlado, receita retida) | `nissei.mjs`, ~40 min (páginas de ~2 MB) |
| **Farmácia Unimed Lins** (R. Floriano Peixoto, 1040) | plataforma VSM; a API pede um código gerado pela página (`x-app`) e o servidor ignora pedido alterado. O coletor abre o site no Chrome e clica em "Próximo" em cada departamento (12 por página). Receita: `tarja` 1 ("venda controlada"); genérico: `tipoMedicamento` G | `unimedlins.mjs` (Chrome; no GitHub `CHROME_PATH`) |
| **Drogaria Total** (4 lojas associadas em Lins, mapa `wp-json/matrixmap/v1/locations.geojson`) | jornal mensal da rede em PDF só de imagem (`/ofertas/`, campo `source` do leitor dFlip), lido pelo `readers/folheto.mjs` na nuvem. O jornal diz "consulte as unidades participantes". **Remédio fica de fora** (`semRemedio`): o jornal não diz qual é de receita | `drogariatotal.mjs` (manifesto) |
| **Bardega Conveniência**, **Geladão Bebidas** | cardápio UaiRango: a página traz o cardápio no fluxo de dados do React Router (`streamController.enqueue`); cada opção (350ml, 2L) é um produto | `uairango.mjs` + `bardega.mjs`, `geladao.mjs` |

## 5. Ainda fora

| Loja | Situação |
|---|---|
| Amigão (outras 3 lojas e o atacado) | só a loja da Olavo Bilac aparece como ponto de retirada |
| Drogasil/Raia (3), PetCamp, Rede Bem (iFood) | bloqueio (Akamai, 403, iFood): fora |
| Confiança de Lins | não é a rede de Bauru (o site dela não tem loja em Lins); sem site |

## 6. Limites
- OpenStreetMap não foi usado: o `overpass-api.de` baniu este IP e os espelhos estavam fora do ar.
- Microempresas sem nome fantasia (cerca de 85 adegas e muitos mercadinhos) não têm presença online achável.
- **Goomer (08/12):** varredura por nome (`server/recon/goomer.mjs`, 538 lojas, 1.525 endereços): só a To Go Lins (refeições prontas), fora do escopo.

## 7. Rodada de plataformas (12/12/2026)
Entraram no site: **Vineteria** (UaiRango, 18 itens), **Boa Vista Conveniência** (Instadelivery, 25; o JSON da loja traz Pix e telefone do dono, que não são guardados) e o encarte do **Bom Preço Lins** pelo QR Ofertas (~85 ofertas com validade e a loja em que valem; o Instagram continua como segunda fonte). Os perfis de Instagram/Facebook achados na varredura de redes (19 lojas) entraram direto no site em 11/12.

## 8. Fechamento da varredura (12/12/2026)

Destino de cada cadastro em `varreduras/razao-lins.csv` (no PC, fora do Git). Total 984: 41 com preço no site; 64 cadastradas sem preço agora; 762 sem página na internet; 68 fora do ramo; 43 com página parada, sem preço ou bloqueada; 4 com preço que não serve; os 2 cadastros da Essências do Campo entraram logo depois.

- **Essências do Campo:** entrou em 12/12 pela nuvem (a rede do PC barra o site): só comida, sem decoração, quadro e utensílio.
- **Perfis:** entraram Petland Lins e Master 014 Adega, entre outros; saíram as páginas que não existem mais ou estão paradas há mais de 12 meses.
- **Fora com motivo:** Dia (o site da rede não lista a loja de Lins e não publica ofertas desde 10/11), Droga Raia (bloqueia robô), Fábrica 1 Chopp (loja virtual da cervejaria, não da distribuidora).
