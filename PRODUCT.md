# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

(O mesmo site também é empacotado como app Android com Capacitor, em `android-app/`; a linguagem visual é a do site.)

## Users
Moradores de Mauá e Ribeirão Pires (SP), muitos com mais de 50 anos, que fazem a compra do mês ou da semana e querem saber em qual mercado cada item está mais barato antes de sair de casa. Usam principalmente o celular, muitas vezes com letra grande e pouca paciência para telas cheias.

## Product Purpose
Reunir num só lugar os preços de mercados, atacarejos, farmácias, adegas e hortifrútis da região (lidos dos sites e folhetos das próprias lojas, todo dia) e mostrar, produto a produto, onde está o menor preço. Sucesso: a pessoa monta a lista, vê onde fica mais barata e economiza sem precisar conferir loja por loja.

## Positioning
Comparação local e diária, lida das fontes das próprias lojas da cidade (sites, folhetos em imagem, redes sociais), com o mesmo produto agrupado entre mercados e o preço por unidade quando as embalagens diferem. Mercado parceiro não compra posição.

## Operating Context
- Uso em casa antes da compra e no corredor do mercado conferindo preço.
- Fluxo: buscar ou navegar por categoria, comparar as etiquetas de cada mercado, pôr itens no Carrinho Inteligente, ver o total por mercado e mandar a lista pelo WhatsApp.
- Histórico de preço de cada produto (30 dias) e Ofertas do Dia.
- Alerta de preço (novo): a pessoa escolhe um produto e um valor; quando o menor preço ficar abaixo, recebe notificação no app Android (conferência diária no próprio aparelho, sem servidor) e um aviso ao abrir o site.

## Capabilities and Constraints
- Site estático (React + Vite + Tailwind) na Cloudflare Pages; dados gerados por GitHub Actions; nada de servidor próprio nem custo recorrente.
- Tudo o que a pessoa guarda (lista, favoritos, cidades, alertas) fica no próprio aparelho.
- Preços podem mudar; o site sempre lembra de conferir na loja.

## Brand Commitments
- Nome: Bate Ofertas.
- Frase "Combate de preços" continua (confirmado pelo Rafael em 06/12/2026).
- A arrumação da tela fica como está (cabeçalho, busca, categorias, etiquetas lado a lado, Carrinho Inteligente, Ofertas do Dia). Mudança de visual = paleta e poucos detalhes (Rafael, 06/12/2026, ao recusar propostas de layout novo). Desde 06/12 o tema é claro.

## Evidence on Hand
Dados reais em `app/public/data/` (cerca de 40 mil ofertas, 10 mil produtos agrupados). Logos dos mercados em `app/public/logos/`. Nada de depoimento, cliente ou número inventado.

## Product Principles
1. Entendível por quem tem mais de 50 anos na primeira olhada: letra grande, palavras comuns, um passo por vez.
2. O preço é o protagonista; o resto da tela abre espaço para ele.
3. Nunca pedir à pessoa o que o programa pode decidir sozinho.
4. Honestidade: só preço lido de fonte real, sempre com o aviso de conferir na loja.

## Accessibility & Inclusion
Público mais velho: texto base de pelo menos 16 px, contraste AA ou melhor, alvos de toque de 44 px ou mais, rótulos em texto (não só ícone), nada que dependa de cor sozinha.
