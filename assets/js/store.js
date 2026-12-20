/* Gestão A & B · Armazenamento local (localStorage) e regras de negócio do app.
 * Não há servidor neste protótipo: tudo fica salvo apenas neste navegador.
 */
(function () {
  const KEY = 'ft360:v1';
  const { calc } = FT;

  const uid = p => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  function novoEstado(segId) {
    const d = FT.demo.montar(segId);
    return Object.assign({ versao: 1, demo: true, cfg: Object.assign({}, FT.demo.CFG_PADRAO, { segmento: segId }), segmentosExtra: [], alertasLidos: [], criadoEm: new Date().toISOString() }, d);
  }

  let S = null;
  let soMemoria = false;
  /* Usado pelo site: carrega um kit de demonstração só na memória, sem tocar nos dados salvos */
  function emMemoria(segId) { soMemoria = true; S = novoEstado(segId); return S; }
  /* Modo suporte: dados de outra conta só na memória desta aba; cada gravação vai para aoSalvar (nunca para o armazenamento deste navegador) */
  let aoSalvar = null;
  function modoExterno(dados, fn) {
    soMemoria = true; aoSalvar = fn;
    S = higienizar(dados) || higienizar({ versao: 1, demo: false, cfg: Object.assign({}, FT.demo.CFG_PADRAO, { negocio: 'Meu negócio' }), criadoEm: new Date().toISOString() });
    return S;
  }
  /* Confere os dados lidos do aparelho ou da nuvem antes de usar.
   * Corrige tipos (texto onde devia ser número, unidade inválida, foto que não é imagem) para que
   * dados adulterados não quebrem as telas nem injetem HTML. Dados normais passam sem mudança. */
  const LISTAS = ['fichas', 'insumos', 'compras', 'cotacoes', 'fornecedores', 'combos', 'despesas', 'alertasLidos', 'segmentosExtra'];
  const UN_COMPRA = ['kg', 'L', 'un'];
  const UN_USO = ['g', 'kg', 'ml', 'L', 'un'];
  const FOTO_OK = /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/;
  const DATA_OK = /^\d{4}-\d{2}-\d{2}/;
  const numOu = (v, padrao) => typeof v === 'number' && isFinite(v) ? v : padrao;
  const txt = v => v == null ? '' : String(v);
  function higienizar(D) {
    if (!D || typeof D !== 'object' || Array.isArray(D)) return null;
    LISTAS.forEach(k => { if (!Array.isArray(D[k])) D[k] = []; });
    LISTAS.forEach(k => { if (k !== 'alertasLidos') D[k] = D[k].filter(x => x && typeof x === 'object' && !Array.isArray(x)); });
    D.alertasLidos = D.alertasLidos.filter(x => typeof x === 'string');
    if (!D.cfg || typeof D.cfg !== 'object' || Array.isArray(D.cfg)) D.cfg = {};
    Object.keys(FT.demo.CFG_PADRAO).forEach(k => {
      const p = FT.demo.CFG_PADRAO[k];
      if (typeof p === 'number') D.cfg[k] = numOu(D.cfg[k], p);
      else if (D.cfg[k] === undefined) D.cfg[k] = p;
      else if (typeof p === 'string') D.cfg[k] = txt(D.cfg[k]);
    });
    D.insumos.forEach(i => {
      if (!UN_COMPRA.includes(i.unidade)) i.unidade = 'un';
      i.preco = numOu(i.preco, 0); i.gUn = numOu(i.gUn, null);
      const t = Number.isInteger(i.tacoId) && FT.TACO && FT.TACO.get(i.tacoId) ? i.tacoId : null;
      i.tacoId = t; if (!['exata', 'aproximada', 'automatica', 'manual', 'nenhuma'].includes(i.tacoMatch)) i.tacoMatch = t ? 'manual' : 'nenhuma';
      if (i.rotulo) {
        const r = i.rotulo, ok = r && typeof r === 'object' && numOu(r.base, 0) > 0 && r.v && typeof r.v === 'object';
        if (!ok) delete i.rotulo;
        else { const v = {}; FT.calc.ROT_KEYS.forEach(k => { v[k] = numOu(r.v[k], null); }); i.rotulo = { base: r.base, v }; if (v.kcal == null) delete i.rotulo; }
      }
    });
    /* Insumos ainda sem TACO: liga ao alimento mais parecido (marcado como automático; o cliente pode trocar) */
    if (FT.tacoAuto) FT.tacoAuto.aplicar(D.insumos);
    const linhas = l => (Array.isArray(l) ? l : []).filter(x => x && typeof x === 'object').map(x => { x.qtd = numOu(x.qtd, 0); if (x.perda !== undefined) x.perda = numOu(x.perda, 0); if (x.unidade !== undefined && !UN_USO.includes(x.unidade)) delete x.unidade; return x; });
    D.fichas.forEach(f => {
      if (f.foto != null && !(typeof f.foto === 'string' && FOTO_OK.test(f.foto))) f.foto = null;
      ['rendimento', 'pesoFinal', 'vendasMes', 'precoSalao', 'precoDelivery'].forEach(k => { if (f[k] != null) f[k] = numOu(f[k], null); });
      if (!(f.rendimento > 0)) f.rendimento = 1;
      f.ingredientes = linhas(f.ingredientes);
      f.embalagens = linhas(f.embalagens).map(e => Object.assign(e, { canal: ['salao', 'delivery', 'ambos'].includes(e.canal) ? e.canal : 'ambos' }));
    });
    D.combos.forEach(c => { c.itens = (Array.isArray(c.itens) ? c.itens : []).filter(x => x && typeof x === 'object').map(x => Object.assign(x, { qtd: numOu(x.qtd, 0) })); ['precoSalao', 'precoDelivery'].forEach(k => { if (c[k] != null) c[k] = numOu(c[k], null); }); });
    D.compras = D.compras.filter(c => DATA_OK.test(txt(c.data)) && numOu(c.qtd, 0) > 0 && numOu(c.valorTotal, -1) >= 0).map(c => Object.assign(c, { precoUnit: c.valorTotal / c.qtd }));
    D.cotacoes = D.cotacoes.filter(c => DATA_OK.test(txt(c.data)) && numOu(c.preco != null ? c.preco : c.precoUnit, -1) >= 0);
    D.despesas.forEach(d => { d.valor = numOu(d.valor, 0); });
    return D;
  }
  function load() {
    try { S = higienizar(JSON.parse(localStorage.getItem(KEY))); } catch (e) { S = null; }
    return S;
  }
  function save() {
    if (soMemoria) { if (aoSalvar) aoSalvar(S); return true; }
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch (e) { alert('Não foi possível salvar: o armazenamento do navegador está cheio. Tente usar fotos menores.'); return false; }
    if (FT.nuvem && FT.nuvem.usuario) FT.nuvem.agendar(S);
    return true;
  }
  /* Troca os dados do aparelho pelos que vieram da conta na nuvem (sem reenviar) */
  function substituir(dados) {
    S = higienizar(dados);
    if (soMemoria) return S;
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* sem espaço: segue só na memória */ }
    return S;
  }
  /* segExtra: segmento cadastrado pelo usuário { id, nome, emoji, kit } */
  function iniciar(segId, segExtra) {
    const kitSeg = segExtra ? segExtra.kit : segId;
    S = novoEstado(kitSeg);
    if (segExtra) { S.segmentosExtra.push(segExtra); }
    S.cfg.segmento = segId;
    save(); return S;
  }
  /* Recarrega os exemplos de um segmento mantendo metas, taxas e segmentos cadastrados */
  function recarregarExemplos(segId) {
    const cfg = S.cfg, extras = S.segmentosExtra || [];
    const seg = FT.demo.SEGMENTOS.concat(extras).find(s => s.id === segId);
    const kit = seg ? (FT.demo.SEGMENTOS.some(s => s.id === segId) ? segId : seg.kit) : segId;
    S = novoEstado(kit);
    S.cfg = Object.assign({}, cfg, { segmento: segId });
    S.segmentosExtra = extras;
    save(); return S;
  }
  function limparTudo() { if (soMemoria) return; localStorage.removeItem(KEY); S = null; }
  /* Começa do zero, mantendo configurações e segmento */
  function semDemo() {
    const cfg = Object.assign({}, S.cfg, { negocio: 'Meu negócio' });
    S = { versao: 1, demo: false, cfg, segmentosExtra: S.segmentosExtra || [], alertasLidos: [], insumos: [], fichas: [], combos: [], fornecedores: [], compras: [], cotacoes: [], despesas: [], criadoEm: new Date().toISOString() };
    save();
  }

  const get = () => S;

  /* =================== COTAÇÕES E LISTA DE COMPRAS =================== */
  const cotacoes = () => S.cotacoes || (S.cotacoes = []);
  /* Cotação: preço informado pelo fornecedor. Não muda o custo das fichas (só a compra muda). */
  function registrarCotacao({ data, insumoId, fornecedorId, precoUnit }) {
    const c = { id: uid('cot'), data, insumoId, fornecedorId, precoUnit };
    cotacoes().push(c); save(); return c;
  }
  /* Último preço de cada fornecedor para um insumo, vindo de compra ou de cotação, do mais barato ao mais caro */
  function precosPorFornecedor(insumoId) {
    const m = {};
    const por = (c, origem) => {
      if (c.insumoId !== insumoId || !c.fornecedorId || !fornecedor(c.fornecedorId) || !(c.precoUnit >= 0)) return;
      const a = m[c.fornecedorId];
      if (!a || c.data > a.data || (c.data === a.data && origem === 'cotação')) m[c.fornecedorId] = { fornecedorId: c.fornecedorId, precoUnit: c.precoUnit, data: c.data, origem, id: c.id };
    };
    S.compras.forEach(c => por(c, 'compra'));
    cotacoes().forEach(c => por(c, 'cotação'));
    return Object.values(m).sort((a, b) => a.precoUnit - b.precoUnit);
  }
  const DIAS_PERIODO = { semana: 7, quinzena: 15, mes: 30 };
  function planoCompras() {
    if (!S.planoCompras) S.planoCompras = { periodo: 'semana', deliveryPct: 50, qtd: {}, estoque: {} };
    return S.planoCompras;
  }
  /* Porções previstas no período: a que o usuário digitou ou, sem isso, a média de vendas do mês proporcional ao período */
  function porcoesPrevistas(f) {
    const p = planoCompras();
    if (p.qtd[f.id] != null) return p.qtd[f.id];
    return Math.round((f.vendasMes || 0) * (DIAS_PERIODO[p.periodo] || 7) / 30);
  }
  /* Lista de compras
   * ingrediente = porções ÷ rendimento × quantidade bruta da linha (quantidade líquida ÷ (1 − perda))
   * embalagem   = porções × quantidade × parte das vendas no canal da embalagem
   * comprar     = necessário − estoque (nunca negativo; unidades arredondadas para cima) */
  function listaCompras() {
    const p = planoCompras(), dlv = Math.min(Math.max((p.deliveryPct || 0) / 100, 0), 1);
    const nec = {};
    S.fichas.forEach(f => {
      const q = porcoesPrevistas(f); if (!(q > 0)) return;
      const rend = f.rendimento > 0 ? f.rendimento : 1;
      (f.ingredientes || []).forEach(l => { const ins = insumo(l.insumoId); if (ins) nec[ins.id] = (nec[ins.id] || 0) + calc.linha(l, ins).qBruta * q / rend; });
      (f.embalagens || []).forEach(e => { if (!insumo(e.insumoId)) return; const parte = e.canal === 'delivery' ? dlv : e.canal === 'salao' ? 1 - dlv : 1; nec[e.insumoId] = (nec[e.insumoId] || 0) + (e.qtd || 0) * q * parte; });
    });
    const itens = Object.entries(nec).filter(([, v]) => v > 0).map(([id, precisa]) => {
      const ins = insumo(id), estoque = p.estoque[id] || 0;
      let comprar = Math.max(precisa - estoque, 0);
      comprar = ins.unidade === 'un' ? Math.ceil(comprar - 1e-9) : Math.ceil(comprar * 100 - 1e-9) / 100;
      const precos = precosPorFornecedor(id), melhor = precos[0] || null;
      const preco = melhor ? melhor.precoUnit : (ins.preco || 0);
      return { ins, precisa, estoque, comprar, melhor, precos, preco, custo: comprar * preco, economia: melhor ? comprar * Math.max((ins.preco || 0) - melhor.precoUnit, 0) : 0 };
    }).sort((a, b) => a.ins.nome.localeCompare(b.ins.nome, 'pt-BR'));
    return { itens, dias: DIAS_PERIODO[p.periodo] || 7, total: itens.reduce((s, i) => s + i.custo, 0), economia: itens.reduce((s, i) => s + i.economia, 0) };
  }
  const insumo = id => S.insumos.find(x => x.id === id) || null;
  const ficha = id => S.fichas.find(x => x.id === id) || null;
  const fornecedor = id => S.fornecedores.find(x => x.id === id) || null;

  function upsert(col, obj) {
    const arr = S[col];
    const i = arr.findIndex(x => x.id === obj.id);
    if (i >= 0) arr[i] = obj; else arr.push(obj);
    save(); return obj;
  }
  function remove(col, id) { S[col] = S[col].filter(x => x.id !== id); save(); }

  /* ---------- cálculos por ficha ---------- */
  function precoCanal(f, canal) { return canal === 'delivery' ? f.precoDelivery : f.precoSalao; }

  function fichaCalc(f, canal) {
    const ing = calc.custoIngredientes(f, insumo);
    const emb = calc.custoEmbalagens(f, canal, insumo);
    const cmv = ing.porPorcao + emb;
    const preco = precoCanal(f, canal);
    const res = calc.resultado({ preco, cmv, cfg: S.cfg, canal });
    res.ingredientes = ing.porPorcao; res.ingredientesTotal = ing.total; res.embalagens = emb;
    res.vende = preco > 0;
    // duas metas: margem mínima e CMV máximo (o CMV % não pode passar do máximo desejado)
    const metaM = S.cfg.metaMargem / 100, cmvMax = (S.cfg.metaCMV || 0) / 100;
    res.margemBaixa = res.valido && res.margem < metaM;
    res.cmvAlto = res.valido && cmvMax > 0 && res.cmvPct > cmvMax + 1e-9;
    res.cmvMax = cmvMax;
    res.abaixoMeta = res.margemBaixa || res.cmvAlto;
    res.prejuizo = res.valido && res.lucro < 0;
    res.sugeridoMeta = calc.arredondaPreco(calc.precoMetas(res, metaM, cmvMax));
    return res;
  }

  function status(res) {
    if (!res.vende) return { id: 'nv', rotulo: 'Não vendido', icone: '–' };
    if (res.prejuizo) return { id: 'ruim', rotulo: 'Prejuízo', icone: '✕' };
    if (res.cmvAlto && !res.margemBaixa) return { id: 'atencao', rotulo: 'CMV alto', icone: '!' };
    if (res.abaixoMeta) return { id: 'atencao', rotulo: 'Abaixo da meta', icone: '!' };
    return { id: 'ok', rotulo: 'Na meta', icone: '✓' };
  }

  /* ---------- combos ----------
   * Custo do combo     = Σ (CMV de cada item no canal × quantidade)
   * Preço avulso       = Σ (preço de cada item no canal × quantidade)
   * Desconto/economia  = preço avulso − preço do combo
   * Frete absorvido e taxas incidem uma vez sobre o combo */
  function comboCalc(c, canal) {
    let custo = 0, avulso = 0, faltaPreco = false;
    const itens = (c.itens || []).map(it => {
      const f = ficha(it.fichaId);
      if (!f) return null;
      const r = fichaCalc(f, canal);
      const p = precoCanal(f, canal);
      if (!(p > 0)) faltaPreco = true;
      custo += r.cmv * it.qtd; avulso += (p || 0) * it.qtd;
      return { ficha: f, qtd: it.qtd, cmv: r.cmv, preco: p };
    }).filter(Boolean);
    const preco = canal === 'delivery' ? c.precoDelivery : c.precoSalao;
    // o combo é um pedido inteiro: recebe o frete cheio
    const res = calc.resultado({ preco, cmv: custo, cfg: Object.assign({}, S.cfg, { itensPorPedido: 1 }), canal });
    res.itens = itens; res.avulso = avulso; res.faltaPreco = faltaPreco;
    res.desconto = preco > 0 ? avulso - preco : null;
    res.descontoPct = preco > 0 && avulso > 0 ? res.desconto / avulso : null;
    res.abaixoMeta = res.valido && res.margem < S.cfg.metaMargem / 100;
    res.prejuizo = res.valido && res.lucro < 0;
    res.vende = preco > 0;
    res.sugeridoMeta = calc.arredondaPreco(res.sugerido(S.cfg.metaMargem / 100));
    return res;
  }

  /* ---------- compras e alertas ---------- */
  function historico(insumoId) {
    return S.compras.filter(c => c.insumoId === insumoId).sort((a, b) => a.data.localeCompare(b.data) || 0);
  }
  /* Variação = (último preço ÷ preço da compra anterior) − 1 */
  function variacao(insumoId) {
    const h = historico(insumoId);
    if (h.length < 2) return null;
    const a = h[h.length - 2], b = h[h.length - 1];
    return { de: a.precoUnit, para: b.precoUnit, pct: b.precoUnit / a.precoUnit - 1, data: b.data, compraId: b.id };
  }
  function fichasQueUsam(insumoId) {
    return S.fichas.filter(f => (f.ingredientes || []).some(l => l.insumoId === insumoId) || (f.embalagens || []).some(l => l.insumoId === insumoId));
  }
  function alertas() {
    const lim = (S.cfg.alertaAumentoPct || 0) / 100;
    const out = [];
    S.insumos.forEach(i => {
      const v = variacao(i.id);
      if (v && v.pct >= lim) out.push(Object.assign({ insumo: i, fichas: fichasQueUsam(i.id), lido: S.alertasLidos.includes(v.compraId) }, v));
    });
    return out.sort((a, b) => b.data.localeCompare(a.data));
  }

  /* Registra a compra, atualiza o preço do insumo e devolve o impacto nas fichas */
  function registrarCompra({ data, insumoId, fornecedorId, qtd, valorTotal }) {
    const ins = insumo(insumoId);
    const antes = S.fichas.filter(f => fichasQueUsam(insumoId).includes(f)).map(f => ({ f, salao: fichaCalc(f, 'salao'), delivery: fichaCalc(f, 'delivery') }));
    const precoAnterior = ins.preco;
    const precoUnit = valorTotal / qtd;
    const c = { id: uid('cmp'), data, insumoId, fornecedorId, qtd, valorTotal, precoUnit };
    S.compras.push(c);
    // o preço do insumo passa a ser o da compra mais recente (por data)
    const h = historico(insumoId);
    ins.preco = h[h.length - 1].precoUnit;
    save();
    const impacto = antes.map(a => ({ ficha: a.f, antes: a, depois: { salao: fichaCalc(a.f, 'salao'), delivery: fichaCalc(a.f, 'delivery') } }));
    return { compra: c, precoAnterior, precoNovo: ins.preco, pct: precoAnterior > 0 ? ins.preco / precoAnterior - 1 : null, impacto };
  }

  /* ---------- painel ---------- */
  function medias(canal) {
    const rs = S.fichas.map(f => ({ f, r: fichaCalc(f, canal) })).filter(x => x.r.valido);
    if (!rs.length) return { n: 0 };
    const pesoTotal = rs.reduce((s, x) => s + (x.f.vendasMes || 1) * x.r.preco, 0);
    const pond = k => rs.reduce((s, x) => s + x.r[k] * (x.f.vendasMes || 1) * x.r.preco, 0) / pesoTotal;
    return {
      n: rs.length,
      cmvPct: pond('cmvPct'), margem: pond('margem'), mcPct: pond('mcPct'),
      simples: { cmvPct: rs.reduce((s, x) => s + x.r.cmvPct, 0) / rs.length, margem: rs.reduce((s, x) => s + x.r.margem, 0) / rs.length },
      abaixo: rs.filter(x => x.r.abaixoMeta)
    };
  }

  /* Margem de contribuição média ponderada pelo mix: (1 − d) × MC salão + d × MC delivery */
  function equilibrio() {
    const despesas = S.despesas.reduce((s, d) => s + (d.valor || 0), 0);
    const ms = medias('salao'), md = medias('delivery');
    const d = (S.cfg.mixDeliveryPct || 0) / 100;
    let mcPct = null;
    if (ms.n && md.n) mcPct = (1 - d) * ms.mcPct + d * md.mcPct;
    else if (ms.n) mcPct = ms.mcPct; else if (md.n) mcPct = md.mcPct;
    const pe = calc.pontoEquilibrio({ despesas, mcPct, dias: S.cfg.diasMes, ticket: S.cfg.ticketMedio });
    const opSugerido = S.cfg.faturamentoMedio > 0 ? despesas / S.cfg.faturamentoMedio : null;
    return Object.assign(pe, { despesas, mcPct, mcSalao: ms.mcPct, mcDelivery: md.mcPct, d, opSugerido });
  }

  function segmentos() { return FT.demo.SEGMENTOS.concat(S ? (S.segmentosExtra || []) : []); }
  function segmentoAtual() { return segmentos().find(s => s.id === S.cfg.segmento) || segmentos()[0]; }

  FT.store = { modoExterno, substituir, cotacoes, registrarCotacao, precosPorFornecedor, planoCompras, porcoesPrevistas, listaCompras, DIAS_PERIODO, KEY, uid, load, emMemoria, save, get, iniciar, recarregarExemplos, limparTudo, semDemo, insumo, ficha, fornecedor, upsert, remove,
    precoCanal, fichaCalc, status, comboCalc, historico, variacao, fichasQueUsam, alertas, registrarCompra, medias, equilibrio, segmentos, segmentoAtual };
})();
