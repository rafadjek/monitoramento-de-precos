# Varredura completa: Mauá e Ribeirão Pires (05/12/2026)

Procedimento em `docs/nova-cidade.md`. Dados brutos (CSV da Receita, OpenStreetMap, buscas) em `varreduras/maua-rp/`, fora do Git: o cadastro de microempresas traz nome, e-mail e telefone de pessoas físicas, e o repositório é público.

## 1. Quantas lojas existem (Receita Federal, CNPJ ativo, base de nov/2026)

| Tipo (atividade principal) | Mauá | Ribeirão Pires |
|---|---:|---:|
| Mercados, supermercados e minimercados | 576 | 172 |
| Atacados de alimentos | 34 | 14 |
| Adegas | 587 | 102 |
| Distribuidoras de bebidas | 10 | 5 |
| Açougues / peixarias | 107 / 5 | 28 / 3 |
| Hortifrutis e sacolões | 165 | 40 |
| Empórios e alimentos em geral | 298 | 90 |
| Laticínios e frios | 102 | 28 |
| Conveniências | 14 | 4 |
| Farmácias | 149 | 48 |
| Pet shops | 240 | 76 |
| **Total** | **2.287** | **610** |

2.562 dos 2.897 são microempresas (ME), quase todas sem nenhuma presença online encontrada. 335 são EPP ou maiores.

## 2. Já no site (26 lojas/redes) e em teste (13)

No site: Atacadão, Assaí, Coop, Spani, Nagumo, Semar, Extra (RP), Baronesa, Joanin, Roldão, Dia, Lourencini, Nevada, STUK, Família Lima, Mercado Capital, Mercadinho Parceiro, Mercado Baratinho, Swift, Tony BRJ Carnes, Drogaria São Paulo, Farma Conde, Coop Drogaria, Polipet, Adega Trindade, Adega Dublin. Sem oferta vigente hoje: Mercado Tudo Bom, Max Carnes Oratório, Carnes Santana.
Em teste pelo Instagram: Sacolão São Jorge, Consulado do Churrasco, Hammel, Santa Adega, Cheirin Bão (2), Casa do Norte Abençoado, Cerealista Oliveira, Empório FHG, Drogarias Campeã.

**Dia com 0 produtos desde 10/11 (conferido em 06/12):** não é defeito do coletor. O Tiendeo não tem folheto do Dia (e dá 403 na nuvem), e o site do Dia mostra "nenhuma oferta encontrada" em todas as lojas; o sitemap do Dia lista só 1 loja em Mauá (Av. Dom José Gaspar, 1016). O site guarda as ofertas como imagens em `page-data` (campo `tabloide`); `collectors/dia.mjs` avisa no Actions quando ele voltar a ter ofertas.

## 3. Lojas maiores fora do site, com fonte de preço (prioridade)

| Loja | Lojas na região | Fonte | Situação |
|---|---|---|---|
| **Petz** | 2 em Mauá | catálogo da Petz | **fora (06/12):** bloqueio Akamai, "Access Denied" até no robots.txt; mesmo caso de Drogasil/Raia |
| **Drogarias Campeã** | 1 em Mauá | site com preço (plataforma Convertiez) | **fora (06/12):** o robots.txt proíbe agentes de IA (Claude-User, ChatGPT-User) e `/api/`; segue só o Instagram, em teste |
| **Farma Ponte (Remédio Popular)** | 1 em RP | loja online (plataforma Convertiez) | **fora (06/12):** mesmo robots.txt da Campeã, proíbe agentes de IA |
| **Farmais** (Pharma Kuore, Eco Posto, Fabrifarma) | 3 em Mauá | loja virtual da rede (VTEX) + encarte no Tiendeo | **fora (06/12):** a loja virtual não tem vendedor nem retirada para o CEP de Mauá (09310-000), então o preço não vale para as franquias; o Tiendeo dá 403 na nuvem |
| **Ultrafarma** (E+Farma Itapeva, São Francisco, Ultra Mauá, Poupe Fácil RP) | 3 Mauá + 1 RP | site nacional | adiada em 02/12 (sem retirada, 12 itens por página); as lojas físicas são franquias, preço local não confirmado |
| **Pró Pharmacos** | 1 em Mauá (Capuava) | loja virtual com carrinho | empresa de São Mateus; preço local não confirmado |
| **São Jorge Atacadista** | 2 em Mauá | Instagram @saojorgeatacadista | em teste desde 06/12 (`social.mjs`, fora do site) |
| **Super Texas / Barão Texas Carnes** | 3 em Mauá | Instagram @supertexascarnes, site sem preço | em teste desde 06/12 (`social.mjs`, fora do site) |
| **Drogasil / Raia** | 9 | site | bloqueio Akamai: fora |
| Nipon Pet | 3 em RP | site do hospital veterinário, sem preço | sem fonte achada |
| Drogaria Polyana | 3 (Mauá e RP) | site e Facebook, sem preço | sem fonte de preço |
| Mini Lou Mercado | 1 em Mauá | site Magento | 403 para robô |
| Pão de Açúcar/Mini Extra Mauá, Americanas Mauá | 1 cada | sites nacionais | Mauá sem entrega pelo site (já visto em 19/11) |

