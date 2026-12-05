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

**Defeito achado:** o Dia (7 lojas nas duas cidades) está com 0 produtos desde 10/11 (Tiendeo 403).

## 3. Lojas maiores fora do site, com fonte de preço (prioridade)

| Loja | Lojas na região | Fonte | Situação |
|---|---|---|---|
| **Petz** | 2 em Mauá | catálogo da Petz (API abre no navegador, `api/v3/...`) | dá para entrar: coletor pelo navegador, no molde do Nagumo; falta ver o preço/estoque por loja |
| **Drogarias Campeã** | 1 em Mauá | site com preço (em 05/12 respondeu sem bloqueio, 242 preços na capa) | refazer o teste; em 02/12 dava desafio da Cloudflare |
| **Farma Ponte (Remédio Popular)** | 1 em RP | loja online (plataforma Convertiez), preço na capa e banners | dá para entrar: coletor próprio |
| **Farmais** (Pharma Kuore, Eco Posto, Fabrifarma) | 3 em Mauá | loja virtual da rede + encarte no Tiendeo (até 18/12) | dá para entrar; preço da loja virtual pode diferir da franquia (hipótese) |
| **Ultrafarma** (E+Farma Itapeva, São Francisco, Ultra Mauá, Poupe Fácil RP) | 3 Mauá + 1 RP | site nacional | adiada em 02/12 (sem retirada, 12 itens por página); as lojas físicas são franquias, preço local não confirmado |
| **Pró Pharmacos** | 1 em Mauá (Capuava) | loja virtual com carrinho | empresa de São Mateus; preço local não confirmado |
| **São Jorge Atacadista** | 2 em Mauá | Instagram @saojorgeatacadista | adiado em 13/11 ("só folheto"); hoje o leitor de encarte resolve: pôr em teste |
| **Super Texas / Barão Texas Carnes** | 3 em Mauá | Instagram @supertexascarnes, site sem preço | pôr em teste |
| **Drogasil / Raia** | 9 | site | bloqueio Akamai: fora |
| Nipon Pet | 3 em RP | site do hospital veterinário, sem preço | sem fonte achada |
| Drogaria Polyana | 3 (Mauá e RP) | site e Facebook, sem preço | sem fonte de preço |
| Mini Lou Mercado | 1 em Mauá | site Magento | 403 para robô |
| Pão de Açúcar/Mini Extra Mauá, Americanas Mauá | 1 cada | sites nacionais | Mauá sem entrega pelo site (já visto em 19/11) |

## 4. Comércio de bairro com rede social ou cardápio (candidatos ao teste)

**Cardápio online com preço:** Distribuidora CLB Hortifruti (Vila Assis, Goomer `distribuidora-clb-hortifruti.goomer.app` e iFood), Empório Reis e Tem de Tudo JC (RP, iFood), Hortifruti Maná (iFood), Carnes Nobres ABC (Guapituba, 99Food). iFood bloqueia robôs; 99Food limita (429) e não mostra o endereço.
**Instagram:** Mercado Kiloucura (@mercado_kiloucura), Mercado D'Oliveira (@mercadodoliveira), Hortifruti Em Família (@emfamiliahortifruti, 2 lojas), Sacolão Santa Luzia (RP, @sacolaosantaluziaoficial, 4 lojas), Sacolão do Mineiro (RP, @sacolaomineiro), Empório Mineiro Mauá (@emporiomineiromaua), Empório do Produtor Mauá (@emporiodoprodutormaua). Cidade não confirmada: Boa Sorte (@supermercadosboasorte), São Vicente (@supersaovicente), Liberdade (@supermercado.liberdade).
**Só Facebook (~30):** Mercado Fonte Nova, JJA Supermercado, Supermercado Primavera, Vovó Zuzu, Mauá Premium, Hortimax, Hortifruti J,s, Horti Fruti Oliveira, JVM Hortifruti, Mercado Cirillo, Valverde, Tendebem, Mini Express, B+, Click Mercado, Supermercado Mauá; em RP Mercado Kazkubo, Sacolão da Quarta, Sacolão Ouro Fino, Rei das Frutas, Lima Limão, Du's Meninos, União, Senhora Cereja, Rod's, Mercearia Oliveira, Kassel Alimentos.
**Adegas:** nenhuma com cardápio de preço confirmado em Mauá/RP pela busca. No 99Food há "Adega Mauá", "Lion Drinks (Adega 24 Hrs)" e "Adega Virtual 24Hrs" com preço, sem endereço confirmado.

## 5. Limites desta varredura

- A busca na web quase não acha perfil de comércio pequeno: "nada encontrado" quer dizer que não foi achado, não que a loja não tenha rede social. Ficaram sem nada 60 de 75 açougues/pet/farmácias maiores, 89 mercados/hortifrutis EPP e 11 de 13 adegas maiores.
- Próximo método para cobrir as microempresas (hipótese, a testar): a ficha do Google Maps de cada loja costuma ter o link do Instagram. O Bright Data, já usado no projeto, tem coleta de Google Maps dentro da franquia grátis de 5.000 registros/mês, que hoje divide com Instagram e Facebook.
- OpenStreetMap: só 75 lojas nas duas cidades; serviu para achar Nipon, Adega Carvalho & Co (@adegatabacariacarvalho) e São Jorge Atacadista.
