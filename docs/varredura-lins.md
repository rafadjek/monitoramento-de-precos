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

## 4. Achadas e ainda fora (precisam de coletor novo)

| Loja | Fonte | Situação |
|---|---|---|
| Farmácia Unimed Lins (R. Floriano Peixoto, 1040) | loja online própria (farmaciaunimedlins.com.br), retirada ou entrega no dia | preço só com navegador completo: coletor com Playwright |
| Nissei (R. Floriano Peixoto, 733) | site com retirada na loja | não é VTEX (catálogo responde 404): reconhecer com `kit.mjs api` |
| Drogaria Total (2 lojas) | jornal de ofertas mensal em PDF, Lins na escolha de cidade | manifesto de encarte + leitor de folhetos |
| Bardega Conveniência, Geladão Bebidas | cardápio UaiRango com preço | plataforma nova: coletor no molde do OlaClick |
| Amigão (outras 3 lojas e o atacado) | mesmo site | só a loja da Olavo Bilac aparece como ponto de retirada |
| Drogasil/Raia (3), PetCamp, Rede Bem (iFood) | site | bloqueio (Akamai, 403, iFood): fora |
| Confiança de Lins | — | não é a rede de Bauru (o site dela não tem loja em Lins); sem site |

## 5. Limites
- OpenStreetMap não foi usado: o `overpass-api.de` baniu este IP e os espelhos estavam fora do ar.
- Microempresas sem nome fantasia (cerca de 85 adegas e muitos mercadinhos) não têm presença online achável.
- **Goomer (08/12):** varredura por nome (`server/recon/goomer.mjs`, 538 lojas, 1.525 endereços): só a To Go Lins (refeições prontas), fora do escopo.
