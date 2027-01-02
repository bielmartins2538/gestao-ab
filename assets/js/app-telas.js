/* Soluções A & B · Telas: Painel, Fichas técnicas, Cardápio e Combos */
(function () {
  const { fmt, calc, store } = FT;
  const A = FT.app;
  const { telas, aj, esc, n2, $, $$, campoNum, grupo, seloStatus, corMargem, fotoHtml, miniFoto, toast, confirmar, modal, ir } = A;
  const CANAIS = [['salao', 'Salão'], ['delivery', 'Delivery']];
  const nomeCanal = c => c === 'delivery' ? 'Delivery' : 'Salão';
  const SERIES = [{ id: 'salao', nome: 'Salão', cor: '#1B3F73' }, { id: 'delivery', nome: 'Delivery', cor: '#8FA9CF' }];
  let debounce = null;
  const salvarDepois = (cb) => { clearTimeout(debounce); debounce = setTimeout(() => { store.save(); if (cb) cb(); }, 350); };
  /* Texto de um alerta de aumento: de uma compra para a outra, ou somado em ~30 dias (aumentos pequenos que juntos passam do limite) */
  A.textoAlerta = a => {
    const u = a.insumo.unidade;
    if (a.tipo === 'periodo') return `${fmt.brl(a.de)} (${fmt.data(a.dataDe)}) → ${fmt.brl(a.para)} (${fmt.data(a.data)}) por ${u}. Somando ${a.compras} compras${a.ultimaPct != null ? `; a última subiu ${fmt.pct(a.ultimaPct)}, abaixo do limite de ${n2(store.get().cfg.alertaAumentoPct)}%` : ''}`;
    return `${fmt.brl(a.de)} → ${fmt.brl(a.para)} por ${u} · ${fmt.data(a.data)}${a.periodo && a.periodo.pct > a.pct + 1e-9 ? `. Em ${a.periodo.dias} dias: ▲ ${fmt.pct(a.periodo.pct)} (desde ${fmt.brl(a.periodo.de)})` : ''}`;
  };

  /* =================== PAINEL =================== */
  /* Bloco "Insumos e preços": cadastrar insumo e mudar preço sem sair do painel */
  let buscaIns = '';
  const semAc = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function htmlInsRapido(S) {
    const q = semAc(buscaIns.trim());
    const semPreco = S.insumos.filter(i => !(i.preco > 0));
    const usos = i => store.fichasQueUsam(i.id).length;
    const l = (q ? S.insumos.filter(i => semAc(i.nome).includes(q)) : semPreco).slice().sort((a, b) => (q ? 0 : usos(b) - usos(a)) || a.nome.localeCompare(b.nome, 'pt-BR'));
    const linhas = l.slice(0, 8).map(i => { const n = store.fichasQueUsam(i.id).length; return `
      <div class="item-linha ins-rapido">
        <div><div class="tit">${esc(i.nome)}${i.preco > 0 ? '' : ' <span class="selo selo-atencao">sem preço</span>'}</div>
          <div class="det">${esc(i.categoria || 'Sem categoria')} · em ${n} ficha${n === 1 ? '' : 's'}</div></div>
        <div class="acoes"><label class="sr-only" for="pr_${i.id}">Preço de ${esc(i.nome)} por ${i.unidade}</label>
          ${grupo(campoNum(`id="pr_${i.id}" data-preco-ins="${i.id}" placeholder="0,00"`, i.preco > 0 ? i.preco : null), { pre: 'R$', suf: '/' + i.unidade })}
          <button class="btn btn-claro btn-sm" data-salvar-preco="${i.id}">Salvar</button></div>
      </div>`; }).join('');
    const aviso = q ? (l.length ? (l.length > 8 ? `<p class="small muted" style="margin:.5rem 0 0">Mostrando 8 de ${l.length}. Digite mais do nome para achar o certo.</p>` : '') : `<div class="vazio">Nenhum insumo com esse nome. <button class="btn btn-primario btn-sm" data-novo-ins>+ Cadastrar "${esc(buscaIns.trim())}"</button></div>`)
      : semPreco.length ? `<p class="small" style="margin:0 0 .5rem"><b class="cor-atencao">${semPreco.length} insumo${semPreco.length === 1 ? '' : 's'} sem preço.</b> Enquanto ficarem sem preço, as fichas que usam ${semPreco.length === 1 ? 'esse item' : 'esses itens'} mostram um custo menor que o real.${semPreco.length > 8 ? ' Mostrando os 8 que estão em mais fichas.' : ''}</p>`
      : '<p class="muted small" style="margin:0">Todos os insumos têm preço. Busque pelo nome para mudar um preço.</p>';
    return (q ? linhas + aviso : aviso + linhas) ;
  }
  async function salvarPrecoIns(id, el) {
    const i = store.insumo(id); const inp = $('#pr_' + id, el); if (!i || !inp) return;
    const v = fmt.parse(inp.value);
    if (!(v >= 0)) { inp.focus(); toast('Digite o preço, por exemplo 49,90.', 'aviso'); return; }
    i.preco = v; store.save();
    const n = store.fichasQueUsam(i.id).length;
    const va = store.variacao(i.id);
    toast(`Preço de ${esc(i.nome)} salvo: ${fmt.brl(v)}/${i.unidade}.${va && va.manual ? ` ${va.pct > 0 ? '+' : ''}${fmt.pct(va.pct)} contra a última compra (${fmt.brl(va.de)}).` : ''}${n ? ` ${n} ficha${n === 1 ? '' : 's'} recalculada${n === 1 ? '' : 's'}.` : ''}`);
    const y = window.scrollY; A.render(); window.scrollTo(0, y);
  }

  telas.painel = () => {
    const S = store.get(), c = S.cfg;
    const ms = store.medias('salao'), md = store.medias('delivery');
    const pe = store.equilibrio();
    const al = store.alertas();
    /* Dois alertas separados. Cada linha é uma ficha (com os canais que têm o problema), então o número do título é o número de linhas. */
    const comProblema = teste => S.fichas.map(f => ({ f, canais: CANAIS.map(([canal]) => ({ canal, r: store.fichaCalc(f, canal) })).filter(x => teste(x.r)) })).filter(x => x.canais.length);
    const baixaMargem = comProblema(r => r.margemBaixa).sort((a, b) => Math.min(...a.canais.map(x => x.r.margem)) - Math.min(...b.canais.map(x => x.r.margem)));
    const altoCMV = comProblema(r => r.cmvAlto).sort((a, b) => Math.max(...b.canais.map(x => x.r.cmvPct)) - Math.max(...a.canais.map(x => x.r.cmvPct)));
    const nFichas = n => `${n} ficha${n === 1 ? '' : 's'}`;
    const cartaoAlerta = (titulo, ajuda, sub, lista, numero, vazio) => `<section class="card"><div class="card-titulo"><h2>${titulo}${aj(ajuda)}</h2><span class="selo ${lista.length ? 'selo-atencao' : 'selo-ok'}">${nFichas(lista.length)}</span></div>
          <p class="small muted" style="margin:-.4rem 0 .7rem">${sub}</p>
          ${lista.length ? `<div class="lista-itens">${lista.slice(0, 8).map(x => `
            <div class="item-linha item-alerta"><a class="ficha-nome" href="#/fichas/${x.f.id}">${miniFoto(x.f)}<span class="tit">${esc(x.f.nome)}</span></a>
              ${x.canais.map(({ canal, r }) => `<div class="canal-alerta"><span class="det">${nomeCanal(canal)}: ${numero(r)} · preço ${fmt.brl(r.preco)}</span>${r.sugeridoMeta ? `<button class="btn btn-claro btn-sm" data-aplicar="${x.f.id}|${canal}|${r.sugeridoMeta}">Aplicar ${fmt.brl(r.sugeridoMeta)}</button>` : ''}</div>`).join('')}
            </div>`).join('')}</div>${lista.length > 8 ? `<p class="small muted" style="margin:.7rem 0 0">E mais ${nFichas(lista.length - 8)}. <a href="#/fichas">Ver todas</a></p>` : ''}`
          : `<div class="vazio">${vazio}</div>`}</section>`;
    /* Para onde vai cada R$ 100 vendidos: as mesmas médias dos cartões, fechando em 100% */
    const comp = { salao: store.composicaoMedia(ms), delivery: store.composicaoMedia(md) };
    const linhasComp = [['cmv', 'CMV (ingredientes e embalagens)'], ['op', 'Despesas fixas'], ['imposto', 'Impostos'], ['taxa', 'Taxa do cartão ou do aplicativo'], ['frete', 'Frete que você paga'], ['margem', 'Margem (o que sobra)']];
    const celComp = (k, c) => !comp[c] ? '—' : fmt.pct(comp[c][k] || 0);
    const linhasGraf = S.fichas.map(f => ({ rotulo: f.nome, valores: CANAIS.map(([canal]) => { const r = store.fichaCalc(f, canal); return { v: r.valido ? r.margem : NaN, serie: canal }; }) }))
      .sort((a, b) => (a.valores[0].v || 0) - (b.valores[0].v || 0));
    return {
      titulo: 'Painel',
      html: `
      <section class="card faixa-marca"><img src="assets/img/logo-512.png?v=2" alt="Soluções A&amp;B · Alimentos e Bebidas" width="84" height="84">
        <div><span class="marca-sub">Soluções A&amp;B · Alimentos e Bebidas</span><h2>${esc(c.negocio || 'Seu restaurante')}</h2><span class="marca-data">${new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</span></div></section>
      <div class="grade g4">
        <div class="card kpi"><span class="rot">CMV médio no salão${aj('cmvMedio')}</span><span class="val ${ms.cmvPct > c.metaCMV / 100 ? 'cor-atencao' : ''}">${fmt.pct(ms.cmvPct)}</span><span class="sub">ponderado pelo faturamento · teto de ${n2(c.metaCMV)}%</span></div>
        <div class="card kpi"><span class="rot">Margem média no salão${aj('margemMedia')}</span><span class="val ${ms.margem < c.metaMargem / 100 ? 'cor-atencao' : ''}">${fmt.pct(ms.margem)}</span><span class="sub">ponderada pelo faturamento · meta de ${n2(c.metaMargem)}%</span></div>
        <div class="card kpi"><span class="rot">Margem média no delivery${aj('margemMedia')}</span><span class="val ${md.margem < c.metaMargem / 100 ? 'cor-atencao' : ''}">${fmt.pct(md.margem)}</span><span class="sub">ponderada pelo faturamento · meta de ${n2(c.metaMargem)}%</span></div>
        <div class="card kpi"><span class="rot">Fichas em alerta${aj('fichasAbaixo')}</span><div class="kpi-duo"><span><b class="${baixaMargem.length ? 'cor-atencao' : 'cor-ok'}">${baixaMargem.length}</b> margem abaixo da meta</span><span><b class="${altoCMV.length ? 'cor-atencao' : 'cor-ok'}">${altoCMV.length}</b> CMV acima do teto</span></div><span class="sub">de ${nFichas(S.fichas.length)}, em algum canal</span></div>
      </div>
      <section class="card" id="insRapidoCard"><div class="card-titulo"><h2>Insumos e preços${aj('insumosPainel')}</h2>
          <div class="ferramentas" style="margin:0"><button class="btn btn-primario btn-sm" data-novo-ins>+ Novo insumo</button><a class="btn btn-claro btn-sm" href="#/compras">Registrar compra</a><a class="btn btn-fantasma btn-sm" href="#/insumos">Ver todos (${S.insumos.length})</a></div></div>
        <input class="input" id="buscaIns" type="search" placeholder="Buscar insumo para mudar o preço (ex.: salmão)" autocomplete="off" value="${esc(buscaIns)}" aria-label="Buscar insumo" style="margin-bottom:.6rem">
        <div class="lista-itens" id="insRapido">${htmlInsRapido(S)}</div>
      </section>
      <div class="grade g-21">
        <div class="grade">
          ${cartaoAlerta('Margem abaixo da meta', 'alertaMargem', `Sobra menos de ${n2(c.metaMargem)}% do preço depois de pagar tudo. O botão usa o preço que cumpre as duas metas.`, baixaMargem, r => `margem <b class="${corMargem(r)}">${fmt.pct(r.margem)}</b>${r.prejuizo ? ' (prejuízo)' : ''}`, 'Todas as fichas com preço estão na meta de margem.')}
          ${cartaoAlerta('CMV acima do teto', 'alertaCMV', `Ingredientes e embalagens passam de ${n2(c.metaCMV)}% do preço. A margem pode até estar boa.`, altoCMV, r => `CMV <b class="cor-atencao">${fmt.pct(r.cmvPct)}</b>`, `Nenhuma ficha passa de ${n2(c.metaCMV)}% de CMV.`)}
        </div>
        <div class="grade" style="align-content:start">
          <section class="card kpi destaque">
            <span class="rot">Ponto de equilíbrio${aj('equilibrio')}</span>
            <span class="val">${pe.valido ? fmt.brl(pe.mensal) : '—'}<small style="font-size:.9rem"> /mês</small></span>
            <span class="sub">${pe.valido ? `${fmt.brl(pe.diario)} por dia em ${n2(c.diasMes)} dias · despesas ${fmt.brl(pe.despesas)}` : 'Cadastre despesas e fichas com preço para calcular.'}</span>
            <a class="btn btn-claro btn-sm" href="#/despesas" style="align-self:flex-start;margin-top:.4rem">Ver premissas</a>
          </section>
          <section class="card"><div class="card-titulo"><h2>Aumentos de insumos${aj('aumentos')}</h2><a class="btn btn-fantasma btn-sm" href="#/compras">Compras</a></div>
            ${al.length ? `<div class="lista-itens">${al.slice(0, 5).map(a => `
              <div class="item-linha alerta ${a.lido ? 'lido' : ''}">
                <div><div class="tit">${esc(a.insumo.nome)} <span class="cor-ruim">▲ ${fmt.pct(a.pct)}</span>${a.tipo === 'periodo' ? ` <span class="small muted">em ${a.dias} dias</span>` : ''}</div>
                <div class="det">${A.textoAlerta(a)} · ${a.fichas.length} ficha${a.fichas.length === 1 ? '' : 's'} recalculada${a.fichas.length === 1 ? '' : 's'}${(v => v && v.manual ? `<br>Preço em uso, digitado à mão: ${fmt.brl(v.para)} (${v.pct > 0 ? '+' : ''}${fmt.pct(v.pct)} contra a última compra)` : '')(store.variacao(a.insumo.id))}</div></div>
                ${a.lido ? '' : `<div class="acoes"><button class="btn btn-claro btn-sm" data-lido="${a.compraId}">Visto</button></div>`}
              </div>`).join('')}</div>` : `<p class="muted small">Nenhum aumento acima de ${n2(c.alertaAumentoPct)}% nas últimas compras.</p>`}
          </section>
        </div>
      </div>
      <section class="card"><div class="card-titulo"><h2>Para onde vai cada R$ 100 vendidos${aj('composicao')}</h2><span class="small muted">média das fichas, ponderada pelo faturamento</span></div>
        <div class="tabela-wrap"><table class="tabela num"><thead><tr><th>Parte do preço</th><th class="dir">Salão</th><th class="dir">Delivery</th></tr></thead><tbody>
          ${linhasComp.map(([k, rot]) => `<tr><td>${k === 'margem' ? `<b>${rot}</b>` : rot}</td>${CANAIS.map(([cn]) => `<td class="dir">${k === 'margem' ? `<b>${celComp(k, cn)}</b>` : celComp(k, cn)}</td>`).join('')}</tr>`).join('')}
          <tr><td><b>Total</b></td>${CANAIS.map(([cn]) => `<td class="dir"><b>${comp[cn] ? fmt.pct(1) : '—'}</b></td>`).join('')}</tr>
        </tbody></table></div>
      </section>
      <section class="card"><div class="card-titulo"><h2>Margem por ficha${aj('graficoMargem')}</h2><a class="btn btn-fantasma btn-sm" href="#/relatorios">Relatórios</a></div>
        ${A.barras({ linhas: linhasGraf, series: SERIES, meta: c.metaMargem / 100, metaRotulo: `Meta (${n2(c.metaMargem)}%)` })}
        <details class="formulas" style="margin-top:1rem"><summary>Como os números do painel são calculados</summary><div class="formula" style="margin-top:.5rem"><ul>
          <li><code>CMV médio</code> e <code>margem média</code> = média ponderada pelo faturamento estimado de cada ficha (preço × vendas por mês). Quem fatura mais pesa mais. Somados às despesas fixas, impostos, taxas e frete, fecham em 100%.</li>
          <li><code>Margem</code> = (preço − ingredientes − embalagens − frete − preço × (impostos + taxa do canal + despesas fixas)) ÷ preço</li>
          <li><code>Preço sugerido</code> = o maior entre (custo + frete) ÷ (1 − impostos − taxa − despesas fixas − meta) e custo ÷ CMV máximo, arredondado para ,90</li>
          <li><code>Aumento</code> = preço da última compra ÷ preço da compra anterior − 1. Preço digitado à mão não conta como compra.</li>
        </ul></div></details>
      </section>`,
      montar(el) {
        const bi = $('#buscaIns', el);
        bi.addEventListener('input', () => { buscaIns = bi.value; $('#insRapido', el).innerHTML = htmlInsRapido(store.get()); });
        el.addEventListener('keydown', e => { const p = e.target.closest('[data-preco-ins]'); if (p && e.key === 'Enter') { e.preventDefault(); salvarPrecoIns(p.dataset.precoIns, el); } });
        el.addEventListener('click', async e => {
          const sp = e.target.closest('[data-salvar-preco]'); if (sp) { salvarPrecoIns(sp.dataset.salvarPreco, el); return; }
          if (e.target.closest('[data-novo-ins]')) {
            const ins = await A.editarInsumo(null, buscaIns.trim());
            if (ins) { buscaIns = ins.nome; toast('Insumo cadastrado.'); const y = window.scrollY; A.render(); window.scrollTo(0, y); }
            return;
          }
          const ap = e.target.closest('[data-aplicar]');
          if (ap) {
            const [id, canal, v] = ap.dataset.aplicar.split('|'); const f = store.ficha(id);
            if (canal === 'delivery') f.precoDelivery = +v; else f.precoSalao = +v;
            store.save(); toast(`Preço de ${esc(f.nome)} no ${nomeCanal(canal).toLowerCase()} atualizado para ${fmt.brl(+v)}.`); A.render();
          }
          const li = e.target.closest('[data-lido]');
          if (li) { store.get().alertasLidos.push(li.dataset.lido); store.save(); A.render(); }
        });
      }
    };
  };

  const btExcluir = (tipo, x) => `<button type="button" class="btn btn-fantasma btn-icone exc" data-exc-${tipo}="${x.id}" aria-label="Excluir ${esc(x.nome)}" title="Excluir">${FT.ic('lixeira')}</button>`;
  async function excluirFicha(f) {
    const combos = store.get().combos.filter(c => c.itens.some(i => i.fichaId === f.id));
    if (!await confirmar('Excluir ficha?', `<b>${esc(f.nome)}</b> será apagada.${combos.length ? ` Ela também sairá de ${combos.length} combo(s).` : ''}`, 'Excluir', 'btn-perigo')) return false;
    combos.forEach(c => { c.itens = c.itens.filter(i => i.fichaId !== f.id); });
    store.remove('fichas', f.id); toast('Ficha excluída.'); return true;
  }
  async function excluirCombo(cb) {
    if (!await confirmar('Excluir combo?', `<b>${esc(cb.nome)}</b> será apagado. As fichas dele continuam.`, 'Excluir', 'btn-perigo')) return false;
    store.remove('combos', cb.id); toast('Combo excluído.'); return true;
  }

  /* =================== FICHAS: LISTA =================== */
  const filtroFichas = { busca: '', categoria: '', status: '' };
  telas.fichas = (params) => {
    if (params[0] && params[1] === 'imprimir') return telaImprimirFicha(params[0]);
    if (params[0]) return telaEditorFicha(params[0]);
    const S = store.get();
    const cats = [...new Set(S.fichas.filter(store.filtroCozinha()).map(f => f.categoria).filter(Boolean))].sort(); if (!cats.includes(filtroFichas.categoria)) filtroFichas.categoria = '';
    return {
      titulo: 'Fichas técnicas',
      topo: '<button class="btn btn-claro btn-sm" data-acao="colar" data-tipo="cardapio">' + FT.ic('colar') + 'Colar cardápio</button><button class="btn btn-primario btn-sm" data-nova-ficha>+ Nova ficha</button>',
      html: `${A.avisoCozinha()}
      <div class="ferramentas">
        <input class="input busca" type="search" placeholder="Buscar ficha" aria-label="Buscar ficha" id="fBusca" value="${esc(filtroFichas.busca)}">
        <select class="input" style="width:auto" id="fCat" aria-label="Categoria"><option value="">Todas as categorias</option>${cats.map(c => `<option ${c === filtroFichas.categoria ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
        <select class="input" style="width:auto" id="fStatus" aria-label="Situação"><option value="">Todas as situações</option><option value="margem" ${filtroFichas.status === 'margem' ? 'selected' : ''}>Margem abaixo da meta</option><option value="cmv" ${filtroFichas.status === 'cmv' ? 'selected' : ''}>CMV acima do teto</option><option value="ok" ${filtroFichas.status === 'ok' ? 'selected' : ''}>Na meta</option></select>
      </div>
      <section class="card" style="padding:.6rem"><div id="listaFichas"></div></section>`,
      montar(el) {
        const desenhar = () => {
          const q = filtroFichas.busca.toLowerCase();
          const itens = S.fichas.filter(store.filtroCozinha()).map(f => ({ f, s: store.fichaCalc(f, 'salao'), d: store.fichaCalc(f, 'delivery') }))
            .filter(x => (!q || x.f.nome.toLowerCase().includes(q)) && (!filtroFichas.categoria || x.f.categoria === filtroFichas.categoria))
            .filter(x => { const algum = k => x.s[k] || x.d[k]; return { margem: () => algum('margemBaixa'), cmv: () => algum('cmvAlto'), ok: () => !algum('abaixoMeta') }[filtroFichas.status]?.() ?? true; })
            .sort((a, b) => a.f.nome.localeCompare(b.f.nome, 'pt-BR'));
          const rank = r => r.prejuizo ? 0 : r.abaixoMeta ? 1 : 2;
          const pior = x => [x.s, x.d].filter(r => r.vende).sort((a, b) => rank(a) - rank(b))[0] || x.s;
          $('#listaFichas', el).innerHTML = !itens.length ? `<div class="vazio"><div class="ic">${FT.ic('fichas')}</div>${S.fichas.length ? 'Nenhuma ficha com esses filtros.' : 'Você ainda não tem fichas. Crie a primeira com o prato que mais vende.'}<br><button class="btn btn-primario btn-sm" style="margin-top:1rem" data-nova-ficha>+ Nova ficha</button></div>` : `
            <div class="tabela-wrap so-desktop"><table class="tabela num tab-fichas"><thead><tr><th>Ficha</th><th>Categoria</th><th class="dir">Custo${aj('custoLista')}</th><th class="dir">Preço salão</th><th class="dir">CMV${aj('cmv')}</th><th class="dir">Margem salão${aj('margem')}</th><th class="dir">Preço delivery</th><th class="dir">Margem delivery</th><th>Situação${aj('situacao')}</th><th><span class="sr-only">Etiqueta e excluir</span></th></tr></thead>
            <tbody>${itens.map(x => `<tr>
              <td><a class="ficha-nome" href="#/fichas/${x.f.id}">${miniFoto(x.f)}${esc(x.f.nome)}</a></td>
              <td>${esc(x.f.categoria || '—')}</td>
              <td class="dir">${fmt.brl(x.s.cmv)}</td>
              <td class="dir">${fmt.brl(x.s.preco)}</td>
              <td class="dir">${fmt.pct(x.s.cmvPct)}</td>
              <td class="dir ${corMargem(x.s)}"><b>${fmt.pct(x.s.margem)}</b></td>
              <td class="dir">${x.d.vende ? fmt.brl(x.d.preco) : '—'}</td>
              <td class="dir ${corMargem(x.d)}"><b>${x.d.vende ? fmt.pct(x.d.margem) : '—'}</b></td>
              <td>${seloStatus(pior(x))}</td><td>${FT.etiqueta.botao(x.f)}${btExcluir('ficha', x.f)}</td></tr>`).join('')}</tbody></table></div>
            <div class="lista-mobile">${itens.map(x => `<div class="com-exc"><a class="card cartao-ficha" href="#/fichas/${x.f.id}"><span class="ficha-nome">${miniFoto(x.f)}</span><div><b>${esc(x.f.nome)}</b><div class="small muted">${esc(x.f.categoria || '')}</div></div>
              <div class="mets num small"><div><span class="muted">Custo</span><br><b>${fmt.brl(x.s.cmv)}</b></div><div><span class="muted">Salão</span><br><b class="${corMargem(x.s)}">${fmt.pct(x.s.margem)}</b></div><div><span class="muted">Delivery</span><br><b class="${corMargem(x.d)}">${x.d.vende ? fmt.pct(x.d.margem) : '—'}</b></div></div></a>${btExcluir('ficha', x.f)}${FT.etiqueta.botao(x.f)}</div>`).join('')}</div>`;
        };
        desenhar();
        $('#fBusca', el).oninput = e => { filtroFichas.busca = e.target.value; desenhar(); };
        $('#fCat', el).onchange = e => { filtroFichas.categoria = e.target.value; desenhar(); };
        $('#fStatus', el).onchange = e => { filtroFichas.status = e.target.value; desenhar(); };
        $('#listaFichas', el).onclick = async e => { const b = e.target.closest('[data-exc-ficha]'), f = b && store.ficha(b.dataset.excFicha); if (f && await excluirFicha(f)) desenhar(); };
      }
    };
  };

  document.addEventListener('click', e => {
    if (!e.target.closest('[data-nova-ficha]')) return;
    const f = { id: store.uid('fic'), nome: 'Nova ficha', categoria: '', emoji: '🍽️', foto: null, rendimento: 1, porcaoDesc: '1 porção', pesoFinal: null, precoSalao: null, precoDelivery: null, vendasMes: null, modoPreparo: '', ingredientes: [], embalagens: [] };
    store.upsert('fichas', f); ir('fichas/' + f.id);
  });

  /* =================== FICHA: EDITOR =================== */
  const unidadePadrao = base => ({ kg: 'g', L: 'ml', un: 'un' }[base] || 'un');
  function opcoesInsumo(sel, tipoPreferido) {
    const S = store.get();
    const grupos = {};
    S.insumos.slice().sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).forEach(i => {
      const g = i.tipo === 'embalagem' ? 'Embalagens' : (i.categoria || 'Outros'); (grupos[g] = grupos[g] || []).push(i);
    });
    const ordem = Object.keys(grupos).sort((a, b) => ((a === 'Embalagens') !== (tipoPreferido === 'embalagem') ? 1 : -1) - ((b === 'Embalagens') !== (tipoPreferido === 'embalagem') ? 1 : -1) || a.localeCompare(b));
    return `<option value="">Escolha…</option>` + ordem.map(g => `<optgroup label="${esc(g)}">${grupos[g].map(i => `<option value="${i.id}" ${i.id === sel ? 'selected' : ''}>${esc(i.nome)} (${fmt.brl(i.preco)}/${i.unidade})</option>`).join('')}</optgroup>`).join('');
  }

  /* Explica cada linha do resultado com os números desta ficha (abre e fecha sem JavaScript) */
  function deOndeVem(f, canal, r) {
    const S = store.get(), c = S.cfg, b = fmt.brl, p = (v, d = 1) => fmt.pct(v, d);
    const rend = f.rendimento > 0 ? f.rendimento : 1;
    const item = (rot, conta, ondeMuda) => `<li><b>${rot}</b><span>${conta}</span>${ondeMuda ? `<span class="onde">${ondeMuda}</span>` : ''}</li>`;
    const cfgLink = '<a href="#/config">Configurações</a>';
    const linhas = [
      item('Ingredientes (porção)', `soma dos ingredientes da receita (${b(r.ingredientesTotal)}) ÷ ${n2(rend)} porç${rend === 1 ? 'ão' : 'ões'} = <b>${b(r.ingredientes)}</b>. Cada ingrediente = quantidade usada, já somando a perda, × preço por g, ml ou unidade do insumo.`, 'Mude em Ingredientes, nesta ficha, ou no preço do insumo em Compras › Insumos.'),
      item('Embalagens', r.embalagens ? `soma das embalagens marcadas para ${canal === 'delivery' ? 'o delivery' : 'o salão'} = <b>${b(r.embalagens)}</b>.` : `nenhuma embalagem marcada para ${canal === 'delivery' ? 'o delivery' : 'o salão'}.`, 'Mude em Embalagens, nesta ficha.'),
      item('Custo de ingredientes e embalagens', `ingredientes + embalagens = ${b(r.ingredientes)} + ${b(r.embalagens)} = <b>${b(r.cmv)}</b>.`)
    ];
    if (r.valido) linhas.push(
      item('CMV', `custo de ingredientes e embalagens ÷ preço de venda = ${b(r.cmv)} ÷ ${b(r.preco)} = <b>${p(r.cmvPct)}</b>. Mostra quanto do preço vai para ingredientes e embalagens.${r.cmvMax ? ` Seu máximo é ${p(r.cmvMax, 0)}.` : ''}`, `Máximo desejado em ${cfgLink} › Metas.`),
      item(`Impostos (${p(r.impostoPct, 0)})`, `preço × ${p(r.impostoPct, 0)} = ${b(r.preco)} × ${p(r.impostoPct, 0)} = <b>${b(r.imposto)}</b>.`, `Alíquota em ${cfgLink} › Taxas e custos sobre a venda.`),
      item(`${r.rotuloTaxa} (${p(r.taxaPct, 0)})`, `preço × ${p(r.taxaPct, 0)} = <b>${b(r.taxa)}</b>.`, `Em ${cfgLink} › Taxas e custos sobre a venda.`),
      ...(r.frete ? [item('Frete absorvido (rateado)', `frete que você banca por pedido ÷ itens por pedido = ${b(c.freteAbsorvido)} ÷ ${n2(c.itensPorPedido > 0 ? c.itensPorPedido : 1)} = <b>${b(r.frete)}</b>.`, `Em ${cfgLink} › Taxas e custos sobre a venda.`)] : []),
      item('Margem de contribuição', `preço − custo de ingredientes e embalagens − impostos − taxa${r.frete ? ' − frete' : ''} = <b>${b(r.mc)}</b> (${p(r.mcPct)} do preço). É o que cada venda deixa para pagar as despesas fixas e dar lucro.`),
      item(`Despesas fixas (${p(r.opPct, 0)})`, `preço × ${p(r.opPct, 0)} = <b>${b(r.operacional)}</b>. É a parte de aluguel, folha e contas que cada venda precisa cobrir.`, `Percentual em ${cfgLink} › Taxas e custos sobre a venda, ou calcule em Despesas.`),
      item('Lucro por venda', `margem de contribuição − despesas fixas = ${b(r.mc)} − ${b(r.operacional)} = <b>${b(r.lucro)}</b>. É o que sobra no seu bolso a cada venda.`),
      item('Margem', `lucro ÷ preço = ${b(r.lucro)} ÷ ${b(r.preco)} = <b>${p(r.margem)}</b>. Fala do lucro, não do custo. Sua meta é ${n2(c.metaMargem)}%.`, `Meta em ${cfgLink} › Metas.`)
    );
    const m = c.metaMargem / 100, pm = r.sugerido(m), pc = r.cmvMax ? r.precoCMV(r.cmvMax) : null, p0 = r.sugerido(0);
    const den = d => `1 − ${p(r.impostoPct, 0)} − ${p(r.taxaPct, 0)} − ${p(r.opPct, 0)}${d ? ' − ' + p(d, 0) : ''}`;
    linhas.push(
      item('Preço de empate', p0 ? `(custo${r.frete ? ' + frete' : ''}) ÷ (${den(0)}) = <b>${b(calc.precoEmpate(r))}</b>. Nesse preço o lucro é zero, então ele é um limite, não uma sugestão.` : 'inviável: as taxas somam 100% ou mais do preço.'),
      item('Preço Ideal', pm ? `o maior entre dois preços. Pela meta de margem: (custo${r.frete ? ' + frete' : ''}) ÷ (${den(m)}) = ${b(pm)}.${pc ? ` Pelo CMV máximo: custo ÷ ${p(r.cmvMax, 0)} = ${b(r.cmv)} ÷ ${p(r.cmvMax, 0)} = ${b(pc)}.` : ''} Vale ${pc && pc > pm ? 'o do CMV' : 'o da margem'}, arredondado para <b>${b(calc.arredondaPreco(Math.max(pm, pc || 0)))}</b>.` : 'inviável: com essas taxas a meta de margem não fecha.'),
      item('Arredondamento', 'os preços sugeridos sobem até o próximo final ,90 (por exemplo, 16,31 vira 16,90).')
    );
    return `<details class="de-onde"><summary>De onde vem cada número?</summary><ol>${linhas.join('')}</ol></details>`;
  }

  /* Para onde vai o preço: cada parte em % do preço de venda; o que sobra fica no fim, em verde */
  function barraPreco(r) {
    if (!(r.preco > 0)) return '';
    const partes = [['Ingredientes', r.ingredientes, '#1B3F73'], ['Embalagens', r.embalagens, '#A9B6D6'], ['Impostos', r.imposto, '#6B7084'], [r.rotuloTaxa, r.taxa, '#C8161D'], ['Frete', r.frete, '#F2A3A6'], ['Despesas fixas', r.operacional, '#03264C']].filter(x => x[1] > 0.004);
    const custos = partes.reduce((s, x) => s + x[1], 0), total = Math.max(r.preco, custos);
    if (r.lucro > 0.004) partes.push(['Sobra', r.lucro, '#157A4B']);
    const seg = partes.map(([n, v, c]) => `<span style="width:${(v / total * 100).toFixed(2)}%;background:${c}" title="${esc(n)}: ${fmt.brl(v)} (${fmt.pct(v / r.preco)} do preço)"></span>`).join('');
    const txt = r.lucro > 0.004 ? `De cada ${fmt.brl(r.preco)}, sobram <b class="num">${fmt.brl(r.lucro)}</b>` : `Os custos passam do preço em <b class="num cor-ruim">${fmt.brl(custos - r.preco)}</b>`;
    return `<div class="barra-preco" role="img" aria-label="${esc(partes.map(([n, v]) => `${n} ${fmt.pct(v / r.preco)}`).join(', '))}">${seg}</div><p class="tiny muted" style="margin:.35rem 0 .2rem">${txt}</p>`;
  }

  function resumoCanal(f, canal) {
    const r = store.fichaCalc(f, canal);
    const S = store.get();
    const sugeridos = calc.precosSugeridos(r, S.cfg.metaMargem, S.cfg.metaCMV), empate = calc.precoEmpate(r);
    const emUso = p => r.valido && p.valor != null && Math.abs(p.valor - r.preco) < 0.005;
    const linha = (rot, v, cls = '', k = '') => `<div class="linha ${cls}"><span>${rot}${aj(k)}</span><span>${v}</span></div>`;
    return `
      ${r.valido ? `<div style="display:flex;justify-content:space-between;align-items:center;gap:.5rem">${seloStatus(r)}<span class="small muted" title="CMV = custo de ingredientes e embalagens ÷ preço de venda">CMV <b class="num ${r.cmvAlto ? 'cor-atencao' : ''}">${fmt.pct(r.cmvPct)}</b>${r.cmvMax ? ` <span class="tiny">(máx. ${fmt.pct(r.cmvMax, 0)})</span>` : ''}${aj('cmv')}</span></div>` : '<p class="small muted" style="margin:0">Sem preço neste canal. Informe um preço ou escolha uma sugestão.</p>'}
      ${linha('Ingredientes (porção)', fmt.brl(r.ingredientes), '', 'rIngredientes')}
      ${linha('Embalagens', fmt.brl(r.embalagens), '', 'rEmbalagens')}
      ${linha('<b>Custo de ingredientes e embalagens</b>', `<b>${fmt.brl(r.cmv)}</b>`, '', 'rCmv')}
      ${r.valido ? `
      ${linha(`Impostos (${fmt.pct(r.impostoPct, 0)})`, fmt.brl(r.imposto), '', 'rImpostos')}
      ${linha(`${r.rotuloTaxa} (${fmt.pct(r.taxaPct, 0)})`, fmt.brl(r.taxa), '', 'rTaxa')}
      ${r.frete ? linha('Frete absorvido (rateado)', fmt.brl(r.frete), '', 'rFrete') : ''}
      ${linha(`Margem de contribuição`, `${fmt.brl(r.mc)} · ${fmt.pct(r.mcPct)}`, '', 'rMc')}
      ${linha(`Despesas fixas (${fmt.pct(r.opPct, 0)})`, fmt.brl(r.operacional), '', 'rDespesas')}
      ${linha('<b>Lucro por venda</b>', `<b class="${r.lucro < 0 ? 'cor-ruim' : ''}">${fmt.brl(r.lucro)}</b>`, 'forte', 'rLucro')}
      ${linha('<b>Margem</b> <span class="tiny muted">(lucro ÷ preço)</span>', `<b class="${corMargem(r)}">${fmt.pct(r.margem)}</b>`, '', 'rMargem')}
      ${barraPreco(r)}` : ''}
      <span class="rotulo">Preços sugeridos${aj('precosSugeridos')}</span>
      <div class="precos3">${sugeridos.map(p => `<button type="button" class="preco3 ${p.id === 'ideal' ? 'ideal' : ''} ${emUso(p) ? 'atual' : ''}" aria-pressed="${emUso(p)}" data-aplicar-preco="${canal}|${p.valor || ''}" ${p.valor ? '' : 'disabled'} title="${esc(p.desc)}"><span class="r">${p.rotulo}</span><span class="v">${p.valor ? fmt.brl(p.valor) : 'inviável'}</span><span class="d">${emUso(p) ? '✓ em uso' : esc(p.desc)}</span></button>`).join('')}</div>
      ${empate ? `<p class="aviso-empate ${r.valido && r.lucro < 0 ? 'ruim' : ''}">${r.valido && r.lucro < 0 ? `Seu preço está abaixo do empate de <b class="num">${fmt.brl(empate)}</b>: cada venda dá prejuízo.` : `Não venda por menos de <b class="num">${fmt.brl(empate)}</b>. Nesse preço você só empata: paga tudo e não sobra nada.`}${aj('precoEmpate')}</p>` : ''}
      <p class="tiny muted" style="margin:.4rem 0 0">Toque num preço para usar, ou digite qualquer valor no campo Preço de venda.</p>
      ${deOndeVem(f, canal, r)}`;
  }

  function telaEditorFicha(id) {
    const f = store.ficha(id);
    if (!f) return { titulo: 'Ficha não encontrada', html: '<div class="card vazio">Esta ficha não existe mais. <a href="#/fichas">Voltar às fichas</a></div>' };
    const S = store.get();
    const cats = [...new Set(S.fichas.map(x => x.categoria).filter(Boolean))];
    const unidadesDe = ins => (calc.UNIDADES[ins ? ins.unidade : 'un'] || []).map(u => u.u);

    const linhaIng = (l, idx) => {
      const ins = store.insumo(l.insumoId);
      return `<div class="linha-ing" data-idx="${idx}">
        <select class="input" data-l="insumoId" aria-label="Ingrediente">${opcoesInsumo(l.insumoId)}</select>
        <div data-r="Qtd. usada">${campoNum('data-l="qtd" aria-label="Quantidade usada"', l.qtd)}</div>
        <div data-r="Unidade"><select class="input" data-l="unidade" aria-label="Unidade">${unidadesDe(ins).map(u => `<option ${u === l.unidade ? 'selected' : ''}>${u}</option>`).join('')}</select></div>
        <div data-r="Perda">${grupo(campoNum('data-l="perda" aria-label="Perda em %"', (l.perda || 0) * 100), { suf: '%' })}</div>
        <div class="custo" data-r="Custo" data-custo-l="${idx}"></div>
        <button class="btn btn-fantasma btn-icone" data-rem-l="${idx}" aria-label="Remover ingrediente">✕</button>
      </div>`;
    };
    const linhaEmb = (l, idx) => `<div class="linha-ing linha-emb" data-eidx="${idx}">
        <select class="input" data-e="insumoId" aria-label="Embalagem">${opcoesInsumo(l.insumoId, 'embalagem')}</select>
        <div data-r="Qtd.">${campoNum('data-e="qtd" aria-label="Quantidade"', l.qtd)}</div>
        <div data-r="Usada no"><select class="input" data-e="canal" aria-label="Canal">${[['delivery', 'Delivery'], ['salao', 'Salão'], ['ambos', 'Ambos']].map(([v, n]) => `<option value="${v}" ${v === l.canal ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
        <div data-r="1 por"><select class="input" data-e="porPedido" aria-label="Conta uma por prato ou uma por pedido"><option value="" ${l.porPedido ? '' : 'selected'}>prato</option><option value="1" ${l.porPedido ? 'selected' : ''}>pedido</option></select></div>
        <div class="custo" data-r="Custo" data-custo-e="${idx}"></div>
        <button class="btn btn-fantasma btn-icone" data-rem-e="${idx}" aria-label="Remover embalagem">✕</button>
      </div>`;

    const htmlEmb = () => f.embalagens.length ? '<div class="linha-ing linha-emb cab"><span>Embalagem</span><span>Qtd.</span><span>Usada no</span><span>1 por</span><span style="text-align:right">Custo</span><span></span></div>' + f.embalagens.map(linhaEmb).join('') : '<p class="small muted" style="margin:0">Nenhuma embalagem.</p>';
    return {
      titulo: `<a href="#/fichas" class="btn btn-fantasma btn-icone" aria-label="Voltar às fichas">←</a> Ficha técnica`,
      topo: `<span class="salvo" id="salvo" aria-live="polite"></span>${f.demo ? '<span class="selo selo-demo">Demonstração</span>' : ''}`,
      html: `
      <div class="editor">
        <div class="grade">
          <section class="card">
            <div class="foto-edit">
              <div id="fotoBox">${fotoHtml(f)}${f.foto ? '' : '<span class="small muted aviso-foto">' + (FT.pratos && FT.pratos.modeloDe(f) ? 'Foto ilustrativa. Coloque a foto do seu prato.' : 'Sem foto ainda.') + '</span>'}</div>
              <div class="grade" style="gap:.6rem">
                <div class="campo"><label for="eNome">Nome do prato</label><input class="input" id="eNome" data-f="nome" value="${esc(f.nome)}"></div>
                <div class="ferramentas"><label class="btn btn-claro btn-sm">${FT.ic('foto')} ${f.foto ? 'Trocar foto' : 'Colocar foto'}<input type="file" accept="image/*" hidden id="eFoto"></label>${f.foto ? '<button class="btn btn-fantasma btn-sm" id="eSemFoto">Remover foto</button>' : ''}</div>
              </div>
            </div>
            <div class="campos" style="margin-top:1rem">
              <div class="campo"><label for="eCat">Categoria</label><input class="input" id="eCat" data-f="categoria" list="listaCats" value="${esc(f.categoria)}"><datalist id="listaCats">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist></div>
              
              ${FT.pratos ? `<div class="campo"><label for="e3d">Imagem do prato</label><select class="input" id="e3d" data-f="modelo3d"><option value="">Automática (pelo nome)</option>${FT.pratos.MODELOS.map(m => `<option value="${m.id}" ${f.modelo3d === m.id ? 'selected' : ''}>${esc(m.nome)}</option>`).join('')}<option value="nenhum" ${f.modelo3d === 'nenhum' ? 'selected' : ''}>Nenhuma (usar o ícone)</option></select></div>` : ''}
              <div class="campo"><label for="eRend">Rendimento</label>${aj('rendimento')}${grupo(campoNum('id="eRend" data-fn="rendimento"', f.rendimento), { suf: 'porções' })}</div>
              <div class="campo"><label for="ePorc">Porção</label>${aj('porcao')}<input class="input" id="ePorc" data-f="porcaoDesc" value="${esc(f.porcaoDesc || '')}" placeholder="Ex.: 8 peças"></div>
              <div class="campo largo"><label for="ePeso">Peso final da receita</label>${aj('pesoFinal')}${grupo(campoNum('id="ePeso" data-fn="pesoFinal"', f.pesoFinal), { suf: 'g' })}<span class="ajuda">Opcional. Usado na tabela nutricional (depois do preparo).</span></div>
              <div class="campo largo"><label for="eVendas">Vendas estimadas por mês</label>${aj('vendasMes')}${grupo(campoNum('id="eVendas" data-fn="vendasMes"', f.vendasMes), { suf: 'un' })}<span class="ajuda">Opcional. Pondera as médias e o ponto de equilíbrio.</span></div>
            </div>
          </section>

          <section class="card">
            <div class="card-titulo"><h2>Ingredientes${aj('ingredientes')}</h2><span class="small muted">Quantidade usada no prato, já limpa. A perda aumenta a quantidade comprada.</span></div>
            <div class="linhas-ing" id="linhasIng">
              <div class="linha-ing cab"><span>Insumo</span><span>Qtd. usada</span><span>Unidade</span><span>Perda${aj('perda')}</span><span style="text-align:right">Custo</span><span></span></div>
              ${f.ingredientes.map(linhaIng).join('')}
            </div>
            <div class="ferramentas" style="margin-top:.8rem"><button class="btn btn-claro btn-sm" id="addIng">+ Ingrediente</button><button class="btn btn-fantasma btn-sm" id="novoIns">+ Cadastrar insumo novo</button>
              <span class="esp" style="flex:1"></span><span class="small">Receita inteira: <b class="num" id="totReceita"></b> · por porção: <b class="num" id="totPorcao"></b></span></div>
          </section>

          <section class="card">
            <div class="card-titulo"><h2>Embalagens${aj('embalagens')}</h2><span class="small muted">Somadas ao custo só no canal indicado. Sacola e kit que vão uma vez no pedido inteiro: em "1 por", escolha "pedido".</span></div>
            <div class="linhas-ing" id="linhasEmb">${htmlEmb()}</div>
            <div class="ferramentas" style="margin-top:.8rem"><button class="btn btn-claro btn-sm" id="addEmb">+ Embalagem</button></div>
          </section>

          <section class="card"><div class="campo"><label for="ePrep">Modo de preparo</label><textarea class="input" id="ePrep" data-f="modoPreparo">${esc(f.modoPreparo || '')}</textarea></div></section>

          <div class="ferramentas nao-imprimir">
            <a class="btn btn-claro btn-sm" href="#/fichas/${f.id}/imprimir">${FT.ic('imprimir')} Imprimir ficha</a>
            <button type="button" class="btn btn-claro btn-sm" data-etiqueta="${f.id}">${FT.ic('etiqueta')} Imprimir etiqueta</button>
            <a class="btn btn-claro btn-sm" href="#/nutricao/${f.id}">${FT.ic('nutricao')} Tabela nutricional</a>
            <button class="btn btn-claro btn-sm" id="duplicar">Duplicar</button>
            <button class="btn btn-perigo btn-sm" id="excluir">Excluir ficha</button>
          </div>
        </div>

        <aside class="editor-res">
          ${CANAIS.map(([canal, nome]) => `
          <section class="card canal-res comanda-borda">
            <div class="card-titulo" style="margin:0"><h2>${nome}${aj(canal === 'delivery' ? 'canalDelivery' : 'canalSalao')}</h2></div>
            <div class="campo"><label for="p_${canal}">Preço de venda</label>${aj('precoVenda')}${grupo(campoNum(`id="p_${canal}" data-preco="${canal}"`, store.precoCanal(f, canal)), { pre: 'R$' })}</div>
            <div class="canal-res" id="res_${canal}"></div>
          </section>`).join('')}
          <details class="formulas card" style="padding:.8rem 1rem"><summary>Fórmulas e premissas</summary><div class="formula" style="margin-top:.5rem"><ul>
            <li><code>Qtd. comprada</code> = qtd. usada ÷ (1 − perda)</li>
            <li><code>Custo da linha</code> = qtd. comprada × preço do insumo (última compra)</li>
            <li><code>Custo por porção</code> = Σ linhas ÷ rendimento</li>
            <li><code>Embalagem</code> = preço × quantidade. Se for <b>1 por pedido</b> (sacola, kit), divide por ${n2(S.cfg.itensPorPedido)} itens por pedido.</li>
            <li><code>Custo</code> = custo por porção + embalagens do canal; <code>CMV</code> = custo ÷ preço</li>
            <li><code>Frete do item</code> = frete absorvido por pedido ÷ itens por pedido (só no delivery)</li>
            <li><code>Margem de contribuição</code> = preço − custo − frete do item − preço × (impostos + taxa)</li>
            <li><code>Lucro</code> = margem de contribuição − preço × despesas fixas %; <code>Margem</code> = lucro ÷ preço</li>
            <li><code>Sugerido</code> = (custo + frete) ÷ (1 − impostos − taxa − despesas fixas − margem desejada), arredondado para ,90. Ideal: margem de ${n2(S.cfg.metaMargem)}% e CMV de até ${n2(S.cfg.metaCMV)}% (vale o maior dos dois preços; o do CMV é custo ÷ ${n2(S.cfg.metaCMV)}%); alta: margem de ${n2(S.cfg.metaMargem + 10)}% e CMV de até ${n2(S.cfg.metaCMV - 5)}%.</li>
            <li><code>Preço de empate</code> = (custo + frete) ÷ (1 − impostos − taxa − despesas fixas). Lucro zero: é o limite, não uma sugestão.</li>
            <li><code>Margem</code> = lucro por venda ÷ preço de venda. <code>CMV</code> = custo ÷ preço de venda. O CMV diz quanto do preço vai para ingredientes e embalagens; a margem diz quanto sobra para você depois de pagar tudo.</li>
          </ul><p class="tiny" style="margin:.4rem 0 0">Premissas atuais: impostos ${n2(S.cfg.impostoPct)}%, cartão ${n2(S.cfg.taxaCartaoPct)}%, aplicativo ${n2(S.cfg.taxaAppPct)}%, frete ${fmt.brl(S.cfg.freteAbsorvido)} por pedido de ${n2(S.cfg.itensPorPedido)} itens, despesas fixas ${n2(S.cfg.custoOperacionalPct)}%. <a href="#/config">Alterar</a></p></div></details>
        </aside>
      </div>`,
      montar(el) {
        const marcarSalvo = () => { const s = $('#salvo'); if (s) { s.textContent = '✓ Salvo'; setTimeout(() => { if (s) s.textContent = ''; }, 1500); } };
        const atualizar = () => {
          f.ingredientes.forEach((l, i) => { const c = $(`[data-custo-l="${i}"]`, el); if (c) { const ins = store.insumo(l.insumoId); c.textContent = ins ? fmt.brl(calc.linha(l, ins).custo) : '—'; } });
          f.embalagens.forEach((l, i) => { const c = $(`[data-custo-e="${i}"]`, el); if (c) { const ins = store.insumo(l.insumoId); c.textContent = ins ? fmt.brl(calc.custoLinhaEmb(l, ins, S.cfg.itensPorPedido)) : '—'; if (ins && l.porPedido) c.title = `${fmt.brl(ins.preco)} ÷ ${n2(S.cfg.itensPorPedido)} itens por pedido`; } });
          const ci = calc.custoIngredientes(f, store.insumo);
          $('#totReceita', el).textContent = fmt.brl(ci.total); $('#totPorcao', el).textContent = fmt.brl(ci.porPorcao);
          CANAIS.forEach(([canal]) => { $('#res_' + canal, el).innerHTML = resumoCanal(f, canal); });
        };
        const redesenharIng = () => { $('#linhasIng', el).innerHTML = '<div class="linha-ing cab"><span>Insumo</span><span>Qtd. usada</span><span>Unidade</span><span>Perda' + aj('perda') + '</span><span style="text-align:right">Custo</span><span></span></div>' + f.ingredientes.map(linhaIng).join(''); atualizar(); };
        const redesenharEmb = () => { $('#linhasEmb', el).innerHTML = htmlEmb(); atualizar(); };
        atualizar();

        el.addEventListener('input', e => {
          const t = e.target;
          if (t.dataset.f) f[t.dataset.f] = t.value;
          else if (t.dataset.fn) { const v = fmt.parse(t.value); f[t.dataset.fn] = isFinite(v) ? v : null; }
          else if (t.dataset.preco) { const v = fmt.parse(t.value); if (t.dataset.preco === 'delivery') f.precoDelivery = isFinite(v) ? v : null; else f.precoSalao = isFinite(v) ? v : null; }
          else if (t.dataset.l && t.tagName === 'INPUT') { const i = +t.closest('[data-idx]').dataset.idx; const v = fmt.parse(t.value); f.ingredientes[i][t.dataset.l] = t.dataset.l === 'perda' ? (isFinite(v) ? Math.min(v, 95) / 100 : 0) : (isFinite(v) ? v : 0); }
          else if (t.dataset.e && t.tagName === 'INPUT') { const i = +t.closest('[data-eidx]').dataset.eidx; const v = fmt.parse(t.value); f.embalagens[i].qtd = isFinite(v) ? v : 0; }
          else return;
          if (/^(emoji|modelo3d|nome)$/.test(t.dataset.f) && !f.foto) { $('#fotoBox', el).innerHTML = fotoHtml(f); }
          atualizar(); salvarDepois(marcarSalvo);
        });
        el.addEventListener('change', e => {
          const t = e.target;
          if (t.dataset.l && t.tagName === 'SELECT') {
            const i = +t.closest('[data-idx]').dataset.idx; const l = f.ingredientes[i];
            l[t.dataset.l] = t.value;
            if (t.dataset.l === 'insumoId') { const ins = store.insumo(t.value); l.unidade = unidadePadrao(ins ? ins.unidade : 'un'); redesenharIng(); }
            else atualizar();
            salvarDepois(marcarSalvo);
          }
          if (t.dataset.e && t.tagName === 'SELECT') { const i = +t.closest('[data-eidx]').dataset.eidx; f.embalagens[i][t.dataset.e] = t.dataset.e === 'porPedido' ? t.value === '1' : t.value; atualizar(); salvarDepois(marcarSalvo); }
          if (t.id === 'eFoto' && t.files[0]) {
            A.lerFoto(t.files[0]).then(url => { f.foto = url; if (store.save()) { toast('Foto adicionada.'); A.render(); } }).catch(() => toast('Não foi possível ler essa imagem.', 'aviso'));
          }
        });
        el.addEventListener('click', async e => {
          const t = e.target.closest('button'); if (!t) return;
          if (t.dataset.remL != null) { f.ingredientes.splice(+t.dataset.remL, 1); redesenharIng(); salvarDepois(marcarSalvo); }
          if (t.dataset.remE != null) { f.embalagens.splice(+t.dataset.remE, 1); redesenharEmb(); salvarDepois(marcarSalvo); }
          if (t.dataset.aplicarPreco) { const [canal, v] = t.dataset.aplicarPreco.split('|'); if (canal === 'delivery') f.precoDelivery = +v; else f.precoSalao = +v; $('#p_' + canal, el).value = n2(+v); atualizar(); salvarDepois(marcarSalvo); }
          if (t.id === 'addIng') { f.ingredientes.push({ insumoId: '', qtd: 0, unidade: 'g', perda: 0 }); redesenharIng(); const sels = $$('#linhasIng select[data-l="insumoId"]', el); sels[sels.length - 1].focus(); }
          if (t.id === 'addEmb') { f.embalagens.push({ insumoId: '', qtd: 1, canal: 'delivery' }); redesenharEmb(); }
          if (t.id === 'novoIns') { const ins = await FT.app.editarInsumo(); if (ins) { f.ingredientes.push({ insumoId: ins.id, qtd: 0, unidade: unidadePadrao(ins.unidade), perda: 0 }); store.save(); redesenharIng(); toast(`Insumo ${esc(ins.nome)} cadastrado.`); } }
          if (t.id === 'eSemFoto') { f.foto = null; store.save(); A.render(); }
          if (t.id === 'duplicar') { const c = JSON.parse(JSON.stringify(f)); c.id = store.uid('fic'); c.nome = f.nome + ' (cópia)'; delete c.demo; store.upsert('fichas', c); toast('Ficha duplicada.'); ir('fichas/' + c.id); }
          if (t.id === 'excluir') {
            if (await excluirFicha(f)) ir('fichas');
          }
        });
      }
    };
  }

  /* =================== FICHA: IMPRESSÃO =================== */
  function telaImprimirFicha(id) {
    const f = store.ficha(id); if (!f) return { titulo: 'Ficha não encontrada', html: '' };
    const S = store.get();
    const rs = store.fichaCalc(f, 'salao'), rd = store.fichaCalc(f, 'delivery');
    const res = (r, nome) => `<div class="card"><h3>${nome}</h3><table class="tabela num"><tbody>
      ${r.vende ? `<tr><td>Preço de venda</td><td class="dir">${fmt.brl(r.preco)}</td></tr>` : `<tr><td>Preço de venda</td><td class="dir"><span class="muted">ainda não definido</span></td></tr>`}<tr><td>Custo de ingredientes e embalagens</td><td class="dir">${fmt.brl(r.cmv)}</td></tr>
      ${r.vende ? `<tr><td>CMV</td><td class="dir">${fmt.pct(r.cmvPct)}</td></tr><tr><td>Lucro por venda</td><td class="dir">${fmt.brl(r.lucro)}</td></tr><tr><td>Margem</td><td class="dir"><b>${fmt.pct(r.margem)}</b></td></tr>` : ''}
      ${r.sugeridoMeta ? `<tr><td>Preço sugerido (ideal)</td><td class="dir"><b>${fmt.brl(r.sugeridoMeta)}</b></td></tr>` : ''}</tbody></table></div>`;
    return {
      titulo: `<a href="#/fichas/${f.id}" class="btn btn-fantasma btn-icone" aria-label="Voltar">←</a> Imprimir ficha`,
      topo: '<button type="button" class="btn btn-claro btn-sm" data-etiqueta="' + f.id + '">' + FT.ic('etiqueta') + 'Etiqueta</button><button class="btn btn-primario btn-sm" data-imprimir>' + FT.ic('imprimir') + 'Imprimir ou salvar PDF</button>',
      html: `<div class="grade">
        <section class="card">
          <div class="relatorio-cab"><div><span class="small muted">${esc(S.cfg.negocio)} · Ficha técnica</span><h2 style="margin:.2rem 0">${esc(f.nome)}</h2><span class="small">${esc(f.categoria || '')} · Rendimento: ${n2(f.rendimento)} porção(ões) · ${esc(f.porcaoDesc || '')}${f.pesoFinal ? ` · Peso final: ${n2(f.pesoFinal)} g` : ''}</span></div><span class="small muted">Emitida em ${new Date().toLocaleDateString('pt-BR')}${f.demo ? ' · DADOS DE DEMONSTRAÇÃO' : ''}</span></div>
          <div class="tabela-wrap" style="margin-top:1rem"><table class="tabela num"><thead><tr><th>Ingrediente</th><th class="dir">Qtd. usada</th><th class="dir">Perda</th><th class="dir">Qtd. comprada</th><th class="dir">Preço</th><th class="dir">Custo</th></tr></thead><tbody>
            ${f.ingredientes.map(l => { const i = store.insumo(l.insumoId); if (!i) return ''; const c = calc.linha(l, i); const fat = calc.fator(i.unidade, l.unidade); return `<tr><td>${esc(i.nome)}</td><td class="dir">${n2(l.qtd)} ${l.unidade}</td><td class="dir">${fmt.pct(l.perda, 0)}</td><td class="dir">${fmt.num(c.qBruta / fat, 1)} ${l.unidade}</td><td class="dir">${fmt.brl(i.preco)}/${i.unidade}</td><td class="dir">${fmt.brl(c.custo)}</td></tr>`; }).join('')}
            <tr><td colspan="5"><b>Total da receita</b></td><td class="dir"><b>${fmt.brl(rs.ingredientesTotal)}</b></td></tr>
            <tr><td colspan="5">Por porção</td><td class="dir">${fmt.brl(rs.ingredientes)}</td></tr></tbody></table></div>
          ${f.embalagens.length ? `<h3 style="margin-top:1rem">Embalagens</h3><table class="tabela num"><tbody>${f.embalagens.map(l => { const i = store.insumo(l.insumoId); return i ? `<tr><td>${esc(i.nome)}</td><td>${l.canal === 'ambos' ? 'Salão e delivery' : nomeCanal(l.canal)}</td><td class="dir">${n2(l.qtd)} un</td><td class="dir">${fmt.brl(i.preco * l.qtd)}</td></tr>` : ''; }).join('')}</tbody></table>` : ''}
          ${f.modoPreparo ? `<h3 style="margin-top:1rem">Modo de preparo</h3><p>${esc(f.modoPreparo)}</p>` : ''}
        </section>
        <div class="grade g2">${res(rs, 'Salão')}${res(rd, 'Delivery')}</div>
        <p class="tiny muted">Premissas: impostos ${n2(S.cfg.impostoPct)}%, cartão ${n2(S.cfg.taxaCartaoPct)}%, aplicativo ${n2(S.cfg.taxaAppPct)}%, frete absorvido ${fmt.brl(S.cfg.freteAbsorvido)} por pedido (${n2(S.cfg.itensPorPedido)} itens em média), despesas fixas ${n2(S.cfg.custoOperacionalPct)}% da venda.</p>
      </div>`
    };
  }

  /* =================== CARDÁPIO =================== */
  A.zerar.push(() => { buscaIns = ''; Object.assign(filtroFichas, { busca: '', categoria: '', status: '' }); Object.assign(filtroCard, { categoria: '', busca: '' }); });
  const filtroCard = { canal: 'salao', categoria: '', abaixo: false, ordem: 'margem', busca: '' };
  telas.cardapio = () => {
    const S = store.get();
    const cats = [...new Set(S.fichas.filter(store.filtroCozinha()).map(f => f.categoria).filter(Boolean))].sort(); if (!cats.includes(filtroCard.categoria)) filtroCard.categoria = '';
    return {
      titulo: `Cardápio${aj('cardapio')}`,
      html: `${A.avisoCozinha()}
      <div class="ferramentas">
        <div class="segmentado" role="group" aria-label="Canal">${CANAIS.map(([c, n]) => `<button type="button" data-canal="${c}" aria-pressed="${filtroCard.canal === c}">${n}</button>`).join('')}</div>
        <input class="input busca" type="search" placeholder="Buscar prato" aria-label="Buscar prato" id="cBusca" value="${esc(filtroCard.busca)}">
        <select class="input" style="width:auto" id="cCat" aria-label="Categoria"><option value="">Todas as categorias</option>${cats.map(c => `<option ${c === filtroCard.categoria ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
        <select class="input" style="width:auto" id="cOrdem" aria-label="Ordenar"><option value="margem">Menor margem primeiro</option><option value="lucro">Maior lucro primeiro</option><option value="nome">Nome</option></select>
        <label class="small" style="display:flex;gap:.4rem;align-items:center;min-height:44px"><input type="checkbox" id="cAbaixo" ${filtroCard.abaixo ? 'checked' : ''}> Só com alerta (margem ou CMV)</label>${aj('situacao')}
      </div>
      <div class="cardapio" id="cardGrid"></div>`,
      manterScroll: false,
      montar(el) {
        $('#cOrdem', el).value = filtroCard.ordem;
        const desenhar = () => {
          const q = filtroCard.busca.toLowerCase();
          let itens = S.fichas.filter(store.filtroCozinha()).map(f => ({ f, r: store.fichaCalc(f, filtroCard.canal) }))
            .filter(x => (!q || x.f.nome.toLowerCase().includes(q)) && (!filtroCard.categoria || x.f.categoria === filtroCard.categoria) && (!filtroCard.abaixo || x.r.abaixoMeta));
          itens.sort(filtroCard.ordem === 'nome' ? (a, b) => a.f.nome.localeCompare(b.f.nome, 'pt-BR') : filtroCard.ordem === 'lucro' ? (a, b) => (b.r.lucro || -1e9) - (a.r.lucro || -1e9) : (a, b) => (a.r.valido ? a.r.margem : 9) - (b.r.valido ? b.r.margem : 9));
          $('#cardGrid', el).innerHTML = itens.length ? itens.map(({ f, r }) => `
            <article class="card prato ${r.prejuizo ? 'ruim' : r.abaixoMeta ? 'abaixo' : ''}">
              <div style="position:relative">${fotoHtml(f)}<span class="selo-sobre">${seloStatus(r)}</span>
                <label class="btn btn-claro btn-sm trocar${f.foto ? '' : ' colocar'}" title="${f.foto ? 'Trocar foto' : 'Colocar a foto do prato'}">${FT.ic('foto')}${f.foto ? '' : ' Colocar foto'}<span class="sr-only"> de ${esc(f.nome)}</span><input type="file" accept="image/*" hidden data-foto="${f.id}"></label></div>
              <div><h3>${esc(f.nome)}</h3><span class="small muted">${esc(f.categoria || '')} · ${esc(f.porcaoDesc || '')}</span></div>
              <div class="preco">${r.vende ? fmt.brl(r.preco) : '<span class="small muted">Sem preço no ' + nomeCanal(filtroCard.canal).toLowerCase() + '</span>'}</div>
              <div class="mets num"><div><span class="muted">Custo</span><b>${fmt.brl(r.cmv)}</b></div><div><span class="muted">Lucro</span><b class="${r.lucro < 0 ? 'cor-ruim' : ''}">${fmt.brl(r.lucro)}</b></div>
                <div><span class="muted">Margem</span><b class="${corMargem(r)}">${fmt.pct(r.margem)}</b></div><div><span class="muted">CMV</span><b>${fmt.pct(r.cmvPct)}</b></div></div>
              ${r.abaixoMeta && r.sugeridoMeta ? `<div class="small" style="background:var(--atencao-bg);color:var(--atencao);border-radius:10px;padding:.45rem .6rem">Para a meta: <b>${fmt.brl(r.sugeridoMeta)}</b></div>` : ''}
              <div class="rod"><a class="btn btn-claro btn-sm" href="#/fichas/${f.id}" style="flex:1">Editar ficha</a>${r.abaixoMeta && r.sugeridoMeta ? `<button class="btn btn-primario btn-sm" data-aplicar="${f.id}|${r.sugeridoMeta}">Aplicar</button>` : ''}</div>
            </article>`).join('') : '<div class="card vazio" style="grid-column:1/-1"><div class="ic">' + FT.ic('prato') + '</div>Nenhum prato com esses filtros.</div>';
        };
        desenhar();
        el.addEventListener('click', e => {
          const c = e.target.closest('[data-canal]'); if (c) { filtroCard.canal = c.dataset.canal; $$('[data-canal]', el).forEach(b => b.setAttribute('aria-pressed', b === c)); desenhar(); }
          const ap = e.target.closest('[data-aplicar]');
          if (ap) { const [id, v] = ap.dataset.aplicar.split('|'); const f = store.ficha(id); if (filtroCard.canal === 'delivery') f.precoDelivery = +v; else f.precoSalao = +v; store.save(); toast(`${esc(f.nome)}: novo preço ${fmt.brl(+v)}.`); desenhar(); }
        });
        el.addEventListener('change', e => {
          const t = e.target;
          if (t.id === 'cCat') { filtroCard.categoria = t.value; desenhar(); }
          if (t.id === 'cOrdem') { filtroCard.ordem = t.value; desenhar(); }
          if (t.id === 'cAbaixo') { filtroCard.abaixo = t.checked; desenhar(); }
          if (t.dataset.foto && t.files[0]) { const f = store.ficha(t.dataset.foto); A.lerFoto(t.files[0]).then(url => { f.foto = url; if (store.save()) { toast('Foto atualizada.'); desenhar(); } }).catch(() => toast('Não foi possível ler essa imagem.', 'aviso')); }
        });
        $('#cBusca', el).oninput = e => { filtroCard.busca = e.target.value; desenhar(); };
      }
    };
  };

  /* =================== COMBOS =================== */
  function resumoCombo(cb, canal) {
    const r = store.comboCalc(cb, canal);
    const l = (rot, v, cls = '', k = '') => `<div class="linha ${cls}"><span>${rot}${aj(k)}</span><span>${v}</span></div>`;
    return { r, html: `
      ${l('Itens comprados separados', fmt.brl(r.avulso), '', 'comboItens')}
      ${l('Preço do combo', `<b>${fmt.brl(r.preco)}</b>`, '', 'comboPreco')}
      ${r.vende && r.desconto != null ? `<div class="economia">${r.desconto >= 0 ? `Cliente economiza ${fmt.brl(r.desconto)} (${fmt.pct(r.descontoPct)} de desconto)` : `Combo ${fmt.brl(-r.desconto)} mais caro que os itens separados`}</div>` : ''}
      ${l('Custo do combo', fmt.brl(r.cmv), '', 'rCmv')}
      ${r.valido ? `${l(`Impostos e ${r.rotuloTaxa.toLowerCase()}`, fmt.brl(r.imposto + r.taxa), '', 'rTaxa')}${r.frete ? l('Frete absorvido', fmt.brl(r.frete), '', 'comboPreco') : ''}${l('Despesas fixas', fmt.brl(r.operacional), '', 'rDespesas')}
      ${l('<b>Lucro por combo</b>', `<b class="${r.lucro < 0 ? 'cor-ruim' : ''}">${fmt.brl(r.lucro)}</b>`, 'forte', 'rLucro')}${l('<b>Margem que sobra</b>', `<b class="${corMargem(r)}">${fmt.pct(r.margem)}</b>`, '', 'rMargem')}
      <div style="display:flex;justify-content:space-between;align-items:center;gap:.5rem;flex-wrap:wrap">${seloStatus(r)}${r.sugeridoMeta ? `<button class="btn btn-claro btn-sm" data-aplicar-combo="${canal}|${r.sugeridoMeta}">Preço p/ meta: ${fmt.brl(r.sugeridoMeta)}</button>` : ''}</div>` : '<p class="small muted">Informe o preço do combo neste canal.</p>'}
      ${r.faltaPreco ? '<p class="small cor-atencao">Algum item não tem preço neste canal; o preço avulso pode estar subestimado.</p>' : ''}` };
  }

  telas.combos = (params) => {
    const S = store.get();
    if (params[0]) return telaEditorCombo(params[0]);
    return {
      titulo: 'Combos',
      topo: '<button class="btn btn-primario btn-sm" id="novoCombo">+ Novo combo</button>',
      html: S.combos.length ? `<div class="grade g2">${S.combos.map(cb => {
        const rs = store.comboCalc(cb, 'salao'), rd = store.comboCalc(cb, 'delivery');
        return `<div class="com-exc"><a class="card" href="#/combos/${cb.id}" style="text-decoration:none;color:inherit;display:grid;gap:.6rem">
          <div class="card-titulo" style="margin:0"><h2>${esc(cb.nome)}</h2>${cb.demo ? '<span class="selo selo-demo">Demo</span>' : ''}</div>
          <div class="small muted">${cb.itens.map(i => { const f = store.ficha(i.fichaId); return f ? `${i.qtd}× ${esc(f.nome)}` : ''; }).filter(Boolean).join(' · ')}</div>
          <div class="comparativo num small">${[[rs, 'Salão'], [rd, 'Delivery']].map(([r, n]) => `<div class="card" style="padding:.7rem;box-shadow:none;background:var(--fundo)"><b>${n}</b><div>${fmt.brl(r.preco)} <span class="muted">(avulso ${fmt.brl(r.avulso)})</span></div><div>Economia: <b>${r.desconto != null ? fmt.brl(r.desconto) : '—'}</b></div><div>Margem: <b class="${corMargem(r)}">${fmt.pct(r.margem)}</b></div></div>`).join('')}</div>
        </a>${btExcluir('combo', cb)}</div>`;
      }).join('')}</div>` : '<div class="card vazio"><div class="ic">' + FT.ic('combos') + '</div>Nenhum combo ainda. Junte pratos e veja a margem que sobra.</div>',
      montar(el) {
        el.addEventListener('click', async e => { const b = e.target.closest('[data-exc-combo]'), cb = b && store.get().combos.find(c => c.id === b.dataset.excCombo); if (cb && await excluirCombo(cb)) A.render(); });
        $('#novoCombo').onclick = () => { const cb = { id: store.uid('cmb'), nome: 'Novo combo', emoji: '🎁', itens: [], precoSalao: null, precoDelivery: null }; store.upsert('combos', cb); ir('combos/' + cb.id); };
      }
    };
  };

  function telaEditorCombo(id) {
    const S = store.get(); const cb = S.combos.find(c => c.id === id);
    if (!cb) return { titulo: 'Combo não encontrado', html: '<div class="card vazio"><a href="#/combos">Voltar</a></div>' };
    const linhaItem = (it, i) => { const f = store.ficha(it.fichaId); return `<div class="combo-item" data-i="${i}">
      <select class="input" data-c="fichaId" aria-label="Prato"><option value="">Escolha…</option>${S.fichas.map(x => `<option value="${x.id}" ${x.id === it.fichaId ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select>
      ${grupo(campoNum('data-c="qtd" aria-label="Quantidade"', it.qtd), { suf: '×' })}
      <span class="small muted so-desktop num">${f ? `${fmt.brl(f.precoSalao)} / ${fmt.brl(f.precoDelivery)}` : ''}</span>
      <button class="btn btn-fantasma btn-icone" data-rem="${i}" aria-label="Remover item">✕</button></div>`; };
    if (!Array.isArray(cb.embalagens)) cb.embalagens = [];
    const linhaEmbC = (e, i) => `<div class="linha-ing linha-emb linha-emb-combo" data-ce="${i}">
      <select class="input" data-cef="insumoId" aria-label="Embalagem do combo">${opcoesInsumo(e.insumoId, 'embalagem')}</select>
      <div data-r="Qtd.">${campoNum('data-cef="qtd" aria-label="Quantidade"', e.qtd)}</div>
      <div data-r="Usada no"><select class="input" data-cef="canal" aria-label="Canal">${[['delivery', 'Delivery'], ['salao', 'Salão'], ['ambos', 'Ambos']].map(([v, n]) => `<option value="${v}" ${v === e.canal ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <div class="custo" data-r="Custo">${(ins => ins ? fmt.brl((ins.preco || 0) * (e.qtd || 0)) : '—')(store.insumo(e.insumoId))}</div>
      <button class="btn btn-fantasma btn-icone" data-rem-ce="${i}" aria-label="Remover embalagem do combo">✕</button></div>`;
    /* O que entra de embalagem no delivery, para a pessoa conferir */
    const resumoEmb = () => { const l = store.embalagensCombo(cb).filter(e => e.canal !== 'salao' && e.qtd > 0);
      const junta = {}; l.forEach(e => { junta[e.insumoId] = (junta[e.insumoId] || 0) + e.qtd; });
      const txt = Object.entries(junta).map(([id, q]) => `${n2(q)}× ${esc(store.insumo(id).nome)}`).join(' · ');
      return txt ? `Entram no delivery de 1 combo: ${txt}.` : 'Nenhuma embalagem entra no delivery deste combo.'; };
    return {
      titulo: `<a href="#/combos" class="btn btn-fantasma btn-icone" aria-label="Voltar aos combos">←</a> Combo`,
      topo: '<span class="salvo" id="salvo"></span>',
      html: `<div class="editor">
        <div class="grade">
          <section class="card"><div class="campos"><div class="campo largo"><label for="cbNome">Nome do combo</label><input class="input" id="cbNome" value="${esc(cb.nome)}"></div>
            <div class="campo largo"><label for="cbVendas">Vendas estimadas por mês</label>${aj('vendasMesCombo')}${grupo(campoNum('id="cbVendas"', cb.vendasMes), { suf: 'un' })}<span class="ajuda">Opcional. Entra nas médias, no ponto de equilíbrio e na lista de compras.</span></div></div></section>
          <section class="card"><div class="card-titulo"><h2>Itens do combo${aj('comboItens')}</h2><span class="small muted">Preço avulso salão / delivery</span></div>
            <div class="combo-itens" id="cbItens">${cb.itens.map(linhaItem).join('')}</div>
            <div class="ferramentas" style="margin-top:.8rem"><button class="btn btn-claro btn-sm" id="cbAdd">+ Adicionar prato</button></div></section>
          <section class="card"><div class="card-titulo"><h2>Embalagens do combo${aj('comboEmb')}</h2></div>
            <label class="check-linha"><input type="checkbox" id="cbEmbPropria" ${cb.embPropria ? 'checked' : ''}> <span>Usar só as embalagens do combo (ignorar as embalagens de cada prato)</span></label>
            <p class="small muted" id="cbEmbResumo" style="margin:.5rem 0 .7rem">${resumoEmb()}</p>
            <div class="linhas-ing" id="cbEmb">${cb.embalagens.map(linhaEmbC).join('')}</div>
            <div class="ferramentas" style="margin-top:.8rem"><button class="btn btn-claro btn-sm" id="cbAddEmb">+ Embalagem do combo</button></div></section>
          <div class="ferramentas"><button class="btn btn-perigo btn-sm" id="cbExcluir">Excluir combo</button></div>
          <details class="formulas card" style="padding:.8rem 1rem"><summary>Fórmulas</summary><div class="formula" style="margin-top:.5rem"><ul>
            <li><code>Preço avulso</code> = Σ (preço de cada prato no canal × quantidade)</li>
            <li><code>Economia do cliente</code> = preço avulso − preço do combo; <code>desconto %</code> = economia ÷ preço avulso</li>
            <li><code>Custo do combo</code> = Σ (ingredientes de cada prato × quantidade) + embalagens do canal</li>
            <li><code>Embalagens</code> = as do combo + as dos pratos (1 por prato × quantidade; as de 1 por pedido entram uma vez, porque o combo é um pedido). Marcando "usar só as embalagens do combo", as dos pratos não entram.</li>
            <li><code>Margem</code> = (preço do combo − custo − frete − preço × (impostos + taxa + despesas fixas)) ÷ preço do combo. O frete entra uma vez por combo.</li>
          </ul></div></details>
        </div>
        <aside class="editor-res">${CANAIS.map(([canal, nome]) => `
          <section class="card canal-res comanda-borda"><div class="card-titulo" style="margin:0"><h2>${nome}</h2></div>
            <div class="campo"><label for="cp_${canal}">Preço do combo</label>${aj('comboPreco')}${grupo(campoNum(`id="cp_${canal}" data-cpreco="${canal}"`, canal === 'delivery' ? cb.precoDelivery : cb.precoSalao), { pre: 'R$' })}</div>
            <div class="canal-res" id="cres_${canal}"></div></section>`).join('')}</aside>
      </div>`,
      montar(el) {
        const marcar = () => { const s = $('#salvo'); if (s) { s.textContent = '✓ Salvo'; setTimeout(() => { s.textContent = ''; }, 1500); } };
        const atualizar = () => CANAIS.forEach(([c]) => { $('#cres_' + c, el).innerHTML = resumoCombo(cb, c).html; });
        const redesenharEmbC = () => { $('#cbEmb', el).innerHTML = cb.embalagens.map(linhaEmbC).join(''); $('#cbEmbResumo', el).innerHTML = resumoEmb(); };
        const redesenhar = () => { $('#cbItens', el).innerHTML = cb.itens.map(linhaItem).join(''); redesenharEmbC(); atualizar(); };
        atualizar();
        el.addEventListener('input', e => {
          const t = e.target;
          if (t.id === 'cbNome') cb.nome = t.value; else if (t.id === 'cbEmoji') cb.emoji = t.value;
          else if (t.dataset.cpreco) { const v = fmt.parse(t.value); cb[t.dataset.cpreco === 'delivery' ? 'precoDelivery' : 'precoSalao'] = isFinite(v) ? v : null; }
          else if (t.dataset.c === 'qtd') { const v = fmt.parse(t.value); cb.itens[+t.closest('[data-i]').dataset.i].qtd = isFinite(v) ? v : 0; $('#cbEmbResumo', el).innerHTML = resumoEmb(); }
          else if (t.id === 'cbVendas') { const v = fmt.parse(t.value); cb.vendasMes = isFinite(v) && v > 0 ? v : null; }
          else if (t.dataset.cef === 'qtd') { const v = fmt.parse(t.value), e2 = cb.embalagens[+t.closest('[data-ce]').dataset.ce]; e2.qtd = isFinite(v) ? v : 0; const ins = store.insumo(e2.insumoId); t.closest('[data-ce]').querySelector('.custo').textContent = ins ? fmt.brl((ins.preco || 0) * e2.qtd) : '—'; $('#cbEmbResumo', el).innerHTML = resumoEmb(); }
          else return;
          atualizar(); salvarDepois(marcar);
        });
        el.addEventListener('change', e => {
          const t = e.target;
          if (t.dataset.c === 'fichaId') { cb.itens[+t.closest('[data-i]').dataset.i].fichaId = t.value; redesenhar(); salvarDepois(marcar); }
          if (t.dataset.cef && t.tagName === 'SELECT') { cb.embalagens[+t.closest('[data-ce]').dataset.ce][t.dataset.cef] = t.value; redesenharEmbC(); atualizar(); salvarDepois(marcar); }
          if (t.id === 'cbEmbPropria') { cb.embPropria = t.checked; redesenharEmbC(); atualizar(); salvarDepois(marcar); }
        });
        el.addEventListener('click', async e => {
          const t = e.target.closest('button'); if (!t) return;
          if (t.id === 'cbAdd') { cb.itens.push({ fichaId: '', qtd: 1 }); redesenhar(); }
          if (t.id === 'cbAddEmb') { cb.embalagens.push({ insumoId: '', qtd: 1, canal: 'delivery', porPedido: false }); redesenharEmbC(); }
          if (t.dataset.remCe != null) { cb.embalagens.splice(+t.dataset.remCe, 1); redesenharEmbC(); atualizar(); salvarDepois(marcar); }
          if (t.dataset.rem != null) { cb.itens.splice(+t.dataset.rem, 1); redesenhar(); salvarDepois(marcar); }
          if (t.dataset.aplicarCombo) { const [c, v] = t.dataset.aplicarCombo.split('|'); cb[c === 'delivery' ? 'precoDelivery' : 'precoSalao'] = +v; $('#cp_' + c, el).value = n2(+v); atualizar(); salvarDepois(marcar); }
          if (t.id === 'cbExcluir' && await excluirCombo(cb)) ir('combos');
        });
      }
    };
  }
})();
