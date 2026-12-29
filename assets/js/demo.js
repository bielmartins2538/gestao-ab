/* Soluções A & B · Segmentos e kits de DEMONSTRAÇÃO.
 * Todos os preços, fornecedores, compras e despesas abaixo são fictícios,
 * servem só para mostrar o sistema funcionando e aparecem marcados como "demonstração".
 */
(function () {
  window.FT = window.FT || {};

  const SEGMENTOS = [
    { id: 'sushi', nome: 'Sushi e japonês', emoji: '🍣', kit: 'sushi' },
    { id: 'pizza', nome: 'Pizzaria', emoji: '🍕', kit: 'pizza' },
    { id: 'lanches', nome: 'Lanches e hamburgueria', emoji: '🍔', kit: 'lanches' },
    { id: 'marmitas', nome: 'Marmitas', emoji: '🍱', kit: 'marmitas' },
    { id: 'restaurante', nome: 'Restaurante', emoji: '🍽️', kit: 'geral' },
    { id: 'bar', nome: 'Bar e petiscos', emoji: '🍺', kit: 'geral' },
    { id: 'dark', nome: 'Dark kitchen', emoji: '🛵', kit: 'geral' }
  ];

  // [nome, unidade, preço demo, categoria, tacoId, correspondência, gramas por unidade, tipo]
  const INS = {
    oleo: ['Óleo de soja', 'L', 8.49, 'Mercearia', 272],
    acucar: ['Açúcar refinado', 'kg', 4.79, 'Mercearia', 494],
    sal: ['Sal refinado', 'kg', 2.29, 'Mercearia', 517, 'aproximada'],
    cebola: ['Cebola', 'kg', 5.49, 'Hortifrúti', 107],
    alho: ['Alho', 'kg', 32.9, 'Hortifrúti', 82],
    tomate: ['Tomate', 'kg', 7.49, 'Hortifrúti', 157],
    refri: ['Refrigerante lata 350 ml', 'un', 3.29, 'Bebidas'],
    sacola: ['Sacola de delivery', 'un', 0.38, 'Embalagens', null, null, null, 'embalagem'],
    talher: ['Kit talher descartável', 'un', 0.4, 'Embalagens', null, null, null, 'embalagem'],
    // sushi
    arrozjp: ['Arroz japonês', 'kg', 15.9, 'Mercearia', 4, 'aproximada'],
    salmao: ['Salmão inteiro', 'kg', 72.9, 'Peixes', 316],
    cream: ['Cream cheese', 'kg', 44.9, 'Laticínios', 173418], // a TACO não tem cream cheese; o USDA tem (id 173418)
    nori: ['Alga nori (folha)', 'un', 0.95, 'Mercearia'],
    pepino: ['Pepino japonês', 'kg', 8.9, 'Hortifrúti', 142],
    gergelim: ['Gergelim', 'kg', 38.9, 'Mercearia', 593],
    vinagre: ['Vinagre de arroz', 'L', 19.9, 'Mercearia'],
    shoyu: ['Shoyu', 'L', 17.9, 'Mercearia', 518],
    cebolinha: ['Cebolinha', 'kg', 26, 'Hortifrúti', 108],
    atum: ['Atum fresco', 'kg', 84.9, 'Peixes', 278],
    embSushi: ['Embalagem para sushi', 'un', 2.3, 'Embalagens', null, null, null, 'embalagem'],
    hashi: ['Kit hashi e sachê de shoyu', 'un', 0.65, 'Embalagens', null, null, null, 'embalagem'],
    // pizza
    farinha: ['Farinha de trigo', 'kg', 4.59, 'Mercearia', 35],
    fermento: ['Fermento biológico', 'kg', 26, 'Mercearia', 514],
    mussarela: ['Muçarela', 'kg', 36.9, 'Laticínios', 463],
    extrato: ['Extrato de tomate', 'kg', 14.9, 'Mercearia', 158],
    calabresa: ['Calabresa defumada', 'kg', 27.9, 'Carnes'],
    azeite: ['Azeite extravirgem', 'L', 49.9, 'Mercearia', 260],
    manjericao: ['Manjericão', 'kg', 58, 'Hortifrúti', 133],
    oregano: ['Orégano', 'kg', 64.9, 'Mercearia'],
    frango: ['Peito de frango', 'kg', 21.9, 'Carnes', 409],
    requeijao: ['Requeijão cremoso', 'kg', 29.9, 'Laticínios', 468],
    chocolate: ['Chocolate ao leite', 'kg', 54.9, 'Mercearia', 495],
    leitecond: ['Leite condensado', 'kg', 22.9, 'Mercearia', 453],
    embPizza: ['Caixa de pizza grande', 'un', 2.9, 'Embalagens', null, null, null, 'embalagem'],
    embBroto: ['Caixa de pizza broto', 'un', 1.6, 'Embalagens', null, null, null, 'embalagem'],
    // lanches
    pao: ['Pão de hambúrguer', 'un', 1.35, 'Padaria'],
    carne: ['Carne moída (acém)', 'kg', 39.9, 'Carnes', 327],
    queijo: ['Queijo prato', 'kg', 42.9, 'Laticínios', 467],
    alface: ['Alface americana', 'kg', 11.9, 'Hortifrúti', 77],
    maionese: ['Maionese', 'kg', 19.9, 'Mercearia', 524],
    bacon: ['Bacon fatiado', 'kg', 52.9, 'Carnes'],
    batata: ['Batata inglesa', 'kg', 5.99, 'Hortifrúti', 92],
    ovo: ['Ovo', 'un', 0.78, 'Mercearia', 489, null, 50],
    embBurger: ['Caixa de hambúrguer', 'un', 1.15, 'Embalagens', null, null, null, 'embalagem'],
    embBatata: ['Embalagem de batata', 'un', 0.55, 'Embalagens', null, null, null, 'embalagem'],
    // marmitas e geral
    arroz: ['Arroz tipo 1', 'kg', 6.49, 'Mercearia', 4],
    feijao: ['Feijão carioca', 'kg', 8.99, 'Mercearia', 562],
    patinho: ['Patinho', 'kg', 46.9, 'Carnes', 376],
    cenoura: ['Cenoura', 'kg', 5.49, 'Hortifrúti', 110],
    brocolis: ['Brócolis', 'kg', 15.9, 'Hortifrúti', 101],
    mandioca: ['Mandioca', 'kg', 5.99, 'Hortifrúti', 130],
    limao: ['Limão tahiti', 'kg', 6.9, 'Hortifrúti', 220],
    embMarmita: ['Marmita de alumínio com tampa', 'un', 1.35, 'Embalagens', null, null, null, 'embalagem']
  };

  // atalhos para linhas de ficha: i(chave, qtd, unidade, perda%)
  const i = (k, qtd, unidade, perda) => ({ k, qtd, unidade, perda: (perda || 0) / 100 });
  /* sacola, kit de hashi e talher vão uma vez no pedido inteiro, não em cada prato */
  const POR_PEDIDO = ['sacola', 'hashi', 'talher'];
  const e = (k, qtd, canal) => ({ k, qtd, canal, porPedido: POR_PEDIDO.includes(k) });
  const massa = [i('farinha', 300, 'g'), i('fermento', 6, 'g'), i('acucar', 5, 'g'), i('sal', 6, 'g'), i('oleo', 20, 'ml')];
  const arrozSushi = g => [i('arrozjp', g, 'g'), i('vinagre', Math.round(g * 0.15), 'ml'), i('acucar', Math.round(g * 0.07), 'g'), i('sal', 1, 'g')];
  const refriFicha = { nome: 'Refrigerante lata', categoria: 'Bebidas', emoji: '🥤', rendimento: 1, porcaoDesc: '1 lata (350 ml)', precoSalao: 7, precoDelivery: 8, vendasMes: 220, ing: [i('refri', 1, 'un')], emb: [], preparo: 'Item de revenda: servir gelado.' };
  const deliverySushi = [e('embSushi', 1, 'delivery'), e('hashi', 1, 'delivery'), e('sacola', 1, 'delivery')];

  const KITS = {
    sushi: {
      fichas: [
        { nome: 'Uramaki de salmão (8 un)', categoria: 'Uramaki', emoji: '🍣', rendimento: 1, porcaoDesc: '8 peças', pesoFinal: 240, precoSalao: 39.9, precoDelivery: 44.9, vendasMes: 180,
          ing: [...arrozSushi(55), i('nori', 0.5, 'un'), i('salmao', 60, 'g', 50), i('cream', 25, 'g'), i('gergelim', 3, 'g')], emb: deliverySushi,
          preparo: 'Espalhar o arroz temperado sobre a alga, virar, rechear com salmão e cream cheese, enrolar e finalizar com gergelim. Cortar em 8.' },
        { nome: 'Temaki de salmão', categoria: 'Temaki', emoji: '🍣', rendimento: 1, porcaoDesc: '1 cone', pesoFinal: 210, precoSalao: 32.9, precoDelivery: 36.9, vendasMes: 210,
          ing: [...arrozSushi(40), i('nori', 1, 'un'), i('salmao', 70, 'g', 50), i('cream', 20, 'g'), i('cebolinha', 3, 'g', 10)], emb: deliverySushi,
          preparo: 'Montar o cone com a alga inteira, arroz, salmão em cubos, cream cheese e cebolinha.' },
        { nome: 'Hossomaki de pepino (8 un)', categoria: 'Hossomaki', emoji: '🍣', rendimento: 1, porcaoDesc: '8 peças', pesoFinal: 170, precoSalao: 18.9, precoDelivery: 22.9, vendasMes: 90,
          ing: [...arrozSushi(45), i('nori', 0.5, 'un'), i('pepino', 40, 'g', 10), i('gergelim', 2, 'g')], emb: deliverySushi,
          preparo: 'Enrolar o arroz com pepino em tiras na meia folha de alga e cortar em 8.' },
        { nome: 'Sashimi de salmão (10 fatias)', categoria: 'Sashimi', emoji: '🐟', rendimento: 1, porcaoDesc: '10 fatias', pesoFinal: 135, precoSalao: 49.9, precoDelivery: 54.9, vendasMes: 70,
          ing: [i('salmao', 120, 'g', 50), i('shoyu', 15, 'ml')], emb: deliverySushi,
          preparo: 'Fatiar o lombo limpo em 10 fatias uniformes. Servir com shoyu.' },
        { nome: 'Niguiri de atum (2 un)', categoria: 'Niguiri', emoji: '🍣', rendimento: 1, porcaoDesc: '2 unidades', pesoFinal: 85, precoSalao: 16.9, precoDelivery: 19.9, vendasMes: 60,
          ing: [i('arrozjp', 25, 'g'), i('vinagre', 4, 'ml'), i('acucar', 2, 'g'), i('atum', 40, 'g', 35)], emb: deliverySushi,
          preparo: 'Modelar dois bolinhos de arroz e cobrir com lâminas de atum.' },
        refriFicha
      ],
      combos: [{ nome: 'Combinado para dois', itens: [[0, 1], [2, 1], [3, 1], [5, 2]], precoSalao: 109.9, precoDelivery: 124.9 }],
      fornecedores: [['Peixaria Maré Alta', 'Peixes'], ['Atacado Central', 'Mercearia'], ['Hortifrúti da Praça', 'Hortifrúti']],
      compras: { salmao: [[45, 64.9, 0], [20, 66.5, 0], [3, 72.9, 0]], nori: [[25, 0.89, 1], [4, 0.95, 1]], cream: [[40, 42.9, 1], [5, 44.9, 1]], arrozjp: [[30, 16.5, 1], [6, 15.9, 1]], pepino: [[12, 8.9, 2]] }
    },
    pizza: {
      fichas: [
        { nome: 'Pizza de muçarela (grande)', categoria: 'Pizzas salgadas', emoji: '🍕', rendimento: 1, porcaoDesc: '8 fatias', pesoFinal: 900, precoSalao: 59.9, precoDelivery: 66.9, vendasMes: 160,
          ing: [...massa, i('extrato', 80, 'g'), i('mussarela', 350, 'g'), i('tomate', 60, 'g', 10), i('oregano', 2, 'g'), i('azeite', 10, 'ml')], emb: [e('embPizza', 1, 'delivery'), e('sacola', 1, 'delivery')],
          preparo: 'Abrir a massa, espalhar o molho, cobrir com muçarela e rodelas de tomate. Assar e finalizar com orégano e azeite.' },
        { nome: 'Pizza de calabresa (grande)', categoria: 'Pizzas salgadas', emoji: '🍕', rendimento: 1, porcaoDesc: '8 fatias', pesoFinal: 880, precoSalao: 62.9, precoDelivery: 69.9, vendasMes: 190,
          ing: [...massa, i('extrato', 80, 'g'), i('mussarela', 250, 'g'), i('calabresa', 200, 'g', 5), i('cebola', 60, 'g', 10), i('oregano', 2, 'g')], emb: [e('embPizza', 1, 'delivery'), e('sacola', 1, 'delivery')],
          preparo: 'Molho, muçarela, calabresa fatiada e cebola em rodelas. Assar e finalizar com orégano.' },
        { nome: 'Pizza de frango com requeijão', categoria: 'Pizzas salgadas', emoji: '🍕', rendimento: 1, porcaoDesc: '8 fatias', pesoFinal: 950, precoSalao: 64.9, precoDelivery: 69.9, vendasMes: 140,
          ing: [...massa, i('extrato', 80, 'g'), i('mussarela', 250, 'g'), i('frango', 200, 'g', 25), i('requeijao', 100, 'g'), i('alho', 5, 'g', 15)], emb: [e('embPizza', 1, 'delivery'), e('sacola', 1, 'delivery')],
          preparo: 'Cozinhar e desfiar o frango com alho. Montar sobre molho e muçarela e finalizar com requeijão.' },
        { nome: 'Pizza margherita (grande)', categoria: 'Pizzas salgadas', emoji: '🍕', rendimento: 1, porcaoDesc: '8 fatias', pesoFinal: 870, precoSalao: 54.9, precoDelivery: 64.9, vendasMes: 80,
          ing: [...massa, i('extrato', 80, 'g'), i('mussarela', 300, 'g'), i('tomate', 120, 'g', 10), i('manjericao', 10, 'g', 20), i('azeite', 15, 'ml')], emb: [e('embPizza', 1, 'delivery'), e('sacola', 1, 'delivery')],
          preparo: 'Molho, muçarela e tomate. Assar e finalizar com folhas de manjericão e azeite.' },
        { nome: 'Pizza broto de chocolate', categoria: 'Pizzas doces', emoji: '🍕', rendimento: 1, porcaoDesc: '4 fatias', pesoFinal: 360, precoSalao: 34.9, precoDelivery: 39.9, vendasMes: 60,
          ing: [i('farinha', 150, 'g'), i('fermento', 3, 'g'), i('acucar', 3, 'g'), i('sal', 2, 'g'), i('oleo', 10, 'ml'), i('chocolate', 120, 'g'), i('leitecond', 60, 'g')], emb: [e('embBroto', 1, 'delivery'), e('sacola', 1, 'delivery')],
          preparo: 'Pré-assar o disco, cobrir com chocolate derretido e fios de leite condensado.' },
        refriFicha
      ],
      combos: [{ nome: 'Pizza grande e 2 refrigerantes', itens: [[0, 1], [5, 2]], precoSalao: 64.9, precoDelivery: 74.9 }],
      fornecedores: [['Laticínios Serra Azul', 'Laticínios'], ['Atacado Central', 'Mercearia'], ['Hortifrúti da Praça', 'Hortifrúti']],
      compras: { mussarela: [[40, 31.9, 0], [18, 33.9, 0], [2, 36.9, 0]], farinha: [[20, 4.39, 1], [3, 4.59, 1]], extrato: [[35, 15.5, 1], [7, 14.9, 1]], calabresa: [[30, 27.9, 1], [4, 27.9, 1]], tomate: [[10, 7.49, 2]] }
    },
    lanches: {
      fichas: [
        { nome: 'X-Burger', categoria: 'Hambúrgueres', emoji: '🍔', rendimento: 1, porcaoDesc: '1 lanche', pesoFinal: 250, precoSalao: 27.9, precoDelivery: 32.9, vendasMes: 150,
          ing: [i('pao', 1, 'un'), i('carne', 150, 'g', 20), i('queijo', 40, 'g'), i('maionese', 20, 'g'), i('sal', 1, 'g')], emb: [e('embBurger', 1, 'delivery'), e('sacola', 1, 'delivery')],
          preparo: 'Moldar o blend de 150 g, grelhar, derreter o queijo e montar no pão selado com maionese.' },
        { nome: 'X-Salada', categoria: 'Hambúrgueres', emoji: '🍔', rendimento: 1, porcaoDesc: '1 lanche', pesoFinal: 295, precoSalao: 29.9, precoDelivery: 34.9, vendasMes: 170,
          ing: [i('pao', 1, 'un'), i('carne', 150, 'g', 20), i('queijo', 40, 'g'), i('maionese', 20, 'g'), i('alface', 20, 'g', 15), i('tomate', 30, 'g', 10), i('sal', 1, 'g')], emb: [e('embBurger', 1, 'delivery'), e('sacola', 1, 'delivery')],
          preparo: 'Como o X-Burger, acrescentando alface e tomate fatiado.' },
        { nome: 'X-Bacon', categoria: 'Hambúrgueres', emoji: '🍔', rendimento: 1, porcaoDesc: '1 lanche', pesoFinal: 280, precoSalao: 34.9, precoDelivery: 39.9, vendasMes: 130,
          ing: [i('pao', 1, 'un'), i('carne', 150, 'g', 20), i('queijo', 40, 'g'), i('maionese', 20, 'g'), i('bacon', 40, 'g', 40), i('sal', 1, 'g')], emb: [e('embBurger', 1, 'delivery'), e('sacola', 1, 'delivery')],
          preparo: 'Como o X-Burger, com bacon fatiado e crocante.' },
        { nome: 'Batata frita (porção 300 g)', categoria: 'Porções', emoji: '🍟', rendimento: 1, porcaoDesc: '300 g', pesoFinal: 300, precoSalao: 22.9, precoDelivery: 26.9, vendasMes: 160,
          ing: [i('batata', 300, 'g', 25), i('oleo', 40, 'ml'), i('sal', 3, 'g')], emb: [e('embBatata', 1, 'delivery'), e('sacola', 1, 'delivery')],
          preparo: 'Descascar, cortar em palito, pré-fritar e fritar na hora. Óleo: considerada só a absorção.' },
        refriFicha
      ],
      combos: [{ nome: 'Combo X-Salada com batata e refri', itens: [[1, 1], [3, 1], [4, 1]], precoSalao: 49.9, precoDelivery: 59.9 }],
      fornecedores: [['Frigorífico Boi Bom', 'Carnes'], ['Atacado Central', 'Mercearia'], ['Hortifrúti da Praça', 'Hortifrúti']],
      compras: { carne: [[40, 36.9, 0], [15, 37.9, 0], [2, 39.9, 0]], bacon: [[30, 47.9, 0], [4, 52.9, 0]], queijo: [[25, 42.9, 1], [6, 42.9, 1]], batata: [[20, 6.49, 2], [5, 5.99, 2]] }
    },
    marmitas: {
      fichas: [
        { nome: 'Marmita de frango grelhado', categoria: 'Marmitas', emoji: '🍱', rendimento: 1, porcaoDesc: '1 marmita', pesoFinal: 520, precoSalao: 23.9, precoDelivery: 27.9, vendasMes: 260,
          ing: [i('arroz', 90, 'g'), i('feijao', 50, 'g'), i('frango', 150, 'g', 25), i('batata', 100, 'g', 20), i('oleo', 10, 'ml'), i('alho', 3, 'g', 15), i('cebola', 20, 'g', 10), i('sal', 3, 'g')], emb: [e('embMarmita', 1, 'ambos'), e('talher', 1, 'delivery'), e('sacola', 1, 'delivery')],
          preparo: 'Arroz e feijão do dia, filé de frango grelhado e batata cozida. Pesar cada componente na montagem.' },
        { nome: 'Marmita de bife acebolado', categoria: 'Marmitas', emoji: '🍱', rendimento: 1, porcaoDesc: '1 marmita', pesoFinal: 540, precoSalao: 27.9, precoDelivery: 32.9, vendasMes: 190,
          ing: [i('arroz', 90, 'g'), i('feijao', 50, 'g'), i('patinho', 150, 'g', 20), i('cebola', 60, 'g', 10), i('batata', 100, 'g', 20), i('oleo', 15, 'ml'), i('alho', 3, 'g', 15), i('sal', 3, 'g')], emb: [e('embMarmita', 1, 'ambos'), e('talher', 1, 'delivery'), e('sacola', 1, 'delivery')],
          preparo: 'Bife de patinho grelhado com cebola na chapa, arroz, feijão e batata.' },
        { nome: 'Marmita fit de frango e legumes', categoria: 'Marmitas fit', emoji: '🍱', rendimento: 1, porcaoDesc: '1 marmita', pesoFinal: 420, precoSalao: 26.9, precoDelivery: 31.9, vendasMes: 120,
          ing: [i('arroz', 70, 'g'), i('frango', 150, 'g', 25), i('brocolis', 100, 'g', 30), i('cenoura', 80, 'g', 15), i('oleo', 5, 'ml'), i('sal', 2, 'g')], emb: [e('embMarmita', 1, 'ambos'), e('talher', 1, 'delivery'), e('sacola', 1, 'delivery')],
          preparo: 'Frango grelhado, brócolis e cenoura no vapor e arroz.' },
        { nome: 'Ovo frito (adicional)', categoria: 'Adicionais', emoji: '🍳', rendimento: 1, porcaoDesc: '1 ovo', pesoFinal: 50, precoSalao: 3, precoDelivery: 4, vendasMes: 140,
          ing: [i('ovo', 1, 'un'), i('oleo', 5, 'ml')], emb: [], preparo: 'Fritar na hora da montagem.' },
        refriFicha
      ],
      combos: [{ nome: 'Almoço para dois', itens: [[0, 2], [4, 1]], precoSalao: 49.9, precoDelivery: 56.9 }],
      fornecedores: [['Frigorífico Boi Bom', 'Carnes'], ['Atacado Central', 'Mercearia'], ['Hortifrúti da Praça', 'Hortifrúti']],
      compras: { patinho: [[40, 42.9, 0], [3, 46.9, 0]], feijao: [[30, 8.49, 1], [5, 8.99, 1]], arroz: [[25, 6.79, 1], [4, 6.49, 1]], frango: [[20, 21.9, 0], [2, 21.9, 0]] }
    },
    geral: {
      fichas: [
        { nome: 'Prato executivo de frango', categoria: 'Pratos', emoji: '🍽️', rendimento: 1, porcaoDesc: '1 prato', pesoFinal: 500, precoSalao: 29.9, precoDelivery: 34.9, vendasMes: 220,
          ing: [i('arroz', 90, 'g'), i('feijao', 50, 'g'), i('frango', 160, 'g', 25), i('alface', 30, 'g', 15), i('tomate', 40, 'g', 10), i('oleo', 10, 'ml'), i('sal', 3, 'g')], emb: [e('embMarmita', 1, 'delivery'), e('talher', 1, 'delivery'), e('sacola', 1, 'delivery')],
          preparo: 'Arroz, feijão, filé de frango grelhado e salada de alface e tomate.' },
        { nome: 'Bife acebolado com fritas', categoria: 'Pratos', emoji: '🥩', rendimento: 1, porcaoDesc: '1 prato', pesoFinal: 480, precoSalao: 36.9, precoDelivery: 41.9, vendasMes: 150,
          ing: [i('patinho', 180, 'g', 20), i('cebola', 80, 'g', 10), i('batata', 200, 'g', 25), i('oleo', 30, 'ml'), i('sal', 3, 'g')], emb: [e('embMarmita', 1, 'delivery'), e('talher', 1, 'delivery'), e('sacola', 1, 'delivery')],
          preparo: 'Bife de patinho na chapa com cebola, acompanhado de batata frita.' },
        { nome: 'Mandioca frita (porção)', categoria: 'Porções', emoji: '🍟', rendimento: 1, porcaoDesc: '400 g', pesoFinal: 400, precoSalao: 24.9, precoDelivery: 28.9, vendasMes: 110,
          ing: [i('mandioca', 400, 'g', 30), i('oleo', 40, 'ml'), i('sal', 3, 'g')], emb: [e('embMarmita', 1, 'delivery'), e('sacola', 1, 'delivery')],
          preparo: 'Cozinhar a mandioca, cortar em palitos e fritar. Óleo: considerada só a absorção.' },
        { nome: 'Limonada (500 ml)', categoria: 'Bebidas', emoji: '🍋', rendimento: 1, porcaoDesc: '500 ml', pesoFinal: 520, precoSalao: 12.9, precoDelivery: 14.9, vendasMes: 130,
          ing: [i('limao', 80, 'g', 50), i('acucar', 40, 'g')], emb: [], preparo: 'Bater limão, açúcar, água e gelo. Coar.' },
        refriFicha
      ],
      combos: [{ nome: 'Executivo com limonada', itens: [[0, 1], [3, 1]], precoSalao: 38.9, precoDelivery: 44.9 }],
      fornecedores: [['Frigorífico Boi Bom', 'Carnes'], ['Atacado Central', 'Mercearia'], ['Hortifrúti da Praça', 'Hortifrúti']],
      compras: { patinho: [[40, 42.9, 0], [3, 46.9, 0]], limao: [[20, 5.9, 2], [3, 6.9, 2]], frango: [[20, 21.9, 0], [2, 21.9, 0]] }
    }
  };

  const DESPESAS = [
    ['Aluguel', 'Ocupação', 3200], ['Folha de pagamento com encargos', 'Pessoas', 5800], ['Energia elétrica', 'Contas', 980],
    ['Água', 'Contas', 260], ['Gás', 'Contas', 540], ['Internet e telefone', 'Contas', 150],
    ['Contabilidade', 'Serviços', 450], ['Sistemas e assinaturas', 'Serviços', 120], ['Marketing', 'Vendas', 400]
  ];

  const CFG_PADRAO = {
    negocio: 'Restaurante Exemplo', segmento: 'sushi', metaMargem: 15, metaCMV: 35,
    impostoPct: 6, taxaCartaoPct: 3, taxaAppPct: 27, freteAbsorvido: 4, itensPorPedido: 2, custoOperacionalPct: 15,
    alertaAumentoPct: 5, mixDeliveryPct: 40, diasMes: 26, ticketMedio: 55, faturamentoMedio: 92000
  };

  const diasAtras = d => { const t = new Date(); t.setDate(t.getDate() - d); return t.toISOString().slice(0, 10); };

  /* Monta o estado completo de demonstração para um segmento */
  function montar(segId) {
    const seg = SEGMENTOS.find(s => s.id === segId) || { kit: 'geral' };
    const kit = KITS[seg.kit] || KITS.geral;
    let n = 0; const uid = p => p + '-' + (++n).toString(36) + Math.random().toString(36).slice(2, 6);
    const insumos = {}; const lista = [];
    const usar = k => {
      if (insumos[k]) return insumos[k].id;
      const d = INS[k];
      const o = { id: uid('ins'), nome: d[0], unidade: d[1], preco: d[2], categoria: d[3], tacoId: d[4] || null,
        tacoMatch: d[4] ? (d[5] || 'exata') : 'nenhuma', gUn: d[6] || null, tipo: d[7] || 'ingrediente', demo: true };
      insumos[k] = o; lista.push(o); return o.id;
    };
    const fichas = kit.fichas.map(f => ({
      id: uid('fic'), nome: f.nome, categoria: f.categoria, emoji: f.emoji, foto: null, rendimento: f.rendimento,
      porcaoDesc: f.porcaoDesc, pesoFinal: f.pesoFinal || null, precoSalao: f.precoSalao, precoDelivery: f.precoDelivery,
      vendasMes: f.vendasMes, modoPreparo: f.preparo || '', demo: true,
      ingredientes: f.ing.map(l => ({ insumoId: usar(l.k), qtd: l.qtd, unidade: l.unidade, perda: l.perda })),
      embalagens: f.emb.map(x => ({ insumoId: usar(x.k), qtd: x.qtd, canal: x.canal, porPedido: x.porPedido }))
    }));
    const fornecedores = kit.fornecedores.map(([nome, cat]) => ({ id: uid('for'), nome, categoria: cat, contato: '', telefone: '', demo: true }));
    const compras = [];
    Object.entries(kit.compras).forEach(([k, hist]) => {
      const insId = usar(k); const ins = insumos[k];
      hist.forEach(([dias, preco, fi]) => {
        const qtd = ins.unidade === 'un' ? 100 : 10;
        compras.push({ id: uid('cmp'), data: diasAtras(dias), insumoId: insId, fornecedorId: fornecedores[fi].id, qtd, valorTotal: +(qtd * preco).toFixed(2), precoUnit: preco, demo: true });
      });
      ins.preco = hist[hist.length - 1][1];
    });
    compras.sort((a, b) => a.data.localeCompare(b.data));
    // cotações de exemplo: o atacado (ou, para itens do atacado, uma distribuidora) ofereceu o mesmo insumo por outro preço
    const distribuidora = { id: uid('for'), nome: 'Distribuidora Bom Preço', categoria: 'Mercearia', contato: '', telefone: '', demo: true };
    fornecedores.push(distribuidora);
    const cotacoes = Object.entries(kit.compras).map(([k, hist], n) => {
      const [dias, preco, fi] = hist[hist.length - 1];
      return { id: uid('cot'), data: diasAtras(Math.max(dias - 1, 1)), insumoId: usar(k), fornecedorId: (fi === 1 ? distribuidora : fornecedores[1]).id, precoUnit: +(preco * [0.93, 1.06, 0.96, 1.04, 0.91][n % 5]).toFixed(2), demo: true };
    });
    const combos = kit.combos.map(c => ({ id: uid('cmb'), nome: c.nome, emoji: '🎁', precoSalao: c.precoSalao, precoDelivery: c.precoDelivery, demo: true,
      itens: c.itens.map(([idx, qtd]) => ({ fichaId: fichas[idx].id, qtd })) }));
    const despesas = DESPESAS.map(([nome, categoria, valor]) => ({ id: uid('dsp'), nome, categoria, valor, demo: true }));
    // extras de fim de semana: 2 por dia × 8 dias × (R$ 110 de diária + R$ 15 de transporte e refeição) = R$ 2.000
    despesas.push({ id: uid('dsp'), tipo: 'extra', nome: 'Garçom extra (sábado e domingo)', categoria: 'Pessoas (extras)', qtd: 2, dias: 8, diaria: 110, adicional: 15, valor: 2000, demo: true });
    return { insumos: lista, fichas, combos, fornecedores, compras, cotacoes, despesas };
  }

  FT.demo = { SEGMENTOS, KITS, CFG_PADRAO, montar, INS };
})();