## 4. Comércio de bairro com rede social ou cardápio (candidatos ao teste)

**Cardápio online com preço:** Distribuidora CLB Hortifruti (Vila Assis, Goomer `distribuidora-clb-hortifruti.goomer.app` e iFood), Empório Reis e Tem de Tudo JC (RP, iFood), Hortifruti Maná (iFood), Carnes Nobres ABC (Guapituba, 99Food). iFood bloqueia robôs; 99Food limita (429) e não mostra o endereço. **06/12:** CLB Hortifruti entrou no site pela Goomer (`collectors/clbhortifruti.mjs`, 279 itens); os outros quatro ficam fora. **08/12:** varredura da Goomer por nome (`server/recon/goomer.mjs`, 2.897 lojas, 7.032 endereços testados): 11 lojas na Goomer. Entraram Armazém Santa Terezinha (Av. da Saudade, 405, empório de granel, 882 itens), A Queijaria Mineira (Av. Dom José Gaspar, 1762, 244) e Jhoy Pescados (RP, R. Miguel Prisco, 742, 14). Fora: Adega Pit Stop e Parada 33 (Av. Portugal; fotos de 2020/2021, sem assinatura: preço velho), Carnes Nobres ABC, Adega do Parque e Mercado Celestial (cardápio vazio), A Casa 603 (hamburgueria), Supermercado STUK (só 5 sorvetes; o STUK já entra pelo Instagram), Mr. Mix (milk-shake).
**Instagram:** Mercado Kiloucura (@mercado_kiloucura), Mercado D'Oliveira (@mercadodoliveira), Hortifruti Em Família (@emfamiliahortifruti, 2 lojas), Sacolão Santa Luzia (RP, @sacolaosantaluziaoficial, 4 lojas), Sacolão do Mineiro (RP, @sacolaomineiro), Empório Mineiro Mauá (@emporiomineiromaua), Empório do Produtor Mauá (@emporiodoprodutormaua). Cidade não confirmada: Boa Sorte (@supermercadosboasorte), São Vicente (@supersaovicente), Liberdade (@supermercado.liberdade).
**Só Facebook (~30):** Mercado Fonte Nova, JJA Supermercado, Supermercado Primavera, Vovó Zuzu, Mauá Premium, Hortimax, Hortifruti J,s, Horti Fruti Oliveira, JVM Hortifruti, Mercado Cirillo, Valverde, Tendebem, Mini Express, B+, Click Mercado, Supermercado Mauá; em RP Mercado Kazkubo, Sacolão da Quarta, Sacolão Ouro Fino, Rei das Frutas, Lima Limão, Du's Meninos, União, Senhora Cereja, Rod's, Mercearia Oliveira, Kassel Alimentos.
**Adegas:** nenhuma com cardápio de preço confirmado em Mauá/RP pela busca. No 99Food há "Adega Mauá", "Lion Drinks (Adega 24 Hrs)" e "Adega Virtual 24Hrs" com preço, sem endereço confirmado.

## 5. Limites desta varredura

