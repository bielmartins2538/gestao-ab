/* Soluções A & B · Armazenamento local (localStorage) e regras de negócio do app.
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
  /* Extras (freelancers): custo do mês = extras por dia × dias no mês × (diária + transporte e refeição por diária) */
  const CAMPOS_EXTRA = ['qtd', 'dias', 'diaria', 'adicional'];
  function custoExtra(d) {
    const n = k => Math.max(0, numOu(d[k], 0));
    return Math.round(n('qtd') * n('dias') * (n('diaria') + n('adicional')) * 100 + 1e-9) / 100;
  }
  const txt = v => v == null ? '' : String(v);
  /* Um arquivo ou uma conta adulterados podem trazer pedaços de HTML em campos que as telas usam sem escapar (ids, tipos, chaves).
   * Fora dos textos que a pessoa digita, os sinais que abrem uma tag viram parecidos, sempre iguais, para as ligações entre os dados não quebrarem. */
  const TEXTO_LIVRE = /^(nome|categoria|porcaoDesc|modoPreparo|telefone|contato|negocio|pacoteNome|obs|observacao|observacoes|alertasLidos|cats|foto)$/;
  const SINAIS = { '<': '‹', '>': '›', '"': '”', "'": '’', '`': '´' };
  const semSinais = v => v.replace(/[<>"'`]/g, x => SINAIS[x]);
  function semHtml(v, k) {
    if (typeof v === 'string') return TEXTO_LIVRE.test(k) ? v : semSinais(v);
    if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) v[i] = semHtml(v[i], k); return v; }
    if (v && typeof v === 'object') Object.keys(v).forEach(c => {
      const x = semHtml(v[c], c), n = /[<>]/.test(c) ? semSinais(c) : c;
      if (n !== c) delete v[c];
      if (n !== c || x !== v[c]) v[n] = x;
    });
    return v;
  }
  const embOk = e => Object.assign(e, { canal: ['salao', 'delivery', 'ambos'].includes(e.canal) ? e.canal : 'ambos', porPedido: e.porPedido === true });
  function higienizar(D, outra) {
    if (!D || typeof D !== 'object' || Array.isArray(D)) return null;
    if (!outra) semHtml(D, '');
    // outras casas do grupo: cada uma é um conjunto completo de dados e passa pela mesma conferência
    if (outra) delete D.casas;
    else if (D.casas !== undefined) {
      const vistos = new Set([D.casaId]);
      D.casas = (Array.isArray(D.casas) ? D.casas : []).map(c => higienizar(c, true)).filter(Boolean);
      D.casas.forEach(c => { if (typeof c.casaId !== 'string' || vistos.has(c.casaId)) c.casaId = uid('casa'); vistos.add(c.casaId); });
      if (!D.casas.length) delete D.casas;
    }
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
      // embalagem fechada do fornecedor (ex.: pacote com 50 un) e fornecedor de costume
      i.pacoteQtd = numOu(i.pacoteQtd, null); if (!(i.pacoteQtd > 0)) { delete i.pacoteQtd; delete i.pacoteNome; } else i.pacoteNome = txt(i.pacoteNome).slice(0, 30) || 'pacote';
      if (i.fornecedorId != null && typeof i.fornecedorId !== 'string') delete i.fornecedorId;
      if (i.outrosFornecedores !== undefined) { i.outrosFornecedores = (Array.isArray(i.outrosFornecedores) ? i.outrosFornecedores : []).filter(x => typeof x === 'string'); if (!i.outrosFornecedores.length) delete i.outrosFornecedores; }
      // estoque mínimo e máximo (opcionais), na unidade de compra
      ['estMin', 'estMax'].forEach(k => { if (i[k] !== undefined && !(numOu(i[k], 0) > 0)) delete i[k]; });
      if (i.tipo === 'embalagem' && i.tacoId) { i.tacoId = null; i.tacoMatch = 'nenhuma'; }
      // id acima de 1000 é do IBGE ou do USDA (tabelas-extra.js): fica guardado mesmo numa página que não carrega essas tabelas
      const t = Number.isInteger(i.tacoId) && ((FT.TACO && FT.TACO.get(i.tacoId)) || i.tacoId > 1000) ? i.tacoId : null;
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
      f.embalagens = linhas(f.embalagens).map(embOk);
    });
    D.combos.forEach(c => {
      c.itens = (Array.isArray(c.itens) ? c.itens : []).filter(x => x && typeof x === 'object').map(x => Object.assign(x, { qtd: numOu(x.qtd, 0) }));
      ['precoSalao', 'precoDelivery', 'vendasMes'].forEach(k => { if (c[k] != null) c[k] = numOu(c[k], null); });
      c.embalagens = linhas(c.embalagens).map(embOk); c.embPropria = c.embPropria === true;
    });
    D.compras = D.compras.filter(c => DATA_OK.test(txt(c.data)) && numOu(c.qtd, 0) > 0 && numOu(c.valorTotal, -1) >= 0).map(c => Object.assign(c, { precoUnit: c.valorTotal / c.qtd }));
    D.cotacoes = D.cotacoes.filter(c => DATA_OK.test(txt(c.data)) && numOu(c.preco != null ? c.preco : c.precoUnit, -1) >= 0);
    D.fornecedores.forEach(f => { if (f.cats !== undefined) { if (Array.isArray(f.cats)) f.cats = f.cats.filter(x => typeof x === 'string'); else delete f.cats; } });
    if (D.cfg.segCats !== undefined) {
      const m = D.cfg.segCats, ok = {};
      if (m && typeof m === 'object' && !Array.isArray(m)) Object.keys(m).forEach(k => { if (Array.isArray(m[k])) ok[k] = m[k].filter(x => typeof x === 'string'); });
      D.cfg.segCats = ok;
    }
    if (D.planoCompras) {
      const p = D.planoCompras, soNum = o => { const r = {}; if (o && typeof o === 'object') Object.keys(o).forEach(k => { if (numOu(o[k], -1) >= 0) r[k] = o[k]; }); return r; };
      if (typeof p !== 'object' || Array.isArray(p)) D.planoCompras = null;
      else { p.qtd = soNum(p.qtd); p.estoque = soNum(p.estoque); p.cats = Array.isArray(p.cats) ? p.cats.filter(x => typeof x === 'string') : []; if (!p.contadoEm || typeof p.contadoEm !== 'object') p.contadoEm = {}; }
    }
    D.despesas.forEach(d => {
      d.valor = numOu(d.valor, 0);
      if (d.tipo === 'extra') { CAMPOS_EXTRA.forEach(k => { d[k] = Math.max(0, numOu(d[k], 0)); }); d.valor = custoExtra(d); }
    });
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
    S.tutorial = 'pendente'; // primeira entrada: o tutorial abre sozinho
    save(); return S;
  }
  /* Recarrega os exemplos de um segmento mantendo metas, taxas e segmentos cadastrados */
  function recarregarExemplos(segId) {
    const cfg = S.cfg, extras = S.segmentosExtra || [], { casas: outras, casaId } = S;
    const seg = FT.demo.SEGMENTOS.concat(extras).find(s => s.id === segId);
    const kit = seg ? (FT.demo.SEGMENTOS.some(s => s.id === segId) ? segId : seg.kit) : segId;
    S = novoEstado(kit);
    S.cfg = Object.assign({}, cfg, { segmento: segId });
    S.segmentosExtra = extras;
    if (casaId) S.casaId = casaId; if (outras) S.casas = outras; // só a casa aberta recebe os exemplos
    save(); return S;
  }
  function limparTudo() { if (soMemoria) return; localStorage.removeItem(KEY); localStorage.removeItem('ft360:etiqueta'); S = null; }
  /* Começar do zero: tira só o que veio dos exemplos (marcado com demo) e mantém o que a pessoa cadastrou.
   * Um insumo de exemplo usado numa ficha ou combo da pessoa fica (vira dela), para a ficha não quebrar.
   * Devolve o que sai e o que fica, para a tela mostrar antes de confirmar. */
  /* Prato modelo de cada tipo de cozinha: o que fica depois do tutorial */
  const MODELO = { sushi: /^temaki de salm/i, pizza: /calabresa/i, lanches: /^x-salada/i, marmitas: /frango grelhado/i, restaurante: /executivo/i, dark: /executivo/i, bar: /mandioca/i, geral: /executivo/i };
  function fichaModelo() {
    if (!S || !S.fichas.length) return null;
    const marcada = S.fichas.find(f => f.modelo); if (marcada) return marcada;
    const seg = segmentoAtual(), re = MODELO[seg.id] || MODELO[seg.kit];
    const demo = S.fichas.filter(f => f.demo);
    return (re && demo.find(f => re.test(f.nome))) || demo.find(f => f.ingredientes.length > 2) || S.fichas[0];
  }
  /* Depois do tutorial: das fichas de exemplo fica só o prato modelo, completo (ingredientes, insumos com preço e
   * fornecedor, embalagens, preços nos dois canais). Combos de exemplo e insumos que ninguém usa saem.
   * Nada que a pessoa cadastrou é apagado. Devolve o que saiu, ou null se não havia o que tirar. */
  function ficarSoModelo() {
    const demoF = S.fichas.filter(f => f.demo);
    if (demoF.length <= 1) return null;
    const mod = fichaModelo(); if (!mod) return null;
    const deles = k => S[k].filter(x => !x.demo);
    const usadasPorCombosDeles = new Set(deles('combos').flatMap(c => c.itens.map(x => x.fichaId)));
    const fichas = S.fichas.filter(f => !f.demo || f.id === mod.id || usadasPorCombosDeles.has(f.id));
    const combos = deles('combos');
    const usados = new Set();
    fichas.forEach(f => f.ingredientes.concat(f.embalagens).forEach(l => usados.add(l.insumoId)));
    combos.forEach(c => (c.embalagens || []).forEach(l => usados.add(l.insumoId)));
    deles('compras').concat(deles('cotacoes')).forEach(c => usados.add(c.insumoId));
    const insumos = S.insumos.filter(i => !i.demo || usados.has(i.id));
    const idsIns = new Set(insumos.map(i => i.id));
    const compras = S.compras.filter(c => idsIns.has(c.insumoId));
    const cotacoes = S.cotacoes.filter(c => idsIns.has(c.insumoId));
    /* fornecedor de costume dos insumos do modelo: o da última compra, ou o da mesma categoria */
    insumos.forEach(i => {
      if (!i.demo || i.fornecedorId) return;
      const ult = compras.filter(c => c.insumoId === i.id).sort((a, b) => b.data.localeCompare(a.data))[0];
      const mesmaCat = S.fornecedores.find(f => f.categoria === i.categoria);
      const fo = ult ? ult.fornecedorId : mesmaCat ? mesmaCat.id : (S.fornecedores.find(f => f.categoria === 'Mercearia') || {}).id;
      if (fo) i.fornecedorId = fo;
    });
    const fornUsados = new Set(compras.concat(cotacoes).map(c => c.fornecedorId).concat(insumos.flatMap(fornecedoresDe)));
    const fornecedores = S.fornecedores.filter(f => !f.demo || fornUsados.has(f.id));
    const saiu = { fichas: S.fichas.length - fichas.length, combos: S.combos.length - combos.length, insumos: S.insumos.length - insumos.length };
    mod.modelo = true;
    Object.assign(S, { fichas, combos, insumos, compras, cotacoes, fornecedores });
    S.alertasLidos = []; S.planoCompras = null;
    save(); return saiu;
  }
  function planoSemDemo() {
    const fichas = S.fichas.filter(f => !f.demo);
    const idsFicha = new Set(fichas.map(f => f.id));
    const combos = S.combos.filter(c => !c.demo).map(c => Object.assign({}, c, { itens: c.itens.filter(i => idsFicha.has(i.fichaId)) }));
    const usados = new Set();
    fichas.forEach(f => (f.ingredientes || []).concat(f.embalagens || []).forEach(l => usados.add(l.insumoId)));
    combos.forEach(c => (c.embalagens || []).forEach(l => usados.add(l.insumoId)));
    const insumos = S.insumos.filter(i => !i.demo || usados.has(i.id));
    const idsIns = new Set(insumos.map(i => i.id));
    const compras = S.compras.filter(c => !c.demo && idsIns.has(c.insumoId));
    const cotacoes = (S.cotacoes || []).filter(c => !c.demo && idsIns.has(c.insumoId));
    const fornUsados = new Set(compras.concat(cotacoes).map(c => c.fornecedorId).concat(insumos.flatMap(fornecedoresDe)));
    const fornecedores = S.fornecedores.filter(f => !f.demo || fornUsados.has(f.id));
    const despesas = S.despesas.filter(d => !d.demo);
    const novo = { fichas, combos, insumos, compras, cotacoes, fornecedores, despesas };
    const sai = {}, fica = {};
    Object.keys(novo).forEach(k => { sai[k] = S[k].length - novo[k].length; fica[k] = novo[k].length; });
    return { novo, sai, fica, nomesFica: fichas.map(f => f.nome).concat(combos.map(c => c.nome), insumos.filter(i => !i.demo).map(i => i.nome)),
      exemplosUsados: insumos.filter(i => i.demo).map(i => i.nome) };
  }
  function semDemo() {
    const p = planoSemDemo();
    const negocio = S.demo && S.cfg.negocio === FT.demo.CFG_PADRAO.negocio ? 'Meu negócio' : S.cfg.negocio;
    Object.assign(S, p.novo, { demo: false, planoCompras: null, alertasLidos: [] });
    S.cfg = Object.assign({}, S.cfg, { negocio });
    ['insumos', 'fichas', 'combos', 'fornecedores'].forEach(k => S[k].forEach(x => { delete x.demo; }));
    save(); return p;
  }

  const get = () => S;

  /* =================== CASAS DO GRUPO ===================
   * S é a casa aberta; as outras ficam em S.casas, cada uma com o conjunto completo de dados dela.
   * Assim todas as telas e contas já enxergam só a casa aberta. O nome da casa é o nome do negócio dela. */
  const nomeDe = D => txt(D.cfg && D.cfg.negocio).trim() || 'Casa sem nome';
  const nomeCasa = () => nomeDe(S);
  function casas() {
    if (!S.casaId) S.casaId = uid('casa');
    return [S].concat(S.casas || []).map(D => ({ id: D.casaId, nome: nomeDe(D), atual: D === S, fichas: D.fichas.length, insumos: D.insumos.length })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }
  function trocarCasa(id) {
    const alvo = (S.casas || []).find(c => c.casaId === id); if (!alvo) return false;
    casas(); // garante o id da casa que está saindo
    const antes = S, outras = S.casas.filter(c => c !== alvo).concat(antes);
    delete antes.casas; alvo.casas = outras; S = alvo;
    save(); return true;
  }
  function excluirCasa(id) {
    if (!S.casas) return;
    S.casas = S.casas.filter(c => c.casaId !== id); if (!S.casas.length) delete S.casas; save();
  }
  /* Cria uma casa e devolve o id. copiar: leva cópia dos insumos e fornecedores.
   * catsFichas e catsInsumos: categorias que saem desta casa e vão para a nova. Insumo que as duas usam fica nas duas;
   * ficha que está num combo que fica aqui também fica nas duas, para o combo não quebrar. */
  function criarCasa({ nome, segmento, copiar, catsFichas = [], catsInsumos = [] }) {
    const clone = x => JSON.parse(JSON.stringify(x));
    casas();
    const cf = new Set(catsFichas), ci = new Set(catsInsumos);
    const usa = (fs, cs) => new Set(fs.flatMap(f => f.ingredientes.concat(f.embalagens)).concat(cs.flatMap(c => c.embalagens || [])).map(l => l.insumoId));
    const vao = S.fichas.filter(f => cf.has(f.categoria)), idsVao = new Set(vao.map(f => f.id));
    const combosVao = S.combos.filter(c => c.itens.length && c.itens.every(i => idsVao.has(i.fichaId)));
    const combosFicam = S.combos.filter(c => !combosVao.includes(c)), presas = new Set(combosFicam.flatMap(c => c.itens.map(i => i.fichaId)));
    const fichasFicam = S.fichas.filter(f => !idsVao.has(f.id) || presas.has(f.id));
    const precisa = usa(vao, combosVao), aindaUsa = usa(fichasFicam, combosFicam);
    const daNova = i => precisa.has(i.id) || ci.has(catInsumo(i));
    const levados = S.insumos.filter(i => copiar || daNova(i)), idsLev = new Set(levados.map(i => i.id));
    const saem = new Set(S.insumos.filter(i => daNova(i) && !aindaUsa.has(i.id)).map(i => i.id));
    const p = S.planoCompras, plano = { periodo: 'semana', deliveryPct: null, qtd: {}, estoque: {}, contadoEm: {}, cats: [] };
    if (p) {
      const leva = (de, para, k) => { if (de && k in de) { para[k] = de[k]; delete de[k]; } };
      saem.forEach(k => { leva(p.estoque, plano.estoque, k); leva(p.contadoEm, plano.contadoEm, k); });
      idsVao.forEach(k => { if (!presas.has(k)) leva(p.qtd, plano.qtd, k); });
    }
    const N = {
      versao: 1, demo: !!S.demo && vao.some(f => f.demo), casaId: uid('casa'), criadoEm: new Date().toISOString(), tutorial: 'feito', alertasLidos: [],
      cfg: Object.assign(clone(S.cfg), { negocio: nome, segmento: segmento || S.cfg.segmento, soCozinha: false, segCats: {}, faturamentoMedio: 0 }),
      segmentosExtra: clone(S.segmentosExtra || []), fichas: clone(vao), combos: clone(combosVao), insumos: clone(levados),
      fornecedores: levados.length ? clone(S.fornecedores) : [],
      compras: S.compras.filter(c => saem.has(c.insumoId)), cotacoes: clone(cotacoes().filter(c => idsLev.has(c.insumoId))), despesas: [], planoCompras: plano
    };
    S.fichas = fichasFicam; S.combos = combosFicam; S.insumos = S.insumos.filter(i => !saem.has(i.id));
    S.compras = S.compras.filter(c => !saem.has(c.insumoId)); S.cotacoes = cotacoes().filter(c => !saem.has(c.insumoId));
    S.casas = (S.casas || []).concat(N);
    save(); return N.casaId;
  }

  /* =================== COTAÇÕES E LISTA DE COMPRAS =================== */
  const cotacoes = () => S.cotacoes || (S.cotacoes = []);
  /* Cotação: preço informado pelo fornecedor. Não muda o custo das fichas (só a compra muda). */
  function registrarCotacao({ data, insumoId, fornecedorId, precoUnit }) {
    const c = { id: uid('cot'), data, insumoId, fornecedorId, precoUnit };
    // corrigir o preço no mesmo dia troca a cotação, não cria outra
    S.cotacoes = cotacoes().filter(x => !(x.data === data && x.insumoId === insumoId && x.fornecedorId === fornecedorId));
    S.cotacoes.push(c); save(); return c;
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
    if (!S.planoCompras) S.planoCompras = { periodo: 'semana', deliveryPct: null, qtd: {}, estoque: {} };
    const p = S.planoCompras;
    p.deliveryPct = S.cfg.mixDeliveryPct || 0; // a parte do delivery vem sempre da Configuração
    p.cats = p.cats || []; p.contadoEm = p.contadoEm || {};
    return p;
  }

  /* ---------- categorias e tipo de cozinha ---------- */
  const semAcento = t => String(t == null ? '' : t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const catInsumo = i => (i.categoria || '').trim() || (i.tipo === 'embalagem' ? 'Embalagens' : 'Sem categoria');
  const ordemPt = (a, b) => a.localeCompare(b, 'pt-BR');
  const categoriasInsumos = () => [...new Set(S.insumos.map(catInsumo))].sort(ordemPt);
  const categoriasFichas = () => [...new Set(S.fichas.map(f => f.categoria).filter(Boolean))].sort(ordemPt);
  /* Palpite de quais categorias do cardápio são de cada cozinha; vale até a pessoa marcar na Configuração */
  const CHUTE = {
    sushi: /sushi|temak|uramak|hossomak|gunkan|sashimi|nigui?ri|hot ?roll|\bjoe\b|tepan|combinado|yakisoba|poke|japon/,
    pizza: /pizza|esfiha|calzone|broto/, lanches: /lanche|hambur|burger|sandu|hot ?dog|porc|batata/, marmitas: /marmit|prato feito|\bfit\b/,
    restaurante: /prato|entrada|executivo|massa|grelh|salada|sobremesa/, bar: /drink|petisco|porc|coxinha|bebida|cerveja|chop|boteco/
  };
  function catsCozinha(segId) {
    const id = segId || S.cfg.segmento, m = S.cfg.segCats || {};
    if (Array.isArray(m[id])) return m[id].filter(c => S.fichas.some(f => f.categoria === c));
    const seg = segmentos().find(x => x.id === id), r = CHUTE[id] || CHUTE[seg && seg.kit];
    return r ? categoriasFichas().filter(c => r.test(semAcento(c))) : [];
  }
  /* "Mostrar só esta cozinha": só vale se houver categoria escolhida, para nunca deixar a tela vazia */
  const soCozinha = () => S.cfg.soCozinha === true && catsCozinha().length > 0;
  /* Devolve a função que diz se uma ficha, um combo ou um insumo é da cozinha escolhida */
  function filtroCozinha() {
    if (!soCozinha()) return () => true;
    const cats = new Set(catsCozinha()), fs = new Set(S.fichas.filter(f => cats.has(f.categoria)).map(f => f.id));
    const cb = c => (c.itens || []).some(i => fs.has(i.fichaId));
    const deles = new Set(), usados = new Set();
    const olha = (x, meu) => (x.ingredientes || []).concat(x.embalagens || []).forEach(l => { usados.add(l.insumoId); if (meu) deles.add(l.insumoId); });
    S.fichas.forEach(f => olha(f, fs.has(f.id))); S.combos.forEach(c => olha(c, cb(c)));
    // insumo que ainda não está em nenhuma ficha continua aparecendo, para não sumir
    return x => x.ingredientes ? fs.has(x.id) : x.itens ? cb(x) : deles.has(x.id) || !usados.has(x.id);
  }

  /* ---------- o que cada fornecedor vende ----------
   * Com categorias marcadas no cadastro, valem elas e os insumos em que ele é o fornecedor de costume.
   * Sem categorias marcadas: o texto "O que fornece" parecido com uma categoria, e o que já foi comprado ou cotado com ele. */
  function catsFornecedor(fo) {
    if (Array.isArray(fo.cats) && fo.cats.length) return fo.cats;
    const ps = semAcento(fo.categoria).split(/[,;/]| e /).map(x => x.trim().replace(/s$/, '')).filter(x => x.length > 2);
    return ps.length ? categoriasInsumos().filter(c => { const a = semAcento(c); return ps.some(x => a.includes(x)); }) : [];
  }
  /* Fornecedores de costume do insumo, o principal primeiro (só os que ainda existem) */
  const fornecedoresDe = ins => [...new Set([ins.fornecedorId].concat(ins.outrosFornecedores || []))].filter(id => id && fornecedor(id));
  function fornece(fo, ins) {
    if (fornecedoresDe(ins).includes(fo.id) || catsFornecedor(fo).some(c => semAcento(c) === semAcento(catInsumo(ins)))) return true;
    if (Array.isArray(fo.cats) && fo.cats.length) return false;
    return S.compras.concat(cotacoes()).some(c => c.fornecedorId === fo.id && c.insumoId === ins.id);
  }

  /* ---------- contagem de estoque ---------- */
  function contar(id, v, data) {
    const p = planoCompras();
    if (v >= 0) { p.estoque[id] = v; p.contadoEm[id] = data; } else { delete p.estoque[id]; delete p.contadoEm[id]; }
    save();
  }
  /* Quanto repor pela contagem: chegou no mínimo, completa até o máximo. Só com o máximo, completa sempre; só com o mínimo, volta ao mínimo. */
  function reporAte(ins) {
    const c = planoCompras().estoque[ins.id], mn = ins.estMin || 0, mx = ins.estMax || 0;
    if (c == null || !(mn || mx)) return 0;
    return c <= (mn || mx) ? (mx || mn) : 0;
  }

  /* ---------- trocar a unidade de compra ----------
   * k = quantas unidades novas há em 1 unidade antiga (1 un = 5 kg: de un para kg, k = 5; de kg para un, k = 1/5).
   * Quantidades × k e preços ÷ k, em tudo que usa o insumo: o custo das fichas e o valor das compras não mudam. */
  function converterUnidade(id, nova, k) {
    const ins = insumo(id); if (!ins || !(k > 0) || !UN_COMPRA.includes(nova)) return false;
    const velha = ins.unidade, x = v => Math.round(v * k * 1e6) / 1e6, limpo = v => Math.round(v * 1e6) / 1e6;
    S.fichas.forEach(f => (f.ingredientes || []).forEach(l => {
      if (l.insumoId !== id) return;
      const q = (l.qtd || 0) * calc.fator(velha, l.unidade) * k, pequena = { kg: 'g', L: 'ml' }[nova];
      if (pequena && q < 1) { l.qtd = limpo(q * 1000); l.unidade = pequena; } else { l.qtd = limpo(q); l.unidade = nova; }
    }));
    S.fichas.concat(S.combos).forEach(f => (f.embalagens || []).forEach(l => { if (l.insumoId === id) l.qtd = x(l.qtd || 0); }));
    S.compras.forEach(c => { if (c.insumoId === id) { c.qtd = c.qtd * k; c.precoUnit = c.valorTotal / c.qtd; } });
    cotacoes().forEach(c => { if (c.insumoId === id) { if (c.precoUnit != null) c.precoUnit /= k; if (c.preco != null) c.preco /= k; } });
    const p = planoCompras(); if (p.estoque[id] != null) p.estoque[id] = x(p.estoque[id]);
    ['pacoteQtd', 'estMin', 'estMax'].forEach(c => { if (ins[c] > 0) ins[c] = x(ins[c]); });
    ins.preco = (ins.preco || 0) / k; ins.unidade = nova;
    save(); return true;
  }
  /* Já existe algo guardado na unidade antiga? */
  const temHistorico = id => fichasQueUsam(id).length > 0 || S.combos.some(c => (c.embalagens || []).some(l => l.insumoId === id)) || S.compras.concat(cotacoes()).some(c => c.insumoId === id) || planoCompras().estoque[id] != null;
  /* Porções previstas no período (fichas e combos): a que o usuário digitou ou, sem isso, a média de vendas do mês proporcional ao período */
  function porcoesPrevistas(f) {
    const p = planoCompras();
    if (p.qtd[f.id] != null) return p.qtd[f.id];
    return Math.round((f.vendasMes || 0) * (DIAS_PERIODO[p.periodo] || 7) / 30);
  }
  const r2 = v => Math.round(v * 100 + 1e-9) / 100;
  /* Lista de compras
   * ingrediente          = porções ÷ rendimento × quantidade bruta da linha (quantidade líquida ÷ (1 − perda))
   * embalagem por prato  = porções × quantidade × parte das vendas no canal da embalagem
   * embalagem por pedido = porções × quantidade × parte do canal ÷ itens por pedido
   * combo                = cada prato do combo × quantidade no combo; o combo é um pedido (embalagem por pedido entra uma vez)
   * mínimo e máximo      = com a contagem no mínimo ou abaixo dele, completa até o máximo (reporAte)
   * comprar              = o maior entre necessário e reposição − contagem (nunca negativo; unidades arredondadas para cima; com embalagem fechada, em pacotes inteiros)
   * custo                = comprar × preço, em centavos; os totais somam os centavos que aparecem na tela */
  function listaCompras() {
    const p = planoCompras(), dlv = Math.min(Math.max((p.deliveryPct || 0) / 100, 0), 1);
    const itensPed = S.cfg.itensPorPedido > 0 ? S.cfg.itensPorPedido : 1;
    const nec = {}, passa = filtroCozinha();
    const soma = (id, v) => { if (insumo(id) && v > 0) nec[id] = (nec[id] || 0) + v; };
    const parte = canal => canal === 'delivery' ? dlv : canal === 'salao' ? 1 - dlv : 1;
    const ingredientes = (f, q) => { const rend = f.rendimento > 0 ? f.rendimento : 1; (f.ingredientes || []).forEach(l => { const ins = insumo(l.insumoId); if (ins) soma(ins.id, calc.linha(l, ins).qBruta * q / rend); }); };
    S.fichas.forEach(f => {
      const q = porcoesPrevistas(f); if (!(q > 0) || !passa(f)) return;
      ingredientes(f, q);
      (f.embalagens || []).forEach(e => soma(e.insumoId, (e.qtd || 0) * q * parte(e.canal) / (e.porPedido ? itensPed : 1)));
    });
    S.combos.forEach(c => {
      const q = porcoesPrevistas(c); if (!(q > 0) || !passa(c)) return;
      embalagensCombo(c).forEach(e => soma(e.insumoId, e.qtd * q * parte(e.canal)));
      (c.itens || []).forEach(it => { const f = ficha(it.fichaId); if (f) ingredientes(f, q * (it.qtd || 0)); });
    });
    // quem tem mínimo ou máximo entra na lista mesmo sem venda prevista
    S.insumos.forEach(i => { if ((i.estMin || i.estMax) && !(i.id in nec) && passa(i)) nec[i.id] = 0; });
    const cats = [...new Set(Object.keys(nec).map(id => catInsumo(insumo(id))))].sort(ordemPt), escolhidas = p.cats.filter(c => cats.includes(c));
    const itens = Object.entries(nec).filter(([id]) => !escolhidas.length || escolhidas.includes(catInsumo(insumo(id)))).map(([id, precisa]) => {
      const ins = insumo(id), contado = p.estoque[id] != null, estoque = p.estoque[id] || 0, repor = reporAte(ins);
      let comprar = Math.max(Math.max(precisa, repor) - estoque, 0);
      comprar = ins.unidade === 'un' ? Math.ceil(comprar - 1e-9) : Math.ceil(comprar * 100 - 1e-9) / 100;
      let pacotes = null;
      if (ins.pacoteQtd > 0 && comprar > 0) { pacotes = Math.ceil(comprar / ins.pacoteQtd - 1e-9); comprar = r2(pacotes * ins.pacoteQtd); }
      const precos = precosPorFornecedor(id), melhor = precos[0] || null;
      const preco = melhor ? melhor.precoUnit : (ins.preco || 0);
      const fornecedorId = melhor ? melhor.fornecedorId : (fornecedoresDe(ins)[0] || null);
      return { ins, precisa, estoque, contado, repor, comprar, pacotes, melhor, precos, preco, fornecedorId, custo: r2(comprar * preco), economia: melhor ? r2(comprar * Math.max((ins.preco || 0) - melhor.precoUnit, 0)) : 0 };
    }).sort((a, b) => a.ins.nome.localeCompare(b.ins.nome, 'pt-BR'));
    return { itens, cats, escolhidas, dias: DIAS_PERIODO[p.periodo] || 7, total: r2(itens.reduce((s, i) => s + i.custo, 0)), economia: r2(itens.reduce((s, i) => s + i.economia, 0)) };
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
    const emb = calc.custoEmbalagens(f, canal, insumo, S.cfg.itensPorPedido);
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
   * O combo é um pedido só.
   * Embalagens de 1 combo = as do próprio combo
   *   + (se não marcou "só as embalagens do combo") as dos pratos: por prato × quantidade do prato;
   *     por pedido (sacola, kit) uma vez só, com a maior quantidade entre os pratos.
   * Custo do combo     = Σ (ingredientes de cada prato × quantidade) + embalagens do canal
   * Preço avulso       = Σ (preço de cada item no canal × quantidade)
   * Desconto/economia  = preço avulso − preço do combo
   * Frete absorvido e taxas incidem uma vez sobre o combo */
  function embalagensCombo(c) {
    const out = [], porPedido = {};
    if (!c.embPropria) (c.itens || []).forEach(it => {
      const f = ficha(it.fichaId); if (!f) return;
      (f.embalagens || []).forEach(e => {
        if (!insumo(e.insumoId)) return;
        if (e.porPedido) { const k = e.insumoId + '|' + e.canal; porPedido[k] = Math.max(porPedido[k] || 0, e.qtd || 0); }
        else out.push({ insumoId: e.insumoId, canal: e.canal, qtd: (e.qtd || 0) * (it.qtd || 0), origem: f.nome });
      });
    });
    Object.entries(porPedido).forEach(([k, q]) => { const [insumoId, canal] = k.split('|'); out.push({ insumoId, canal, qtd: q, origem: 'pedido' }); });
    (c.embalagens || []).forEach(e => { if (insumo(e.insumoId)) out.push({ insumoId: e.insumoId, canal: e.canal, qtd: e.qtd || 0, origem: 'combo' }); });
    return out;
  }
  function comboCalc(c, canal) {
    let ing = 0, avulso = 0, faltaPreco = false;
    const itens = (c.itens || []).map(it => {
      const f = ficha(it.fichaId);
      if (!f) return null;
      const r = fichaCalc(f, canal);
      const p = precoCanal(f, canal);
      if (!(p > 0)) faltaPreco = true;
      ing += r.ingredientes * it.qtd; avulso += (p || 0) * it.qtd;
      return { ficha: f, qtd: it.qtd, cmv: r.cmv, preco: p };
    }).filter(Boolean);
    const emb = embalagensCombo(c).filter(e => e.canal === 'ambos' || e.canal === canal).reduce((s, e) => s + (insumo(e.insumoId).preco || 0) * e.qtd, 0);
    const custo = ing + emb;
    const preco = canal === 'delivery' ? c.precoDelivery : c.precoSalao;
    // o combo é um pedido inteiro: recebe o frete cheio
    const res = calc.resultado({ preco, cmv: custo, cfg: Object.assign({}, S.cfg, { itensPorPedido: 1 }), canal });
    res.itens = itens; res.avulso = avulso; res.faltaPreco = faltaPreco; res.ingredientes = ing; res.embalagens = emb;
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
  const ultimaCompra = insumoId => { const h = historico(insumoId); return h[h.length - 1] || null; };
  /* O preço em uso foi digitado à mão? (diferente do preço da última compra; meio centavo de folga por causa do arredondamento) */
  const precoManual = (ins, ult) => !!(ins && ult) && Math.abs((ins.preco || 0) - ult.precoUnit) >= 0.006;
  /* Entre compras: última compra ÷ compra anterior − 1. É só isto que alimenta o alerta de aumento. */
  function variacaoCompras(insumoId) {
    const h = historico(insumoId);
    if (h.length < 2) return null;
    const a = h[h.length - 2], b = h[h.length - 1];
    if (!(a.precoUnit > 0)) return null;
    return { de: a.precoUnit, para: b.precoUnit, pct: b.precoUnit / a.precoUnit - 1, data: b.data, compraId: b.id, manual: false };
  }
  /* Variação mostrada nas telas: o preço em uso contra a última compra registrada antes dele.
   * Preço digitado à mão: preço digitado ÷ última compra − 1 (não entra no histórico nem no alerta).
   * Preço que veio de compra: última compra ÷ compra anterior − 1. */
  function variacao(insumoId) {
    const ins = insumo(insumoId), ult = ultimaCompra(insumoId);
    if (!precoManual(ins, ult)) return variacaoCompras(insumoId);
    if (!(ult.precoUnit > 0)) return null;
    return { de: ult.precoUnit, para: ins.preco || 0, pct: (ins.preco || 0) / ult.precoUnit - 1, data: ult.data, manual: true };
  }
  function fichasQueUsam(insumoId) {
    return S.fichas.filter(f => (f.ingredientes || []).some(l => l.insumoId === insumoId) || (f.embalagens || []).some(l => l.insumoId === insumoId));
  }
  /* Aumento acumulado: última compra ÷ preço de cerca de 30 dias antes − 1.
   * Referência = a compra mais recente feita até 30 dias antes da última; sem compra tão antiga, a primeira do histórico.
   * Pega a alta que vem aos poucos (vários aumentos pequenos que, cada um, ficam abaixo do limite). */
  const DIAS_ACUMULADO = 30;
  const diasEntre = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
  function variacaoPeriodo(insumoId) {
    const h = historico(insumoId);
    if (h.length < 2) return null;
    const ult = h[h.length - 1];
    let ref = null;
    h.forEach(c => { if (c !== ult && diasEntre(c.data, ult.data) >= DIAS_ACUMULADO) ref = c; });
    if (!ref) ref = h[0];
    if (ref === ult || !(ref.precoUnit > 0)) return null;
    return { de: ref.precoUnit, para: ult.precoUnit, pct: ult.precoUnit / ref.precoUnit - 1, dataDe: ref.data, data: ult.data, dias: diasEntre(ref.data, ult.data), compraId: ult.id, compras: h.filter(c => c.data > ref.data && c.data <= ult.data).length, manual: false };
  }
  /* Alerta: a última compra subiu o limite contra a anterior (tipo 'compra')
   * ou, somando as compras dos últimos 30 dias, passou do limite (tipo 'periodo'). */
  function alertas() {
    const lim = (S.cfg.alertaAumentoPct || 0) / 100;
    const out = [];
    S.insumos.forEach(i => {
      const v = variacaoCompras(i.id), a = variacaoPeriodo(i.id);
      const salto = v && v.pct >= lim, acum = a && a.pct >= lim && a.compras > 1;
      if (!salto && !acum) return;
      const base = salto ? v : a;
      out.push(Object.assign({ insumo: i, fichas: fichasQueUsam(i.id), lido: S.alertasLidos.includes(base.compraId), tipo: salto ? 'compra' : 'periodo', periodo: acum ? a : null, ultimaPct: v ? v.pct : null }, base));
    });
    return out.sort((a, b) => b.data.localeCompare(a.data));
  }

  /* Registra a compra, atualiza o preço do insumo e devolve o impacto nas fichas */
  function registrarCompra({ data, insumoId, fornecedorId, qtd, valorTotal }) {
    const ins = insumo(insumoId);
    const antes = S.fichas.filter(f => fichasQueUsam(insumoId).includes(f)).map(f => ({ f, salao: fichaCalc(f, 'salao'), delivery: fichaCalc(f, 'delivery') }));
    const precoAnterior = ins.preco, anterior = ultimaCompra(insumoId), eraManual = precoManual(ins, anterior);
    const precoUnit = valorTotal / qtd;
    const c = { id: uid('cmp'), data, insumoId, fornecedorId, qtd, valorTotal, precoUnit };
    S.compras.push(c);
    // só a compra mais recente (por data) muda o preço em uso; nota antiga entra no histórico e pronto
    const maisRecente = ultimaCompra(insumoId) === c;
    if (maisRecente) ins.preco = precoUnit;
    save();
    const impacto = antes.map(a => ({ ficha: a.f, antes: a, depois: { salao: fichaCalc(a.f, 'salao'), delivery: fichaCalc(a.f, 'delivery') } }));
    // variação sempre contra a compra anterior registrada, a mesma conta do alerta e das outras telas
    const pct = maisRecente && anterior && anterior.precoUnit > 0 ? precoUnit / anterior.precoUnit - 1 : null;
    return { compra: c, maisRecente, anterior, eraManual, precoAnterior, precoNovo: ins.preco, pct, impacto };
  }
  /* Apaga uma compra. Se o preço em uso era o dela, volta para o da compra anterior; preço digitado à mão não muda. */
  function excluirCompra(id) {
    const c = S.compras.find(x => x.id === id); if (!c) return;
    const ins = insumo(c.insumoId), ult = ultimaCompra(c.insumoId), emUso = ult === c && !precoManual(ins, ult);
    S.compras = S.compras.filter(x => x.id !== id);
    const agora = ultimaCompra(c.insumoId);
    if (emUso && ins && agora) ins.preco = agora.precoUnit;
    save();
  }

  /* ---------- painel ----------
   * Médias ponderadas pelo faturamento estimado: cada ficha pesa preço × vendas por mês.
   * Como todas as partes usam o mesmo peso, CMV + despesas fixas + impostos + taxa + frete + margem = 100%. */
  function medias(canal) {
    // fichas (sem vendas cadastradas pesam como 1) e combos com vendas por mês
    const rs = S.fichas.map(f => ({ f, r: fichaCalc(f, canal), peso: f.vendasMes || 1 }))
      .concat(S.combos.filter(c => c.vendasMes > 0).map(c => ({ c, r: comboCalc(c, canal), peso: c.vendasMes })))
      .filter(x => x.r.valido);
    if (!rs.length) return { n: 0 };
    const pesoTotal = rs.reduce((s, x) => s + x.peso * x.r.preco, 0);
    const media = fn => rs.reduce((s, x) => s + fn(x.r) * x.peso * x.r.preco, 0) / pesoTotal;
    const soFichas = rs.filter(x => x.f);
    const pond = k => media(r => r[k]);
    return {
      n: rs.length,
      cmvPct: pond('cmvPct'), margem: pond('margem'), mcPct: pond('mcPct'),
      opPct: pond('opPct'), impostoPct: pond('impostoPct'), taxaPct: pond('taxaPct'), fretePct: media(r => r.frete / r.preco),
      combos: rs.length - soFichas.length,
      simples: soFichas.length ? { cmvPct: soFichas.reduce((s, x) => s + x.r.cmvPct, 0) / soFichas.length, margem: soFichas.reduce((s, x) => s + x.r.margem, 0) / soFichas.length } : null,
      abaixo: soFichas.filter(x => x.r.abaixoMeta)
    };
  }

  /* As médias do canal em décimos de ponto, fechando em 100,0% na tela.
   * CMV e margem aparecem arredondados igual aos cartões; a sobra do arredondamento fica nas outras partes. */
  function composicaoMedia(m) {
    if (!m || !m.n) return null;
    const d = v => Math.round(v * 1000);
    const o = { cmv: d(m.cmvPct), margem: d(m.margem) };
    const partes = [['op', m.opPct], ['imposto', m.impostoPct], ['taxa', m.taxaPct], ['frete', m.fretePct]].filter(x => x[1] > 0).map(([k, v]) => ({ k, x: v * 1000, v: Math.floor(v * 1000 + 1e-6) }));
    let falta = 1000 - o.cmv - o.margem - partes.reduce((s, p) => s + p.v, 0);
    partes.sort((a, b) => (b.x - b.v) - (a.x - a.v));
    for (let i = 0; falta > 0 && partes.length; i = (i + 1) % partes.length) { partes[i].v++; falta--; }
    for (let i = partes.length - 1; falta < 0 && i >= 0; i--) { partes[i].v--; falta++; }
    partes.forEach(p => { o[p.k] = p.v; });
    Object.keys(o).forEach(k => { o[k] /= 1000; });
    return o;
  }

  /* Margem de contribuição média ponderada pelo mix: (1 − d) × MC salão + d × MC delivery */
  function equilibrio() {
    const despesas = S.despesas.reduce((s, d) => s + (d.valor || 0), 0);
    const ms = medias('salao'), md = medias('delivery');
    const d = (S.cfg.mixDeliveryPct || 0) / 100;
    let mcPct = null;
    if (ms.n && md.n) mcPct = (1 - d) * ms.mcPct + d * md.mcPct;
    else if (ms.n) mcPct = ms.mcPct; else if (md.n) mcPct = md.mcPct;
    // a margem (lucro) média do mesmo mix: é a margem de contribuição menos a parte das despesas fixas usada nas fichas
    const margem = ms.n && md.n ? (1 - d) * ms.margem + d * md.margem : ms.n ? ms.margem : md.n ? md.margem : null;
    const pe = calc.pontoEquilibrio({ despesas, mcPct, dias: S.cfg.diasMes, ticket: S.cfg.ticketMedio });
    const opSugerido = S.cfg.faturamentoMedio > 0 ? despesas / S.cfg.faturamentoMedio : null;
    return Object.assign(pe, { despesas, mcPct, mcSalao: ms.mcPct, mcDelivery: md.mcPct, margem, margemSalao: ms.margem, margemDelivery: md.margem, d, opSugerido });
  }

  /* Faturamento que as fichas e combos indicam: Σ vendas por mês × preço médio do canal.
   * Preço médio = (1 − delivery%) × preço salão + delivery% × preço delivery; com preço num canal só, vale esse. */
  function faturamentoEstimado() {
    const d = (S.cfg.mixDeliveryPct || 0) / 100;
    let valor = 0, com = 0, sem = 0;
    const conta = (x, vendas) => {
      const ps = x.precoSalao > 0 ? x.precoSalao : null, pd = x.precoDelivery > 0 ? x.precoDelivery : null;
      if (!ps && !pd) return;
      if (!(vendas > 0)) { sem++; return; }
      com++; valor += vendas * (ps && pd ? (1 - d) * ps + d * pd : ps || pd);
    };
    S.fichas.forEach(f => conta(f, f.vendasMes));
    S.combos.forEach(c => { if (c.vendasMes > 0) conta(c, c.vendasMes); });
    return { valor, com, sem };
  }

  function segmentos() { return FT.demo.SEGMENTOS.concat(S ? (S.segmentosExtra || []) : []); }
  function segmentoAtual() { return segmentos().find(s => s.id === S.cfg.segmento) || segmentos()[0]; }

  FT.store = { casas, nomeCasa, trocarCasa, criarCasa, excluirCasa, fornecedoresDe, custoExtra, modoExterno, substituir, cotacoes, registrarCotacao, precosPorFornecedor, planoCompras, porcoesPrevistas, listaCompras, contar, reporAte, converterUnidade, temHistorico, catInsumo, categoriasInsumos, categoriasFichas, catsCozinha, soCozinha, filtroCozinha, catsFornecedor, fornece, DIAS_PERIODO, KEY, uid, load, emMemoria, save, get, iniciar, recarregarExemplos, limparTudo, semDemo, planoSemDemo, fichaModelo, ficarSoModelo, insumo, ficha, fornecedor, upsert, remove,
    precoCanal, fichaCalc, status, comboCalc, historico, variacao, variacaoPeriodo, embalagensCombo, faturamentoEstimado, ultimaCompra, fichasQueUsam, alertas, registrarCompra, excluirCompra, medias, composicaoMedia, equilibrio, segmentos, segmentoAtual };
})();
