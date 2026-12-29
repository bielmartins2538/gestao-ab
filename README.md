# Soluções A & B · protótipo

Site público + app web para donos de restaurantes, bares e delivery saberem quanto sobra em cada prato.
HTML, CSS e JavaScript puros, sem dependências nem etapa de build. Interface em português do Brasil, valores em R$.

## Como executar

Opção 1, abrir direto: dê dois cliques em `index.html` (site) ou `app.html` (app).

Opção 2, servidor local (recomendado para testar no celular pela rede):

```powershell
py -m http.server 5360 --directory "C:\Users\Gabriel\busca skill\ficha-tecnica-360"
```

Depois abra http://localhost:5360.

## Estrutura

| Arquivo | O que faz |
|---|---|
| `index.html` | Página inicial da Soluções A & B: as Soluções A&B (Fichas e CMV, Escala 5x2, Checklist), o trabalho presencial e quem faz (André Cardoso) |
| `fichas.html` | Página do Fichas e CMV: demonstração interativa, recursos, como funciona, planos, quem faz, dúvidas |
| `app.html` | App: painel, fichas, cardápio, combos, compras (com lista de compras e cotação entre fornecedores), despesas, nutrição, relatórios, configurações |
| `assets/css/base.css` | Identidade visual compartilhada (azul, branco e dourado; botões e cards arredondados) |
| `assets/css/site.css`, `assets/css/app.css` | Estilos do site e do app (inclui impressão/PDF) |
| `assets/js/calc.js` | **Todas as fórmulas** (custo, CMV, margem, preço sugerido, ponto de equilíbrio, nutrição) |
| `assets/js/taco.js` | TACO 4ª ed. completa (NEPA/UNICAMP): 597 alimentos em 15 grupos, gerada dos CSV do raulfdm/taco-api (MIT) |
| `assets/js/ajuda.js` | Textos dos botões "?" (cartões de ajuda), montados com os números atuais de cada restaurante |
| `assets/js/demo.js` | Segmentos e kits de dados fictícios (sushi, pizza, lanches, marmitas, cozinha geral) |
| `assets/js/store.js` | Armazenamento no navegador (localStorage) e regras de negócio |
| `assets/js/pratos.js` + `assets/img/pratos/` | Fotos reais ilustrativas de cada prato (Unsplash e Wikimedia Commons, recortadas em quadrado). A foto é escolhida pelo nome do prato ou no campo "Imagem do prato" da ficha. Créditos e licenças em `creditos.html` |
| `termos.html`, `privacidade.html`, `creditos.html` | Termos de uso, política de privacidade (LGPD) e créditos das fotos |
| `assets/js/contato.js` | WhatsApp, e-mail e responsável: o único lugar para mudar o contato do site |
| `conta.html`, `assets/js/conta.js` | Entrar, criar conta, esqueci a senha |
| `assets/js/nuvem.js`, `assets/js/nuvem-config.js` | Salvamento na nuvem (Supabase). Vazio = só navegador |
| `supabase/` | Tabela, regras de segurança e o passo a passo para ligar (`COMO-LIGAR.md`) |
| `admin.html`, `assets/js/admin.js` | Área do administrador: clientes, cobrança manual, suporte. O acesso é conferido no banco (`supabase/admin.sql`) |
| `assets/js/app-core.js`, `app-telas.js`, `app-telas2.js`, `iniciar.js` | Navegação, componentes e telas do app (`iniciar.js` liga o app) |

## Fórmulas

- Quantidade comprada = quantidade usada ÷ (1 − perda)
- Custo por porção = Σ (quantidade comprada × preço do insumo) ÷ rendimento
- CMV = custo por porção + embalagens do canal; CMV % = CMV ÷ preço
- Frete do item (delivery) = frete absorvido por pedido ÷ itens por pedido (combos levam o frete inteiro)
- Margem de contribuição = preço − CMV − frete − preço × (impostos + taxa do canal)
- Lucro = margem de contribuição − preço × despesas fixas %; Margem = lucro ÷ preço
- Preço sugerido = (CMV + frete) ÷ (1 − impostos − taxa − despesas fixas − margem desejada), arredondado para ,90
- Ponto de equilíbrio = despesas fixas ÷ margem de contribuição média (ponderada pelo mix salão/delivery)
- Lista de compras: ingrediente = porções previstas ÷ rendimento × quantidade comprada da linha; embalagem = porções × quantidade × parte das vendas no canal; comprar = necessário − estoque
- Cotação: o fornecedor sugerido é o de menor preço na última compra ou cotação de cada um. Cotação não muda o custo das fichas; só a compra registrada muda

## Limites deste protótipo

- A lista de compras e a cotação não enviam nada sozinhas: o app monta a mensagem e o usuário copia ou abre o WhatsApp para enviar. Não há controle de estoque de entrada e saída.
- Não há servidor nem contas: os dados ficam só no navegador. O botão "Criar conta" explica isso e não cria nada.
- As fotos dos pratos são ilustrativas (de bancos de imagem livres), não de um restaurante real. A foto enviada pelo usuário sempre tem prioridade. Créditos em `creditos.html`.
- Os planos aparecem como "A definir". Para publicar valores, preencha `PLANOS` em `assets/js/site.js`.
- A TACO não traz açúcares totais nem adicionados. Cada insumo pode usar os valores do rótulo da embalagem (por 100 g ou por porção), que valem no lugar da TACO; os açúcares aparecem quando todos os ingredientes usam rótulo com eles preenchidos.
- Itens sem correspondência na TACO são sinalizados e não entram na soma. Confira o rótulo final com um nutricionista.
- Todos os preços, pratos, fornecedores, compras e despesas de exemplo são fictícios.

## Atualizar a TACO

`assets/js/taco.js` é gerado por `ferramentas/gerar-taco.js` a partir dos CSV de github.com/raulfdm/taco-api (references/csv). Baixe `categories.csv`, `food.csv`, `nutrients.csv` e `fatty-acids.csv` numa pasta e rode:

    node ferramentas/gerar-taco.js PASTA_DOS_CSV assets/js/taco.js conferir   # só compara com o arquivo atual
    node ferramentas/gerar-taco.js PASTA_DOS_CSV assets/js/taco.js            # gera de novo
