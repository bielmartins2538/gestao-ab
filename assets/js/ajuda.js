/* Soluções A & B · textos dos botões "?" (cartõezinhos de ajuda)
 * Cada item: t = título; h(S, c) = texto em HTML, montado na hora com os números atuais do restaurante.
 * Os textos seguem as fórmulas de calc.js e store.js. Ao mudar uma fórmula, atualize o texto aqui.
 */
(function () {
  window.FT = window.FT || {};
  const pc = v => (v == null || !isFinite(v)) ? '—' : FT.fmt.num(v, Math.abs(v % 1) < 1e-9 ? 0 : 1) + '%';
  const brl = v => FT.fmt.brl(v);
  const un = v => FT.fmt.num(v || 0, Math.abs((v || 0) % 1) < 1e-9 ? 0 : 1);
  const cfg = (secao) => `<p class="aj-onde">Onde mudar: <a href="#/config">Configurações › ${secao}</a></p>`;
  const ONDE_TAXAS = cfg('Taxas e custos sobre a venda');
  const ONDE_METAS = cfg('Metas');

  FT.ajuda = {
    /* ---------- conceitos ---------- */
    cmv: { t: 'O que é CMV', h: (S, c) => `<p><b>CMV</b> é o custo da mercadoria vendida: quanto do preço vai para <b>ingredientes e embalagens</b>. No app ele aparece sempre em porcentagem.</p>
      <p><b>CMV</b> = custo de ingredientes e embalagens ÷ preço de venda. Mostra quanto do preço vai para ingredientes e embalagens.</p>
      <p>Exemplo: prato que custa R$ 6,00 e é vendido por R$ 20,00 tem CMV de 30%. O seu máximo desejado é <b>${pc(c.metaCMV)}</b>.</p>${ONDE_METAS}` },
    margem: { t: 'O que é margem', h: (S, c) => `<p><b>Margem</b> = lucro por venda ÷ preço de venda. Ela fala do <b>lucro</b>, não do custo.</p>
      <p>É quanto do preço fica com você depois de pagar ingredientes, embalagens, impostos, taxa do cartão ou do aplicativo, frete e a parte das despesas fixas.</p>
      <p>Sua meta é <b>${pc(c.metaMargem)}</b>.</p>${ONDE_METAS}` },
    cmvMedio: { t: 'CMV médio', h: (S, c) => `<p>A média do CMV das suas fichas neste canal, <b>ponderada pelo faturamento</b>.</p>
      <p><b>Por que ponderada:</b> um prato que vende muito pesa mais no seu caixa do que um que quase não sai. Por isso cada ficha pesa preço × vendas por mês, e a média pode ser diferente da conta simples (somar tudo e dividir pelo número de fichas).</p>
      <p>Fichas sem vendas cadastradas contam como 1 venda. Fichas sem preço no canal ficam de fora. <b>Combos</b> entram quando têm vendas por mês cadastradas.</p>
      <p>O seu máximo desejado é <b>${pc(c.metaCMV)}</b>.</p>${ONDE_METAS}` },
    margemMedia: { t: 'Margem média', h: (S, c) => `<p>A média da margem (lucro ÷ preço) das suas fichas neste canal, <b>ponderada pelo faturamento</b>. É o que sobra depois de pagar tudo, inclusive as despesas fixas.</p>
      <p><b>Conta:</b> cada ficha pesa na média pelo faturamento estimado dela (preço × vendas por mês). Assim, um prato que vende muito pesa mais do que um que quase não sai.</p>
      <p>Combos com vendas por mês cadastradas também entram, com o mesmo peso (preço do combo × vendas).</p>
      <p>Fica em laranja quando está abaixo da meta de <b>${pc(c.metaMargem)}</b>.</p>${ONDE_METAS}` },
    fichasAbaixo: { t: 'Fichas em alerta', h: (S, c) => `<p>São dois avisos diferentes, contados separados:</p>
      <ul><li><b>Margem abaixo da meta</b>: sobra menos de ${pc(c.metaMargem)} em pelo menos um canal (salão ou delivery). Prejuízo também entra aqui.</li><li><b>CMV acima do teto</b>: ingredientes e embalagens passam de ${pc(c.metaCMV)} do preço em pelo menos um canal.</li></ul>
      <p>A mesma ficha pode estar nos dois. Por isso não some os números.</p>` },
    alertaMargem: { t: 'Margem abaixo da meta', h: (S, c) => `<p>Cada linha é uma ficha, com o canal (ou os dois) em que a margem está abaixo de <b>${pc(c.metaMargem)}</b>. A pior vem primeiro, e aparecem até 8.</p>
      <p>O preço do botão é o <b>Ideal</b>: o menor preço que dá a margem de ${pc(c.metaMargem)} e mantém o CMV em até ${pc(c.metaCMV)}, arredondado para terminar em ,90.</p>
      <p><b>Aplicar</b> troca o preço daquele canal. Você pode mudar de novo quando quiser na ficha.</p>${ONDE_METAS}` },
    composicao: { t: 'Para onde vai cada R$ 100', h: (S, c) => `<p>Divide o preço médio em partes. Exemplo: CMV de 33% quer dizer que R$ 33 de cada R$ 100 vendidos pagam ingredientes e embalagens.</p>
      <p>As partes somam sempre <b>100%</b>, porque todas usam a mesma média: cada ficha pesa preço × vendas por mês.</p>
      <p>Impostos (${pc(c.impostoPct)}), cartão (${pc(c.taxaCartaoPct)}), aplicativo (${pc(c.taxaAppPct)}) e despesas fixas (${pc(c.custoOperacionalPct)}) são as suas premissas.</p>${ONDE_TAXAS}` },
    alertaCMV: { t: 'CMV acima do teto', h: (S, c) => `<p>Cada linha é uma ficha, com o canal (ou os dois) em que o CMV passa do seu máximo de <b>${pc(c.metaCMV)}</b>. O maior vem primeiro, e aparecem até 8.</p>
      <p>CMV alto não é prejuízo: a margem pode estar boa. É um aviso de que o prato gasta muito em ingredientes e embalagens para o preço que tem.</p>
      <p>O preço do botão cumpre as duas metas: margem de ${pc(c.metaMargem)} e CMV de até ${pc(c.metaCMV)}. <b>Aplicar</b> troca o preço daquele canal pelo sugerido. Você pode mudar de novo quando quiser na ficha.</p>` },
    equilibrio: { t: 'Ponto de equilíbrio', h: (S, c) => `<p>Quanto você precisa faturar por mês para pagar as <b>despesas fixas</b> (aluguel, salários, contas), sem lucro e sem prejuízo.</p>
      <p><b>Conta:</b> despesas fixas do mês ÷ margem de contribuição média.</p>
      <p><b>Por dia</b> = ponto de equilíbrio ÷ ${un(c.diasMes)} dias de funcionamento.</p>
      <p class="aj-onde">Onde mudar: <a href="#/despesas">Despesas</a></p>` },
    aumentos: { t: 'Aumentos de insumos', h: (S, c) => `<p>Dois avisos, com o mesmo limite de <b>${pc(c.alertaAumentoPct)}</b>:</p>
      <ul><li><b>De uma compra para a outra</b>: última compra ÷ compra anterior − 1.</li><li><b>Somado em cerca de 30 dias</b>: última compra ÷ preço da compra feita uns 30 dias antes − 1. Pega o preço que sobe aos poucos, com vários aumentos pequenos que, um por um, ficam abaixo do limite.</li></ul>
      <p>Aparece quando um dos dois passa do limite. Preço digitado à mão não gera aviso, porque não é uma compra. As fichas que usam o insumo já foram recalculadas com o preço novo.</p>
      <p><b>Visto</b> só esconde o aviso; não muda nenhum número.</p>${ONDE_METAS}` },
    graficoMargem: { t: 'Margem por ficha', h: (S, c) => `<p>Cada prato tem duas barras: <b>salão</b> e <b>delivery</b>. O tamanho da barra é a margem (lucro ÷ preço).</p>
      <p>A linha tracejada é a sua meta de <b>${pc(c.metaMargem)}</b>. Barra que não aparece = prato sem preço naquele canal.</p>
      <p>Passe o dedo ou o mouse numa barra para ver o valor.</p>` },
    situacao: { t: 'Situação da ficha', h: (S, c) => `<ul>
      <li><b>✓ Na meta</b>: margem de pelo menos ${pc(c.metaMargem)} e CMV de até ${pc(c.metaCMV)}.</li>
      <li><b>! Abaixo da meta</b>: dá lucro, mas a margem está abaixo de ${pc(c.metaMargem)}.</li>
      <li><b>! CMV alto</b>: a margem está boa, mas ingredientes e embalagens passam de ${pc(c.metaCMV)} do preço.</li>
      <li><b>✕ Prejuízo</b>: o preço não paga todos os custos. Cada venda tira dinheiro do caixa.</li>
      <li><b>– Não vendido</b>: o prato não tem preço neste canal.</li></ul>
      <p>Na lista de fichas aparece a pior situação entre salão e delivery.</p>` },
    custoLista: { t: 'Custo', h: () => `<p>O custo da ficha no <b>salão</b>: ingredientes de uma porção + embalagens marcadas para o salão.</p>
      <p>No delivery o custo pode ser maior, porque entram as embalagens de entrega. Abra a ficha para ver os dois.</p>` },

    /* ---------- editor da ficha ---------- */
    rendimento: { t: 'Rendimento', h: () => `<p>Quantas porções a receita inteira rende.</p>
      <p><b>Custo por porção</b> = soma dos ingredientes da receita ÷ rendimento.</p>
      <p>Exemplo: uma receita de molho que custa R$ 30,00 e rende 10 porções custa R$ 3,00 por porção.</p>` },
    porcao: { t: 'Porção', h: () => `<p>Como você descreve uma porção, por exemplo "8 peças" ou "300 g".</p>
      <p>Serve só para leitura: aparece na ficha impressa e como medida caseira na tabela nutricional. Não muda nenhum cálculo.</p>` },
    pesoFinal: { t: 'Peso final da receita', h: () => `<p>Quanto a receita inteira pesa <b>depois de pronta</b> (depois de cozinhar, assar ou fritar).</p>
      <p>É usado só na <b>tabela nutricional</b>: os nutrientes são divididos por esse peso para calcular os valores por 100 g. Se ficar em branco, o app usa a soma dos ingredientes crus.</p>
      <p>Não muda custo, preço nem margem.</p>` },
    vendasMes: { t: 'Vendas estimadas por mês', h: () => `<p>Quantas unidades deste prato você vende por mês, mais ou menos.</p>
      <p>Serve para dar peso ao prato nas <b>médias do painel</b> e no <b>ponto de equilíbrio</b>, e para montar a <b>lista de compras</b>.</p>
      <p>Não muda o custo, o preço nem a margem do prato.</p>` },
    ingredientes: { t: 'Ingredientes', h: () => `<ul>
      <li><b>Qtd. usada</b>: o que vai no prato, já limpo.</li>
      <li><b>Perda</b>: o que se perde ao limpar (casca, espinha, aparas).</li>
      <li><b>Qtd. comprada</b> = qtd. usada ÷ (1 − perda).</li>
      <li><b>Custo da linha</b> = qtd. comprada × preço do insumo.</li></ul>
      <p>O preço do insumo é o da compra mais recente registrada em <a href="#/compras/insumos">Compras › Insumos</a>.</p>` },
    perda: { t: 'Perda', h: () => `<p>A parte do ingrediente que vai para o lixo ao limpar ou preparar: casca, espinha, pele, aparas.</p>
      <p>Exemplo: de 1 kg de salmão inteiro saem 600 g de filé. A perda é 40%. Para usar 100 g no prato, você compra 100 ÷ (1 − 0,40) = 167 g.</p>
      <p>Sem perda, deixe 0%. O máximo aceito é 95%.</p>` },
    embalagens: { t: 'Embalagens', h: (S) => `<p>Potes, caixas, sacolas, hashi e sachês que acompanham o prato.</p>
      <p>Cada embalagem tem um canal: <b>salão</b>, <b>delivery</b> ou <b>ambos</b>. Ela entra no custo só no canal marcado. Por isso o custo no delivery costuma ser maior.</p>
      <p><b>1 por prato</b>: custo = quantidade × preço da embalagem. É o caso da caixa ou do pote de cada prato.</p>
      <p><b>1 por pedido</b>: sacola, kit de hashi e guardanapo vão uma vez no pedido inteiro, não em cada prato. Custo = quantidade × preço ÷ itens por pedido (${un(S.cfg.itensPorPedido)}, em Configurações). Na lista de compras, a quantidade também é dividida assim.</p>
      <p>O preço da embalagem fica em <a href="#/compras/insumos">Compras › Insumos</a>.</p>` },
    precoVenda: { t: 'Preço de venda', h: () => `<p>O preço que o cliente paga. Você digita o valor que quiser, e cada canal tem o seu.</p>
      <p>Todos os números abaixo (impostos, taxa, lucro e margem) são calculados a partir dele.</p>
      <p>Os <b>preços sugeridos</b> são só atalhos: toque num deles para usar.</p>` },
    canalSalao: { t: 'Salão', h: (S, c) => `<p>Venda feita no seu restaurante (mesa ou balcão).</p>
      <ul><li>Taxa de cartão: <b>${pc(c.taxaCartaoPct)}</b></li><li>Entram só as embalagens marcadas para o salão.</li><li>Não tem frete.</li></ul>${ONDE_TAXAS}` },
    canalDelivery: { t: 'Delivery', h: (S, c) => `<p>Venda para entrega, pelo aplicativo ou pelo seu próprio canal.</p>
      <ul><li>Taxa do aplicativo: <b>${pc(c.taxaAppPct)}</b></li><li>Entram as embalagens marcadas para o delivery.</li><li>Frete que você absorve: <b>${brl(c.freteAbsorvido)}</b> por pedido, dividido por ${un(c.itensPorPedido || 1)} itens.</li></ul>${ONDE_TAXAS}` },
    rIngredientes: { t: 'Ingredientes (porção)', h: () => `<p>Custo dos ingredientes de <b>uma porção</b>: soma das linhas de ingredientes ÷ rendimento.</p><p>Cada linha já conta a perda.</p>` },
    rEmbalagens: { t: 'Embalagens', h: () => `<p>Soma das embalagens marcadas para este canal (ou para os dois).</p>` },
    rCmv: { t: 'Custo de ingredientes e embalagens', h: () => `<p>Ingredientes da porção + embalagens do canal, em reais. Esse valor ÷ preço de venda é o <b>CMV</b>.</p><p>É o que você gasta para fazer e entregar o prato, sem contar impostos, taxas e despesas fixas.</p>` },
    rImpostos: { t: 'Impostos', h: (S, c) => `<p>Preço × alíquota de impostos sobre a venda (hoje <b>${pc(c.impostoPct)}</b>).</p><p>Use a alíquota do seu regime, por exemplo a do Simples Nacional. Na dúvida, pergunte ao seu contador.</p>${ONDE_TAXAS}` },
    rTaxa: { t: 'Taxa do cartão ou do aplicativo', h: (S, c) => `<p>Preço × taxa do canal.</p><ul><li>Salão: taxa de cartão, hoje <b>${pc(c.taxaCartaoPct)}</b>.</li><li>Delivery: comissão do aplicativo + pagamento online, hoje <b>${pc(c.taxaAppPct)}</b>.</li></ul>${ONDE_TAXAS}` },
    rFrete: { t: 'Frete absorvido (rateado)', h: (S, c) => `<p>A parte do frete que você paga do seu bolso, dividida entre os itens do pedido.</p>
      <p><b>Conta:</b> frete por pedido ÷ itens por pedido = ${brl(c.freteAbsorvido)} ÷ ${un(c.itensPorPedido || 1)} = <b>${brl((c.freteAbsorvido || 0) / (c.itensPorPedido > 0 ? c.itensPorPedido : 1))}</b> por item.</p><p>Só existe no delivery.</p>${ONDE_TAXAS}` },
    rMc: { t: 'Margem de contribuição', h: () => `<p>O que cada venda deixa para pagar as despesas fixas e dar lucro.</p>
      <p><b>Conta:</b> preço − custo de ingredientes e embalagens − impostos − taxa − frete.</p><p>O percentual ao lado é esse valor ÷ preço. É ele que entra no ponto de equilíbrio.</p>` },
    rDespesas: { t: 'Despesas fixas', h: (S, c) => `<p>A parte do aluguel, dos salários e das contas que cada venda precisa ajudar a pagar.</p>
      <p><b>Conta:</b> preço × <b>${pc(c.custoOperacionalPct)}</b>. Esse percentual pode ser calculado com as suas despesas reais na tela <a href="#/despesas">Despesas</a>.</p>${ONDE_TAXAS}` },
    rLucro: { t: 'Lucro por venda', h: () => `<p>O que sobra no seu bolso a cada venda deste prato.</p><p><b>Conta:</b> margem de contribuição − despesas fixas.</p><p>Se ficar negativo, o prato dá prejuízo.</p>` },
    rMargem: { t: 'Margem', h: (S, c) => `<p><b>Conta:</b> lucro por venda ÷ preço de venda.</p><p>Fala do lucro, não do custo. Sua meta é <b>${pc(c.metaMargem)}</b>.</p>${ONDE_METAS}` },
    precosSugeridos: { t: 'Preços sugeridos', h: (S, c) => `<ul>
      <li><b>Ideal</b>: o maior entre dois preços: o que dá a margem de ${pc(c.metaMargem)} e o que mantém o CMV em até ${pc(c.metaCMV)}.</li>
      <li><b>Alta margem</b>: margem de ${pc(c.metaMargem + 10)} e CMV de até ${pc(c.metaCMV - 5)}.</li></ul>
      <p><b>Preço pela margem</b> = (custo + frete) ÷ (1 − impostos − taxa − despesas fixas − margem desejada). <b>Preço pelo CMV</b> = custo ÷ CMV máximo.</p>
      <p>Os dois sobem até o próximo final ,90. Toque num preço para usar.</p>` },
    precoEmpate: { t: 'Preço de empate', h: () => `<p>É o preço em que a venda paga tudo (ingredientes, embalagens, impostos, taxas, frete e a parte das despesas fixas) e não sobra nada.</p>
      <p><b>Conta:</b> (custo + frete) ÷ (1 − impostos − taxa − despesas fixas).</p>
      <p><b>Não é um preço recomendado.</b> Serve para você saber até onde pode ir numa promoção sem perder dinheiro.</p>` },

    /* ---------- cardápio e combos ---------- */
    cardapio: { t: 'Cardápio', h: (S, c) => `<p>Todos os pratos em cartões, com preço, custo, lucro e margem no canal escolhido (salão ou delivery).</p>
      <p>Use <b>Menor margem primeiro</b> para achar os pratos que mais precisam de ajuste, e <b>Só com alerta</b> para ver os que têm margem abaixo de ${pc(c.metaMargem)} ou CMV acima de ${pc(c.metaCMV)}.</p>` },
    comboItens: { t: 'Itens do combo', h: () => `<p>Os pratos que fazem parte do combo e quantos de cada.</p>
      <ul><li><b>Itens comprados separados</b> = soma do preço de cada prato no canal × quantidade.</li><li><b>Custo do combo</b> = soma dos ingredientes de cada prato × quantidade + as embalagens do canal (veja Embalagens do combo).</li></ul>` },
    comboEmb: { t: 'Embalagens do combo', h: () => `<p>O combo é <b>um pedido</b>. Por isso:</p>
      <ul><li>Embalagens <b>1 por prato</b> dos pratos entram × quantidade de cada prato.</li><li>Embalagens <b>1 por pedido</b> (sacola, kit) entram <b>uma vez</b> no combo.</li><li>As embalagens que você colocar aqui entram também.</li></ul>
      <p>Se o combo vai numa caixa só, marque <b>Usar só as embalagens do combo</b> e coloque aqui a caixa grande, a sacola e os kits. Aí as embalagens dos pratos não entram.</p>` },
    vendasMesCombo: { t: 'Vendas do combo por mês', h: () => `<p>Quantos combos você vende por mês, mais ou menos.</p>
      <p>Com esse número, o combo entra nas <b>médias do painel</b>, no <b>ponto de equilíbrio</b> e na <b>lista de compras</b> (com os pratos e as embalagens dele). Não conte de novo esses pratos nas vendas das fichas.</p>` },
    comboPreco: { t: 'Preço do combo', h: (S, c) => `<p>O preço que você cobra pelo combo inteiro neste canal.</p>
      <ul><li><b>Cliente economiza</b> = itens comprados separados − preço do combo.</li>
      <li><b>Desconto %</b> = economia ÷ itens comprados separados.</li>
      <li>No delivery, o combo é um pedido inteiro: o frete de ${brl(c.freteAbsorvido)} entra uma vez só.</li>
      <li><b>Preço p/ meta</b> = preço que dá a margem de ${pc(c.metaMargem)}.</li></ul>` },

    /* ---------- compras ---------- */
    registrarCompra: { t: 'Registrar compra', h: () => `<p>Anote cada compra para o app saber quanto você paga hoje por cada insumo.</p>
      <ul><li><b>Preço unitário</b> = valor total pago ÷ quantidade comprada.</li>
      <li>Se for a compra mais recente (pela data), esse passa a ser o <b>preço atual</b> do insumo, e todas as fichas que usam ele são recalculadas. Uma compra com data antiga entra no histórico, mas não muda o preço atual.</li>
      <li>Depois de salvar, aparece quanto o custo e a margem de cada ficha mudaram.</li></ul>` },
    qtdComprada: { t: 'Quantidade comprada', h: () => `<p>Quanto você comprou, na unidade de compra do insumo (kg, L ou unidade).</p><p>Exemplo: comprou 2,5 kg de salmão? Digite 2,5.</p>` },
    valorTotal: { t: 'Valor total pago', h: () => `<p>Quanto você pagou pela compra inteira, como está na nota.</p><p>O app divide pelo que você comprou para achar o preço por kg, L ou unidade.</p>` },
    alertasAumento: { t: 'Alertas de aumento', h: (S, c) => `<p>Insumos cujo preço subiu <b>${pc(c.alertaAumentoPct)}</b> ou mais:</p>
      <ul><li><b>de uma compra para a outra</b>: preço da última compra ÷ preço da compra anterior − 1; ou</li><li><b>somando cerca de 30 dias</b>: preço da última compra ÷ preço da compra mais recente feita 30 dias ou mais antes dela − 1. Sem compra tão antiga, usa a primeira do histórico.</li></ul>${ONDE_METAS}` },
    pacote: { t: 'Embalagem fechada', h: () => `<p>Se o fornecedor só vende em <b>pacote, caixa ou saco</b>, diga quanto vem nele. Exemplos: pacote com 50 folhas de nori (50 un), caixa com 12 latas (12 un), saco com 5 kg.</p>
      <ul><li>Ao <b>registrar a compra</b>, dá para escolher a quantidade em pacotes. O app faz a conta: pacotes × o que vem em cada um.</li><li>Na <b>lista de compras</b>, a quantidade sobe para pacotes inteiros, porque você não compra meio pacote.</li></ul>
      <p>O preço continua por unidade de compra (kg, L ou un), para as fichas não mudarem.</p>` },
    insumosPainel: { t: 'Insumos e preços', h: () => `<p>Atalho para cadastrar ingredientes e embalagens e para mudar o preço deles sem sair do painel.</p><ul><li><b>+ Novo insumo</b>: cadastra um ingrediente ou uma embalagem.</li><li><b>Preço</b>: é o valor por unidade de compra (por kg, por litro ou por unidade). Mudou aqui, todas as fichas que usam o insumo são recalculadas. Não conta como compra: não entra no histórico nem no aviso de aumento.</li><li><b>Registrar compra</b>: guarda a compra com data e fornecedor. O preço do insumo vira o da compra, e o app avisa quando um insumo aumenta.</li></ul><p>Sem busca, aparecem primeiro os insumos que ainda estão sem preço.</p>` },
    precoAtual: { t: 'Preço atual', h: () => `<p>O preço do insumo usado em todas as fichas.</p><p>Ele muda sozinho a cada compra registrada: vale sempre o preço da <b>compra mais recente</b>, pela data. Você também pode digitar no cadastro do insumo: as fichas recalculam, mas o valor digitado não vira compra no histórico.</p>` },
    variacaoPreco: { t: 'Variação', h: () => `<p>Quanto o preço em uso mudou contra a última compra registrada antes dele.</p><ul><li><b>Preço que veio de compra</b>: última compra ÷ compra anterior − 1.</li><li><b>Preço digitado à mão</b>: preço digitado ÷ última compra − 1.</li></ul><p>▲ vermelho = ficou mais caro; ▼ verde = ficou mais barato.</p>` },
    taco: { t: 'O que é a TACO', h: () => `<p>A <b>TACO</b> é a Tabela Brasileira de Composição de Alimentos, feita pela UNICAMP (NEPA). Ela diz quanto cada alimento tem de calorias, carboidratos, proteínas, gorduras, fibras e sódio a cada 100 g.</p>
      <p>O app usa a 4ª edição completa, com 597 alimentos. Ligando cada insumo a um alimento, o app monta a tabela nutricional dos seus pratos sozinho.</p>
      <p><b>Para completar a TACO</b>, a lista também tem duas tabelas oficiais, ${FT.TACO ? FT.TACO.lista.length.toLocaleString('pt-BR') : '2.762'} alimentos ao todo:</p>
      <ul><li><b>IBGE</b> (POF 2008-2009): 1.971 alimentos e pratos brasileiros prontos, como coxinha, sushi e pão de hambúrguer, já com o preparo (cru, cozido, frito, assado). Traz açúcares totais, açúcar adicionado e gordura trans.</li>
      <li><b>USDA</b> (governo dos EUA): 194 itens de cozinha profissional que faltam nas tabelas brasileiras, como cream cheese, kani, salmão de criação, wasabi, missô, shiitake e molhos prontos. Traz açúcares totais, mas não separa o açúcar adicionado.</li></ul>
      <p>A ligação automática usa só a TACO. Para usar o IBGE ou o USDA, escolha o alimento na lista. Nenhuma das três tem a folha de alga nori seca nem o vinagre de arroz: para esses, use o rótulo da embalagem.</p>` },
    correspondencia: { t: 'Correspondência na tabela nutricional', h: () => `<p>Cada insumo pode ser ligado a um alimento da TACO, do IBGE ou do USDA. O nome da tabela aparece ao lado do alimento.</p><ul>
      <li><b>Exata</b>: o insumo é o mesmo alimento da tabela.</li>
      <li><b>Aproximada</b>: alimento parecido (por exemplo, arroz japonês ligado a arroz tipo 1). Os valores podem variar um pouco.</li>
      <li><b>Aproximação automática</b>: o app escolheu sozinho o alimento da TACO com o nome mais parecido (por exemplo, tilápia ligada a pescada branca crua, porque a TACO não tem tilápia). Confira: se não for o mesmo alimento, troque no cadastro do insumo, em Correspondência na tabela nutricional. Muitas vezes o IBGE ou o USDA têm o alimento certo (a tilápia, por exemplo, está no USDA). A sua escolha nunca é trocada pelo app.</li>
      <li><b>Escolhida por você</b>: você ligou o insumo a esse alimento.</li>
      <li><b>Rótulo da embalagem</b>: o insumo usa os valores que você digitou do rótulo, no lugar da tabela.</li>
      <li><b>Sem correspondência</b>: o insumo não entra na soma da tabela nutricional.</li></ul>` },
    rotulo: { t: 'Valores do rótulo da embalagem', h: () => `<p>Copie os números da tabela "Informação nutricional" da embalagem do produto que você compra.</p>
      <ul><li>Escolha se os valores do rótulo são <b>por 100 g (ou ml)</b> ou <b>por porção</b>. Se for por porção, informe o tamanho dela.</li>
      <li>Por porção, o app converte: valor por 100 g = valor da porção × 100 ÷ tamanho da porção.</li>
      <li>Preenchido, o rótulo vale no lugar da TACO. Para voltar à TACO, apague todos os campos.</li></ul>` },
    compradoPor: { t: 'Comprado por', h: () => `<p>A unidade em que você compra: quilo (kg), litro (L) ou unidade (un).</p><p>O preço do insumo é sempre por essa unidade. Nas fichas, você pode usar g, ml ou unidade, e o app converte.</p><p>Se o insumo já está em fichas ou compras, dá para trocar: o app pergunta quanto vem em cada unidade (por exemplo, 1 unidade tem 1 kg) e converte o preço, as fichas, as compras e o estoque. O custo dos pratos não muda.</p>` },
    pesoUnidade: { t: 'Peso de 1 unidade', h: () => `<p>Só para insumos comprados por unidade, como ovo ou folha de alga.</p><p>Serve para a tabela nutricional saber quantos gramas cada unidade tem. Não muda o custo.</p>` },
    tipoInsumo: { t: 'Tipo', h: () => `<p><b>Ingrediente</b> vai na receita e entra na tabela nutricional.</p><p><b>Embalagem</b> (pote, sacola, hashi) aparece na parte de embalagens da ficha e não entra na tabela nutricional.</p>` },
    estoqueMinMax: { t: 'Estoque mínimo, máximo e contagem', h: () => `<ul><li><b>Contagem</b>: o que você tem agora.</li><li><b>Mínimo</b>: quando a contagem chega nele, está na hora de comprar.</li><li><b>Máximo</b>: até quanto completar.</li></ul><p>Exemplo: mínimo 5 kg, máximo 20 kg. Contou 4 kg? A lista pede 16 kg. Contou 8 kg? Não pede nada, a não ser que as vendas previstas precisem de mais que 8 kg.</p><p>Só com o máximo, a lista completa sempre. Só com o mínimo, volta até o mínimo. Item sem contagem aparece como <b>falta contar</b>.</p>` },
    listaPeriodo: { t: 'Montar a lista', h: (S) => `<p>Escolha o período e quantas porções de cada prato você espera vender nele.</p>
      <p>Vem preenchido com a <b>média de vendas do mês</b> de cada ficha e combo, proporcional ao período (por exemplo, 7 de 30 dias na semana). Mude à vontade. Cada combo conta os pratos e as embalagens dele.</p>
      <p><b>Categorias</b>: escolha uma ou mais (Hortifrúti, Bebidas…) para ver e pedir só aquele setor.</p>
      <p>As embalagens de entrega usam a parte do delivery que está na Configuração (${pc(S.cfg.mixDeliveryPct)}).</p>` },
    listaComprar: { t: 'O que comprar', h: () => `<ul>
      <li><b>Precisa</b> = porções ÷ rendimento da ficha × quantidade usada ÷ (1 − perda), somando todas as fichas.</li>
      <li><b>Contagem</b>: o que você tem em estoque. Digite para descontar.</li>
      <li><b>Mínimo e máximo</b>: com a contagem no mínimo ou abaixo, a lista completa até o máximo.</li>
      <li><b>Embalagens</b>: as de 1 por pedido são divididas pelos itens por pedido. Combos entram com os pratos e as embalagens deles.</li>
      <li><b>Comprar</b> = o maior entre o que precisa e o que falta para completar o estoque − contagem. Itens em unidade são arredondados para cima; com embalagem fechada, em pacotes inteiros.</li>
      <li><b>Custo</b> = comprar × preço, em centavos. O total de cada fornecedor e o total geral somam as linhas.</li>
      <li><b>Fornecedor</b>: o de menor preço na última compra ou cotação de cada um. Sem preço registrado, o fornecedor de costume do insumo.</li>
      <li><b>Economia pelo melhor preço</b>: quanto você deixa de gastar comprando de cada fornecedor mais barato, comparado ao preço atual dos insumos.</li></ul>` },
    pedirCotacao: { t: 'Pedir cotação', h: () => `<p>Peça preço de <b>vários itens a vários fornecedores</b> de uma vez.</p><ol><li><b>Itens:</b> marque o que quer cotar. A quantidade é opcional. <b>Usar a lista de compras</b> marca tudo o que falta comprar, já com a quantidade.</li><li><b>Fornecedores:</b> marque para quem pedir.</li><li><b>Enviar:</b> cada fornecedor ganha um botão com a mensagem pronta, só com os itens que ele fornece. O que cada um fornece se marca em Fornecedores, Editar. O WhatsApp não deixa um site mandar sozinho para vários contatos, então toque em um por vez. Sem WhatsApp cadastrado, use <b>Copiar</b>.</li></ol>` },
    registrarPrecos: { t: 'Comparar os preços', h: () => `<p>Cada linha é um item e cada coluna é um fornecedor. Digite o preço que cada um passou, <b>por unidade do insumo</b> (por kg, L ou un). O mais barato fica verde na hora.</p><p>Se você colocou a quantidade, o <b>Total</b> mostra quanto dá em cada fornecedor e quanto fica comprando cada item no mais barato.</p><p>O preço que já existia, de compra ou de cotação, aparece preenchido com a data. Quem não vende o item fica com <b>+ preço</b>: toque se quiser anotar mesmo assim.</p>` },
    fornCostume: { t: 'Fornecedores de costume', h: () => `<p>De quem você costuma comprar este insumo. Pode colocar vários.</p><p>O <b>1º</b> já vem escolhido quando você registra uma compra. Todos recebem este item na <b>Cotação</b>, para você comparar os preços.</p>` },
    casas: { t: 'Casas', h: () => `<p>Use quando você tem mais de uma operação na mesma conta. Você escolhe em qual casa trabalhar, e o app inteiro mostra só os dados dela: fichas, insumos, compras, despesas, metas e relatórios.</p><p>Para trocar, toque no nome da casa no alto da tela.</p>` },
    cotacao: { t: 'Cotação', h: () => `<p>Anote preços que os fornecedores ofereceram, mesmo sem comprar.</p>
      <ul><li><b>Comparativo</b>: o último preço de cada fornecedor para cada insumo, com o mais barato em destaque.</li>
      <li>A lista de compras usa esses preços para sugerir de quem comprar.</li>
      <li>Uma cotação não muda o preço das fichas. Só uma compra registrada muda.</li>
      <li><b>Pedir cotação</b> monta a mensagem pronta para mandar no WhatsApp do fornecedor.</li></ul>` },
    historicoPreco: { t: 'Histórico de preços', h: () => `<p>Todas as compras registradas do insumo, da mais antiga para a mais nova.</p><p><b>Preço unitário</b> = total ÷ quantidade. <b>Variação</b> = este preço ÷ preço da compra anterior − 1.</p>` },

    /* ---------- despesas ---------- */
    despesasFixas: { t: 'Despesas fixas mensais', h: () => `<p>Gastos que você paga todo mês, vendendo muito ou pouco: aluguel, salários e encargos, luz, água, gás, internet, contador, sistema, marketing.</p>
      <p>Não coloque aqui ingredientes e embalagens, porque eles já estão no custo de cada prato. Quem você chama por diária entra no quadro <b>Extras</b>, logo abaixo.</p>` },
    extras: { t: 'Extras (freelancers)', h: () => `<p>Garçom, ajudante de cozinha ou entregador que você chama por diária nos dias de movimento.</p>
      <p><b>Conta de cada linha:</b> extras por dia × dias no mês × (diária + transporte e refeição). Exemplo: 2 garçons × 8 dias × (R$ 110 + R$ 15) = R$ 2.000 no mês.</p>
      <p>O total dos extras soma com as despesas fixas no <b>total do mês</b>, que é a base do ponto de equilíbrio e do peso das despesas no faturamento.</p>
      <p>Dica: para "sábado e domingo", são uns 8 ou 9 dias no mês; de sexta a domingo, uns 13. Se o mesmo extra vem sempre nos mesmos dias, converse com o seu contador sobre a forma certa de contratar.</p>` },
    faturamentoMedio: { t: 'Faturamento médio mensal', h: () => `<p>Quanto você vende por mês, em média, somando salão e delivery.</p>
      <p>Serve para calcular quanto as despesas fixas pesam no faturamento (despesas ÷ faturamento) e a margem de segurança.</p>
      <p>Abaixo dele aparece o faturamento que as vendas por mês das fichas indicam. Se os dois ficarem mais de 20% longe um do outro, o app avisa.</p>` },
    faturamentoFichas: { t: 'Faturamento pelas fichas', h: (S, c) => `<p>Soma de vendas por mês × preço médio de cada ficha e combo.</p>
      <p><b>Preço médio</b> = (1 − ${pc(c.mixDeliveryPct)}) × preço no salão + ${pc(c.mixDeliveryPct)} × preço no delivery. Se o prato tem preço só num canal, vale esse.</p>
      <p>Fichas sem vendas cadastradas ficam de fora. É uma conferência: o número que vale para as contas é o faturamento médio que você digitou.</p>` },
    diasMes: { t: 'Dias de funcionamento', h: () => `<p>Quantos dias por mês o restaurante abre. O ponto de equilíbrio por dia = ponto de equilíbrio do mês ÷ esses dias.</p>` },
    ticketMedio: { t: 'Ticket médio', h: () => `<p>Quanto cada cliente ou pedido gasta, em média.</p><p>Serve para dizer quantos pedidos você precisa no mês: ponto de equilíbrio ÷ ticket médio.</p>` },
    mixDelivery: { t: 'Vendas no delivery', h: () => `<p>Que parte do seu faturamento vem do delivery.</p><p>A margem de contribuição média = (1 − delivery) × média do salão + delivery × média do delivery. É por isso que ela muda quando você muda este número.</p>` },
    resultadoEquilibrio: { t: 'Faturamento necessário', h: () => `<p>O ponto de equilíbrio: quanto faturar por mês para pagar as despesas fixas, sem lucro nem prejuízo.</p>
      <p><b>Conta:</b> despesas fixas ÷ margem de contribuição média, que é o que sobra de cada venda <b>antes</b> das despesas fixas. A margem do Painel é menor porque já desconta essas despesas.</p>
      <p><b>Margem de segurança</b> = (faturamento médio − ponto de equilíbrio) ÷ faturamento médio. Positiva: você fatura acima do necessário.</p>` },

    /* ---------- nutrição ---------- */
    nutriPorcao: { t: 'Porção', h: () => `<p>Quantos gramas tem a porção que você vende. A coluna da porção na tabela = valor por 100 g × porção ÷ 100.</p><p>Vem preenchido com o peso da receita ÷ rendimento.</p>` },
    nutriEmbalagem: { t: 'Porções por embalagem', h: () => `<p>Quantas porções vêm numa embalagem. Só aparece escrito no rótulo; não muda nenhum valor.</p>` },
    nutriMedida: { t: 'Medida caseira', h: () => `<p>Como a porção é descrita de um jeito fácil, por exemplo "8 peças" ou "1 unidade". Aparece no rótulo ao lado dos gramas.</p>` },
    nutriTabela: { t: 'Informação nutricional', h: () => `<ul>
      <li><b>Nutrientes da receita</b> = soma, para cada ingrediente, do valor por 100 g × gramas usados ÷ 100.</li>
      <li><b>Por 100 g</b> = total ÷ peso final da receita × 100 (ou soma dos ingredientes, se não houver peso final).</li>
      <li><b>%VD</b> = quanto a porção dá dos valores diários de referência da Anvisa (2.000 kcal, 300 g de carboidratos, 50 g de proteínas, 65 g de gorduras, 20 g de saturadas, 25 g de fibras, 2.000 mg de sódio, 50 g de açúcares adicionados).</li>
      <li><b>*</b> = algum ingrediente não tem esse valor; ele foi contado como zero.</li></ul>
      <p>Confira o rótulo final com um nutricionista antes de imprimir na embalagem.</p>` },
    nutriOrigem: { t: 'Origem dos dados', h: () => `<p>De onde vêm os números de cada ingrediente: da <b>TACO</b>, do <b>IBGE</b>, do <b>USDA</b> ou do <b>rótulo da embalagem</b> que você digitou.</p>
      <p>Para ligar um ingrediente, escolha o alimento na lista ao lado dele. Para usar o rótulo, edite o insumo em <a href="#/compras/insumos">Compras › Insumos</a>.</p>` },

    /* ---------- relatórios ---------- */
    cmvCategoria: { t: 'CMV médio por categoria', h: () => `<p>A média do CMV % no salão de cada categoria do cardápio (entradas, pratos, bebidas...), em média simples: todas as fichas da categoria com preço no salão pesam igual.</p><p>Ajuda a ver qual parte do cardápio está mais cara de produzir.</p>` },
    diagnostico: { t: 'Diagnóstico por ficha', h: (S, c) => `<p>Custo, preço, lucro e margem de cada prato nos dois canais.</p><p><b>Preço mínimo p/ meta</b> é o menor preço que cumpre margem de ${pc(c.metaMargem)} e CMV de até ${pc(c.metaCMV)}, arredondado para ,90.</p>` },
    precoMinMeta: { t: 'Preço mínimo para a meta', h: (S, c) => `<p>O <b>menor</b> preço que ainda cumpre a margem de ${pc(c.metaMargem)} e o CMV de até ${pc(c.metaCMV)}, arredondado para ,90.</p>
      <p>Se o seu preço está <b>acima</b> dele, está tudo certo: <b>não precisa baixar</b>. Se está abaixo, o prato fica fora da meta.</p>
      <p><b>Conta:</b> o maior entre (custo + frete) ÷ (1 − impostos − taxa − despesas fixas − meta de margem) e custo ÷ CMV máximo.</p>` },
    relCombos: { t: 'Combos', h: () => `<p><b>Desconto</b> = (itens comprados separados − preço do combo) ÷ itens comprados separados.</p><p><b>Margem</b> = lucro do combo ÷ preço do combo.</p>` },
    relVariacao: { t: 'Variação de preço dos insumos', h: () => `<p>Para cada insumo com pelo menos duas compras: o preço da compra anterior, o da última e quanto mudou. Se você digitou um preço à mão depois da última compra, a comparação é entre os dois, e o insumo aparece marcado.</p>
      <p><b>Em ~30 dias</b> = última compra ÷ preço da compra mais recente feita 30 dias ou mais antes dela − 1 (sem compra tão antiga, a primeira). Mostra o aumento que veio aos poucos.</p>` },

    /* ---------- configurações ---------- */
    metaMargem: { t: 'Meta de margem', h: () => `<p>A margem (lucro ÷ preço) que você quer em cada prato.</p><p>Pratos abaixo dela ficam com o selo "Abaixo da meta", e o preço Ideal é calculado para chegar nela.</p>` },
    metaCMV: { t: 'CMV máximo desejado', h: () => `<p>O máximo do preço que pode ir para ingredientes e embalagens.</p><p>O preço Ideal nunca deixa o CMV passar disso, e pratos acima ganham o selo "CMV alto".</p>` },
    alertaAumento: { t: 'Avisar aumento a partir de', h: () => `<p>Quando o preço de um insumo sobe esse percentual ou mais entre as duas últimas compras, aparece um aviso no painel e em Compras.</p>` },
    impostoPct: { t: 'Impostos sobre a venda', h: () => `<p>A alíquota que você paga sobre o faturamento, por exemplo a do Simples Nacional na sua faixa.</p><p>Entra em todas as fichas: impostos = preço × alíquota. Na dúvida, pergunte ao seu contador.</p>` },
    taxaCartao: { t: 'Taxa de cartão (salão)', h: () => `<p>A taxa média da maquininha nas vendas do salão. Se parte das vendas é em dinheiro ou Pix sem taxa, use uma média.</p><p>Entra só no salão: taxa = preço × percentual.</p>` },
    taxaApp: { t: 'Taxa do aplicativo (delivery)', h: () => `<p>Comissão do aplicativo de entrega + taxa do pagamento online, somadas.</p><p>Entra só no delivery: taxa = preço × percentual.</p>` },
    frete: { t: 'Frete que você absorve', h: () => `<p>Quanto do frete <b>você</b> paga por pedido, por exemplo numa promoção de frete grátis. Se o cliente paga tudo, deixe 0.</p><p>Nas fichas, ele é dividido pelos itens por pedido.</p>` },
    itensPedido: { t: 'Itens por pedido (média)', h: () => `<p>Quantos itens vêm num pedido de delivery, em média.</p><p>Frete de cada item = frete absorvido ÷ itens por pedido. Combos recebem o frete inteiro, porque são um pedido.</p>` },
    despesasPct: { t: 'Despesas fixas (% da venda)', h: () => `<p>Quanto das suas vendas vai para despesas fixas (aluguel, salários, contas).</p><p><b>Conta:</b> despesas fixas do mês ÷ faturamento do mês. A tela <a href="#/despesas">Despesas</a> calcula esse número com os seus gastos e oferece um botão para usar o resultado.</p>` },
    mixConfig: { t: 'Parte do faturamento no delivery', h: () => `<p>Que parte do que você vende vem do delivery. Usado para juntar a margem do salão e a do delivery no ponto de equilíbrio.</p>` },
    meuPlano: { t: 'Seu plano', h: () => `<p>O plano da sua conta, como está cadastrado com a gente: Grátis, Mensal, Anual ou Vitalício.</p><p><b>De onde vem:</b> quando você paga, nós registramos o pagamento e o acesso fica liberado até a data mostrada. O plano Vitalício não vence.</p><p>Se a data estiver perto, use <b>Renovar pelo WhatsApp</b>. Se o plano aparecer errado depois de pagar, fale com a gente pelo mesmo botão.</p>` },
    importarPlanilha: { t: 'Importar planilha de fichas', h: () => `<p>Traga as fichas que você já tem em Excel, sem digitar tudo de novo.</p>
      <ol><li>Toque em <b>Baixar modelo de planilha</b> e abra no Excel ou no Google Planilhas.</li>
      <li>Na aba <b>Insumos</b>, uma linha por produto que você compra: nome, tipo, unidade de compra (kg, L ou un) e o preço por essa unidade.</li>
      <li>Na aba <b>Fichas</b>, uma linha por ingrediente de cada ficha: nome da ficha, ingrediente, quantidade e unidade (g, kg, ml, L ou un). Embalagens também entram aqui.</li>
      <li>Salve como <b>.xlsx</b> (ou .csv) e toque em <b>Importar planilha de fichas</b>.</li></ol>
      <p>Antes de importar aparece uma prévia com o que entra e os pontos para conferir. Nada do que você já tem é apagado, e fichas com um nome que já existe ficam de fora.</p>
      <p>Linhas que começam com <b>"Ex.:"</b> são exemplos e são ignoradas. O formato antigo .xls não é aceito: salve como .xlsx.</p>` },
    tipoCozinha: { t: 'Tipo de cozinha', h: () => `<p>Define quais exemplos o app oferece (insumos, fichas e combos parecidos com o seu cardápio).</p><p>Se o seu negócio tem mais de uma cozinha, marque <b>Mostrar só os itens desta cozinha</b> e as categorias do cardápio que são dela. Fichas, Cardápio, Insumos, Lista de compras e Cotação passam a mostrar só esses itens.</p><p>Trocar o tipo não apaga nada. Para separar também despesas e relatórios, crie outra <b>casa</b>.</p><p>Para carregar os exemplos do tipo novo, use "Carregar exemplos deste tipo".</p>` }
  };
})();