- A busca na web quase não acha perfil de comércio pequeno: "nada encontrado" quer dizer que não foi achado, não que a loja não tenha rede social. Ficaram sem nada 60 de 75 açougues/pet/farmácias maiores, 89 mercados/hortifrutis EPP e 11 de 13 adegas maiores.
- Próximo método para cobrir as microempresas (hipótese, a testar): a ficha do Google Maps de cada loja costuma ter o link do Instagram. O Bright Data, já usado no projeto, tem coleta de Google Maps dentro da franquia grátis de 5.000 registros/mês, que hoje divide com Instagram e Facebook.
- OpenStreetMap: só 75 lojas nas duas cidades; serviu para achar Nipon, Adega Carvalho & Co (@adegatabacariacarvalho) e São Jorge Atacadista.

## 6. Rodada de plataformas (12/12/2026)

Busca por loja nas plataformas de cardápio e loja virtual (OlaClick, Goomer, UaiRango, MenuDino, MeuComércio, Instadelivery, QR Ofertas, Cumboo, eDelivery). Entraram no site: **Frukasu Hortifruti** (Mauá, OlaClick, 172 itens), **Adega Top Fest** (Mauá, OlaClick com fardos, 55), **Adega Jeová** (Mauá, MeuComércio, ~80; último cadastro em 09/2025), **Adega Cabeça** (RP, MeuComércio, 121), **Estância Pet Shop** (RP, Cumboo, ~1.400; também segue pelo Facebook). **Adega Carvalho & Co** (Mauá) entrou no dia 11 pelo site próprio (184). Fora: Pirata Adega e Nostravamos (Mauá, MenuDino: entraram e saíram no dia 12, a plataforma recusa os servidores do GitHub), Mercado da Carne Loja 4 (eDelivery só abre no navegador e, com a loja fechada, mostra só bebidas), Delvan Shop (só online, sem loja física na cidade). iFood, 99Food e Drogasil/Raia seguem bloqueados para robô.

## 7. Fechamento da varredura (12/12/2026)

Vale no lugar das listas de candidatos das seções 3 e 4. Cada cadastro tem destino, loja a loja, em `varreduras/razao-maua.csv` e `varreduras/razao-ribeirao-pires.csv` (no PC, fora do Git). São cadastros, não lojas únicas: filial e CNPJ antigo contam mais de uma vez.

| Destino | Mauá | Ribeirão Pires |
|---|---:|---:|
| Com preço no site | 98 | 26 |
| Cadastrada (rede social ou encarte), sem preço agora | 81 | 28 |
| Fora: nenhuma página na internet | 3.080 | 896 |
| Fora: página parada, sem preço ou bloqueada | 245 | 79 |
| Fora: não é do ramo (padaria, manipulação, banho e tosa...) | 213 | 96 |
| Fora: preço que não serve / página de outra loja | 9 | 1 |
| **Total** | **3.726** | **1.126** |

**Entraram:** Adega Revoada (59 itens), Adega Evolução (273), Adega RW (60), Adega Doidera (16), Mercado dos Doces (17) em Mauá; Santa Adega (366), Santa Adega Centro Alto (347), Comercial Ribeirão (373) e Atacadão Ribeirão Pires (7.079) em Ribeirão Pires. Coop e Swift passaram a valer também para Ribeirão Pires.

**Redes com loja nas duas cidades:** Coop, 695 de 695 preços iguais. Swift, mesma região de preço no site. Atacadão, 293 de 4.851 itens em comum com preço diferente, coleta separada. Dia: o site da rede só lista a loja de Mauá.

**Fora com motivo:** Drogaleste (a loja de Mauá não participa da venda pelo site), Drogasil/Raia, Petz, Campeã e Mini Lou (bloqueiam robô), e as que só vendem por iFood, 99Food, Anota AI (Bercio, Adega Primos, Adega Tavares, Adega do Bigode) ou Kyte. As decisões manuais estão em `server/recon/motivos.json`.

**Não vistos por causa da rede deste PC (filtro Fortinet; não contornar):** essenciasdocampo.com.br (Lins, 397 preços), market.vupt.ai (catálogo da Cerealista Oliveira), petiscoracoes.com.br, drogariafarmacelo.com.br, casaderacaomariano.com, movi-saude.com, frukasu.com (a loja já está no site pelo cardápio), supermercadobomgosto.com.br, choppbendita.com.br, bomsabor.com.br, europetdistribuidora e petshopanchieta.com.br. Alguns são de Lins.
