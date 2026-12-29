/* Soluções A & B · Ligação automática dos insumos com a TACO
 * Procura o alimento da TACO mais parecido com o nome do insumo. Regras:
 * - a palavra principal do alimento da TACO (ex.: "Salmão" em "Salmão, sem pele, fresco, cru") precisa aparecer no insumo;
 * - entre os candidatos, vale o que tem mais palavras em comum; empate: o cru/in natura, depois o nome mais curto;
 * - formas de preparo (cozido, frito, suco, conserva...) só contam se o insumo disser isso.
 * Sem candidato razoável, fica sem ligação (melhor que uma ligação errada). Tilápia e panko não têm igual na TACO: ficam sem ligação.
 * O resultado é marcado como "automática": aparece para o cliente conferir e pode ser trocado no cadastro do insumo.
 */
(function () {
  window.FT = window.FT || {};
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const tokens = s => norm(s).replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(t => t.length > 1 && !/^\d/.test(t) && !PARE.has(t));
  const PARE = new Set(['de', 'da', 'do', 'das', 'dos', 'em', 'para', 'kg', 'un', 'ml', 'lt', 'pct', 'pacote', 'cx', 'caixa', 'balde', 'lata', 'saco', 'fardo',
    'tipo', 'unidade', 'unid', 'metade', 'kilo', 'gramas', 'grama', 'marca', 'especial', 'premium', 'extra', 'casa', 'nosso', 'nossa']);
  const PREPARO = new Set(['cozido', 'cozida', 'frito', 'frita', 'fritas', 'assado', 'assada', 'grelhado', 'grelhada', 'refogado', 'refogada', 'torrado', 'torrada', 'suco', 'polpa',
    'conserva', 'enlatada', 'enlatado', 'industrializado', 'industrializada', 'po', 'doce', 'cozida/10minutos', 'chips', 'farofa', 'pre', 'empanado', 'empanada', 'molho', 'congelada', 'congelado',
    'salgado', 'salgada', 'achocolatado', 'dietetico', 'desnatado', 'barra', 'extrato', 'pure', 'salada', 'escabeche', 'drenada']);
  const CRU = new Set(['cru', 'crua', 'cruas', 'crus', 'natura', 'fresco', 'fresca']);

  /* Primeiro: nomes que precisam de uma regra própria antes do bloqueio abaixo */
  const PRIORIDADE = [
    [/\bcarne seca\b|\bcharque\b/, 'carne bovina charque cru'], [/\bmolho de tomate\b|\bmolho tomate\b/, 'tomate molho industrializado'],
    [/\bfarofa\b/, 'mandioca farofa temperada'], [/\bpao de (hamburguer|hot ?dog|forma|sanduiche|lanche|batata)\b|\bpao brioche\b|\bbisnaguinha\b/, 'pao trigo forma'], [/\bpao de queijo\b/, 'pao queijo cru'], [/\bpao\b/, 'pao trigo frances'], [/\bpepperoni\b|\bsalame\b/, 'salame'], [/\bshoyu\b/, 'shoyu'], [/\bsashimi\b.*\bsalmao\b/, 'salmao sem pele fresco cru']
  ];
  /* Preparos, misturas e peças prontas: a TACO não tem, e o ingrediente principal sozinho daria um valor errado */
  const BLOQUEIO = /\b(panko|farinha de rosca|pimenta|vinagre|sorvete|calda|cobertura|massa|recheio|recehio|pasta|mix|empanad[oa]|seco|molho|niguiri|nigueri|hossomaki|uramaki|joe|kioto|hot|peca|tempura|creme de|sonho|nutella|crocante)\b/;
  /* Nomes de cozinha → termos da TACO (a mesma coisa ou o mais parecido que a TACO tem) */
  const SINONIMOS = [
    [/\bmu(c|ss|z)arela\b|\bmozzarella\b/, 'queijo mozarela'], [/\bparmesao\b/, 'queijo parmesao'], [/\bcatupiry\b|\brequeijao\b/, 'queijo requeijao cremoso'],
    [/\bcream cheese\b/, 'queijo requeijao cremoso'], [/\bqueijo prato\b|\bqueijo coalho\b|\bqueijo colaho\b|\bcheddar\b|\bprovolone\b/, 'queijo prato'],
    [/\bfile de frango\b|\bpeito de frango\b|\bsassami\b|\bfrango\b.*\bpeito\b/, 'frango peito sem pele cru'], [/\bcoxa de frango\b|\bsobrecoxa\b/, 'frango coxa sem pele crua'],
    [/\bfrango\b/, 'frango inteiro sem pele cru'], [/\bfeijao\b/, 'feijao carioca cru'], [/\bazeitona preta\b/, 'azeitona preta conserva'], [/\bazeitona\b/, 'azeitona verde conserva'],
    [/\bgoiabada\b/, 'goiaba doce pasta'], [/\bcoca\b|\brefrigerante de cola\b/, 'refrigerante tipo cola'], [/\btonica\b/, 'refrigerante tipo agua tonica'], [/\bguarana\b/, 'refrigerante tipo guarana'],
    [/\bfile mignon\b/, 'carne bovina contra file sem gordura cru'], [/\bcontra ?file\b/, 'carne bovina contra file sem gordura cru'],
    [/\bcoxao mole\b/, 'carne bovina coxao mole sem gordura cru'], [/\bcoxao duro\b/, 'carne bovina coxao duro sem gordura cru'],
    [/\bpatinho\b/, 'carne bovina patinho sem gordura cru'], [/\bmaminha\b/, 'carne bovina maminha crua'], [/\balcatra\b/, 'carne bovina alcatra sem gordura crua'],
    [/\bpicanha\b/, 'carne bovina picanha sem gordura crua'], [/\bfraldinha\b/, 'carne bovina fraldinha com gordura crua'], [/\bcupim\b/, 'carne bovina cupim cru'],
    [/\bmusculo\b/, 'carne bovina musculo sem gordura cru'], [/\bacem\b/, 'carne bovina acem sem gordura cru'], [/\bcarne moida\b/, 'carne bovina acem moido cru'],
    [/\bcarne seca\b|\bcharque\b/, 'carne bovina charque cru'], [/\bcarne\b/, 'carne bovina'],
    [/\bbacon\b|\btoucinho\b|\bpanceta\b/, 'toucinho cru'], [/\bcalabresa\b|\blinguica\b/, 'linguica porco crua'], [/\blombo\b|\blombinho\b/, 'porco lombo cru'],
    [/\bpresunto\b/, 'presunto sem capa de gordura'],
    [/\bovos?\b/, 'ovo galinha inteiro cru'], [/\bovo de codorna\b/, 'ovo codorna inteiro cru'],
    [/\bpeixe branco\b|\bpeixe prego\b/, 'pescada branca crua'], [/\bsalmao\b/, 'salmao sem pele fresco cru'], [/\batum\b/, 'atum fresco cru'],
    [/\bcamarao\b|\bebi\b/, 'camarao rio grande grande cru'], [/\bbacalhau\b/, 'bacalhau salgado cru'],
    [/\barroz\b/, 'arroz tipo cru'], [/\bfarinha de trigo\b|\bfarinha trigo\b/, 'farinha trigo'],
    [/\bacucar\b(?!.*(mascavo|cristal))/, 'acucar refinado'], [/\boleo\b(?!.*(dende|oliva|milho|girassol|canola))/, 'oleo soja'], [/\bazeite\b(?!.*dende)/, 'azeite oliva extra virgem'],
    [/\bmargarina\b/, 'margarina oleo hidrogenado com sal'], [/\bmanteiga\b/, 'manteiga com sal'], [/\bleite\b(?!.*(condensado|coco|po))/, 'leite vaca integral'],
    [/\bcreme de leite\b/, 'creme leite'], [/\bleite condensado\b/, 'leite condensado'], [/\bsal\b/, 'sal grosso'],
    [/\blimao\b/, 'limao tahiti cru'], [/\bcebola roxa\b|\bcebola\b/, 'cebola crua'], [/\bpepino\b/, 'pepino cru'], [/\btomate\b(?!.*(molho|extrato|pure))/, 'tomate com semente cru'],
    [/\bbatata palito\b|\bbatata\b(?!.*(doce|baroa))/, 'batata inglesa crua'], [/\balface\b/, 'alface crespa crua'], [/\bpimentao\b/, 'pimentao verde cru'],
    [/\bmilho\b(?!.*(fuba|farinha|cereal))/, 'milho verde enlatado drenado'], [/\bervilha\b/, 'ervilha enlatada drenada'], [/\bpalmito\b/, 'palmito pupunha conserva'],
    [/\bsoja\b.*\bmolho\b|\bmolho\b.*\bsoja\b/, 'shoyu'], [/\bkiwi\b/, 'kiwi cru'], [/\bmorango\b/, 'morango cru'], [/\bmaracuja\b/, 'maracuja cru'], [/\babacaxi\b/, 'abacaxi cru'],
    [/\bmanga\b/, 'manga tommy atkins crua'], [/\bbanana\b/, 'banana prata crua'], [/\blaranja\b/, 'laranja pera crua'], [/\bchocolate\b/, 'chocolate meio amargo'],
    [/\bmaionese\b/, 'maionese tradicional com ovos'], [/\btofu\b/, 'soja queijo tofu']
  ];

  let indice = null;
  function montar() {
    indice = FT.TACO.lista.filter(t => (t.fonte || 'TACO') === 'TACO').map(t => {
      const tk = tokens(t.nome);
      return { t, tk: new Set(tk), principal: tk[0], tam: tk.length, preparo: tk.filter(x => PREPARO.has(x)), cru: tk.some(x => CRU.has(x)) };
    });
  }

  /* Devolve { id, nome } do alimento mais parecido, ou null */
  function sugerir(nomeInsumo) {
    if (!FT.TACO) return null;
    if (!indice) montar();
    const base = norm(nomeInsumo);
    let extra = '';
    const pri = PRIORIDADE.find(([re]) => re.test(base));
    if (pri) extra = pri[1];
    else if (BLOQUEIO.test(base)) return null;
    else for (const [re, termos] of SINONIMOS) if (re.test(base)) { extra = termos; break; }
    const tb = tokens(base), te = tokens(extra);
    const tk = new Set(tb.concat(te));
    if (!tk.size) return null;
    /* o alimento da TACO tem de ser o assunto do insumo: a primeira palavra do nome (ou da regra), não um detalhe ("pão de hambúrguer" não é hambúrguer) */
    const assunto = new Set([tb[0], te[0]].filter(Boolean));
    let melhor = null, melhorNota = 0;
    for (const c of indice) {
      if (!c.principal || !assunto.has(c.principal)) continue;
      if (c.preparo.some(p => !tk.has(p))) continue;
      let comum = 0; c.tk.forEach(x => { if (tk.has(x)) comum++; });
      const nota = comum * 10 + (c.cru ? 3 : 0) - c.tam * 0.5;
      if (nota > melhorNota) { melhorNota = nota; melhor = c.t; }
    }
    return melhor ? { id: melhor.id, nome: melhor.nome } : null;
  }

  /* Liga os insumos que ainda não tentaram e revê as ligações automáticas antigas. Não mexe em quem tem rótulo da embalagem,
   * escolha feita pelo cliente (tacoMatch 'manual') ou é embalagem. Devolve quantos mudaram. */
  function aplicar(insumos) {
    let n = 0;
    (insumos || []).forEach(i => {
      /* ligação automática antiga que as regras de hoje não fariam (ex.: tilápia → pescada): refaz */
      if (i.tacoMatch === 'automatica' && i.tacoId && !i.rotulo && i.tipo !== 'embalagem') {
        const s = sugerir(i.nome);
        if (!s || s.id !== i.tacoId) { i.tacoId = s ? s.id : null; i.tacoMatch = s ? 'automatica' : 'nenhuma'; n++; }
        return;
      }
      if (i.tacoAuto || i.tacoId || i.rotulo || i.tipo === 'embalagem' || i.tacoMatch === 'manual') return;
      i.tacoAuto = 1;
      const s = sugerir(i.nome);
      if (s) { i.tacoId = s.id; i.tacoMatch = 'automatica'; n++; }
    });
    return n;
  }

  FT.tacoAuto = { sugerir, aplicar };
})();
