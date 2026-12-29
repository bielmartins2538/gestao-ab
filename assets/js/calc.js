/* Soluções A & B · Fórmulas compartilhadas pelo site e pelo app.
 * Todas as contas ficam aqui, para que a demonstração do site e o app usem o mesmo cálculo.
 */
(function () {
  window.FT = window.FT || {};

  const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const num = (d = 1) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const fmt = {
    brl: v => (v == null || !isFinite(v)) ? '—' : brl.format(v),
    pct: (v, d = 1) => (v == null || !isFinite(v)) ? '—' : num(d).format(v * 100) + '%',
    num: (v, d = 1) => (v == null || !isFinite(v)) ? '—' : num(d).format(v),
    data: iso => iso ? new Date(iso + (iso.length === 10 ? 'T12:00:00' : '')).toLocaleDateString('pt-BR') : '—',
    // aceita "12,50", "1.234,56" ou "12.5"
    parse: s => {
      if (typeof s === 'number') return s;
      if (s == null) return NaN;
      s = String(s).trim().replace(/[R$\s%]/g, '');
      if (s === '') return NaN;
      if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
      return parseFloat(s);
    }
  };

  /* Unidades: o insumo é comprado em kg, L ou un. Na ficha, a quantidade pode vir em g/kg, ml/L ou un. */
  const UNIDADES = {
    kg: [{ u: 'g', f: 0.001 }, { u: 'kg', f: 1 }],
    L: [{ u: 'ml', f: 0.001 }, { u: 'L', f: 1 }],
    un: [{ u: 'un', f: 1 }]
  };
  const fator = (base, u) => ((UNIDADES[base] || []).find(x => x.u === u) || { f: 1 }).f;

  /* Linha de ingrediente
   * quantidade bruta = quantidade líquida ÷ (1 − perda)
   * custo da linha   = quantidade bruta (na unidade de compra) × preço da unidade de compra */
  function linha(l, insumo) {
    const perda = Math.min(Math.max(l.perda || 0, 0), 0.95);
    const qLiq = (l.qtd || 0) * fator(insumo ? insumo.unidade : 'un', l.unidade);
    const qBruta = qLiq / (1 - perda);
    const custo = insumo ? qBruta * (insumo.preco || 0) : 0;
    return { qLiq, qBruta, perda, custo };
  }

  /* Custo dos ingredientes por porção = Σ custo das linhas ÷ rendimento (porções) */
  function custoIngredientes(ficha, getInsumo) {
    const total = (ficha.ingredientes || []).reduce((s, l) => s + linha(l, getInsumo(l.insumoId)).custo, 0);
    const rend = ficha.rendimento > 0 ? ficha.rendimento : 1;
    return { total, porPorcao: total / rend };
  }

  /* Embalagem
   * por prato  (padrão)       = preço × quantidade
   * por pedido (sacola, kit…) = preço × quantidade ÷ itens por pedido, porque o pedido inteiro leva uma só */
  function custoLinhaEmb(e, insumo, itensPorPedido) {
    if (!insumo) return 0;
    const div = e.porPedido && itensPorPedido > 0 ? itensPorPedido : 1;
    return (insumo.preco || 0) * (e.qtd || 0) / div;
  }
  function custoEmbalagens(ficha, canal, getInsumo, itensPorPedido) {
    return (ficha.embalagens || [])
      .filter(e => e.canal === 'ambos' || e.canal === canal)
      .reduce((s, e) => s + custoLinhaEmb(e, getInsumo(e.insumoId), itensPorPedido), 0);
  }

  /* Percentuais que incidem sobre o preço de venda em cada canal */
  function taxasCanal(cfg, canal) {
    const imposto = (cfg.impostoPct || 0) / 100;
    if (canal === 'delivery') {
      // frete por pedido rateado pelo número médio de itens por pedido
      const itens = cfg.itensPorPedido > 0 ? cfg.itensPorPedido : 1;
      return { imposto, taxa: (cfg.taxaAppPct || 0) / 100, frete: (cfg.freteAbsorvido || 0) / itens, rotulo: 'Taxa do aplicativo' };
    }
    return { imposto, taxa: (cfg.taxaCartaoPct || 0) / 100, frete: 0, rotulo: 'Taxa de cartão' };
  }

  /* Resultado de um preço num canal.
   * custo (campo cmv)   = ingredientes + embalagens, em R$
   * CMV                 = custo ÷ preço (nas telas, CMV é sempre percentual)
   * Custos variáveis    = custo + frete absorvido + preço × (imposto + taxa do canal)
   * Margem contribuição = preço − custos variáveis
   * Lucro (sobra)       = margem de contribuição − preço × custo operacional %
   * Margem              = lucro ÷ preço
   * Preço sugerido(m)   = (CMV + frete) ÷ (1 − imposto − taxa − operacional − m)
   * Preço pelo CMV(c)   = CMV ÷ c   (menor preço em que o CMV % fica em até c) */
  function resultado({ preco, cmv, cfg, canal }) {
    const t = taxasCanal(cfg, canal);
    const op = (cfg.custoOperacionalPct || 0) / 100;
    const out = { preco, cmv, frete: t.frete, impostoPct: t.imposto, taxaPct: t.taxa, opPct: op, rotuloTaxa: t.rotulo };
    out.sugerido = m => {
      const den = 1 - t.imposto - t.taxa - op - m;
      return den > 0.02 ? (cmv + t.frete) / den : null;
    };
    out.precoCMV = c => c > 0 ? cmv / c : null;
    if (!(preco > 0)) return Object.assign(out, { valido: false });
    out.valido = true;
    out.imposto = preco * t.imposto;
    out.taxa = preco * t.taxa;
    out.operacional = preco * op;
    out.cmvPct = cmv / preco;
    out.variaveis = cmv + t.frete + out.imposto + out.taxa;
    out.mc = preco - out.variaveis;
    out.mcPct = out.mc / preco;
    out.lucro = out.mc - out.operacional;
    out.margem = out.lucro / preco;
    return out;
  }

  /* Arredonda para cima no final ,90 (padrão comum de cardápio) */
  function arredondaPreco(v) {
    if (v == null || !isFinite(v)) return null;
    const inteiro = Math.floor(v);
    return v <= inteiro + 0.9 ? inteiro + 0.9 : inteiro + 1.9;
  }

  /* Preço que cumpre as duas metas: o maior entre o da meta de margem e o do CMV máximo.
   * Se a margem for impossível (taxas demais), não há preço. */
  function precoMetas(res, margem, cmvMax) {
    const pm = res.sugerido(margem);
    if (pm == null) return null;
    const pc = cmvMax > 0 ? res.precoCMV(cmvMax) : null;
    return pc != null && pc > pm ? pc : pm;
  }

  /* Preço de empate: lucro zero depois de pagar tudo. É um limite para conhecer, não uma sugestão.
   * Sobe para o centavo de cima, para nunca mostrar um valor que ainda dá prejuízo. */
  function precoEmpate(res) {
    const p = res.sugerido(0);
    return p == null || !isFinite(p) ? null : Math.ceil(p * 100 - 1e-6) / 100;
  }

  /* Preços sugeridos:
   * Ideal = meta de margem E CMV até o máximo · Alta = meta + 10 pontos E CMV 5 pontos abaixo do máximo */
  function precosSugeridos(res, metaMargem, metaCMV) {
    const m = metaMargem / 100, c = metaCMV > 0 ? metaCMV / 100 : 0;
    const pct = v => String(Math.round(v * 10) / 10).replace('.', ',') + '%';
    const comCMV = c ? ` e CMV de até ${pct(metaCMV)}` : '';
    const comCMVa = c > 0.06 ? ` e CMV de até ${pct(metaCMV - 5)}` : '';
    return [
      { id: 'ideal', rotulo: 'Ideal', desc: `margem de ${pct(metaMargem)}${comCMV}`, valor: arredondaPreco(precoMetas(res, m, c)) },
      { id: 'alta', rotulo: 'Alta margem', desc: `margem de ${pct(metaMargem + 10)}${comCMVa}`, valor: arredondaPreco(precoMetas(res, m + 0.10, c > 0.06 ? c - 0.05 : 0)) }
    ];
  }

  /* Ponto de equilíbrio
   * Faturamento necessário = despesas fixas ÷ margem de contribuição média (%) */
  function pontoEquilibrio({ despesas, mcPct, dias, ticket }) {
    if (!(mcPct > 0)) return { valido: false };
    const mensal = despesas / mcPct;
    return {
      valido: true, mensal,
      diario: dias > 0 ? mensal / dias : null,
      pedidos: ticket > 0 ? mensal / ticket : null,
      pedidosDia: ticket > 0 && dias > 0 ? mensal / ticket / dias : null
    };
  }

  /* Tabela nutricional (RDC 429/2020 e IN 75/2020, Anvisa)
   * Valores diários de referência para adultos (IN 75/2020, Anexo II). */
  const VD = { kcal: 2000, carb: 300, acucarAd: 50, prot: 50, gord: 65, sat: 20, fibra: 25, sodio: 2000 };

  /* Gramas de cada linha: kg/g direto; L/ml assume 1 ml = 1 g (sinalizado); un usa o peso por unidade do insumo */
  function gramasLinha(l, insumo) {
    const base = insumo ? insumo.unidade : 'un';
    const qLiq = (l.qtd || 0) * fator(base, l.unidade);
    if (base === 'kg') return { g: qLiq * 1000, aviso: null };
    if (base === 'L') return { g: qLiq * 1000, aviso: 'volume convertido como 1 ml = 1 g' };
    if (insumo && insumo.gUn > 0) return { g: qLiq * insumo.gUn, aviso: null };
    return { g: null, aviso: 'sem peso por unidade cadastrado' };
  }

  /* Valores do rótulo da embalagem (digitados pelo usuário) convertidos para 100 g */
  const ROT_KEYS = ['kcal', 'carb', 'acucarTot', 'acucarAd', 'prot', 'gord', 'sat', 'trans', 'fibra', 'sodio'];
  function rotulo100(ins) {
    const r = ins && ins.rotulo;
    if (!r || !(r.base > 0) || !r.v) return null;
    const o = { nome: 'rótulo da embalagem', fonte: 'rotulo' };
    ROT_KEYS.forEach(k => { const x = r.v[k]; o[k] = x == null || !isFinite(x) ? null : x * 100 / r.base; });
    return o;
  }

  function nutricao(ficha, getInsumo, taco) {
    const keys = ROT_KEYS;
    const tot = {}; keys.forEach(k => { tot[k] = 0; });
    const faltas = {}; keys.forEach(k => { faltas[k] = []; });
    const linhas = [];
    let pesoIng = 0;
    (ficha.ingredientes || []).forEach(l => {
      const ins = getInsumo(l.insumoId);
      const { g, aviso } = gramasLinha(l, ins);
      const rot = rotulo100(ins);
      const t = rot || (ins && ins.tacoId ? taco.get(ins.tacoId) : null);
      const item = { nome: ins ? ins.nome : '(insumo removido)', g, aviso, taco: t, fonte: rot ? 'rotulo' : (t ? 'taco' : null), match: rot ? 'rotulo' : ins ? (ins.tacoMatch || (t ? 'exata' : 'nenhuma')) : 'nenhuma', insumoId: l.insumoId };
      if (g != null) pesoIng += g;
      if (t && g != null) {
        keys.forEach(k => {
          if (t[k] == null) faltas[k].push(item.nome);
          else tot[k] += t[k] * g / 100;
        });
      }
      linhas.push(item);
    });
    const semBase = linhas.filter(x => !x.taco || x.g == null);
    const pesoFinal = ficha.pesoFinal > 0 ? ficha.pesoFinal : pesoIng;
    const por100 = {}; keys.forEach(k => { por100[k] = pesoFinal > 0 ? tot[k] / pesoFinal * 100 : null; });
    return { linhas, tot, por100, faltas, semBase, pesoIng, pesoFinal, usouPesoFinal: ficha.pesoFinal > 0 };
  }

  FT.fmt = fmt;
  FT.calc = { UNIDADES, fator, linha, custoIngredientes, custoEmbalagens, custoLinhaEmb, taxasCanal, resultado, arredondaPreco, precoMetas, precoEmpate, precosSugeridos, pontoEquilibrio, VD, nutricao, gramasLinha, ROT_KEYS, rotulo100 };
})();
