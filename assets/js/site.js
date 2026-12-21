/* Gestão A & B · Site público: menu, demonstração interativa e recursos calculados ao vivo */
(function () {
  const { fmt, calc, store, demo } = FT;
  const $ = (s, el = document) => el.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n2 = v => fmt.num(v, v % 1 === 0 ? 0 : 2);

  /* Cores da composição do preço (validadas para daltonismo nos pares vizinhos) */
  const CORES = { ing: '#1B3F73', emb: '#A9B6D6', imp: '#6B7084', taxa: '#C8161D', frete: '#F2A3A6', op: '#03264C', sobra: '#157A4B' };

  /* ---------- Menu e diálogo ---------- */
  const menuBtn = $('#menuBtn'), nav = $('#nav');
  menuBtn.addEventListener('click', () => {
    const aberto = nav.classList.toggle('aberto');
    menuBtn.setAttribute('aria-expanded', aberto);
    menuBtn.textContent = aberto ? '✕' : '☰';
  });
  nav.addEventListener('click', e => { if (e.target.closest('a')) { nav.classList.remove('aberto'); menuBtn.setAttribute('aria-expanded', false); menuBtn.textContent = '☰'; } });
  const dlg = $('#dlgConta');
  const contasLigadas = !!(FT.NUVEM_CONFIG && FT.NUVEM_CONFIG.url && FT.NUVEM_CONFIG.chave);
  document.querySelectorAll('[data-se-nuvem]').forEach(el => { el.hidden = !contasLigadas; });
  document.querySelectorAll('[data-abrir-conta]').forEach(b => b.addEventListener('click', () => {
    if (contasLigadas) { location.href = 'conta.html#criar'; return; }
    nav.classList.remove('aberto'); dlg.showModal();
  }));

  /* ---------- Vitrine: pratos de vários tipos de cozinha, calculados com os dados de exemplo ---------- */
  const VITRINE = [
    ['sushi', 0, 'Arroz por fora com gergelim, salmão e cream cheese por dentro.'],
    ['sushi', 1, 'Cone de alga nori com arroz, salmão em cubos, cream cheese e cebolinha.'],
    ['sushi', 4, 'Bolinho de arroz moldado à mão com uma fatia de atum por cima.'],
    ['pizza', 1, 'Calabresa fatiada, cebola e azeitona sobre muçarela e molho de tomate.'],
    ['pizza', 3, 'Molho de tomate, muçarela, rodelas de tomate e manjericão.'],
    ['lanches', 1, 'Pão com gergelim, carne, queijo, alface e tomate.'],
    ['lanches', 3, 'Porção de batata frita na caixinha, com ketchup.'],
    ['marmitas', 1, 'Arroz, feijão e bife acebolado na embalagem de alumínio.']
  ];
  const pratosVitrine = VITRINE.map(([kit, i, desc]) => {
    store.emMemoria(kit);
    const f = store.get().fichas[i];
    return { nome: f.nome, desc, modelo: FT.pratos ? FT.pratos.modeloDe(f) : null, emoji: f.emoji, kit, salao: store.fichaCalc(f, 'salao'), delivery: store.fichaCalc(f, 'delivery') };
  });

  /* ---------- Dados de demonstração em memória (não altera nada salvo no app) ---------- */
  const S = store.emMemoria('sushi');
  const cfg = S.cfg;
  const uramaki = S.fichas[0];

  function composicao(r) {
    return [
      { k: 'ing', rot: 'Ingredientes', v: r.ingredientes },
      { k: 'emb', rot: 'Embalagens', v: r.embalagens },
      { k: 'imp', rot: 'Impostos (' + fmt.pct(r.impostoPct, 0) + ')', v: r.imposto },
      { k: 'taxa', rot: r.rotuloTaxa + ' (' + fmt.pct(r.taxaPct, 0) + ')', v: r.taxa },
      { k: 'frete', rot: 'Frete absorvido (parte do item)', v: r.frete },
      { k: 'op', rot: 'Despesas fixas (' + fmt.pct(r.opPct, 0) + ')', v: r.operacional }
    ].filter(x => x.v > 0.004);
  }
  function barra(r) {
    const partes = composicao(r);
    const sobra = Math.max(r.lucro, 0);
    const total = partes.reduce((s, p) => s + p.v, 0) + sobra;
    return '<div class="barra-preco" role="img" aria-label="Composição do preço">' +
      partes.map(p => `<span style="width:${p.v / total * 100}%;background:${CORES[p.k]}" title="${esc(p.rot)}: ${fmt.brl(p.v)}"></span>`).join('') +
      (sobra > 0 ? `<span style="width:${sobra / total * 100}%;background:${CORES.sobra}" title="Sobra: ${fmt.brl(sobra)}"></span>` : '') + '</div>';
  }

  /* ---------- Hero: mesa giratória ---------- */
  let canalHero = 'salao', atualVit = 0;
  const nomeKit = id => (demo.SEGMENTOS.find(x => x.id === id) || {}).nome || '';
  function renderVitrine() {
    const p = pratosVitrine[atualVit], r = p[canalHero], st = store.status(r);
    $('#vitCont').textContent = String(atualVit + 1).padStart(2, '0') + ' / ' + String(pratosVitrine.length).padStart(2, '0');
    $('#vitInfo').innerHTML = `
      <div class="vit-topo">
        <div><span class="vit-kit">${esc(nomeKit(p.kit))}</span><h3>${esc(p.nome)}</h3><p>${esc(p.desc)}</p></div>
        <div class="segmentado escuro" role="group" aria-label="Canal de venda">
          <button type="button" data-canal="salao" aria-pressed="${canalHero === 'salao'}">Salão</button>
          <button type="button" data-canal="delivery" aria-pressed="${canalHero === 'delivery'}">Delivery</button>
        </div>
      </div>
      <dl class="vit-num num">
        <div><dt>Custo da ficha</dt><dd>${fmt.brl(r.cmv)}</dd></div>
        <div><dt>Preço</dt><dd>${fmt.brl(r.preco)}</dd></div>
        <div><dt>CMV</dt><dd>${fmt.pct(r.cmvPct)}</dd></div>
        <div class="sobra"><dt>Sobra</dt><dd class="${r.lucro < 0 ? 'neg' : ''}">${fmt.brl(r.lucro)}</dd></div>
      </dl>
      ${barra(r)}
      <div class="vit-rodape"><span class="selo selo-${st.id}"><span aria-hidden="true">${st.icone}</span>${st.rotulo}</span><span class="tiny">Margem ${fmt.pct(r.margem)} · Exemplo de demonstração</span></div>`;
  }
  /* Mesa giratória: pratos parados em volta da mesa; a mesa gira quando você clica e o fundo troca de cor */
  const CORES_VIT = ['#0F3B47', '#173A2B', '#4B1626', '#5C1D14', '#24461F', '#5A3410', '#5E4208', '#2E3646'];
  const N = pratosVitrine.length, PASSO = 360 / N, hero = $('.hero'), mesaEl = $('#mesa');
  mesaEl.innerHTML = `<div class="mesa-disco" id="disco">${pratosVitrine.map((p, i) => `<button type="button" class="prato-mesa" data-i="${i}" style="--a:${i * PASSO}deg" tabindex="-1" aria-label="Mostrar ${esc(p.nome)}">${p.modelo ? `<img src="${FT.pratos.src(p.modelo)}" alt="" draggable="false" decoding="async">` : `<span class="emoji-grande">${esc(p.emoji)}</span>`}</button>`).join('')}</div><span class="mesa-centro" aria-hidden="true">R$</span>`;
  const disco = $('#disco'), pratosMesa = [...mesaEl.querySelectorAll('.prato-mesa')];
  let rot = 0;
  function aplicarMesa() {
    disco.style.setProperty('--rot', rot + 'deg');
    pratosMesa.forEach((b, i) => b.classList.toggle('ativo', i === atualVit));
    hero.style.setProperty('--cor-prato', CORES_VIT[atualVit % CORES_VIT.length]);
  }
  function irVit(i) {
    const alvo = ((i % N) + N) % N; let passo = alvo - atualVit;
    if (passo > N / 2) passo -= N; if (passo < -N / 2) passo += N;
    rot -= passo * PASSO; atualVit = alvo; aplicarMesa(); renderVitrine();
  }
  const mesaCtl = { prox: () => irVit(atualVit + 1), ant: () => irVit(atualVit - 1) };
  mesaEl.addEventListener('click', e => { const b = e.target.closest('.prato-mesa'); if (b) irVit(+b.dataset.i); });
  let x0 = null;
  mesaEl.addEventListener('pointerdown', e => { x0 = e.clientX; });
  mesaEl.addEventListener('pointerup', e => { if (x0 == null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 40) { e.preventDefault(); dx < 0 ? mesaCtl.prox() : mesaCtl.ant(); } });
  $('#vitProx').addEventListener('click', () => mesaCtl.prox());
  $('#vitAnt').addEventListener('click', () => mesaCtl.ant());
  $('#vitrine').addEventListener('keydown', e => { if (e.key === 'ArrowRight') { e.preventDefault(); mesaCtl.prox(); } if (e.key === 'ArrowLeft') { e.preventDefault(); mesaCtl.ant(); } });
  aplicarMesa();
  $('#vitInfo').addEventListener('click', e => { const b = e.target.closest('[data-canal]'); if (b) { canalHero = b.dataset.canal; renderVitrine(); } });
  renderVitrine();

  /* ---------- Custos ocultos ---------- */
  (function () {
    const sal = S.insumos.find(i => i.nome.startsWith('Salmão'));
    const linhaSal = uramaki.ingredientes.find(l => l.insumoId === sal.id);
    const limpo = sal.preco / (1 - linhaSal.perda);
    const rs = store.fichaCalc(uramaki, 'salao'), rd = store.fichaCalc(uramaki, 'delivery');
    const v = store.variacao(sal.id);
    const usam = store.fichasQueUsam(sal.id).length;
    $('#custosOcultos').innerHTML = `
      <article class="card oculto"><span class="selo selo-azul">Perda e rendimento</span>
        <h3>O peixe inteiro não vira todo prato</h3>
        <div class="grande">${fmt.brl(sal.preco)}<span class="seta">→</span>${fmt.brl(limpo)}</div>
        <p class="small muted">Preço do quilo comprado e do quilo limpo, com ${fmt.pct(linhaSal.perda, 0)} de aproveitamento perdido na limpeza.</p></article>
      <article class="card oculto"><span class="selo selo-azul">Canal de venda</span>
        <h3>O mesmo prato, duas margens</h3>
        <div class="grande">${fmt.pct(rs.margem)}<span class="seta">×</span>${fmt.pct(rd.margem)}</div>
        <p class="small muted">Margem no salão e no delivery, depois de taxa do aplicativo, embalagem e frete.</p></article>
      <article class="card oculto"><span class="selo selo-azul">Aumento do fornecedor</span>
        <h3>O custo muda antes do cardápio</h3>
        <div class="grande">${v ? '+' + fmt.pct(v.pct) : '—'}</div>
        <p class="small muted">Alta do salmão na última compra. ${usam} ficha${usam === 1 ? '' : 's'} recalculada${usam === 1 ? '' : 's'} na hora, com aviso no painel.</p></article>`;
  })();

  /* ---------- Demonstração interativa ---------- */
  const SEGS_DEMO = [['sushi', 'Sushi'], ['pizza', 'Pizza'], ['lanches', 'Lanches'], ['marmitas', 'Marmitas']];
  const D = { seg: 'sushi', canal: 'salao', cfg: Object.assign({}, demo.CFG_PADRAO) };

  function carregarDemo(seg) {
    const kit = demo.KITS[seg];
    const est = FT.demo.montar(seg);
    const f = est.fichas[0];
    const ins = id => est.insumos.find(x => x.id === id);
    D.seg = seg;
    D.nome = f.nome; D.emoji = f.emoji; D.rendimento = f.rendimento; D.porcao = f.porcaoDesc;
    D.precoSalao = f.precoSalao; D.precoDelivery = f.precoDelivery;
    D.linhas = f.ingredientes.map(l => { const i = ins(l.insumoId); return { nome: i.nome, base: i.unidade, unidade: l.unidade, qtd: l.qtd, perda: Math.round(l.perda * 100), preco: i.preco }; });
    D.embDelivery = f.embalagens.reduce((s, e) => s + ins(e.insumoId).preco * e.qtd, 0);
    D.embSalao = f.embalagens.filter(e => e.canal === 'ambos').reduce((s, e) => s + ins(e.insumoId).preco * e.qtd, 0);
    void kit;
  }

  function calcularDemo() {
    const insumos = D.linhas.map((l, idx) => ({ id: idx, unidade: l.base, preco: l.preco }));
    const ficha = { rendimento: D.rendimento, ingredientes: D.linhas.map((l, idx) => ({ insumoId: idx, qtd: l.qtd, unidade: l.unidade, perda: (l.perda || 0) / 100 })) };
    const ing = calc.custoIngredientes(ficha, id => insumos[id]);
    const emb = D.canal === 'delivery' ? D.embDelivery : D.embSalao;
    const preco = D.canal === 'delivery' ? D.precoDelivery : D.precoSalao;
    const r = calc.resultado({ preco, cmv: ing.porPorcao + emb, cfg: D.cfg, canal: D.canal });
    r.ingredientes = ing.porPorcao; r.embalagens = emb;
    r.linhas = D.linhas.map((l, idx) => calc.linha(ficha.ingredientes[idx], insumos[idx]).custo);
    return r;
  }

  const campoNum = (attr, val, extra = '') => `<input class="input num" inputmode="decimal" ${attr} value="${esc(n2(val))}" ${extra}>`;

  function renderDemo() {
    const base = { kg: 'kg', L: 'L', un: 'un' };
    $('#demoApp').innerHTML = `
      <div class="demo-topo">
        <div class="segmentado" role="group" aria-label="Tipo de cozinha">${SEGS_DEMO.map(([id, n]) => `<button type="button" data-seg="${id}" aria-pressed="${D.seg === id}">${n}</button>`).join('')}</div>
        <span class="selo selo-demo">Dados de demonstração</span>
      </div>
      <div class="demo-grid">
        <div class="card">
          <div class="card-titulo"><h3>${esc(D.emoji)} ${esc(D.nome)}</h3><span class="muted small">Rende ${esc(D.porcao)}</span></div>
          <div class="tabela-wrap">
            <table class="demo-ing">
              <thead><tr><th>Ingrediente</th><th>Qtd. usada</th><th>Perda</th><th>Preço de compra</th><th class="dir">Custo</th></tr></thead>
              <tbody>${D.linhas.map((l, i) => `
                <tr>
                  <td class="nome">${esc(l.nome)}</td>
                  <td data-r="Qtd. usada"><div class="input-grupo q">${campoNum(`data-i="${i}" data-k="qtd" aria-label="Quantidade de ${esc(l.nome)}"`, l.qtd)}<span class="sufixo">${l.unidade}</span></div></td>
                  <td data-r="Perda"><div class="input-grupo p">${campoNum(`data-i="${i}" data-k="perda" aria-label="Perda de ${esc(l.nome)} em %"`, l.perda)}<span class="sufixo">%</span></div></td>
                  <td data-r="Preço/${base[l.base]}"><div class="input-grupo r"><span class="prefixo">R$</span>${campoNum(`data-i="${i}" data-k="preco" aria-label="Preço de compra de ${esc(l.nome)} por ${l.base}"`, l.preco)}</div><span class="unid">por ${base[l.base]}</span></td>
                  <td class="dir num" data-r="Custo" data-custo="${i}"></td>
                </tr>`).join('')}
              </tbody>
            </table>
          </div>
          <div class="demo-campos">
            <div class="campo"><label for="dRend">Rendimento (porções)</label>${campoNum('id="dRend" data-k="rendimento"', D.rendimento)}</div>
            <div class="campo"><label for="dEmbD">Embalagens no delivery</label><div class="input-grupo"><span class="prefixo">R$</span>${campoNum('id="dEmbD" data-k="embDelivery"', D.embDelivery)}</div></div>
            <div class="campo"><label for="dMeta">Meta de margem</label><div class="input-grupo">${campoNum('id="dMeta" data-cfg="metaMargem"', D.cfg.metaMargem)}<span class="sufixo">%</span></div></div>
          </div>
          <details class="formulas" style="margin-top:1rem">
            <summary>Premissas do cálculo (editáveis)</summary>
            <div class="demo-campos">
              <div class="campo"><label>Impostos</label><div class="input-grupo">${campoNum('data-cfg="impostoPct"', D.cfg.impostoPct)}<span class="sufixo">%</span></div></div>
              <div class="campo"><label>Taxa de cartão (salão)</label><div class="input-grupo">${campoNum('data-cfg="taxaCartaoPct"', D.cfg.taxaCartaoPct)}<span class="sufixo">%</span></div></div>
              <div class="campo"><label>Taxa do aplicativo</label><div class="input-grupo">${campoNum('data-cfg="taxaAppPct"', D.cfg.taxaAppPct)}<span class="sufixo">%</span></div></div>
              <div class="campo"><label>Frete absorvido por pedido</label><div class="input-grupo"><span class="prefixo">R$</span>${campoNum('data-cfg="freteAbsorvido"', D.cfg.freteAbsorvido)}</div></div>
              <div class="campo"><label>Itens por pedido</label><div class="input-grupo">${campoNum('data-cfg="itensPorPedido"', D.cfg.itensPorPedido)}<span class="sufixo">itens</span></div></div>
              <div class="campo"><label>Despesas fixas</label><div class="input-grupo">${campoNum('data-cfg="custoOperacionalPct"', D.cfg.custoOperacionalPct)}<span class="sufixo">% da venda</span></div></div>
            </div>
          </details>
        </div>
        <div class="card demo-res" aria-live="polite">
          <div class="card-titulo">
            <div class="segmentado" role="group" aria-label="Canal de venda">
              <button type="button" data-dcanal="salao" aria-pressed="${D.canal === 'salao'}">Salão</button>
              <button type="button" data-dcanal="delivery" aria-pressed="${D.canal === 'delivery'}">Delivery</button>
            </div>
          </div>
          <div class="campo"><label for="dPreco">Preço de venda no ${D.canal === 'delivery' ? 'delivery' : 'salão'}</label>
            <div class="input-grupo"><span class="prefixo">R$</span>${campoNum('id="dPreco" data-k="preco"', D.canal === 'delivery' ? D.precoDelivery : D.precoSalao)}</div></div>
          <div id="demoRes"></div>
        </div>
      </div>
      <p class="demo-nota">Quer salvar e editar fichas suas? <a href="app.html" style="color:var(--ouro-claro)">Abra o app</a>: ele começa com os mesmos dados de exemplo.</p>`;
    atualizarDemo();
  }

  function atualizarDemo() {
    const r = calcularDemo();
    r.linhas.forEach((c, i) => { const el = $(`[data-custo="${i}"]`); if (el) el.textContent = fmt.brl(c / (D.rendimento > 0 ? D.rendimento : 1)); });
    const tres = calc.tresPrecos(r, D.cfg.metaMargem, D.cfg.metaCMV);
    const emUso = p => r.valido && p.valor != null && Math.abs(p.valor - r.preco) < 0.005;
    const cmvAlto = r.valido && D.cfg.metaCMV > 0 && r.cmvPct > D.cfg.metaCMV / 100 + 1e-9;
    const st = !r.valido ? null : r.lucro < 0 ? ['ruim', '✕', 'Prejuízo'] : r.margem < D.cfg.metaMargem / 100 ? ['atencao', '!', 'Abaixo da meta'] : cmvAlto ? ['atencao', '!', 'CMV alto'] : ['ok', '✓', 'Na meta'];
    $('#demoRes').innerHTML = `
      <div class="metricas">
        <div class="metrica"><span class="rot">Custo da ficha (porção)</span><span class="val">${fmt.brl(r.cmv)}</span></div>
        <div class="metrica"><span class="rot">CMV</span><span class="val">${fmt.pct(r.cmvPct)}</span></div>
        <div class="metrica"><span class="rot">Sobra por venda</span><span class="val ${r.lucro < 0 ? 'cor-ruim' : ''}">${fmt.brl(r.lucro)}</span></div>
        <div class="metrica"><span class="rot">Margem</span><span class="val">${fmt.pct(r.margem)}</span></div>
      </div>
      ${st ? `<p><span class="selo selo-${st[0]}"><span aria-hidden="true">${st[1]}</span>${st[2]}</span> <span class="small muted">meta de ${n2(D.cfg.metaMargem)}% de margem e CMV de até ${n2(D.cfg.metaCMV)}%</span></p>` : '<p class="small muted">Informe um preço de venda para ver CMV e margem.</p>'}
      ${r.valido ? barra(r) + '<div class="legenda">' + composicao(r).map(p => `<span><i style="background:${CORES[p.k]}"></i>${esc(p.rot)}</span>`).join('') + `<span><i style="background:${CORES.sobra}"></i>Sobra</span></div>` : ''}
      <p class="rotulo" style="margin:1rem 0 0">Preços sugeridos (toque para aplicar)</p>
      <div class="precos3">${tres.map(p => `<button type="button" class="preco3 ${p.id === 'ideal' ? 'ideal' : ''} ${emUso(p) ? 'atual' : ''}" aria-pressed="${emUso(p)}" data-aplicar="${p.valor || ''}" ${p.valor ? '' : 'disabled'}><span class="r">${p.rotulo}</span><span class="v">${p.valor ? fmt.brl(p.valor) : 'inviável'}</span><span class="d">${emUso(p) ? '✓ em uso' : esc(p.desc)}</span></button>`).join('')}</div>
      <details class="formulas">
        <summary>Ver as fórmulas</summary>
        <div class="formula" style="margin-top:.5rem"><ul>
          <li><code>Qtd. bruta</code> = qtd. usada ÷ (1 − perda)</li>
          <li><code>Custo da ficha</code> = Σ (qtd. bruta × preço de compra) ÷ rendimento + embalagens do canal</li>
          <li><code>CMV %</code> = custo da ficha ÷ preço de venda</li>
          <li><code>Frete do item</code> = frete absorvido por pedido ÷ itens por pedido</li>
          <li><code>Sobra</code> = preço − custo da ficha − frete do item − preço × (impostos + taxa do canal + despesas fixas)</li>
          <li><code>Margem</code> = sobra ÷ preço</li>
          <li><code>Preço sugerido</code> = (custo da ficha + frete) ÷ (1 − impostos − taxa − despesas fixas − margem desejada), arredondado para ,90</li>
        </ul></div>
      </details>`;
  }

  $('#demoApp').addEventListener('click', e => {
    const s = e.target.closest('[data-seg]'); if (s) { carregarDemo(s.dataset.seg); renderDemo(); return; }
    const c = e.target.closest('[data-dcanal]'); if (c) { D.canal = c.dataset.dcanal; renderDemo(); return; }
    const a = e.target.closest('[data-aplicar]');
    if (a && a.dataset.aplicar) {
      const v = +a.dataset.aplicar;
      if (D.canal === 'delivery') D.precoDelivery = v; else D.precoSalao = v;
      $('#dPreco').value = n2(v); atualizarDemo();
    }
  });
  $('#demoApp').addEventListener('input', e => {
    const t = e.target; const v = fmt.parse(t.value);
    if (!isFinite(v)) return;
    if (t.dataset.cfg) D.cfg[t.dataset.cfg] = v;
    else if (t.dataset.i != null) D.linhas[+t.dataset.i][t.dataset.k] = v;
    else if (t.dataset.k === 'preco') { if (D.canal === 'delivery') D.precoDelivery = v; else D.precoSalao = v; }
    else if (t.dataset.k) D[t.dataset.k] = v;
    atualizarDemo();
  });
  carregarDemo('sushi');
  renderDemo();

  /* ---------- Recursos com exemplos calculados ---------- */
  (function () {
    const rs = store.fichaCalc(uramaki, 'salao'), rd = store.fichaCalc(uramaki, 'delivery');
    const temaki = S.fichas[1]; const rt = store.fichaCalc(temaki, 'delivery'); const stt = store.status(rt);
    const combo = S.combos[0]; const rc = store.comboCalc(combo, 'salao');
    const al = store.alertas()[0];
    const pe = store.equilibrio();
    const nut = calc.nutricao(uramaki, store.insumo, FT.TACO);
    const semBase = nut.linhas.filter(l => !l.taco).map(l => l.nome);
    const p100 = nut.por100;
    const ingLinhas = uramaki.ingredientes.slice(4, 7).map(l => { const i = store.insumo(l.insumoId); return `<div class="linha"><span>${esc(i.nome)} · ${n2(l.qtd)} ${l.unidade}${l.perda ? ` <span class="selo selo-ouro" style="padding:0 .4rem">perda ${fmt.pct(l.perda, 0)}</span>` : ''}</span><span>${fmt.brl(calc.linha(l, i).custo)}</span></div>`; }).join('');
    const itens = [
      ['Fichas técnicas', 'Ingredientes, quantidades, unidades, rendimento, perdas e embalagens. Custo, CMV e margem aparecem enquanto você preenche.',
        `${ingLinhas}<div class="linha" style="border-top:1px solid var(--azul-200);margin-top:.3rem;padding-top:.4rem"><span>Custo da ficha</span><span>${fmt.brl(rs.cmv)}</span></div><div class="linha"><span>CMV no salão</span><span>${fmt.pct(rs.cmvPct)}</span></div>`],
      ['Compras e fornecedores', 'Registre a nota e o preço por kg, litro ou unidade vira histórico. Se o insumo subir, você é avisado e as fichas recalculam. Compare cotações entre fornecedores e gere a lista de compras da semana pelas fichas.',
        al ? `<div class="linha"><span>${esc(al.insumo.nome)}</span><span class="cor-ruim">▲ ${fmt.pct(al.pct)}</span></div><div class="linha"><span>${fmt.brl(al.de)} → ${fmt.brl(al.para)}</span><span>${al.fichas.length} fichas</span></div><div class="small muted">Recalculadas automaticamente</div>` : ''],
      ['Cardápio com fotos', 'Cada prato com foto, preço, custo, lucro e margem. Itens abaixo da meta ganham destaque.',
        `<div class="mini-card"><div class="foto-prato">${FT.pratos ? `<img class="pimg" src="${FT.pratos.src('temaki')}" alt="" loading="lazy">` : `<span class="emoji">${esc(temaki.emoji)}</span>`}</div><div><b class="small">${esc(temaki.nome)}</b><div class="tiny muted">Delivery · ${fmt.brl(rt.preco)} · lucro ${fmt.brl(rt.lucro)}</div><span class="selo selo-${stt.id}" style="margin-top:.25rem">${stt.icone} ${stt.rotulo} · ${fmt.pct(rt.margem)}</span></div></div>`],
      ['Salão e delivery', 'Preço, custos e resultado de cada canal, com taxa do aplicativo, embalagem e frete quando informados.',
        `<div class="linha"><span>Salão</span><span>${fmt.pct(rs.margem)}</span></div><div class="barra"><i style="width:${Math.max(rs.margem, 0) * 100}%;background:#1B3F73"></i></div><div class="linha"><span>Delivery</span><span>${fmt.pct(rd.margem)}</span></div><div class="barra"><i style="width:${Math.max(rd.margem, 0) * 100}%;background:#8FA9CF"></i></div><div class="tiny muted">Margem do ${esc(uramaki.nome)}</div>`],
      ['Combos', 'Junte pratos, veja o desconto dado, quanto o cliente economiza e a margem que ainda sobra.',
        `<div class="linha"><span>Itens avulsos</span><span>${fmt.brl(rc.avulso)}</span></div><div class="linha"><span>Preço do combo</span><span>${fmt.brl(rc.preco)}</span></div><div class="linha"><span>Cliente economiza</span><span>${fmt.brl(rc.desconto)} (${fmt.pct(rc.descontoPct)})</span></div><div class="linha"><span>Margem que sobra</span><span>${fmt.pct(rc.margem)}</span></div>`],
      ['Tabela nutricional', 'Gerada da ficha no modelo da Anvisa, com dados da TACO e aviso dos ingredientes sem correspondência.',
        `<table><tr><th>Por 100 g</th><th></th></tr><tr><td>Valor energético</td><td>${fmt.num(p100.kcal, 0)} kcal</td></tr><tr><td>Carboidratos</td><td>${fmt.num(p100.carb)} g</td></tr><tr><td>Proteínas</td><td>${fmt.num(p100.prot)} g</td></tr><tr><td>Gorduras totais</td><td>${fmt.num(p100.gord)} g</td></tr></table><div class="tiny" style="margin-top:.35rem"><span class="selo selo-atencao" style="padding:0 .45rem">! ${semBase.length} sem correspondência</span> <span class="muted">${esc(semBase.join(', '))}</span></div>`],
      ['Despesas e ponto de equilíbrio', 'Cadastre aluguel, folha e contas e veja quanto precisa faturar para cobrir tudo, com as premissas à mostra.',
        `<div class="linha"><span>Despesas fixas/mês</span><span>${fmt.brl(pe.despesas)}</span></div><div class="linha"><span>Margem de contribuição</span><span>${fmt.pct(pe.mcPct)}</span></div><div class="linha"><span>Faturamento mínimo</span><span>${fmt.brl(pe.mensal)}</span></div><div class="linha"><span>Por dia (${cfg.diasMes} dias)</span><span>${fmt.brl(pe.diario)}</span></div>`],
      ['Tipos de cozinha', 'Escolha ou cadastre o seu segmento. Pratos e insumos de exemplo se adaptam ao que você vende.',
        `<div class="chips">${demo.SEGMENTOS.map((s, i) => `<span class="chip ${i === 0 ? 'on' : ''}">${esc(s.emoji)} ${esc(s.nome)}</span>`).join('')}<span class="chip">+ outro</span></div>`]
    ];
    $('#recursosGrid').innerHTML = itens.map((it, i) => `<article class="card recurso"><span class="n">${String(i + 1).padStart(2, '0')}</span><h3>${it[0]}</h3><p>${it[1]}</p><div class="vis num">${it[2]}</div></article>`).join('');
  })();

  /* ---------- Planos: estrutura pronta, valores a definir ----------
   * Para publicar os preços, preencha "preco" e "periodo" abaixo. Enquanto forem null, aparece "A definir". */
  /* Valores provisórios (referência de mercado). Para mudar, edite só esta lista. */
  const PLANOS = [
    { id: 'gratis', nome: 'Gratuito', preco: 0, periodo: 'sem prazo para acabar · sem cartão', itens: ['Até 5 fichas técnicas', 'Custo, CMV e margem no salão e no delivery', 'Teste de rendimento e preço sugerido', 'Exemplos prontos do seu tipo de cozinha'], botao: 'Criar conta grátis', link: 'conta.html#criar' },
    { id: 'mensal', nome: 'Mensal', preco: 19.9, periodo: 'por mês · sem fidelidade', itens: ['Tudo do Gratuito, sem limite de fichas', 'Combos e cardápio com fotos', 'Compras, cotações e lista de compras', 'Relatórios para imprimir ou salvar em PDF', 'Salvo na nuvem, em qualquer aparelho'] },
    { id: 'anual', nome: 'Anual', preco: 179.9, periodo: 'por ano · sai R$ 14,99 por mês', itens: ['Tudo do Mensal', 'Três meses de economia em relação ao mensal'], destaque: 'Mais econômico' },
    { id: 'vitalicio', nome: 'Vitalício', preco: 199.9, periodo: 'pagamento único · sem mensalidade', itens: ['Tudo do Mensal', 'Paga uma vez e usa enquanto o serviço existir', 'Atualizações incluídas'] }
  ];
  $('#planosGrid').innerHTML = PLANOS.map(p => `
    <article class="card plano ${p.destaque ? 'destaque' : ''}">
      ${p.destaque ? `<span class="selo selo-ouro" style="align-self:flex-start">${esc(p.destaque)}</span>` : ''}
      <h3>${esc(p.nome)}</h3>
      <div class="preco">${p.preco ? fmt.brl(p.preco) : 'Grátis'}<small>${esc(p.periodo)}</small></div>
      <ul>${p.itens.map(i => `<li>${esc(i)}</li>`).join('')}</ul>
      ${p.link ? `<a class="btn btn-claro" href="${p.link}">${esc(p.botao)}</a>`
        : `<a class="btn ${p.destaque ? 'btn-ouro' : 'btn-primario'}" href="conta.html#criar" data-whats="Olá! Quero assinar o plano ${esc(p.nome)} da Gestão A & B (${fmt.brl(p.preco)}).">Assinar pelo WhatsApp</a>`}
    </article>`).join('');
})();
