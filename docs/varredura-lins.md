# Varredura: Lins/SP (08/12/2026)

Procedimento em `docs/nova-cidade.md`. Dados brutos em `varreduras/lins/` (fora do Git). Lins é uma **região à parte** no site (`REGIOES` em `app/src/cities.ts`): fica a 430 km de Mauá e os preços não se misturam. Link direto: https://bate-ofertas.pages.dev/?regiao=lins

## 1. Quantas lojas existem (Receita Federal, CNPJ ativo, base de nov/2026)

538 estabelecimentos: mercados 141, adegas 110, pet shops 93, empórios 47, farmácias 44, hortifrutis 28, açougues 27, conveniências 26, atacados 15, outros 7. 470 são microempresas (ME), 68 são EPP ou maiores.

## 2. No site desde 08/12/2026

| Loja | Fonte | Coletor |
|---|---|---|
| **Kawakami** (R. João Moreira da Silva, 377) | site VipCommerce (mesma plataforma do Spani), loja de retirada de Lins (centro de distribuição 10) | `collectors/kawakami.mjs`, ~8.500 produtos, ~5 min; conferência de preços 8 de 8 iguais |
| **Amigão** (R. Olavo Bilac, 62) | loja VTEX FastStore, vendedor `amigao041`; simulação com o CEP da própria loja (16400-075), senão só aparece entrega | `collectors/amigao.mjs` (usa `vtex-farmacia.mjs` com `segment: null`) |
| **Avenida** (2 lojas: R. Floriano Peixoto, 2074 e R. Emilce J. F. Villela, 101) | encarte em imagens por cidade (`/ofertas/?cidade=11`), validade impressa; "Clube +amigo" é cadastro grátis com CPF, vira o preço principal | `collectors/avenida.mjs` + `readers/folheto.mjs` |

## 3. Lojas maiores fora do site (próximos candidatos)

| Loja | Lojas em Lins | Fonte | Situação |
|---|---|---|---|
| Drogaria São Paulo | 1 (R. XV de Novembro, 234) | mesmo coletor de Mauá, vendedor `drogariasplins` | falta separar por região (hoje o mercado "Drogaria São Paulo" é de Mauá/RP; item só entra se houver retirada na loja da região) |
| Drogal | 4 | VTEX (15.527 itens) | sem ponto de retirada achado perto de Lins; conferir a simulação com o CEP de cada loja |
| Amigão (outras 3 lojas e o atacado) | 3 + 1 | mesmo site | só a loja da Olavo Bilac aparece como ponto de retirada |
| Confiança (R. Hipólito Alves de Noronha, 245) | 1 | site próprio (Oracle Commerce, `ccstore/v1/products`) | não conferido se a loja de Lins é da mesma rede |
| Nissei, Rede Bem, Drogaria Total, Pet Camp, Casa Hirata, Yassuda, Bom Viver | 1 a 2 | sites sem preço por loja ou não conferidos | a ver |
| Drogasil/Raia (3) | 3 | site | bloqueio Akamai: fora |
| Swift Lins | 1 | loja online da Swift | o coletor atual usa CEP de Mauá |

## 4. Limites

- OpenStreetMap não foi usado: o `overpass-api.de` baniu este IP e os espelhos estavam fora do ar.
- Microempresas e Instagram de comércio de bairro ainda não foram varridos (passo 3 do procedimento).
