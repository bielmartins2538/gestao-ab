/* Soluções A & B · Fotos ilustrativas dos pratos (assets/img/pratos; créditos em creditos.html)
 * Expõe: FT.pratos.MODELOS, FT.pratos.modeloDe(item), FT.pratos.src(id)
 */
(function () {
  window.FT = window.FT || {};
  const MODELOS = [
    ['uramaki', 'Uramaki'], ['hossomaki', 'Hossomaki'], ['temaki', 'Temaki'], ['sashimi', 'Sashimi'], ['niguiri', 'Niguiri'],
    ['pizza-calabresa', 'Pizza de calabresa'], ['pizza-mussarela', 'Pizza de muçarela'], ['pizza-frango', 'Pizza de frango'],
    ['pizza-margherita', 'Pizza margherita'], ['pizza-chocolate', 'Pizza doce de chocolate'],
    ['burger', 'Hambúrguer com queijo'], ['burger-salada', 'Hambúrguer com salada'], ['burger-bacon', 'Hambúrguer com bacon'],
    ['fritas', 'Batata frita'], ['mandioca', 'Mandioca frita'],
    ['marmita-frango', 'Marmita de frango'], ['marmita-bife', 'Marmita de bife'], ['marmita-fit', 'Marmita fit'],
    ['prato-executivo', 'Prato executivo'], ['prato-bife', 'Bife acebolado com fritas'],
    ['ovo', 'Ovo frito'], ['lata', 'Bebida em lata'], ['limonada', 'Suco ou limonada']
  ].map(([id, nome]) => ({ id, nome }));
  const existe = id => MODELOS.some(m => m.id === id);

  /* Qual imagem combina com o item: o campo modelo3d da ficha ou, sem ele, o nome do prato */
  const REGRAS = [
    [/temaki/, 'temaki'], [/uramaki|calif[oó]rnia|filad[eé]lfia/, 'uramaki'], [/hoss?omaki|kappa|maki/, 'hossomaki'],
    [/sashimi/, 'sashimi'], [/ni[gq]u?iri|sushi/, 'niguiri'],
    [/pizza.*(chocolate|doce|brigadeiro|nutella|banana)/, 'pizza-chocolate'], [/margh?erita|marguerita/, 'pizza-margherita'],
    [/pizza.*frango|frango.*catupiry/, 'pizza-frango'], [/calabresa|pepperoni/, 'pizza-calabresa'], [/pizza|mu[çc]arela|mussarela/, 'pizza-mussarela'],
    [/marmita.*(bife|carne)/, 'marmita-bife'], [/marmita.*(fit|legume)/, 'marmita-fit'], [/marmita|quentinha/, 'marmita-frango'],
    [/bacon/, 'burger-bacon'], [/x-?salada|x-?tudo|salada/, 'burger-salada'], [/burger|x-|hamb[uú]rguer|lanche|sandu[ií]che/, 'burger'],
    [/mandioca|aipim|macaxeira/, 'mandioca'], [/bife|fil[eé]|picanha|alcatra|carne/, 'prato-bife'], [/batata|fritas/, 'fritas'],
    [/executivo|prato|almo[çc]o|\bpf\b|frango/, 'prato-executivo'], [/\bovo/, 'ovo'],
    [/refri|lata|cerveja|coca|guaran[aá]/, 'lata'], [/suco|limonada|drink|bebida|caipirinha/, 'limonada']
  ];
  function modeloDe(item) {
    if (!item || item.modelo3d === 'nenhum') return null;
    if (item.modelo3d && existe(item.modelo3d)) return item.modelo3d;
    const n = String(item.nome || '').toLowerCase();
    const r = REGRAS.find(([re]) => re.test(n));
    return r ? r[1] : null;
  }
  /* Ícone do prato quando não há foto: o escolhido pelo usuário ou, se for o genérico, um pelo nome e pela categoria */
  const EMOJIS = [
    [/sobremesa|sorvete|a[çc]a[ií]|petit|pudim|mousse|brigadeiro|doce\b|pizza doce/, '🍨'], [/pizza/, '🍕'],
    [/temaki|uramaki|hoss?omaki|niguiri|nigueri|sashimi|sushi|gunkan|\bjoe\b|hot ?(roll|holl|filad)|combinado|combo|kioto/, '🍣'],
    [/drink|caipi|absolut|vodka|gin\b|whisk|rum\b|tequila|sake|saqu[eê]|batida|coquetel/, '🍹'], [/cerveja|chopp?/, '🍺'], [/vinho/, '🍷'],
    [/refri|suco|limonada|[aá]gua|bebida|coca|guaran[aá]|lata/, '🥤'], [/caf[eé]|cappuccino|expresso/, '☕'],
    [/hamb[uú]rguer|burger|\bx-|lanche|sandu[ií]che/, '🍔'], [/hot ?dog|cachorro/, '🌭'], [/fritas|batata/, '🍟'], [/salada|sunomono/, '🥗'],
    [/coxinha|pastel|salgad|empada|kibe|quibe|esfiha|bolinho/, '🥟'], [/camar[aã]o|ebi|tempur[aá]/, '🍤'], [/salm[aã]o|peixe|til[aá]pia|atum|ceviche|lula|polvo/, '🐟'],
    [/frango|galinha/, '🍗'], [/fil[eé]|carne|picanha|alcatra|bife|patinho|cox[aã]o|maminha|costela|parmegiana|chapa|\bjk\b|pf\b/, '🥩'],
    [/macarr[aã]o|massa|espaguete|lasanha|nhoque|yakisoba|l[aá]men|ramen/, '🍝'], [/sopa|caldo|missoshiro|miss[oô]/, '🍲'],
    [/shiitake|shimeji|cogumelo/, '🍄'], [/ovo|omelete/, '🍳'], [/p[aã]o|torrada/, '🍞'], [/bolo|torta/, '🍰'], [/tepan|chapa|prato|executivo|por[çc][aã]o|petisco|entrada/, '🍽️']
  ];
  function emojiDe(item) {
    if (item && item.emoji && item.emoji !== '🍽️') return item.emoji;
    const n = (String(item && item.nome || '') + ' ' + String(item && item.categoria || '')).toLowerCase();
    const r = EMOJIS.find(([re]) => re.test(n));
    return r ? r[1] : '🍽️';
  }
  /* pequena: versão de 360 px (pratos da mesa e miniaturas), bem mais leve que a de 720 px */
  const src = (id, pequena) => existe(id) ? 'assets/img/pratos/' + (pequena ? 'p/' : '') + id + '.webp' : null;

  FT.pratos = { MODELOS, modeloDe, src, existe, emojiDe };
})();
