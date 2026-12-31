/* Soluções A & B · Telas: Compras, Despesas, Nutrição e Relatórios */
(function () {
  const { fmt, calc, store } = FT;
  const A = FT.app;
  const { telas, aj, esc, n2, $, $$, nCampo, campoNum, grupo, seloStatus, corMargem, toast, confirmar, modal, ir, hoje } = A;

  /* =================== INSUMOS (modal reutilizado no editor de ficha) =================== */
  const MATCH = {
    exata: ['selo-ok', 'correspondência exata'],
    aproximada: ['selo-atencao', 'correspondência aproximada'],
    automatica: ['selo-atencao', 'aproximação automática, confira'],
    manual: ['selo-azul', 'vínculo escolhido por você'],
    nenhuma: ['selo-ruim', 'sem dados nutricionais']
  };
  const CAMPOS_ROT = [['kcal', 'Valor energético', 'kcal'], ['carb', 'Carboidratos', 'g'], ['acucarTot', 'Açúcares totais', 'g'], ['acucarAd', 'Açúcares adicionados', 'g'], ['prot', 'Proteínas', 'g'], ['gord', 'Gorduras totais', 'g'], ['sat', 'Gorduras saturadas', 'g'], ['trans', 'Gorduras trans', 'g'], ['fibra', 'Fibras alimentares', 'g'], ['sodio', 'Sódio', 'mg']];
  const seloTaco = ins => { if (ins.rotulo) return '<span class="selo selo-ok">rótulo da embalagem</span>'; const m = MATCH[ins.tacoId ? (ins.tacoMatch || 'exata') : 'nenhuma'] || MATCH.nenhuma; const t = ins.tacoId && FT.TACO.get(ins.tacoId); return `<span class="selo ${m[0]}">${ins.tacoId ? rotuloBase(t, ins.tacoId) + ' · ' : ''}${m[1]}</span>`; };
  /* De qual tabela vem o alimento: "TACO 316", "IBGE" ou "USDA" */
  const rotuloBase = (t, id) => !t || (t.fonte || 'TACO') === 'TACO' ? 'TACO ' + esc(id) : t.fonte;
  /* Lista da TACO, do IBGE e do USDA agrupada por tipo de alimento; filtro = texto da busca (sem acento e sem maiúsculas) */
  const semAcento = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const opcoesTaco = (sel, filtro = '') => {
    const PULAR = ['de', 'da', 'do', 'das', 'dos', 'com', 'e', 'em', 'a', 'o'];
    const QUEIJO = ['mozarela', 'mucarela', 'mussarela', 'muzarela'];
    const SINONIMO = { mussarela: QUEIJO, mucarela: QUEIJO, muzarela: QUEIJO, mozarela: QUEIJO };
    const termos = semAcento(filtro).split(/[\s,]+/).filter(p => p && !PULAR.includes(p)).map(p => SINONIMO[p] || [p]);
    /* cada termo precisa ser o começo de uma palavra do nome: "alga" acha "Alga wakame", não "salgado" */
    const palavras = t => t._palavras || (t._palavras = semAcento(t.nome).split(/[^a-z0-9]+/).filter(Boolean));
    const passa = t => +sel === t.id || termos.every(alt => palavras(t).some(w => alt.some(p => w.startsWith(p))));
    const grupos = FT.TACO.grupos.map(g => [g, FT.TACO.lista.filter(t => t.grupo === g && passa(t))]).filter(([, l]) => l.length);
    return `<option value="">Sem correspondência</option>` + grupos.map(([g, l]) => `<optgroup label="${esc(g)}">${l.map(t => `<option value="${t.id}" ${+sel === t.id ? 'selected' : ''}>${esc(t.nome)} · ${rotuloBase(t, t.id)}</option>`).join('')}</optgroup>`).join('');
  };

  const CATS_PRONTAS = ['Sushi', 'Cozinha', 'Salão', 'Hortifrúti', 'Bebidas', 'Embalagens', 'Limpeza'];
  const NOME_UN = { kg: 'kg', L: 'litros', un: 'unidades' }, UMA = { kg: '1 kg', L: '1 litro', un: '1 unidade' };
  /* Pergunta da troca: sempre do jeito mais fácil de responder ("1 unidade tem quantos kg?"). inverte = a resposta é antiga por nova */
  const perguntaUn = (de, para) => de === 'un' || (de === 'L' && para === 'kg') ? { txt: `${UMA[de]} tem quantos ${NOME_UN[para]}?`, inverte: false, suf: para } : { txt: `${UMA[para]} tem quantos ${NOME_UN[de]}?`, inverte: true, suf: de };
  A.editarInsumo = (ins, nomeSugerido) => {
    const S = store.get();
    const novo = !ins;
    const usado = ins ? store.fichasQueUsam(ins.id).length : 0;
    const d = ins || { nome: nomeSugerido || '', tipo: 'ingrediente', categoria: '', unidade: 'kg', preco: null, gUn: null, tacoId: null };
    const cats = [...new Set(S.insumos.map(i => i.categoria).filter(Boolean).concat(CATS_PRONTAS))];
    const converte = !novo && store.temHistorico(ins.id), cont = ins ? store.planoCompras().estoque[ins.id] : null;
    let salvo = null, tocouTaco = false;
    const costume = ins ? store.fornecedoresDe(ins) : [];
    const selForn = k => `<div><label for="iForn${k}">${k + 1}º fornecedor</label><select class="input" id="iForn${k}" data-iforn><option value="">Nenhum</option>${S.fornecedores.slice().sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).map(fo => `<option value="${fo.id}" ${fo.id === costume[k] ? 'selected' : ''}>${esc(fo.nome)}</option>`).join('')}</select></div>`;
    return modal({
      titulo: novo ? 'Novo insumo' : 'Editar insumo',
      corpo: `<div class="campos">
        <div class="campo todo"><label for="iNome">Nome</label><input class="input" id="iNome" required value="${esc(d.nome)}" placeholder="Ex.: Muçarela"></div>
        <div class="campo largo"><label for="iTipo">Tipo</label>${aj('tipoInsumo')}<select class="input" id="iTipo"><option value="ingrediente" ${d.tipo !== 'embalagem' ? 'selected' : ''}>Ingrediente</option><option value="embalagem" ${d.tipo === 'embalagem' ? 'selected' : ''}>Embalagem</option></select></div>
        <div class="campo largo"><label for="iCat">Categoria</label><input class="input" id="iCat" list="iCats" value="${esc(d.categoria)}"><datalist id="iCats">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist></div>
        <div class="campo largo"><label for="iUn">Comprado por</label>${aj('compradoPor')}<select class="input" id="iUn">${[['kg', 'quilo (kg)'], ['L', 'litro (L)'], ['un', 'unidade (un)']].map(([v, n]) => `<option value="${v}" ${v === d.unidade ? 'selected' : ''}>${n}</option>`).join('')}</select><div id="iConv" class="conv-un" hidden><label for="iConvX" id="iConvT"></label>${grupo(campoNum('id="iConvX"', null), { suf: '<span id="iConvS"></span>' })}<span class="ajuda" id="iConvA"></span></div></div>
        <div class="campo largo"><label for="iPreco">Preço atual por unidade de compra</label>${aj('precoAtual')}${grupo(campoNum('id="iPreco"', d.preco), { pre: 'R$' })}<span class="ajuda">Atualizado sozinho a cada compra registrada. Mudar aqui recalcula as fichas, mas não entra no histórico de compras.</span></div>
        <div class="campo largo"><label for="iPacQtd">Vem em embalagem fechada? Nome e quanto vem</label>${aj('pacote')}<div class="pacote-campos"><input class="input" id="iPacNome" value="${esc(d.pacoteNome || '')}" placeholder="pacote, caixa…" aria-label="Nome da embalagem fechada">${grupo(campoNum('id="iPacQtd" aria-label="Quanto vem nela"', d.pacoteQtd), { suf: `<span id="iPacUn">${d.unidade}</span>` })}</div><span class="ajuda">Ex.: pacote com 50 un, caixa com 12 un, saco com 5 kg. Opcional.</span></div>
        <div class="campo todo"><span class="rotulo-campo">Estoque${aj('estoqueMinMax')}</span><div class="est-campos">
          ${[['iMin', 'Mínimo', d.estMin], ['iMax', 'Máximo', d.estMax], ['iCont', 'Contagem', cont]].map(([id, n, v]) => `<div><label for="${id}">${n}</label>${grupo(campoNum(`id="${id}"`, v), { suf: `<span data-un>${d.unidade}</span>` })}</div>`).join('')}</div><span class="ajuda">Opcional. Quando a contagem chega no mínimo, a lista de compras completa até o máximo.</span></div>
        <div class="campo todo"><span class="rotulo-campo">Fornecedores de costume${aj('fornCostume')}</span><div class="forn-campos" id="iForns">${selForn(0)}${selForn(1)}${selForn(2)}${costume.slice(3).map((_, k) => selForn(k + 3)).join('')}</div>
          ${S.fornecedores.length > 3 ? '<button type="button" class="btn btn-fantasma btn-sm" id="iFornMais">+ Mais um fornecedor</button>' : ''}<span class="ajuda">O 1º já vem escolhido ao registrar a compra. Todos entram na cotação deste insumo.</span></div>
        <div class="campo largo" id="iGunBox"><label for="iGun">Peso de 1 unidade</label>${aj('pesoUnidade')}${grupo(campoNum('id="iGun"', d.gUn), { suf: 'g' })}<span class="ajuda">Opcional, para a tabela nutricional.</span></div>
        <div class="campo todo"><label for="iTaco">Correspondência na tabela nutricional (TACO, IBGE ou USDA)</label>${aj('taco')}<input class="input" id="iTacoBusca" type="search" placeholder="Buscar entre ${FT.TACO.lista.length} alimentos (ex.: salmão cru)" autocomplete="off" style="margin-bottom:.4rem"><select class="input" id="iTaco">${opcoesTaco(d.tacoId)}</select><span class="ajuda" id="iTacoAjuda">Escolha só se o alimento for o mesmo (cru ou cozido também conta). Na dúvida, deixe sem correspondência.</span></div>
        <div class="campo todo"><details class="de-onde rotulo-ins" id="iRot" ${d.rotulo ? 'open' : ''}><summary>Ou use os valores do rótulo da embalagem${aj('rotulo')}</summary>
          <p class="ajuda" style="margin:.3rem 0 .6rem">Copie da tabela "Informação nutricional" da embalagem do produto que você compra. Preenchido, o rótulo vale no lugar da tabela. Para não usar, deixe tudo em branco.</p>
          <div class="rot-grade">
            <div class="campo"><label for="iRotBase">Os valores são por</label><select class="input" id="iRotBase"><option value="100" ${!d.rotulo || d.rotulo.base === 100 ? 'selected' : ''}>100 g ou ml</option><option value="porcao" ${d.rotulo && d.rotulo.base !== 100 ? 'selected' : ''}>porção</option></select></div>
            <div class="campo" id="iRotPorcBox"><label for="iRotPorc">Tamanho da porção</label>${grupo(campoNum('id="iRotPorc"', d.rotulo && d.rotulo.base !== 100 ? d.rotulo.base : null), { suf: 'g ou ml' })}</div>
            ${CAMPOS_ROT.map(([k, nome, un]) => `<div class="campo"><label for="iR_${k}">${nome}</label>${grupo(campoNum(`id="iR_${k}"`, d.rotulo && d.rotulo.v ? d.rotulo.v[k] : null), { suf: un })}</div>`).join('')}
          </div></details></div>
      </div>`,
      acoes: [{ rotulo: 'Cancelar', valor: null }, { rotulo: novo ? 'Cadastrar' : 'Salvar', classe: 'btn-primario', valor: 'ok', submit: true }],
      aoAbrir: dlg => {
        const CONV = [['#iPreco', d.preco, -1], ['#iPacQtd', d.pacoteQtd, 1], ['#iMin', d.estMin, 1], ['#iMax', d.estMax, 1], ['#iCont', cont, 1]];
        const preencher = k => CONV.forEach(([q, v, s]) => { if (v != null && v !== '') $(q, dlg).value = nCampo(s > 0 ? v * k : v / k); });
        const conv = () => { // a resposta da pessoa já ajusta preço, pacote e estoque na tela, para ela conferir
          const nova = $('#iUn', dlg).value, muda = converte && nova !== d.unidade; $('#iConv', dlg).hidden = !muda; if (!muda) return;
          const p = perguntaUn(d.unidade, nova), x = fmt.parse($('#iConvX', dlg).value); $('#iConvT', dlg).textContent = p.txt; $('#iConvS', dlg).textContent = p.suf;
          $('#iConvA', dlg).textContent = x > 0 ? `O preço passa a ser por ${nova} e as ${usado === 1 ? 'quantidades da ficha' : `quantidades das ${usado} fichas`} são convertidas. O custo dos pratos continua o mesmo.` : 'O app converte o preço, as fichas, as compras e o estoque.';
          if (x > 0) preencher(p.inverte ? 1 / x : x);
        };
        $('#iConvX', dlg).addEventListener('input', conv);
        const mais = $('#iFornMais', dlg), nForn = () => dlg.querySelectorAll('[data-iforn]').length;
        if (mais) { mais.hidden = nForn() >= S.fornecedores.length; mais.onclick = () => { $('#iForns', dlg).insertAdjacentHTML('beforeend', selForn(nForn())); $('#iForn' + (nForn() - 1), dlg).focus(); mais.hidden = nForn() >= S.fornecedores.length; }; }
        const ajusta = e => { const u = $('#iUn', dlg).value; $('#iGunBox', dlg).hidden = u !== 'un'; $('#iPacUn', dlg).textContent = u; dlg.querySelectorAll('[data-un]').forEach(x => { x.textContent = u; });
          if (e && converte) { preencher(1); const p = u !== d.unidade && perguntaUn(d.unidade, u); $('#iConvX', dlg).value = p && d.unidade === 'un' && u === 'kg' && d.gUn > 0 ? nCampo(d.gUn / 1000) : ''; conv(); if (p) $('#iConvX', dlg).focus(); } }; $('#iUn', dlg).onchange = ajusta; ajusta();
        const base = () => { $('#iRotPorcBox', dlg).hidden = $('#iRotBase', dlg).value === '100'; }; $('#iRotBase', dlg).onchange = base; base();
        const busca = $('#iTacoBusca', dlg), selT = $('#iTaco', dlg);
        /* Sugestão enquanto digita o nome: aparece como botão e só vale se a pessoa clicar. Nada é ligado sozinho. */
        let tocou = !novo && !['automatica', 'nenhuma'].includes(d.tacoMatch || 'nenhuma');
        selT.addEventListener('change', () => { tocou = true; tocouTaco = true; });
        const ajudaT = $('#iTacoAjuda', dlg);
        const tipoEmb = () => {
          const emb = $('#iTipo', dlg).value === 'embalagem';
          selT.disabled = emb; busca.disabled = emb;
          if (emb) { selT.value = ''; ajudaT.textContent = 'Embalagem não entra na tabela nutricional.'; }
        };
        $('#iTipo', dlg).addEventListener('change', tipoEmb);
        $('#iNome', dlg).addEventListener('input', () => {
          if (tocou || !FT.tacoAuto || $('#iTipo', dlg).value === 'embalagem') return;
          const s = FT.tacoAuto.sugerir($('#iNome', dlg).value);
          ajudaT.innerHTML = s ? `Parecido na TACO: <b>${esc(s.nome)}</b>. <button type="button" class="btn btn-claro btn-sm" id="iTacoUsar" data-id="${s.id}">Usar este</button> Só use se for o mesmo alimento.` : 'Nenhum alimento parecido na TACO. Você pode buscar acima, usar o rótulo da embalagem ou deixar sem correspondência.';
        });
        ajudaT.addEventListener('click', e => { const b = e.target.closest('#iTacoUsar'); if (!b) return; selT.innerHTML = opcoesTaco(b.dataset.id, ''); selT.value = b.dataset.id; busca.value = ''; tocou = true; tocouTaco = true; ajudaT.textContent = 'Ligado à TACO. Você pode trocar na lista acima.'; });
        tipoEmb();
        if (novo && d.nome) $('#iNome', dlg).dispatchEvent(new Event('input'));
        busca.oninput = () => { const atual = selT.value; selT.innerHTML = opcoesTaco(atual, busca.value); const n = selT.querySelectorAll('option[value]:not([value=""])').length; $('#iTacoAjuda', dlg).textContent = busca.value ? (n ? `${n} alimento${n === 1 ? '' : 's'} encontrado${n === 1 ? '' : 's'}. Escolha na lista abaixo.` : 'Nada encontrado. A TACO não tem todos os produtos (por exemplo cream cheese, alga nori e tilápia). Tente outra palavra ou deixe sem correspondência.') : 'Escolha só se o alimento for o mesmo (cru ou cozido também conta). Na dúvida, deixe sem correspondência.'; }; $('#iNome', dlg).focus(); },
      aoConfirmar: f => {
        const nome = $('#iNome', f).value.trim();
        const preco = fmt.parse($('#iPreco', f).value);
        if (!nome) { $('#iNome', f).focus(); toast('Informe o nome do insumo.', 'aviso'); return false; }
        if (!(preco >= 0)) { $('#iPreco', f).focus(); toast('Informe o preço atual (pode ser 0 se ainda não souber).', 'aviso'); return false; }
        const tacoNovo = $('#iTaco', f).value ? +$('#iTaco', f).value : null;
        const vals = {}; let algum = false, ruim = null;
        CAMPOS_ROT.forEach(([k, nome]) => { const t = $('#iR_' + k, f).value.trim(); if (t === '') { vals[k] = null; return; } const x = fmt.parse(t); if (!(x >= 0)) ruim = ruim || [k, nome]; vals[k] = x; algum = true; });
        if (ruim) { $('#iRot', f).open = true; $('#iR_' + ruim[0], f).focus(); toast(`Confira o valor de ${ruim[1].toLowerCase()} no rótulo.`, 'aviso'); return false; }
        let rotulo = null;
        if (algum) {
          const b = $('#iRotBase', f).value === '100' ? 100 : fmt.parse($('#iRotPorc', f).value);
          if (!(b > 0)) { $('#iRot', f).open = true; $('#iRotPorc', f).focus(); toast('Informe o tamanho da porção do rótulo, em gramas ou ml.', 'aviso'); return false; }
          if (vals.kcal == null) { $('#iRot', f).open = true; $('#iR_kcal', f).focus(); toast('Preencha pelo menos o valor energético (kcal) do rótulo.', 'aviso'); return false; }
          rotulo = { base: b, v: vals };
        }
        const nova = $('#iUn', f).value, est = {}; let estRuim = null;
        ['iMin', 'iMax', 'iCont'].forEach(k => { const t = $('#' + k, f).value.trim(); est[k] = t === '' ? null : fmt.parse(t); if (est[k] != null && !(est[k] >= 0)) estRuim = estRuim || k; });
        if (estRuim) { $('#' + estRuim, f).focus(); toast('Confira o número do estoque.', 'aviso'); return false; }
        if (est.iMin > 0 && est.iMax > 0 && est.iMin > est.iMax) { $('#iMax', f).focus(); toast('O estoque máximo precisa ser maior que o mínimo.', 'aviso'); return false; }
        if (converte && nova !== d.unidade) {
          const x = fmt.parse($('#iConvX', f).value), p = perguntaUn(d.unidade, nova);
          if (!(x > 0)) { $('#iConvX', f).focus(); toast('Responda: ' + p.txt, 'aviso'); return false; }
          store.converterUnidade(ins.id, nova, p.inverte ? 1 / x : x);
          if (cot.itens && ins.id in cot.itens) delete cot.itens[ins.id]; // quantidade digitada na unidade antiga
        }
        const o = Object.assign(ins || { id: store.uid('ins') }, {
          nome, tipo: $('#iTipo', f).value, categoria: $('#iCat', f).value.trim(), unidade: nova, preco: ins && $('#iPreco', f).value.trim() === nCampo(ins.preco) ? ins.preco : preco,
          gUn: fmt.parse($('#iGun', f).value) || null
        });
        // embalagem nunca tem TACO; escolha feita pela pessoa (na lista ou no botão "Usar este") é dela
        if (o.tipo === 'embalagem') { o.tacoId = null; o.tacoMatch = 'nenhuma'; }
        else if (tacoNovo !== (d.tacoId || null) || (tocouTaco && tacoNovo)) { o.tacoId = tacoNovo; o.tacoMatch = tacoNovo ? 'manual' : 'nenhuma'; }
        else if (novo) { o.tacoId = null; o.tacoMatch = 'nenhuma'; }
        const pac = fmt.parse($('#iPacQtd', f).value);
        if (pac > 0) { o.pacoteQtd = pac; o.pacoteNome = $('#iPacNome', f).value.trim().slice(0, 30) || 'pacote'; } else { delete o.pacoteQtd; delete o.pacoteNome; }
        const fs = [...new Set([...f.querySelectorAll('[data-iforn]')].map(x => x.value).filter(Boolean))];
        if (fs.length) o.fornecedorId = fs[0]; else delete o.fornecedorId;
        if (fs.length > 1) o.outrosFornecedores = fs.slice(1); else delete o.outrosFornecedores;
        if (est.iMin > 0) o.estMin = est.iMin; else delete o.estMin;
        if (est.iMax > 0) o.estMax = est.iMax; else delete o.estMax;
        o.tacoAuto = 1;
        if (rotulo) o.rotulo = rotulo; else delete o.rotulo;
        store.upsert('insumos', o); salvo = o;
        const antes = store.planoCompras().estoque[o.id]; if (est.iCont == null ? antes != null : antes == null || Math.abs(antes - est.iCont) > 0.004) store.contar(o.id, est.iCont == null ? NaN : est.iCont, hoje());
      }
    }).then(() => salvo);
  };

  async function editarFornecedor(fo) {
    let salvo = null; const cats = store.categoriasInsumos(), marcadas = fo ? store.catsFornecedor(fo) : [];
    await modal({
      titulo: fo ? 'Editar fornecedor' : 'Novo fornecedor',
      corpo: `<div class="campos"><div class="campo todo"><label for="foNome">Nome</label><input class="input" id="foNome" value="${esc(fo ? fo.nome : '')}"></div>
        ${cats.length ? `<fieldset class="campo todo marca-cats"><legend>O que ele fornece</legend><div class="chips-f">${cats.map(c => `<label><input type="checkbox" name="foCats" value="${esc(c)}" ${marcadas.includes(c) ? 'checked' : ''}><span>${esc(c)}</span></label>`).join('')}</div><span class="ajuda">Na cotação, ele recebe só os itens destas categorias e os insumos em que é o fornecedor de costume.</span></fieldset>` : ''}
        <div class="campo largo"><label for="foCat">Observação</label><input class="input" id="foCat" value="${esc(fo ? fo.categoria : '')}" placeholder="Ex.: atacado, entrega às terças"></div>
        <div class="campo largo"><label for="foCont">Contato</label><input class="input" id="foCont" value="${esc(fo ? fo.contato : '')}"></div>
        <div class="campo largo"><label for="foTel">Telefone / WhatsApp</label><input class="input" id="foTel" inputmode="tel" value="${esc(fo ? fo.telefone : '')}"></div></div>`,
      acoes: [{ rotulo: 'Cancelar', valor: null }, { rotulo: 'Salvar', classe: 'btn-primario', valor: 'ok', submit: true }],
      aoAbrir: d => $('#foNome', d).focus(),
      aoConfirmar: f => {
        const nome = $('#foNome', f).value.trim(); if (!nome) { $('#foNome', f).focus(); return false; }
        salvo = store.upsert('fornecedores', Object.assign(fo || { id: store.uid('for') }, { nome, cats: [...f.querySelectorAll('[name=foCats]:checked')].map(x => x.value), categoria: $('#foCat', f).value.trim(), contato: $('#foCont', f).value.trim(), telefone: $('#foTel', f).value.trim() }));
      }
    });
    return salvo;
  }

  /* Gráfico de linha (preço ao longo do tempo), desenhado na largura real do contêiner */
  function linhaPreco(el, h) {
    const W = Math.max(el.clientWidth, 280), H = 200, m = { t: 18, r: 18, b: 30, l: 64 };
    if (h.length < 1) { el.innerHTML = '<p class="muted small">Sem compras registradas para este insumo.</p>'; return; }
    const ts = h.map(c => new Date(c.data + 'T12:00:00').getTime());
    const vs = h.map(c => c.precoUnit);
    const t0 = Math.min(...ts), t1 = Math.max(...ts) || t0 + 1;
    const v0 = Math.min(...vs) * 0.92, v1 = Math.max(...vs) * 1.06;
    const x = t => m.l + (t1 === t0 ? (W - m.l - m.r) / 2 : (t - t0) / (t1 - t0) * (W - m.l - m.r));
    const y = v => m.t + (1 - (v - v0) / (v1 - v0 || 1)) * (H - m.t - m.b);
    const ticks = [v0, (v0 + v1) / 2, v1];
    const pts = h.map((c, i) => [x(ts[i]), y(vs[i]), c]);
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Evolução do preço por compra">
      ${ticks.map(v => `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="#E4E4E4"/><text x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end">${fmt.brl(v)}</text>`).join('')}
      <polyline fill="none" stroke="#1B3F73" stroke-width="2" stroke-linejoin="round" points="${pts.map(p => p[0] + ',' + p[1]).join(' ')}"/>
      ${pts.map(p => `<g data-tip="${fmt.data(p[2].data)}: ${fmt.brl(p[2].precoUnit)}"><circle cx="${p[0]}" cy="${p[1]}" r="12" fill="transparent"/><circle cx="${p[0]}" cy="${p[1]}" r="5" fill="#1B3F73" stroke="#fff" stroke-width="2"/></g>`).join('')}
      <text x="${pts[pts.length - 1][0]}" y="${pts[pts.length - 1][1] - 10}" text-anchor="end" class="val">${fmt.brl(vs[vs.length - 1])}</text>
      <text x="${m.l}" y="${H - 8}">${fmt.data(h[0].data)}</text><text x="${W - m.r}" y="${H - 8}" text-anchor="end">${fmt.data(h[h.length - 1].data)}</text>
    </svg>`;
  }

  /* =================== COMPRAS =================== */
  let ultimoImpacto = null;
  /* Nota em digitação: data e fornecedor ficam para a próxima; cada linha é um item */
  const linhaVazia = () => ({ ins: '', qtd: '', un: '', total: '' });
  const nota = { data: null, forn: '', linhas: [linhaVazia()] };
  const unidadesCompra = ins => ins ? [[ins.unidade, ins.unidade]].concat(ins.pacoteQtd > 0 ? [['pac', ins.pacoteNome || 'pacote']] : []) : [['', '—']];
  const linhaNota = (S, l, i) => { const ins = store.insumo(l.ins); return `<div class="linha-nota" data-n="${i}">
      <div><label for="cIns${i}">Insumo</label><select class="input" id="cIns${i}" data-cn="ins"><option value="">Escolha…</option>${S.insumos.slice().sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).map(x => `<option value="${x.id}" ${x.id === l.ins ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></div>
      <div><label for="cQtd${i}">Quantidade${i === 0 ? aj('qtdComprada') : ''}</label><div class="qtd-un">${campoNum(`id="cQtd${i}" data-cn="qtd"`, l.qtd === '' ? null : fmt.parse(l.qtd))}<select class="input" data-cn="un" aria-label="Unidade da quantidade">${unidadesCompra(ins).map(([v, t]) => `<option value="${v}" ${v === l.un ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div></div>
      <div><label for="cTotal${i}">Valor total pago${i === 0 ? aj('valorTotal') : ''}</label>${grupo(campoNum(`id="cTotal${i}" data-cn="total"`, l.total === '' ? null : fmt.parse(l.total)), { pre: 'R$' })}</div>
      <button type="button" class="btn btn-fantasma btn-icone" data-rem-n="${i}" aria-label="Tirar este item da nota" ${nota.linhas.length < 2 ? 'hidden' : ''}>✕</button></div>`; };
  /* Confere uma linha: preço por unidade de compra e se parece errado (o dobro ou a metade do preço atual) */
  function conferirLinha(l) {
    const ins = store.insumo(l.ins); const q = fmt.parse(l.qtd), tot = fmt.parse(l.total);
    if (!ins || !(q > 0) || !(tot >= 0)) return null;
    const qtd = l.un === 'pac' && ins.pacoteQtd > 0 ? q * ins.pacoteQtd : q;
    const pu = tot / qtd; const ult = store.ultimaCompra(ins.id);
    const ref = ins.preco > 0 ? ins.preco : ult && ult.precoUnit > 0 ? ult.precoUnit : null;
    const razao = ref ? pu / ref : null;
    return { ins, qtd, pacotes: qtd !== q ? q : null, valorTotal: tot, pu, ult, ref, estranho: razao != null && (razao >= 2 || razao <= 0.5), razao };
  }
  let insumoHist = null;
  telas.insumos = () => telas.compras(['insumos']);
  telas.compras = (params) => {
    const S = store.get();
    const aba = params[0] || 'registrar';
    const abas = [['registrar', 'Registrar compra'], ['lista', 'Lista de compras'], ['cotacao', 'Cotação'], ['insumos', 'Insumos'], ['fornecedores', 'Fornecedores'], ['historico', 'Histórico de preços']];
    const al = store.alertas();
    let corpo = '';
    if (aba === 'registrar') {
      corpo = `<div class="grade g-21">
        <section class="card"><div class="card-titulo"><h2>Registrar compra${aj('registrarCompra')}</h2><a class="btn btn-fantasma btn-sm" href="#/compras/cotacao">Só cotou? Registre em Cotação</a></div>
          ${!S.insumos.length ? '<p class="muted">Cadastre um insumo primeiro.</p>' : ''}
          <form id="fCompra" class="campos" novalidate>
            <div class="campo"><label for="cData">Data</label><input class="input" type="date" id="cData" value="${nota.data || hoje()}" max="${hoje()}"></div>
            <div class="campo largo"><label for="cForn">Fornecedor</label><select class="input" id="cForn"><option value="">Sem fornecedor</option>${S.fornecedores.map(f => `<option value="${f.id}" ${f.id === nota.forn ? 'selected' : ''}>${esc(f.nome)}</option>`).join('')}</select></div>
            <div class="campo" style="justify-content:flex-end"><button type="button" class="btn btn-fantasma btn-sm" id="cNovoForn">+ Fornecedor</button></div>
            <div class="campo todo"><div class="linhas-nota" id="cLinhas">${nota.linhas.map((l, i) => linhaNota(S, l, i)).join('')}</div>
              <div class="ferramentas" style="margin-top:.6rem"><button type="button" class="btn btn-claro btn-sm" id="cAddLinha">+ Outro item desta nota</button><button type="button" class="btn btn-fantasma btn-sm" id="cNovoIns">+ Cadastrar insumo</button></div>
              <span class="ajuda">Data e fornecedor continuam escolhidos depois de registrar, para a próxima nota do mesmo dia.</span></div>
            <div class="campo todo"><div id="cPrevia" class="formula" hidden></div></div>
            <div class="campo todo"><button class="btn btn-primario" type="submit" id="cEnviar">Registrar compra</button></div>
          </form>
        </section>
        <section class="card"><div class="card-titulo"><h2>Alertas de aumento${aj('alertasAumento')}</h2><span class="small muted">a partir de ${n2(S.cfg.alertaAumentoPct)}%</span></div>
          ${al.length ? `<div class="lista-itens">${al.map(a => `<div class="item-linha alerta ${a.lido ? 'lido' : ''}"><div><div class="tit">${esc(a.insumo.nome)} <span class="cor-ruim">▲ ${fmt.pct(a.pct)}</span>${a.tipo === 'periodo' ? ` <span class="small muted">em ${a.dias} dias</span>` : ''}</div><div class="det">${A.textoAlerta(a)}${(v => v && v.manual ? `<br>Preço em uso, digitado à mão: ${fmt.brl(v.para)} (${v.pct > 0 ? '+' : ''}${fmt.pct(v.pct)} contra a última compra)` : '')(store.variacao(a.insumo.id))}<br>Afeta: ${a.fichas.map(f => `<a href="#/fichas/${f.id}">${esc(f.nome)}</a>`).join(', ') || 'nenhuma ficha'}</div></div>${a.lido ? '' : `<div class="acoes"><button class="btn btn-claro btn-sm" data-lido="${a.compraId}">Visto</button></div>`}</div>`).join('')}</div>` : '<p class="muted small">Nenhum aumento acima do limite nas últimas compras, nem somando os últimos 30 dias.</p>'}
        </section>
      </div>
      <div id="impacto"></div>`;
    }
    if (aba === 'lista') corpo = htmlLista(S);
    if (aba === 'cotacao') corpo = htmlCotacao(S);
    const passa = store.filtroCozinha();
    if (aba === 'insumos' && params[1] === 'contagem') corpo = htmlContagem(S);
    else if (aba === 'insumos') {
      const est = store.planoCompras().estoque;
      corpo = `${A.avisoCozinha()}<div class="ferramentas"><button class="btn btn-primario btn-sm" id="novoInsumo">+ Novo insumo</button><a class="btn btn-claro btn-sm" href="#/compras/insumos/contagem">Contar estoque</a><button class="btn btn-claro btn-sm" data-acao="colar" data-tipo="insumos">${FT.ic('colar')}Colar lista</button><span class="small muted">O preço é o da compra mais recente, ou o que você digitou depois dela.</span></div>
        <section class="card" style="padding:.6rem"><div class="tabela-wrap"><table class="tabela num"><thead><tr><th>Insumo</th><th>Categoria</th><th class="dir">Preço atual${aj('precoAtual')}</th><th class="dir">Variação${aj('variacaoPreco')}</th><th class="dir">Estoque${aj('estoqueMinMax')}</th><th>TACO${aj('correspondencia')}</th><th class="dir">Fichas</th><th></th></tr></thead><tbody>
        ${S.insumos.filter(passa).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).map(i => { const v = store.variacao(i.id); const n = store.fichasQueUsam(i.id).length; return `<tr>
          <td><b>${esc(i.nome)}</b>${i.tipo === 'embalagem' ? ' <span class="selo selo-azul">embalagem</span>' : ''}${i.demo ? ' <span class="selo selo-demo">demo</span>' : ''}</td><td>${esc(i.categoria || '—')}</td>
          <td class="dir">${fmt.brl(i.preco)}/${i.unidade}</td>
          <td class="dir">${v ? `<span class="${v.pct > 0 ? 'cor-ruim' : v.pct < 0 ? 'cor-ok' : ''}">${v.pct > 0 ? '▲' : v.pct < 0 ? '▼' : ''} ${fmt.pct(v.pct)}</span><br><span class="tiny muted">${v.manual ? 'digitado à mão · última compra' : 'antes'} ${fmt.brl(v.de)}</span>` : '<span class="muted">—</span>'}</td>
          <td class="dir">${est[i.id] != null ? `<b class="${store.reporAte(i) > est[i.id] ? 'cor-ruim' : ''}">${n2(est[i.id])} ${i.unidade}</b>` : '<span class="muted">—</span>'}${i.estMin || i.estMax ? `<br><span class="tiny muted">${[i.estMin ? 'mín. ' + n2(i.estMin) : '', i.estMax ? 'máx. ' + n2(i.estMax) : ''].filter(Boolean).join(' · ')}</span>` : ''}</td>
          <td>${i.tipo === 'embalagem' ? '<span class="muted small">não se aplica</span>' : seloTaco(i)}</td><td class="dir">${n}</td>
          <td style="white-space:nowrap"><button class="btn btn-fantasma btn-sm" data-edit-ins="${i.id}">Editar</button><button class="btn btn-fantasma btn-sm" data-hist="${i.id}">Histórico</button><button class="btn btn-fantasma btn-icone" data-del-ins="${i.id}" aria-label="Excluir ${esc(i.nome)}">✕</button></td></tr>`; }).join('') || '<tr><td colspan="8" class="vazio">Nenhum insumo cadastrado.</td></tr>'}
        </tbody></table></div></section>`;
    }
    if (aba === 'fornecedores') {
      corpo = `<div class="ferramentas"><button class="btn btn-primario btn-sm" id="novoForn">+ Novo fornecedor</button></div>
        <div class="grade g3">${S.fornecedores.map(fo => { const cs = S.compras.filter(c => c.fornecedorId === fo.id).sort((a, b) => b.data.localeCompare(a.data)); const total = cs.reduce((s, c) => s + c.valorTotal, 0); return `<section class="card"><div class="card-titulo"><h2>${esc(fo.nome)}</h2>${fo.demo ? '<span class="selo selo-demo">demo</span>' : ''}</div>
          <div class="small muted">${[Array.isArray(fo.cats) && fo.cats.length ? 'Fornece: ' + fo.cats.join(', ') : '', fo.categoria, fo.contato, fo.telefone].filter(Boolean).map(esc).join(' · ')}</div>
          <p class="small" style="margin:.6rem 0">${cs.length} compra(s) · ${fmt.brl(total)}${cs[0] ? ` · última em ${fmt.data(cs[0].data)}` : ''}</p>
          <div class="ferramentas"><button class="btn btn-claro btn-sm" data-edit-forn="${fo.id}">Editar</button><button class="btn btn-fantasma btn-sm" data-del-forn="${fo.id}">Excluir</button></div></section>`; }).join('') || '<div class="card vazio">Nenhum fornecedor cadastrado.</div>'}</div>`;
    }
    if (aba === 'historico') {
      const comCompras = S.insumos.filter(i => S.compras.some(c => c.insumoId === i.id));
      if (!insumoHist || !store.insumo(insumoHist)) insumoHist = (comCompras[0] || S.insumos[0] || {}).id;
      const h = insumoHist ? store.historico(insumoHist) : [];
      const ins = store.insumo(insumoHist);
      corpo = `<div class="ferramentas"><select class="input" style="width:auto;min-width:240px" id="hIns" aria-label="Insumo">${S.insumos.slice().sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).map(i => `<option value="${i.id}" ${i.id === insumoHist ? 'selected' : ''}>${esc(i.nome)}${S.compras.some(c => c.insumoId === i.id) ? '' : ' (sem compras)'}</option>`).join('')}</select></div>
        <section class="card"><div class="card-titulo"><h2>Preço por ${ins ? ins.unidade : ''} · ${ins ? esc(ins.nome) : ''}${aj('historicoPreco')}</h2></div><div class="grafico" id="gHist"></div></section>
        <section class="card" style="padding:.6rem"><div class="tabela-wrap"><table class="tabela num"><thead><tr><th>Data</th><th>Fornecedor</th><th class="dir">Quantidade</th><th class="dir">Total</th><th class="dir">Preço unitário</th><th class="dir">Variação</th><th></th></tr></thead><tbody>
          ${h.slice().reverse().map((c, i, arr) => { const ant = arr[i + 1]; const v = ant ? c.precoUnit / ant.precoUnit - 1 : null; const fo = store.fornecedor(c.fornecedorId); return `<tr><td>${fmt.data(c.data)}</td><td>${fo ? esc(fo.nome) : '—'}</td><td class="dir">${n2(c.qtd)} ${ins.unidade}</td><td class="dir">${fmt.brl(c.valorTotal)}</td><td class="dir"><b>${fmt.brl(c.precoUnit)}</b></td><td class="dir">${v == null ? '—' : `<span class="${v > 0 ? 'cor-ruim' : v < 0 ? 'cor-ok' : ''}">${v > 0 ? '▲' : v < 0 ? '▼' : ''} ${fmt.pct(v)}</span>`}</td><td><button class="btn btn-fantasma btn-icone" data-del-compra="${c.id}" aria-label="Excluir compra">✕</button></td></tr>`; }).join('') || '<tr><td colspan="7" class="muted">Sem compras.</td></tr>'}
        </tbody></table></div></section>`;
    }
    return {
      titulo: 'Compras e fornecedores',
      topo: aba === 'lista' && S.fichas.length ? '<button class="btn btn-primario btn-sm" data-imprimir>' + FT.ic('imprimir') + 'Imprimir ou salvar PDF</button>' : '',
      html: `<div class="abas nao-imprimir" role="tablist">${abas.map(([id, n]) => `<button role="tab" aria-selected="${aba === id}" class="${aba === id ? 'ativo' : ''}" data-aba="${id}">${n}</button>`).join('')}</div>${corpo}`,
      montar(el) {
        el.addEventListener('click', async e => {
          const t = e.target.closest('button'); if (!t) return;
          if (t.dataset.aba) ir('compras/' + t.dataset.aba);
          if (t.dataset.lido) { S.alertasLidos.push(t.dataset.lido); store.save(); A.render(); }
          if (t.id === 'novoInsumo') { if (await A.editarInsumo()) { toast('Insumo cadastrado.'); A.render(); } }
          if (t.dataset.editIns) { if (await A.editarInsumo(store.insumo(t.dataset.editIns))) { toast('Insumo salvo. Fichas recalculadas.'); A.render(); } }
          if (t.dataset.hist) { insumoHist = t.dataset.hist; ir('compras/historico'); }
          if (t.dataset.delIns) {
            const i = store.insumo(t.dataset.delIns); const n = store.fichasQueUsam(i.id).length;
            if (n) { toast(`${esc(i.nome)} está em ${n} ficha(s). Remova-o das fichas antes de excluir.`, 'aviso'); return; }
            if (await confirmar('Excluir insumo?', `<b>${esc(i.nome)}</b> e o histórico de compras dele serão apagados.`, 'Excluir', 'btn-perigo')) { S.compras = S.compras.filter(c => c.insumoId !== i.id); store.remove('insumos', i.id); A.render(); }
          }
          if (t.id === 'novoForn' || t.id === 'cNovoForn') {
            const fo = await editarFornecedor();
            if (fo) { if (t.id === 'cNovoForn') { const s = $('#cForn', el); s.insertAdjacentHTML('beforeend', `<option value="${fo.id}">${esc(fo.nome)}</option>`); s.value = fo.id; } else A.render(); }
          }
          if (t.id === 'cNovoIns') { const ins = await A.editarInsumo(); if (ins) { const ss = $$('[data-cn="ins"]', el); ss.forEach(x => x.insertAdjacentHTML('beforeend', `<option value="${ins.id}">${esc(ins.nome)}</option>`)); const s = ss[ss.length - 1]; s.value = ins.id; s.dispatchEvent(new Event('change', { bubbles: true })); } }
          if (t.dataset.editForn) { if (await editarFornecedor(store.fornecedor(t.dataset.editForn))) A.render(); }
          if (t.dataset.delForn) { const fo = store.fornecedor(t.dataset.delForn); if (await confirmar('Excluir fornecedor?', `<b>${esc(fo.nome)}</b> será removido. As compras continuam no histórico, sem fornecedor.`, 'Excluir', 'btn-perigo')) { S.compras.forEach(c => { if (c.fornecedorId === fo.id) c.fornecedorId = null; }); S.insumos.forEach(i => { const fs = store.fornecedoresDe(i).filter(id => id !== fo.id); delete i.fornecedorId; delete i.outrosFornecedores; if (fs.length) i.fornecedorId = fs[0]; if (fs.length > 1) i.outrosFornecedores = fs.slice(1); }); store.remove('fornecedores', fo.id); A.render(); } }
          if (t.dataset.delCompra) {
            if (await confirmar('Excluir compra?', 'Ela sai do histórico. Se o preço em uso for o desta compra, volta a valer o da compra anterior.', 'Excluir', 'btn-perigo')) {
              store.excluirCompra(t.dataset.delCompra); A.render();
            }
          }
        });
        if (aba === 'insumos' && params[1] === 'contagem') montarContagem(el);
        if (aba === 'lista') montarLista(el);
        if (aba === 'cotacao') montarCotacao(el);
        if (aba === 'historico' && $('#gHist', el)) {
          linhaPreco($('#gHist', el), insumoHist ? store.historico(insumoHist) : []);
          $('#hIns', el).onchange = e => { insumoHist = e.target.value; A.render(); };
        }
        if (aba === 'registrar') {
          const form = $('#fCompra', el); if (!form) return;
          const lerLinhas = () => { nota.data = $('#cData', el).value; nota.forn = $('#cForn', el).value;
            $$('[data-n]', el).forEach(div => { const l = nota.linhas[+div.dataset.n]; if (!l) return; l.ins = $('[data-cn="ins"]', div).value; l.qtd = $('[data-cn="qtd"]', div).value; l.un = $('[data-cn="un"]', div).value; l.total = $('[data-cn="total"]', div).value; }); };
          const redesenharLinhas = () => { $('#cLinhas', el).innerHTML = nota.linhas.map((l, i) => linhaNota(S, l, i)).join(''); previa(); };
          const previa = () => {
            const p = $('#cPrevia', el), lim = S.cfg.alertaAumentoPct / 100;
            const ok = nota.linhas.map(conferirLinha).filter(Boolean);
            const n = nota.linhas.filter(l => l.ins || l.qtd || l.total).length;
            $('#cEnviar', el).textContent = n > 1 ? `Registrar nota (${n} itens)` : 'Registrar compra';
            if (!ok.length) { p.hidden = true; return; }
            p.hidden = false;
            p.innerHTML = ok.map(c => { const v = c.ult && c.ult.precoUnit > 0 ? c.pu / c.ult.precoUnit - 1 : null;
              return `<div><b>${esc(c.ins.nome)}</b>: ${c.pacotes ? `${n2(c.pacotes)} ${esc((nm => c.pacotes === 1 || /[sz]$/.test(nm) ? nm : nm.replace(/(\S+)/, '$1s'))(c.ins.pacoteNome || 'pacote'))} = ${n2(c.qtd)} ${c.ins.unidade} · ` : ''}${fmt.brl(c.pu)}/${c.ins.unidade}${v != null ? ` · última compra ${fmt.brl(c.ult.precoUnit)} · <b class="${v > 0 ? 'cor-ruim' : v < 0 ? 'cor-ok' : ''}">${v > 0 ? '▲' : v < 0 ? '▼' : ''} ${fmt.pct(v)}</b>` : ' · primeira compra registrada'}${v != null && v >= lim ? ' (acima do limite de alerta)' : ''}
                ${c.estranho ? `<br><span class="previa-alerta">${FT.ic('alerta')} ${c.razao >= 2 ? `${fmt.num(c.razao, 1)} vezes o preço atual` : `${fmt.pct(1 - c.razao, 0)} abaixo do preço atual`} (${fmt.brl(c.ref)}/${c.ins.unidade}). Confira a quantidade, a unidade e o valor total.</span>` : ''}</div>`; }).join('')
              + `<span class="small">Fórmula: preço por unidade de compra = valor total ÷ quantidade${ok.some(c => c.ins.pacoteQtd > 0) ? ' (em pacotes: quantidade × o que vem no pacote)' : ''}.</span>`;
          };
          form.addEventListener('input', () => { lerLinhas(); previa(); });
          form.addEventListener('change', e => {
            lerLinhas();
            const t = e.target;
            if (t.dataset.cn === 'ins') { const ins = store.insumo(t.value); const l = nota.linhas[+t.closest('[data-n]').dataset.n]; l.un = ins ? ins.unidade : '';
              if (ins && !nota.forn && store.fornecedoresDe(ins)[0]) { nota.forn = store.fornecedoresDe(ins)[0]; $('#cForn', el).value = nota.forn; }
              redesenharLinhas(); const q = $(`[data-n="${t.closest('[data-n]').dataset.n}"] [data-cn="qtd"]`, el); if (q) q.focus(); return; }
            previa();
          });
          previa();
          el.addEventListener('click', e => {
            const t = e.target.closest('button'); if (!t) return;
            if (t.id === 'cAddLinha') { lerLinhas(); nota.linhas.push(linhaVazia()); redesenharLinhas(); const s2 = $$('[data-cn="ins"]', el); s2[s2.length - 1].focus(); }
            if (t.dataset.remN != null) { lerLinhas(); nota.linhas.splice(+t.dataset.remN, 1); if (!nota.linhas.length) nota.linhas.push(linhaVazia()); redesenharLinhas(); }
          });
          if (ultimoImpacto) { const box = $('#impacto', el); ultimoImpacto.forEach(r => { const d = document.createElement('div'); box.appendChild(d); mostrarImpacto(d, r); }); ultimoImpacto = null; }
          form.addEventListener('submit', async e => {
            e.preventDefault(); lerLinhas();
            const data = nota.data || hoje(), fornecedorId = nota.forn || null;
            const usadas = nota.linhas.map((l, i) => ({ l, i })).filter(x => x.l.ins || x.l.qtd || x.l.total);
            if (!usadas.length) { $('[data-cn="ins"]', el).focus(); toast('Escolha o insumo.', 'aviso'); return; }
            const conf = [];
            for (const { l, i } of usadas) {
              const div = $(`[data-n="${i}"]`, el);
              if (!l.ins) { $('[data-cn="ins"]', div).focus(); toast('Escolha o insumo.', 'aviso'); return; }
              if (!(fmt.parse(l.qtd) > 0)) { $('[data-cn="qtd"]', div).focus(); toast('Informe a quantidade comprada.', 'aviso'); return; }
              if (!(fmt.parse(l.total) >= 0)) { $('[data-cn="total"]', div).focus(); toast('Informe o valor total pago.', 'aviso'); return; }
              conf.push(conferirLinha(l));
            }
            const estranhos = conf.filter(c => c.estranho);
            if (estranhos.length && !(await confirmar('Confira o preço', `${estranhos.map(c => `<b>${esc(c.ins.nome)}</b>: ${fmt.brl(c.pu)}/${c.ins.unidade}, ${c.razao >= 2 ? `${fmt.num(c.razao, 1)} vezes` : `${fmt.pct(1 - c.razao, 0)} abaixo d`}o preço atual (${fmt.brl(c.ref)}/${c.ins.unidade}).`).join('<br>')}<br><br>Pode ser a quantidade digitada em gramas, um pacote contado como unidade ou um zero a mais no valor. Se estiver certo, registre assim mesmo.`, 'Registrar assim mesmo', 'btn-primario'))) return;
            const lim = S.cfg.alertaAumentoPct / 100;
            const rs = conf.map(c => store.registrarCompra({ data, insumoId: c.ins.id, fornecedorId, qtd: c.qtd, valorTotal: c.valorTotal }));
            rs.forEach(r => {
              const ins = store.insumo(r.compra.insumoId), per = r.maisRecente ? store.variacaoPeriodo(ins.id) : null;
              if (r.pct != null && r.pct >= lim) toast(`${esc(ins.nome)} subiu ${fmt.pct(r.pct)}. ${r.impacto.length} ficha(s) recalculada(s).`, 'aviso');
              else if (per && per.pct >= lim && per.compras > 1) toast(`${esc(ins.nome)}: ${r.pct != null ? (r.pct >= 0 ? '+' : '') + fmt.pct(r.pct) + ' nesta compra, mas ' : ''}▲ ${fmt.pct(per.pct)} em ${per.dias} dias (desde ${fmt.brl(per.de)}).`, 'aviso');
              else if (!r.maisRecente) toast(`${esc(ins.nome)}: compra registrada no histórico. O preço em uso não mudou, porque já existe uma compra mais recente.`);
            });
            const fichas = new Set(); rs.forEach(r => r.impacto.forEach(x => fichas.add(x.ficha.id)));
            toast(rs.length > 1 ? `Nota registrada: ${rs.length} itens. ${fichas.size} ficha(s) recalculada(s).` : `Compra registrada. ${fichas.size} ficha(s) recalculada(s).`);
            nota.linhas = [linhaVazia()];
            ultimoImpacto = rs; A.render();
          });
        }
      }
    };
  };

  /* =================== LISTA DE COMPRAS E COTAÇÃO =================== */
  const qtdTxt = (v, u) => u === 'un' ? fmt.num(Math.ceil(v - 1e-9), 0) + ' un' : fmt.num(Math.ceil(v * 100 - 1e-9) / 100, 2) + ' ' + u;
  const plural = (n, nome) => n === 1 ? nome : /[sz]$/.test(nome) ? nome : nome.replace(/(\S+)/, '$1s');
  /* "14 pacotes (700 un)" quando o insumo vem em embalagem fechada */
  const comprarTxt = i => i.pacotes ? `${fmt.num(i.pacotes, 0)} ${esc(plural(i.pacotes, i.ins.pacoteNome || 'pacote'))} (${qtdTxt(i.comprar, i.ins.unidade)})` : qtdTxt(i.comprar, i.ins.unidade);
  const ordenar = l => l.slice().sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  function linkWhats(tel, msg) {
    let d = String(tel || '').replace(/\D/g, '');
    if (d.length < 10) return null;
    if (d.length <= 11) d = '55' + d;
    return 'https://wa.me/' + d + '?text=' + encodeURIComponent(msg);
  }
  async function copiar(txt) {
    try { await navigator.clipboard.writeText(txt); }
    catch (e) { const t = document.createElement('textarea'); t.value = txt; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); }
    toast('Texto copiado. Cole no WhatsApp ou no e-mail do fornecedor.');
  }
  function mensagem(fo, itens, tipo) {
    return `Olá${fo ? ', ' + fo.nome : ''}! ${tipo === 'cotacao' ? 'Pode me passar o preço atual destes itens?' : 'Gostaria de fazer este pedido:'}\n\n` +
      itens.map(i => `• ${i.ins.nome}: ${i.pacotes ? `${i.pacotes} ${plural(i.pacotes, i.ins.pacoteNome || 'pacote')} (${qtdTxt(i.comprar, i.ins.unidade)})` : qtdTxt(i.comprar, i.ins.unidade)}`).join('\n') + '\n\nObrigado!';
  }
  /* No celular, cada linha vira um bloco com o nome da coluna acima do valor */
  function rotular(root) {
    root.querySelectorAll('table.tabela-empilhada').forEach(t => { const ths = [...t.tHead.rows[0].cells].map(c => c.textContent.trim()); [...t.tBodies[0].rows].forEach(r => [...r.cells].forEach((c, i) => { c.dataset.rot = ths[i] || ''; })); });
  }
  const origemTxt = p => `${esc((store.fornecedor(p.fornecedorId) || {}).nome || '')} · ${p.origem} de ${fmt.data(p.data)}`;

  /* Botões de categoria: nenhum marcado = todas */
  const chipsCat = (cats, on, attr, todas) => `<div class="chips-f" role="group" aria-label="Categorias"><button type="button" ${attr}="" aria-pressed="${!on.length}">${todas}</button>${cats.map(c => `<button type="button" ${attr}="${esc(c)}" aria-pressed="${on.includes(c)}">${esc(c)}</button>`).join('')}</div>`;

  /* =================== CONTAGEM DE ESTOQUE =================== */
  const filtroCont = { busca: '', cat: '' };
  function situacaoEst(i) {
    const c = store.planoCompras().estoque[i.id], r = store.reporAte(i);
    if (c == null) return i.estMin || i.estMax ? '<span class="selo selo-atencao">falta contar</span>' : '<span class="muted">—</span>';
    if (r > c) return `<span class="selo selo-ruim">repor ${qtdTxt(r - c, i.unidade)}</span>`;
    return i.estMin || i.estMax ? '<span class="selo selo-ok">suficiente</span>' : '<span class="muted">contado</span>';
  }
  function htmlContagem(S) {
    const p = store.planoCompras(), passa = store.filtroCozinha(), itens = ordenar(S.insumos.filter(passa)), cats = [...new Set(itens.map(store.catInsumo))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    if (!cats.includes(filtroCont.cat)) filtroCont.cat = '';
    const campo = (i, k, v, n) => `<td class="dir est-num">${grupo(campoNum(`data-${k}="${i.id}" aria-label="${n} de ${esc(i.nome)}"`, v), { suf: i.unidade })}</td>`;
    return `${A.avisoCozinha()}<div class="ferramentas"><a class="btn btn-fantasma btn-sm" href="#/compras/insumos">Voltar aos insumos</a><a class="btn btn-primario btn-sm" href="#/compras/lista">Ver a lista de compras</a></div>
      <section class="card"><div class="card-titulo"><h2>Contagem de estoque${aj('estoqueMinMax')}</h2><span class="small muted" id="contN"></span></div>
        <p class="small muted" style="margin:0 0 .8rem">Digite o que tem agora. Quando a contagem chega no mínimo, a lista de compras completa até o máximo. Salva sozinho.</p>
        <input class="input" type="search" id="contBusca" placeholder="Buscar insumo" aria-label="Buscar insumo" value="${esc(filtroCont.busca)}" style="max-width:360px">
        ${cats.length > 1 ? chipsCat(cats, filtroCont.cat ? [filtroCont.cat] : [], 'data-cont-cat', 'Todas') : ''}
        <datalist id="contCats">${[...new Set(cats.filter(c => c !== 'Sem categoria').concat(CATS_PRONTAS))].map(c => `<option value="${esc(c)}">`).join('')}</datalist>
        <div class="tabela-wrap"><table class="tabela num tabela-empilhada tab-cont"><thead><tr><th>Insumo</th><th class="dir">Contagem</th><th class="dir">Mínimo</th><th class="dir">Máximo</th><th>Categoria</th><th>Situação</th></tr></thead><tbody>
        ${itens.map(i => `<tr data-linha="${i.id}" data-cat="${esc(store.catInsumo(i))}" data-nome="${esc(semAcentoCot(i.nome))}"><td><b>${esc(i.nome)}</b><br><span class="tiny muted" data-quando>${p.contadoEm[i.id] ? 'contado em ' + fmt.data(p.contadoEm[i.id]) : ''}</span></td>
          ${campo(i, 'ct', p.estoque[i.id], 'Contagem')}${campo(i, 'mn', i.estMin, 'Mínimo')}${campo(i, 'mx', i.estMax, 'Máximo')}
          <td><input class="input" list="contCats" data-ccat="${i.id}" value="${esc(i.categoria || '')}" aria-label="Categoria de ${esc(i.nome)}"></td><td data-sit>${situacaoEst(i)}</td></tr>`).join('') || '<tr><td colspan="6" class="vazio">Nenhum insumo cadastrado.</td></tr>'}
        </tbody></table></div><p class="muted small" id="contVazio" hidden>Nenhum insumo com esse filtro.</p></section>`;
  }
  function montarContagem(el) {
    rotular(el);
    const linhas = [...el.querySelectorAll('[data-linha]')];
    const filtrar = () => {
      const q = semAcentoCot(filtroCont.busca).trim(); let n = 0;
      linhas.forEach(l => { const ok = (!q || l.dataset.nome.includes(q)) && (!filtroCont.cat || l.dataset.cat === filtroCont.cat); l.hidden = !ok; if (ok) n++; });
      $('#contVazio', el).hidden = n > 0 || !linhas.length;
      el.querySelectorAll('[data-cont-cat]').forEach(b => b.setAttribute('aria-pressed', b.dataset.contCat === filtroCont.cat));
      const e = store.planoCompras().estoque; $('#contN', el).textContent = `${linhas.filter(l => e[l.dataset.linha] != null).length} de ${linhas.length} contados`;
    };
    filtrar();
    $('#contBusca', el).addEventListener('input', e => { filtroCont.busca = e.target.value; filtrar(); });
    el.addEventListener('click', e => { const b = e.target.closest('[data-cont-cat]'); if (b) { filtroCont.cat = b.dataset.contCat; filtrar(); } });
    el.addEventListener('keydown', e => { // Enter desce para o próximo item, como numa planilha
      const k = ['ct', 'mn', 'mx'].find(x => e.target.dataset[x]); if (e.key !== 'Enter' || !k) return; e.preventDefault();
      const vis = linhas.filter(l => !l.hidden), prox = vis[vis.indexOf(e.target.closest('tr')) + 1]; if (prox) { const c = $(`[data-${k}]`, prox); c.focus(); c.select(); } else e.target.blur();
    });
    el.addEventListener('change', e => {
      const t = e.target, tr = t.closest('[data-linha]'); if (!tr) return; const i = store.insumo(tr.dataset.linha);
      if (t.dataset.ccat) { i.categoria = t.value.trim(); tr.dataset.cat = store.catInsumo(i); store.save(); return; }
      const txt = t.value.trim(), v = txt === '' ? null : fmt.parse(txt);
      t.classList.toggle('invalido', v != null && !(v >= 0)); if (v != null && !(v >= 0)) { toast('Confira o número digitado.', 'aviso'); return; }
      if (t.dataset.ct) { store.contar(i.id, v == null ? NaN : v, hoje()); $('[data-quando]', tr).textContent = v == null ? '' : 'contado em ' + fmt.data(hoje()); }
      else { const k = t.dataset.mn ? 'estMin' : 'estMax'; if (v > 0) i[k] = v; else delete i[k]; store.save(); if (i.estMin > i.estMax) toast(`${esc(i.nome)}: o mínimo está maior que o máximo.`, 'aviso'); }
      $('[data-sit]', tr).innerHTML = situacaoEst(i); filtrar();
    });
  }

  function htmlLista(S) {
    const p = store.planoCompras(), passa = store.filtroCozinha();
    const fichas = ordenar(S.fichas.filter(passa)), L = store.listaCompras();
    if (!fichas.length && !L.cats.length) return '<section class="card vazio">Cadastre fichas técnicas, ou o estoque mínimo e máximo dos insumos, para montar a lista de compras.</section>';
    const pratos = fichas.concat(ordenar(S.combos.filter(passa)).map(c => Object.assign(Object.create(c), { combo: true })));
    return `<div class="grade">${A.avisoCozinha()}
      <section class="card nao-imprimir"><div class="card-titulo"><h2>Montar a lista${aj('listaPeriodo')}</h2><a class="btn btn-claro btn-sm" href="#/compras/insumos/contagem">Contar estoque</a></div>
        <div class="campos">
          <div class="campo largo"><label for="lPer">Período</label><select class="input" id="lPer">${[['semana', 'Próximos 7 dias'], ['quinzena', 'Próximos 15 dias'], ['mes', 'Próximos 30 dias']].map(([v, n]) => `<option value="${v}" ${p.periodo === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
          <div class="campo todo"><span class="rotulo-campo">Categorias</span>${chipsCat(L.cats, L.escolhidas, 'data-lcat', 'Todas')}<span class="ajuda">Escolha uma ou mais para montar o pedido por setor. A categoria de cada insumo se muda em Contar estoque.</span></div>
        </div>
        ${pratos.length ? `<details class="de-onde" id="lPratos" style="margin-top:1rem" ${listaPratos ? 'open' : ''}><summary>Quanto você espera vender (${pratos.length} ${pratos.length === 1 ? 'prato' : 'pratos'})</summary>
        <p class="small muted" style="margin:.8rem 0 .4rem">Já vem preenchido com a média de vendas do mês de cada ficha e combo. Cada combo conta os pratos e as embalagens dele.</p>
        <div class="tabela-wrap"><table class="tabela num tabela-empilhada"><thead><tr><th>Prato</th><th class="dir">Média no mês</th><th class="dir">Porções no período</th></tr></thead><tbody>
          ${pratos.map(f => `<tr><td>${esc(f.nome)}${f.combo ? ' <span class="selo selo-azul">combo</span>' : ''}</td><td class="dir">${f.vendasMes ? fmt.num(f.vendasMes, 0) : '—'}</td><td class="dir" style="width:9rem">${campoNum(`data-porc="${f.id}" aria-label="Porções de ${esc(f.nome)} no período"`, store.porcoesPrevistas(f))}</td></tr>`).join('')}
        </tbody></table></div>
        <div class="ferramentas" style="margin-top:.6rem"><button type="button" class="btn btn-claro btn-sm" id="lMedia">Voltar para a média de vendas</button></div></details>` : ''}
      </section>
      <div id="listaRes"></div>
    </div>`;
  }
  let listaPratos = false;
  function desenharLista(box) {
    const L = store.listaCompras();
    if (!L.itens.length) { box.innerHTML = '<section class="card vazio">Nada para comprar ainda. Informe quantas porções espera vender, ou o mínimo e o máximo em Contar estoque.</section>'; return; }
    const grupos = {};
    L.itens.forEach(i => { const k = i.fornecedorId || 'sem'; (grupos[k] = grupos[k] || []).push(i); });
    const ordem = Object.keys(grupos).sort((a, b) => (a === 'sem') - (b === 'sem') || ((store.fornecedor(a) || {}).nome || '').localeCompare((store.fornecedor(b) || {}).nome || '', 'pt-BR'));
    setTimeout(() => rotular(box), 0);
    box.innerHTML = `<section class="card"><div class="so-impressao cab-impressao"><b>${esc(store.get().cfg.negocio || 'Lista de compras')}</b> · Lista de compras · próximos ${L.dias} dias · ${fmt.data(hoje())}</div><div class="card-titulo"><h2>O que comprar${aj('listaComprar')}</h2><span class="small muted">${L.escolhidas.length ? esc(L.escolhidas.join(', ')) + ' · ' : ''}próximos ${L.dias} dias</span></div>
      <dl class="kpis-mini num">
        <div><dt>Custo estimado</dt><dd>${fmt.brl(L.total)}</dd></div>
        <div><dt>Itens a comprar</dt><dd>${L.itens.filter(i => i.comprar > 0).length} de ${L.itens.length}</dd></div>
        <div><dt>Economia pelo melhor preço</dt><dd class="cor-ok">${fmt.brl(L.economia)}</dd></div>
      </dl>
      ${ordem.map(k => { const fo = store.fornecedor(k), its = grupos[k], comprar = its.filter(i => i.comprar > 0), sub = Math.round(its.reduce((s, i) => s + i.custo, 0) * 100) / 100;
        const wa = fo && comprar.length ? linkWhats(fo.telefone, mensagem(fo, comprar, 'pedido')) : null;
        return `<div class="grupo-compra">
        <div class="grupo-compra-topo"><div><b>${fo ? esc(fo.nome) : 'Sem fornecedor com preço registrado'}</b><span class="small muted"> · ${fmt.brl(sub)}</span></div>
          ${comprar.length ? `<div class="ferramentas"><button type="button" class="btn btn-claro btn-sm" data-copiar="${k}">Copiar pedido</button>${wa ? `<a class="btn btn-ouro btn-sm" href="${wa}" target="_blank" rel="noopener">Enviar no WhatsApp</a>` : fo ? `<span class="tiny muted">Cadastre o WhatsApp do fornecedor para enviar direto.</span>` : ''}</div>` : ''}</div>
        <div class="tabela-wrap"><table class="tabela num tabela-empilhada"><thead><tr><th>Insumo</th><th class="dir">Precisa</th><th class="dir">Contagem</th><th class="dir">Comprar</th><th class="dir">Preço</th><th class="dir">Custo</th></tr></thead><tbody>
        ${its.map(i => `<tr class="${i.comprar > 0 ? '' : 'linha-ok'}"><td><b>${esc(i.ins.nome)}</b>${i.ins.tipo === 'embalagem' ? ' <span class="selo selo-azul">embalagem</span>' : ''}</td>
          <td class="dir">${i.precisa > 0 ? qtdTxt(i.precisa, i.ins.unidade) : '—'}${i.ins.estMin || i.ins.estMax ? `<br><span class="tiny muted">${[i.ins.estMin ? 'mín. ' + n2(i.ins.estMin) : '', i.ins.estMax ? 'máx. ' + n2(i.ins.estMax) : ''].filter(Boolean).join(' · ')}</span>` : ''}</td>
          <td class="dir" style="width:8.5rem">${grupo(campoNum(`data-est="${i.ins.id}" aria-label="Estoque de ${esc(i.ins.nome)}"`, i.contado ? i.estoque : null), { suf: i.ins.unidade })}</td>
          <td class="dir"><b>${i.comprar > 0 ? comprarTxt(i) : i.contado || i.precisa > 0 ? '<span class="cor-ok">tem o suficiente</span>' : ''}</b>${!i.contado && (i.ins.estMin || i.ins.estMax) ? '<span class="tiny cor-atencao"> falta contar</span>' : i.comprar > 0 && i.repor > i.precisa ? '<br><span class="tiny muted">completa o estoque</span>' : ''}</td>
          <td class="dir">${fmt.brl(i.preco)}/${i.ins.unidade}${i.melhor ? '' : `<br><span class="tiny muted">preço atual${i.fornecedorId ? ' · fornecedor de costume' : ''}</span>`}</td>
          <td class="dir">${fmt.brl(i.custo)}</td></tr>`).join('')}
        </tbody></table></div></div>`; }).join('')}
      <details class="formulas" style="margin-top:1rem"><summary>Como a lista é calculada</summary><div class="formula" style="margin-top:.5rem"><ul>
        <li><code>Ingrediente</code> = porções ÷ rendimento da ficha × quantidade líquida ÷ (1 − perda)</li>
        <li><code>Embalagem 1 por prato</code> = porções × quantidade × parte das vendas no canal (delivery ${n2(store.planoCompras().deliveryPct)}%, em Configurações)</li>
        <li><code>Embalagem 1 por pedido</code> (sacola, kit) = o mesmo ÷ ${n2(store.get().cfg.itensPorPedido)} itens por pedido</li>
        <li><code>Combo</code> = os pratos dele × quantidade no combo, mais as embalagens do combo (as de 1 por pedido entram uma vez por combo)</li>
        <li><code>Mínimo e máximo</code>: com a contagem no mínimo ou abaixo dele, a lista completa até o máximo. Se as vendas previstas pedirem mais que isso, vale o que as vendas pedem.</li>
        <li><code>Comprar</code> = o maior entre o que precisa e o que falta para completar o estoque − contagem. Itens em unidade são arredondados para cima; com embalagem fechada (pacote, caixa), em pacotes inteiros.</li>
        <li><code>Custo</code> = comprar × preço, em centavos. Os totais somam os valores de cada linha.</li>
        <li><code>Fornecedor sugerido</code> = o de menor preço na última compra ou cotação de cada um. Sem isso, o fornecedor de costume do insumo e o preço atual.</li>
      </ul></div></details>
    </section>`;
  }
  function montarLista(el) {
    const box = $('#listaRes', el); if (!box) return;
    rotular(el);
    const p = store.planoCompras();
    desenharLista(box);
    const dp = $('#lPratos', el); if (dp) dp.addEventListener('toggle', () => { listaPratos = dp.open; });
    const redesenhar = () => setTimeout(() => {
      const a = document.activeElement, chave = a && a.dataset && a.dataset.est;
      desenharLista(box);
      if (chave) { const n = box.querySelector(`[data-est="${chave}"]`); if (n) n.focus(); }
    }, 0);
    el.addEventListener('change', e => {
      const t = e.target;
      if (t.dataset.porc) { const v = fmt.parse(t.value); if (v >= 0) p.qtd[t.dataset.porc] = v; else delete p.qtd[t.dataset.porc]; store.save(); redesenhar(); }
      if (t.dataset.est) { store.contar(t.dataset.est, t.value.trim() === '' ? NaN : fmt.parse(t.value), hoje()); redesenhar(); }
      if (t.id === 'lPer') { p.periodo = t.value; p.qtd = {}; store.save(); A.render(); }
    });
    el.addEventListener('click', e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.id === 'lMedia') { p.qtd = {}; store.save(); A.render(); }
      if (t.dataset.lcat != null) { const c = t.dataset.lcat, on = store.listaCompras().escolhidas; p.cats = !c ? [] : on.includes(c) ? on.filter(x => x !== c) : on.concat(c); store.save(); A.render(); return; }
      if (t.dataset.copiar) { const fo = store.fornecedor(t.dataset.copiar); const its = store.listaCompras().itens.filter(i => (i.fornecedorId || 'sem') === t.dataset.copiar && i.comprar > 0); copiar(mensagem(fo, its, 'pedido')); }
    });
  }

  /* Cotação: vários itens para vários fornecedores. A seleção fica na memória enquanto o app está aberto. */
  const cot = { itens: null, forn: null, busca: '', cat: '', tudo: new Set(), abertos: new Set() };
  A.zerar.push(() => {
    Object.assign(cot, { itens: null, forn: null, busca: '', cat: '', tudo: new Set(), abertos: new Set() });
    Object.assign(nota, { data: null, forn: '', linhas: [linhaVazia()] }); Object.assign(filtroCont, { busca: '', cat: '' });
    ultimoImpacto = null; insumoHist = null; listaPratos = false;
  });
  function cotIniciar(S) {
    if (!cot.itens) {
      cot.itens = {};
      store.listaCompras().itens.filter(i => i.comprar > 0).forEach(i => { cot.itens[i.ins.id] = i.ins.unidade === 'un' ? Math.ceil(i.comprar - 1e-9) : Math.ceil(i.comprar * 100 - 1e-9) / 100; });
    }
    Object.keys(cot.itens).forEach(id => { if (!store.insumo(id)) delete cot.itens[id]; });
    if (!cot.forn) cot.forn = new Set(S.fornecedores.map(f => f.id));
    [...cot.forn].forEach(id => { if (!store.fornecedor(id)) cot.forn.delete(id); });
  }
  const cotSelecionados = () => ordenar(Object.keys(cot.itens).map(id => store.insumo(id)).filter(Boolean)).map(ins => ({ ins, qtd: cot.itens[ins.id] }));
  /* Só o que este fornecedor vende. "Mandar todos" vale para quem ainda não tem as categorias marcadas. */
  const itensDe = (fo, itens) => cot.tudo.has(fo.id) ? itens : itens.filter(x => store.fornece(fo, x.ins));
  function msgCotacao(fo, itens) {
    return `Olá${fo ? ', ' + fo.nome : ''}! Pode me passar o preço atual destes itens?\n\n` +
      itens.map(({ ins, qtd }) => `• ${ins.nome}${qtd > 0 ? ': ' + qtdTxt(qtd, ins.unidade) : ''}`).join('\n') + '\n\nObrigado!';
  }

  function htmlCotacao(S) {
    cotIniciar(S);
    const ins = ordenar(S.insumos.filter(store.filtroCozinha())), catsI = [...new Set(ins.map(store.catInsumo))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    if (!catsI.includes(cot.cat)) cot.cat = '';
    return `${A.avisoCozinha()}<section class="card"><div class="card-titulo"><h2>Pedir cotação${aj('pedirCotacao')}</h2><span class="small muted">vários itens, vários fornecedores</span></div>
        ${!ins.length ? '<p class="muted small">Cadastre insumos primeiro.</p>' : `<div class="cot-passos">
          <div class="cot-passo"><h3>1. Itens <span class="small muted" id="cotN"></span></h3>
            <div class="cot-barra"><input class="input" type="search" id="cotBusca" placeholder="Buscar insumo" aria-label="Buscar insumo" value="${esc(cot.busca)}"><select class="input" id="cotCat" aria-label="Categoria"><option value="">Todas as categorias</option>${catsI.map(c => `<option ${c === cot.cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
              <button type="button" class="btn btn-claro btn-sm" data-cot="lista">Usar a lista de compras</button><button type="button" class="btn btn-fantasma btn-sm" data-cot="limpar">Desmarcar todos</button></div>
            <div class="cot-itens" id="cotItens">${ins.map(i => { const on = i.id in cot.itens; return `<div class="cot-item ${on ? 'on' : ''}" data-nome="${esc(semAcentoCot(i.nome))}" data-cat="${esc(store.catInsumo(i))}">
              <label><input type="checkbox" data-cot-ins="${i.id}" ${on ? 'checked' : ''}><span>${esc(i.nome)}${i.tipo === 'embalagem' ? ' <span class="selo selo-azul">embalagem</span>' : ''}</span></label>
              <span class="cot-qtd">${grupo(campoNum(`data-cot-qtd="${i.id}" aria-label="Quantidade de ${esc(i.nome)}" placeholder="qtd."`, on && cot.itens[i.id] > 0 ? cot.itens[i.id] : null), { suf: i.unidade })}</span></div>`; }).join('')}
              <p class="muted small" id="cotVazio" hidden>Nenhum insumo com esse filtro.</p></div>
            <span class="ajuda">A quantidade é opcional. Sem ela, a mensagem pede só o preço.</span>
          </div>
          <div class="cot-passo"><h3>2. Fornecedores</h3>
            ${S.fornecedores.length ? `<div class="cot-forns">${ordenar(S.fornecedores).map(f => `<label class="cot-forn"><input type="checkbox" data-cot-forn="${f.id}" ${cot.forn.has(f.id) ? 'checked' : ''}><span><b>${esc(f.nome)}</b><span class="tiny ${linkWhats(f.telefone, 'x') ? 'muted' : 'cor-atencao'}">${linkWhats(f.telefone, 'x') ? 'WhatsApp cadastrado' : 'sem WhatsApp: use Copiar'}</span></span></label>`).join('')}</div>` : '<p class="muted small">Nenhum fornecedor cadastrado.</p>'}
            <button type="button" class="btn btn-fantasma btn-sm" id="novoForn">+ Fornecedor</button>
            <h3 style="margin-top:1rem">3. Enviar</h3>
            <div id="cotEnvio"></div>
            <h3 style="margin-top:1rem">4. Comparar</h3>
            <p class="small" style="margin:.2rem 0 .5rem">Quando eles responderem, digite os preços e veja quem está mais barato.</p>
            <button type="button" class="btn btn-primario btn-sm" data-cot="comparar">Comparar os preços</button>
          </div>
        </div>`}
      </section>

      <section class="card" id="cotComparar" tabindex="-1"><div class="card-titulo"><h2>Comparar os preços${aj('registrarPrecos')}</h2><span class="small muted">o mais barato fica verde</span></div>
        <div id="cotPrecos"></div>
        <p class="tiny muted" style="margin:.6rem 0 0">Cada preço é salvo quando você sai do campo. Cotação não muda o custo das fichas. Quando comprar, registre em Registrar compra.</p>
      </section>

      <section class="card" id="cotHist">${htmlUltimos(S)}</section>`;
  }
  /* Último preço de cada fornecedor, de todos os insumos (cotações e compras) */
  function htmlUltimos(S) {
    const ins = ordenar(S.insumos.filter(store.filtroCozinha()));
    const linhas = ins.map(i => ({ i, precos: store.precosPorFornecedor(i.id) })).filter(x => x.precos.length)
      .sort((a, b) => (b.precos.length > 1) - (a.precos.length > 1) || a.i.nome.localeCompare(b.i.nome, 'pt-BR'));
    const delCot = p => p.origem === 'cotação' ? ` <button type="button" class="btn btn-fantasma btn-icone btn-mini" data-del-cot="${p.id}" aria-label="Excluir esta cotação">✕</button>` : '';
    return `<div class="card-titulo"><h2>Últimos preços de cada fornecedor${aj('cotacao')}</h2><span class="small muted">de compras e cotações</span></div>
        ${linhas.length ? `<div class="tabela-wrap"><table class="tabela num tabela-empilhada"><thead><tr><th>Insumo</th><th class="dir">Preço nas fichas</th><th>Melhor oferta</th><th>Outros fornecedores</th></tr></thead><tbody>
        ${linhas.map(({ i, precos }) => { const m = precos[0], dif = i.preco > 0 ? m.precoUnit / i.preco - 1 : null; return `<tr>
          <td><b>${esc(i.nome)}</b></td><td class="dir">${fmt.brl(i.preco)}/${i.unidade}</td>
          <td><b class="${dif != null && dif < -0.0001 ? 'cor-ok' : ''}">${fmt.brl(m.precoUnit)}/${i.unidade}</b>${dif != null && dif < -0.0001 ? ` <span class="selo selo-ok">${fmt.pct(-dif)} mais barato</span>` : ''}${delCot(m)}<br><span class="tiny muted">${origemTxt(m)}</span></td>
          <td>${precos.slice(1).map(o => `<div>${fmt.brl(o.precoUnit)}/${i.unidade} <span class="cor-ruim tiny">+${fmt.pct(o.precoUnit / m.precoUnit - 1)}</span>${delCot(o)}<br><span class="tiny muted">${origemTxt(o)}</span></div>`).join('') || '<span class="tiny muted">Só um fornecedor. Peça cotação a outro.</span>'}</td></tr>`; }).join('')}
        </tbody></table></div>` : '<p class="muted small">Registre compras ou cotações com fornecedor para comparar preços.</p>'}`;
  }
  const semAcentoCot = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  /* ---------- comparar: um item por linha, um fornecedor por coluna ---------- */
  const vende = (f, ins) => itensDe(f, [{ ins }]).length > 0;
  const celCot = (f, ins) => {
    const p = store.precosPorFornecedor(ins.id).find(x => x.fornecedorId === f.id), k = ins.id + '|' + f.id;
    if (!p && !vende(f, ins) && !cot.abertos.has(k)) return `<button type="button" class="btn btn-fantasma btn-sm" data-cot-abrir="${k}" aria-label="Pôr preço de ${esc(ins.nome)} em ${esc(f.nome)}">+ preço</button>`;
    return `${grupo(campoNum(`data-pc="${ins.id}" data-pf="${f.id}" aria-label="Preço de ${esc(ins.nome)} em ${esc(f.nome)}"`, p ? p.precoUnit : null), { pre: 'R$', suf: '/' + ins.unidade })}<span class="tiny muted">${p ? `${p.origem} de ${fmt.data(p.data)}` : ''}</span>`;
  };
  function htmlComparar() {
    const itens = cotSelecionados(), marcados = ordenar(store.get().fornecedores.filter(f => cot.forn.has(f.id)));
    if (!itens.length) return '<p class="muted small">Marque os itens em "Pedir cotação" para comparar os preços aqui.</p>';
    if (!marcados.length) return '<p class="muted small">Marque pelo menos um fornecedor em "Pedir cotação".</p>';
    const vendem = marcados.filter(f => itens.some(x => vende(f, x.ins))), forns = vendem.length ? vendem : marcados;
    return `<div class="tabela-wrap"><table class="tabela num cot-comp"><thead><tr><th>Item</th><th>Mais barato</th>${forns.map(f => `<th>${esc(f.nome)}</th>`).join('')}</tr></thead><tbody>
      ${itens.map(({ ins, qtd }) => `<tr data-ci="${ins.id}"><td><b>${esc(ins.nome)}</b><br><span class="tiny muted">${qtd > 0 ? qtdTxt(qtd, ins.unidade) + ' · ' : ''}nas fichas ${fmt.brl(ins.preco)}/${ins.unidade}</span></td><td data-melhor data-rot="Mais barato"></td>${forns.map(f => `<td data-cel="${f.id}" data-rot="${esc(f.nome)}">${celCot(f, ins)}</td>`).join('')}</tr>`).join('')}
      </tbody><tfoot><tr><td>Total<br><span class="tiny muted">só dos itens com preço e quantidade</span></td><td data-totm data-rot="Cada item no mais barato"></td>${forns.map(f => `<td data-tot="${f.id}" data-rot="${esc(f.nome)}"></td>`).join('')}</tr></tfoot></table></div>`;
  }
  /* Pinta o mais barato de cada linha e soma os totais, a partir do que está digitado */
  function pintarComparar(el) {
    const t = $('.cot-comp', el); if (!t) return;
    const soma = {}, n = {}; let totM = 0, nM = 0, comQtd = 0;
    [...t.tBodies[0].rows].forEach(tr => {
      const ins = store.insumo(tr.dataset.ci), q = cot.itens[ins.id] || 0; if (q > 0) comQtd++;
      const ps = [...tr.querySelectorAll('[data-pc]')].map(i => ({ td: i.closest('td'), f: i.dataset.pf, v: fmt.parse(i.value) })).filter(p => p.v > 0).sort((a, b) => a.v - b.v);
      tr.querySelectorAll('.cot-melhor').forEach(x => x.classList.remove('cot-melhor'));
      const m = ps[0], iguais = m ? ps.filter(p => p.v - m.v < 1e-9) : [], pior = ps[ps.length - 1];
      if (ps.length > 1) iguais.forEach(p => p.td.classList.add('cot-melhor'));
      $('[data-melhor]', tr).innerHTML = !m ? '<span class="tiny muted">sem preço ainda</span>' : ps.length < 2 ? '<span class="tiny muted">só um preço até agora</span>'
        : `<b class="cor-ok">${iguais.map(p => esc(store.fornecedor(p.f).nome)).join(' e ')}</b><br><span class="tiny">${pior.v > m.v ? `${fmt.brl(pior.v - m.v)}/${ins.unidade} a menos que o mais caro` : 'mesmo preço em todos'}</span>`;
      if (q > 0) { ps.forEach(p => { soma[p.f] = (soma[p.f] || 0) + p.v * q; n[p.f] = (n[p.f] || 0) + 1; }); if (m) { totM += m.v * q; nM++; } }
    });
    const cel = (v, k) => k ? `<b>${fmt.brl(v)}</b><br><span class="tiny muted">${k} de ${comQtd} ${comQtd === 1 ? 'item' : 'itens'}</span>` : '<span class="muted">—</span>';
    t.querySelectorAll('[data-tot]').forEach(td => { td.innerHTML = cel(soma[td.dataset.tot], n[td.dataset.tot]); });
    $('[data-totm]', t).innerHTML = cel(totM, nM); t.tFoot.hidden = !comQtd;
  }
  function salvarPrecoCot(el, inp) {
    const ins = store.insumo(inp.dataset.pc), f = store.fornecedor(inp.dataset.pf), v = fmt.parse(inp.value), td = inp.closest('td');
    const p = store.precosPorFornecedor(ins.id).find(x => x.fornecedorId === f.id), vazio = !inp.value.trim();
    if (!vazio && !(v > 0)) { toast(`Confira o preço de ${esc(ins.nome)} em ${esc(f.nome)}.`, 'aviso'); return; }
    if (vazio ? !p : inp.value.trim() === nCampo(p ? p.precoUnit : null)) return;
    if (vazio) {
      if (p.origem === 'compra') toast('Este preço veio de uma compra. Para tirar, exclua a compra em Registrar compra.', 'aviso');
      else { const S = store.get(); S.cotacoes = store.cotacoes().filter(x => x.id !== p.id); store.save(); }
      cot.abertos.add(ins.id + '|' + f.id);
    } else store.registrarCotacao({ data: hoje(), insumoId: ins.id, fornecedorId: f.id, precoUnit: v });
    td.innerHTML = celCot(f, ins); pintarComparar(el);
    const h = $('#cotHist', el); h.innerHTML = htmlUltimos(store.get()); rotular(h);
  }

  function montarCotacao(el) {
    rotular(el);
    const box = $('#cotItens', el);
    const desenharEnvio = () => {
      const itens = cotSelecionados();
      const n = $('#cotN', el); if (n) n.textContent = itens.length ? `· ${itens.length} marcado${itens.length === 1 ? '' : 's'}` : '';
      const env = $('#cotEnvio', el);
      if (env) {
        const forns = ordenar(store.get().fornecedores.filter(f => cot.forn.has(f.id)));
        env.innerHTML = !itens.length ? '<p class="muted small">Marque pelo menos um item.</p>' : !forns.length ? '<p class="muted small">Marque pelo menos um fornecedor.</p>'
          : `<div class="cot-envios">${forns.map(f => { const its = itensDe(f, itens), msg = msgCotacao(f, its), url = its.length && linkWhats(f.telefone, msg);
              return `<div class="cot-envio"><div><b>${esc(f.nome)}</b><br><span class="tiny muted">${its.length ? `${its.length} de ${itens.length} ${itens.length === 1 ? 'item' : 'itens'}` : 'Nenhum dos itens marcados é dele'}</span></div>
              <div class="ferramentas">${its.length ? `${url ? `<a class="btn btn-ouro btn-sm" href="${url}" target="_blank" rel="noopener" data-enviado="${f.id}">Enviar no WhatsApp</a>` : ''}<button type="button" class="btn btn-claro btn-sm" data-cot-copiar="${f.id}">Copiar</button>` : `<button type="button" class="btn btn-claro btn-sm" data-edit-forn="${f.id}">Escolher o que ele fornece</button><button type="button" class="btn btn-fantasma btn-sm" data-cot-tudo="${f.id}">Mandar todos</button>`}</div>
              ${its.length ? `<details class="de-onde cot-msg"><summary>Ver a mensagem</summary><pre class="cot-previa">${esc(msg)}</pre><div class="ferramentas"><button type="button" class="btn btn-fantasma btn-sm" data-edit-forn="${f.id}">Mudar o que ele fornece</button>${cot.tudo.has(f.id) ? `<button type="button" class="btn btn-fantasma btn-sm" data-cot-tudo="${f.id}">Mandar só o que ele fornece</button>` : ''}</div></details>` : ''}</div>`; }).join('')}</div>
            <p class="tiny muted" style="margin:.5rem 0 0">Cada fornecedor recebe só os itens que ele fornece, com o próprio nome. O WhatsApp não deixa um site mandar sozinho para vários contatos: toque em cada botão.</p>`;
      }
      $('#cotPrecos', el).innerHTML = htmlComparar(); pintarComparar(el);
    };
    $('#cotPrecos', el).addEventListener('input', () => pintarComparar(el));
    $('#cotPrecos', el).addEventListener('change', e => { if (e.target.dataset.pc) salvarPrecoCot(el, e.target); });
    if (box) {
      const filtrar = () => {
        const q = semAcentoCot(cot.busca).trim(); let vis = 0;
        box.querySelectorAll('.cot-item').forEach(d => { const ok = (!q || d.dataset.nome.includes(q)) && (!cot.cat || d.dataset.cat === cot.cat); d.hidden = !ok; if (ok) vis++; });
        $('#cotVazio', el).hidden = vis > 0;
      };
      $('#cotCat', el).addEventListener('change', e => { cot.cat = e.target.value; filtrar(); });
      $('#cotBusca', el).addEventListener('input', e => { cot.busca = e.target.value; filtrar(); });
      filtrar();
      el.addEventListener('change', e => {
        const t = e.target;
        if (t.dataset.cotIns) {
          const id = t.dataset.cotIns, linha = t.closest('.cot-item'), q = linha.querySelector('[data-cot-qtd]');
          if (t.checked) { const v = fmt.parse(q.value); cot.itens[id] = v > 0 ? v : null; } else delete cot.itens[id];
          linha.classList.toggle('on', t.checked); desenharEnvio();
        }
        if (t.dataset.cotForn) { if (t.checked) cot.forn.add(t.dataset.cotForn); else cot.forn.delete(t.dataset.cotForn); desenharEnvio(); }
      });
      el.addEventListener('input', e => {
        const t = e.target; if (!t.dataset.cotQtd) return;
        const id = t.dataset.cotQtd, v = fmt.parse(t.value), cb = t.closest('.cot-item').querySelector('[data-cot-ins]');
        if (t.value.trim() && !cb.checked) { cb.checked = true; t.closest('.cot-item').classList.add('on'); }
        if (cb.checked) cot.itens[id] = v > 0 ? v : null;
        desenharEnvio();
      });
    }
    el.addEventListener('click', async e => {
      const b = e.target.closest('[data-cot]');
      if (b && b.dataset.cot === 'comparar') { const c = $('#cotComparar', el); c.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); c.focus({ preventScroll: true }); return; }
      const ab = e.target.closest('[data-cot-abrir]');
      if (ab) { const [i, f] = ab.dataset.cotAbrir.split('|'), td = ab.closest('td'); cot.abertos.add(ab.dataset.cotAbrir); td.innerHTML = celCot(store.fornecedor(f), store.insumo(i)); $('input', td).focus(); return; }
      if (b && b.dataset.cot === 'limpar') { cot.itens = {}; A.render(); return; }
      if (b && b.dataset.cot === 'lista') {
        const L = store.listaCompras().itens.filter(i => i.comprar > 0);
        if (!L.length) { toast('A lista de compras está vazia: informe as vendas previstas em Lista de compras.', 'aviso'); return; }
        L.forEach(i => { cot.itens[i.ins.id] = i.ins.unidade === 'un' ? Math.ceil(i.comprar - 1e-9) : Math.ceil(i.comprar * 100 - 1e-9) / 100; });
        A.render(); toast(`${L.length} itens da lista de compras marcados.`); return;
      }
      const c = e.target.closest('[data-cot-copiar]');
      if (c) { const fo = store.fornecedor(c.dataset.cotCopiar); copiar(msgCotacao(fo, itensDe(fo, cotSelecionados()))); return; }
      const td = e.target.closest('[data-cot-tudo]');
      if (td) { const id = td.dataset.cotTudo; if (cot.tudo.has(id)) cot.tudo.delete(id); else cot.tudo.add(id); desenharEnvio(); return; }
      const t = e.target.closest('[data-del-cot]');
      if (t && await confirmar('Excluir cotação?', 'Ela sai do comparativo de preços.', 'Excluir', 'btn-perigo')) { const S = store.get(); S.cotacoes = store.cotacoes().filter(x => x.id !== t.dataset.delCot); store.save(); A.render(); }
    });
    desenharEnvio();
  }

  function mostrarImpacto(el, r) {
    const ins = store.insumo(r.compra.insumoId);
    if (!r.maisRecente) { el.innerHTML = `<section class="card"><div class="card-titulo"><h2>Compra antiga de ${esc(ins.nome)}</h2></div><p class="small" style="margin:0">Entrou no histórico com a data de ${fmt.data(r.compra.data)}. Já existe uma compra mais recente, então o preço em uso continua ${fmt.brl(r.precoNovo)}/${ins.unidade} e nenhuma ficha mudou.</p></section>`; return; }
    el.innerHTML = `<section class="card"><div class="card-titulo"><h2>Impacto da compra de ${esc(ins.nome)}</h2><span class="small">${r.pct != null ? `última compra ${fmt.brl(r.anterior.precoUnit)} → <b>${fmt.brl(r.precoNovo)}</b>/${ins.unidade} · <b class="${r.pct > 0 ? 'cor-ruim' : r.pct < 0 ? 'cor-ok' : ''}">${r.pct > 0 ? '▲' : r.pct < 0 ? '▼' : ''} ${fmt.pct(r.pct)}</b>` : `primeira compra registrada: <b>${fmt.brl(r.precoNovo)}</b>/${ins.unidade}`}</span></div>
      ${r.eraManual || (r.pct == null && r.precoAnterior > 0) ? `<p class="small muted" style="margin:-.4rem 0 .7rem">Antes desta compra, as fichas usavam ${fmt.brl(r.precoAnterior)}/${ins.unidade}, digitado à mão. O “antes” da tabela usa esse valor.</p>` : ''}
      ${r.impacto.length ? `<div class="tabela-wrap"><table class="tabela num"><thead><tr><th>Ficha</th><th class="dir">Custo antes</th><th class="dir">Custo agora</th><th class="dir">Margem salão</th><th class="dir">Margem delivery</th><th></th></tr></thead><tbody>
      ${r.impacto.map(x => `<tr><td><b>${esc(x.ficha.nome)}</b></td><td class="dir">${fmt.brl(x.antes.salao.cmv)}</td><td class="dir">${fmt.brl(x.depois.salao.cmv)}</td>
        <td class="dir">${fmt.pct(x.antes.salao.margem)} → <b class="${corMargem(x.depois.salao)}">${fmt.pct(x.depois.salao.margem)}</b></td>
        <td class="dir">${x.depois.delivery.vende ? `${fmt.pct(x.antes.delivery.margem)} → <b class="${corMargem(x.depois.delivery)}">${fmt.pct(x.depois.delivery.margem)}</b>` : '—'}</td>
        <td><a class="btn btn-fantasma btn-sm" href="#/fichas/${x.ficha.id}">Abrir</a></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted small">Nenhuma ficha usa este insumo ainda.</p>'}</section>`;
  }

  /* =================== DESPESAS E PONTO DE EQUILÍBRIO =================== */
  telas.despesas = () => {
    const S = store.get(), c = S.cfg;
    const AJ_D = { faturamentoMedio: 'faturamentoMedio', diasMes: 'diasMes', ticketMedio: 'ticketMedio', mixDeliveryPct: 'mixDelivery' };
    const num = (id, rot, o) => `<div class="campo"><label for="d_${id}">${rot}</label>${aj(AJ_D[id])}${grupo(campoNum(`id="d_${id}" data-cfg="${id}"`, c[id]), o)}</div>`;
    return {
      titulo: 'Despesas e ponto de equilíbrio',
      html: `<div class="grade g-21">
        <div class="grade">
        <section class="card"><div class="card-titulo"><h2>Despesas fixas mensais${aj('despesasFixas')}</h2><button class="btn btn-claro btn-sm" id="addDesp">+ Despesa</button></div>
          <div id="listaDesp" class="grade" style="gap:.5rem"></div>
          <div class="item-linha" style="margin-top:.8rem;background:var(--azul-50)"><b>Despesas fixas no mês</b><span class="acoes num"><b id="totFixas"></b></span></div>
        </section>
        <section class="card" id="cardExtras"><div class="card-titulo"><h2>Extras (freelancers)${aj('extras')}</h2><button class="btn btn-claro btn-sm" id="addExtra">+ Extra</button></div>
          <p class="small muted" style="margin:0 0 .7rem">Quem você chama por diária para reforçar o salão, a cozinha ou a entrega nos dias de movimento.</p>
          <div id="listaExtras" class="grade" style="gap:.7rem"></div>
          <div class="item-linha" style="margin-top:.8rem;background:var(--azul-50)"><b>Extras no mês</b><span class="acoes num"><b id="totExtras"></b></span></div>
          <div class="item-linha" style="margin-top:.5rem"><b>Total do mês (fixas + extras)</b><span class="acoes num"><b id="totDesp"></b></span></div>
        </section>
        </div>
        <div class="grade">
          <section class="card"><div class="card-titulo"><h2>Premissas</h2><span class="selo selo-ouro">editáveis</span></div>
            <div class="campos" style="grid-template-columns:1fr 1fr">
              ${num('faturamentoMedio', 'Faturamento médio mensal', { pre: 'R$' })}
              ${num('diasMes', 'Dias de funcionamento', { suf: 'por mês' })}
              ${num('ticketMedio', 'Ticket médio', { pre: 'R$' })}
              ${num('mixDeliveryPct', 'Vendas no delivery', { suf: '%' })}
            </div>
            <div id="fatFichas" aria-live="polite"></div>
            <p class="small muted" style="margin:.8rem 0 0">Impostos, taxas, frete e o peso das despesas fixas nas fichas ficam em <a href="#/config">Configurações</a>. Preços e custos vêm das suas fichas.</p></section>
          <section class="card kpi destaque" id="peRes" aria-live="polite"></section>
        </div>
      </div>
      <section class="card" id="peDet"></section>`,
      montar(el) {
        const contaExtra = d => `${n2(d.qtd)} extra${d.qtd === 1 ? '' : 's'} × ${n2(d.dias)} dia${d.dias === 1 ? '' : 's'} × (${fmt.brl(d.diaria)} de diária + ${fmt.brl(d.adicional)} de transporte e refeição) = <b>${fmt.brl(d.valor)}</b> no mês`;
        const campoExtra = (i, k, rot, val, o) => `<div class="campo"><label for="x_${i}_${k}">${rot}</label>${grupo(campoNum(`id="x_${i}_${k}" data-x="${k}"`, val), o)}</div>`;
        const listaExtras = () => {
          const ex = S.despesas.map((d, i) => [d, i]).filter(([d]) => d.tipo === 'extra');
          $('#listaExtras', el).innerHTML = ex.map(([d, i]) => `<div class="extra-item" data-i="${i}">
            <div class="extra-topo"><input class="input" data-x="nome" value="${esc(d.nome)}" aria-label="Função do extra" placeholder="Função: garçom, cozinha, entregador..."><button class="btn btn-fantasma btn-icone" data-rem="${i}" aria-label="Remover extra">✕</button></div>
            <div class="campos extra-campos">
              ${campoExtra(i, 'diaria', 'Diária', d.diaria, { pre: 'R$' })}
              ${campoExtra(i, 'adicional', 'Transporte e refeição', d.adicional, { pre: 'R$' })}
              ${campoExtra(i, 'qtd', 'Extras por dia', d.qtd, { suf: 'pessoas' })}
              ${campoExtra(i, 'dias', 'Dias no mês', d.dias, { suf: 'dias' })}
            </div>
            <p class="small extra-conta" data-conta>${contaExtra(d)}</p></div>`).join('') || '<p class="muted small">Nenhum extra cadastrado. Se você chama gente por diária, coloque aqui: entra no total do mês e no ponto de equilíbrio.</p>';
        };
        const lista = () => {
          listaExtras();
          $('#listaDesp', el).innerHTML = S.despesas.map((d, i) => [d, i]).filter(([d]) => d.tipo !== 'extra').map(([d, i]) => `<div class="combo-item desp-linha" data-i="${i}">
            <input class="input" data-d="nome" value="${esc(d.nome)}" aria-label="Despesa">
            <input class="input" data-d="categoria" value="${esc(d.categoria || '')}" aria-label="Categoria" placeholder="Categoria">
            ${grupo(campoNum('data-d="valor" aria-label="Valor mensal"', d.valor), { pre: 'R$' })}
            <button class="btn btn-fantasma btn-icone" data-rem="${i}" aria-label="Remover despesa">✕</button></div>`).join('') || '<p class="muted small">Nenhuma despesa fixa cadastrada.</p>';
        };
        /* Faturamento que as vendas das fichas indicam, para conferir o que foi digitado */
        const conferirFat = () => {
          const fe = store.faturamentoEstimado(), box = $('#fatFichas', el); if (!box) return;
          if (!fe.com) { box.innerHTML = ''; return; }
          const dif = c.faturamentoMedio > 0 ? c.faturamentoMedio / fe.valor - 1 : null;
          box.innerHTML = `<p class="small" style="margin:.8rem 0 0">Pelas vendas por mês das fichas${S.combos.some(x => x.vendasMes > 0) ? ' e combos' : ''}: <b>${fmt.brl(fe.valor)}</b> por mês${fe.sem ? ` (${fe.sem} ficha${fe.sem === 1 ? '' : 's'} sem vendas cadastradas ficam de fora)` : ''}.${aj('faturamentoFichas')}</p>`
            + (dif != null && Math.abs(dif) > 0.2 ? `<div class="aviso-linha" style="margin-top:.5rem">O faturamento informado está <b>${fmt.pct(Math.abs(dif), 0)} ${dif < 0 ? 'abaixo' : 'acima'}</b> do que as fichas indicam. Confira um dos dois: o peso das despesas fixas e a margem de segurança dependem dele.<div class="ferramentas" style="margin-top:.5rem"><button type="button" class="btn btn-claro btn-sm" id="usarFatFichas">Usar ${fmt.brl(fe.valor)}</button></div></div>` : '');
        };
        const resultado = () => {
          conferirFat();
          const pe = store.equilibrio();
          const totEx = S.despesas.reduce((s, d) => s + (d.tipo === 'extra' ? d.valor || 0 : 0), 0);
          $('#totDesp', el).textContent = fmt.brl(pe.despesas);
          $('#totExtras', el).textContent = fmt.brl(totEx);
          $('#totFixas', el).textContent = fmt.brl(pe.despesas - totEx);
          const seg = c.faturamentoMedio > 0 && pe.valido ? (c.faturamentoMedio - pe.mensal) / c.faturamentoMedio : null;
          $('#peRes', el).innerHTML = `<span class="rot">Faturamento necessário para cobrir as despesas${aj('resultadoEquilibrio')}</span>
            <span class="val">${pe.valido ? fmt.brl(pe.mensal) : '—'}<small style="font-size:.9rem"> /mês</small></span>
            <span class="sub">${pe.valido ? `${pe.diario != null ? fmt.brl(pe.diario) + ' por dia' : ''}${pe.pedidos != null ? ` · ${fmt.num(Math.ceil(pe.pedidos), 0)} pedidos no mês (${fmt.num(pe.pedidosDia, 1)} por dia)` : ''}` : 'Cadastre fichas com preço para saber a margem de contribuição.'}</span>
            ${seg != null ? `<span class="sub" style="margin-top:.4rem">Margem de segurança: <b style="color:#fff">${fmt.pct(seg)}</b> ${seg >= 0 ? 'acima do equilíbrio' : 'abaixo do equilíbrio'} com o faturamento médio informado.</span>` : ''}`;
          const usar = pe.opSugerido;
          const colunas = [[pe.mcSalao, pe.margemSalao], [pe.mcDelivery, pe.margemDelivery], [pe.mcPct, pe.margem]];
          const lin = (rot, fn, forte) => `<tr><td>${forte ? `<b>${rot}</b>` : rot}</td>${colunas.map(x => `<td class="dir">${forte ? '<b>' : ''}${x[0] == null ? '—' : fn(x)}${forte ? '</b>' : ''}</td>`).join('')}</tr>`;
          $('#peDet', el).innerHTML = `<div class="card-titulo"><h2>Como chegamos a esse número</h2></div>
            <p class="small" style="margin:0 0 .8rem">Aqui usamos a margem <b>antes</b> das despesas fixas, porque são elas que queremos pagar. O Painel mostra a margem <b>depois</b> delas. As duas saem das mesmas fichas:</p>
            <div class="tabela-wrap"><table class="tabela num"><thead><tr><th>De cada venda, em média</th><th class="dir">Salão</th><th class="dir">Delivery</th><th class="dir">Juntos (${n2(c.mixDeliveryPct)}% delivery)</th></tr></thead><tbody>
              ${lin(`Sobra antes das despesas fixas (margem de contribuição)${aj('rMc')}`, x => fmt.pct(x[0]), true)}
              ${lin('Menos: despesas fixas nas fichas', () => '− ' + fmt.pct(c.custoOperacionalPct / 100))}
              ${lin('Margem média, a mesma do Painel', x => fmt.pct(x[1]))}
            </tbody></table></div>
            <p class="small" style="margin:.8rem 0 0"><b>Conta:</b> despesas do mês de ${fmt.brl(pe.despesas)}${totEx > 0 ? ` (fixas ${fmt.brl(pe.despesas - totEx)} + extras ${fmt.brl(totEx)})` : ''} ÷ ${fmt.pct(pe.mcPct, 2)} = <b>${pe.valido ? fmt.brl(pe.mensal) : '—'}</b> por mês. A porcentagem aparece com 2 casas, mas a conta usa o valor inteiro, sem arredondar.</p>
            <div class="formula" style="margin-top:1rem"><ul>
              <li><code>Margem de contribuição</code> de cada ficha = (preço − ingredientes − embalagens − frete − impostos − taxa do canal) ÷ preço. As despesas fixas não entram aqui, porque são elas que queremos cobrir.</li>
              <li><code>Média do canal</code> = média das fichas ponderada pelo faturamento estimado (preço × vendas por mês).</li>
              <li><code>Juntos</code> = (1 − ${n2(c.mixDeliveryPct)}%) × salão + ${n2(c.mixDeliveryPct)}% × delivery.</li>
              <li><code>Por dia</code> = ponto de equilíbrio ÷ ${n2(c.diasMes)} dias. <code>Pedidos</code> = ponto de equilíbrio ÷ ticket médio de ${fmt.brl(c.ticketMedio)}.</li>
            </ul></div>
            ${usar != null ? `<div class="item-linha" style="margin-top:1rem"><div><div class="tit">Despesas fixas representam ${fmt.pct(usar)} do faturamento médio</div><div class="det">Nas fichas, hoje está em ${n2(c.custoOperacionalPct)}% da venda. Esse percentual é usado para calcular a margem e o preço sugerido de cada prato.</div></div><div class="acoes"><button class="btn btn-primario btn-sm" id="usarOp" ${Math.abs(usar * 100 - c.custoOperacionalPct) < 0.05 ? 'disabled' : ''}>Usar ${fmt.pct(usar)} nas fichas</button></div></div>` : '<p class="small muted">Informe o faturamento médio para calcular quanto as despesas fixas pesam em cada venda.</p>'}`;
        };
        lista(); resultado();
        el.addEventListener('input', e => {
          const t = e.target;
          if (t.dataset.cfg) { const v = fmt.parse(t.value); S.cfg[t.dataset.cfg] = isFinite(v) ? v : 0; }
          else if (t.dataset.d) { const d = S.despesas[+t.closest('[data-i]').dataset.i]; if (t.dataset.d === 'valor') { const v = fmt.parse(t.value); d.valor = isFinite(v) ? v : 0; } else d[t.dataset.d] = t.value; }
          else if (t.dataset.x) {
            const linha = t.closest('[data-i]'), d = S.despesas[+linha.dataset.i];
            if (t.dataset.x === 'nome') d.nome = t.value;
            else { const v = fmt.parse(t.value); d[t.dataset.x] = isFinite(v) && v > 0 ? v : 0; }
            d.valor = store.custoExtra(d); $('[data-conta]', linha).innerHTML = contaExtra(d);
          }
          else return;
          store.save(); resultado();
        });
        el.addEventListener('click', async e => {
          const t = e.target.closest('button'); if (!t) return;
          if (t.id === 'addExtra') { S.despesas.push({ id: store.uid('dsp'), tipo: 'extra', nome: '', categoria: 'Pessoas (extras)', qtd: 1, dias: 8, diaria: 0, adicional: 0, valor: 0 }); store.save(); lista(); resultado(); const ins = el.querySelectorAll('[data-x="nome"]'); ins[ins.length - 1].focus(); }
          if (t.id === 'addDesp') { S.despesas.push({ id: store.uid('dsp'), nome: '', categoria: '', valor: 0 }); store.save(); lista(); resultado(); const ins = el.querySelectorAll('[data-d="nome"]'); if (ins.length) ins[ins.length - 1].focus(); }
          if (t.dataset.rem != null) { S.despesas.splice(+t.dataset.rem, 1); store.save(); lista(); resultado(); }
          if (t.id === 'usarFatFichas') { const v = Math.round(store.faturamentoEstimado().valor * 100) / 100; S.cfg.faturamentoMedio = v; const i = $('#d_faturamentoMedio', el); if (i) i.value = n2(v); store.save(); toast(`Faturamento médio: ${fmt.brl(v)}.`); resultado(); }
          if (t.id === 'usarOp') {
            /* mostra antes o efeito nas margens, porque muda todas as fichas */
            const pe = store.equilibrio(), antes = S.cfg.custoOperacionalPct, novo = Math.round(pe.opSugerido * 1000) / 10;
            const n2 = v => fmt.num(v, Number.isInteger(v) ? 0 : 1);
            const m0 = [store.medias('salao'), store.medias('delivery')]; S.cfg.custoOperacionalPct = novo; const m1 = [store.medias('salao'), store.medias('delivery')]; S.cfg.custoOperacionalPct = antes;
            const lin = (nome, a, b) => a.n ? `<br>Margem média no ${nome}: ${fmt.pct(a.margem)} → <b>${fmt.pct(b.margem)}</b>` : '';
            if (!(await confirmar('Mudar as despesas fixas nas fichas?', `Em todas as fichas, de <b>${n2(antes)}%</b> para <b>${n2(novo)}%</b> da venda (despesas de ${fmt.brl(pe.despesas)} ÷ faturamento médio de ${fmt.brl(c.faturamentoMedio)}).${lin('salão', m0[0], m1[0])}${lin('delivery', m0[1], m1[1])}${novo > 40 ? '<br><br><b>Atenção:</b> mais de 40% é muito alto. Confira se o faturamento médio está certo.' : ''}`, `Usar ${n2(novo)}%`))) return;
            S.cfg.custoOperacionalPct = novo; store.save(); toast(`Despesas fixas nas fichas: ${n2(novo)}% da venda. Margens recalculadas.`); resultado();
          }
        });
      }
    };
  };

  /* =================== NUTRIÇÃO =================== */
  const nutriOpc = {};
  const arred = (v, k) => {
    if (v == null || !isFinite(v)) return '—';
    if (k === 'kcal' || k === 'sodio') return fmt.num(Math.round(v), 0);
    return v >= 10 ? fmt.num(Math.round(v), 0) : fmt.num(Math.round(v * 10) / 10, 1);
  };
  telas.nutricao = (params) => {
    const S = store.get();
    const f = store.ficha(params[0]) || S.fichas[0];
    if (!f) return { titulo: 'Nutrição', html: '<div class="card vazio">Crie uma ficha técnica para gerar a tabela nutricional.</div>' };
    const n = calc.nutricao(f, store.insumo, FT.TACO);
    const o = nutriOpc[f.id] || {};
    const porcaoPadrao = n.pesoFinal > 0 ? Math.round(n.pesoFinal / (f.rendimento || 1)) : 100;
    const porcao = o.porcao || porcaoPadrao;
    const porEmb = o.porEmb || 1;
    const medida = o.medida != null ? o.medida : (f.porcaoDesc || '');
    const pp = k => n.por100[k] == null ? null : n.por100[k] * porcao / 100;
    const vd = (k, kv = k) => { const v = pp(k); return v == null || !calc.VD[kv] ? '' : fmt.num(Math.round(v / calc.VD[kv] * 100), 0); };
    const marca = k => n.faltas[k] && n.faltas[k].length ? '<sup title="Há ingredientes sem este valor">*</sup>' : '';
    const contados = n.linhas.filter(l => l.taco && l.g != null);
    const temAcucar = k => contados.length > 0 && !!n.faltas[k] && n.faltas[k].length === 0;
    const usaRotulo = n.linhas.some(l => l.fonte === 'rotulo');
    const linhas = [['kcal', 'Valor energético (kcal)'], ['carb', 'Carboidratos (g)'], ['acucarTot', 'Açúcares totais (g)', true], ['acucarAd', 'Açúcares adicionados (g)', true], ['prot', 'Proteínas (g)'], ['gord', 'Gorduras totais (g)'], ['sat', 'Gorduras saturadas (g)'], ['trans', 'Gorduras trans (g)'], ['fibra', 'Fibras alimentares (g)'], ['sodio', 'Sódio (mg)']];
    const pesoSem = n.semBase.reduce((s, l) => s + (l.g || 0), 0);
    const pctSem = n.pesoIng > 0 ? pesoSem / n.pesoIng : 0;
    const comFaltas = Object.entries(n.faltas).filter(([k, v]) => v.length && k !== 'acucarTot' && k !== 'acucarAd');
    const nomesNut = { kcal: 'valor energético', carb: 'carboidratos', prot: 'proteínas', gord: 'gorduras totais', sat: 'gorduras saturadas', trans: 'gorduras trans', fibra: 'fibras', sodio: 'sódio' };
    return {
      titulo: 'Tabela nutricional',
      topo: '<button class="btn btn-primario btn-sm" data-imprimir>' + FT.ic('imprimir') + 'Imprimir</button>',
      html: `
      <div class="ferramentas"><select class="input" style="width:auto;min-width:260px" id="nFicha" aria-label="Ficha">${S.fichas.map(x => `<option value="${x.id}" ${x.id === f.id ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select><a class="btn btn-fantasma btn-sm" href="#/fichas/${f.id}">Abrir ficha</a></div>
      ${(auto => auto.length ? `<div class="item-linha alerta" role="note"><div><div class="tit">Confira: ${auto.length} ingrediente(s) ligados à TACO automaticamente</div><div class="det">${auto.map(l => `${esc(l.nome)} → ${esc(l.taco.nome)}`).join(' · ')}. O app escolheu pelo nome. Se não for o mesmo alimento, troque na tabela abaixo antes de usar o rótulo.</div></div></div>` : '')(n.linhas.filter(l => l.match === 'automatica' && l.taco))}
      ${n.semBase.length ? `<div class="item-linha alerta" role="alert"><div><div class="tit">Tabela incompleta: ${n.semBase.length} ingrediente(s) sem dados nutricionais</div><div class="det">${n.semBase.map(l => esc(l.nome) + (l.g == null ? ' (sem peso por unidade)' : '')).join(', ')} · ${fmt.pct(pctSem)} do peso dos ingredientes. Os valores desses itens <b>não foram somados</b>. Ligue um alimento da TACO, do IBGE ou do USDA abaixo, ou digite os valores do rótulo da embalagem em Compras › Insumos › Editar.</div></div></div>` : `<div class="item-linha" style="background:var(--ok-bg);border-color:#BFE3CD"><div class="tit cor-ok">Todos os ingredientes têm dados nutricionais (TACO ou rótulo da embalagem).</div></div>`}
      <div class="grade g2">
        <section class="card">
          <div class="campos nao-imprimir" style="grid-template-columns:1fr 1fr;margin-bottom:1rem">
            <div class="campo"><label for="nPorc">Porção</label>${aj('nutriPorcao')}${grupo(campoNum('id="nPorc"', porcao), { suf: 'g' })}</div>
            <div class="campo"><label for="nEmb">Porções por embalagem</label>${aj('nutriEmbalagem')}${campoNum('id="nEmb"', porEmb)}</div>
            <div class="campo todo"><label for="nMed">Medida caseira</label>${aj('nutriMedida')}<input class="input" id="nMed" value="${esc(medida)}" placeholder="Ex.: 4 unidades"></div>
          </div>
          <div class="rotulo-nutri">
            <h3>INFORMAÇÃO NUTRICIONAL${aj('nutriTabela')}</h3>
            <div class="porc">Porções por embalagem: ${n2(porEmb)}<br>Porção: ${n2(porcao)} g${medida ? ` (${esc(medida)})` : ''}</div>
            <table><thead><tr><th></th><th>100 g</th><th>${n2(porcao)} g</th><th>%VD*</th></tr></thead><tbody>
              ${linhas.map(([k, rot, acucar]) => `<tr><td class="${['acucarAd', 'sat', 'trans'].includes(k) ? 'sub' : ''}">${rot}</td>${acucar && !temAcucar(k) ? '<td>—</td><td>—</td><td></td>' : acucar ? `<td>${arred(n.por100[k], k)}</td><td>${arred(pp(k), k)}</td><td>${k === 'acucarAd' ? vd(k) : ''}</td>` : `<td>${arred(n.por100[k], k)}${marca(k)}</td><td>${arred(pp(k), k)}</td><td>${k === 'trans' ? '' : vd(k)}</td>`}</tr>`).join('')}
            </tbody></table>
            <div class="nota">*Percentual de valores diários fornecidos pela porção.</div>
          </div>
          <div class="small muted" style="margin-top:.8rem">
            ${temAcucar('acucarTot') && temAcucar('acucarAd') ? '' : `<p style="margin:0 0 .4rem"><b>— Açúcares:</b> aparecem só quando todos os ingredientes têm esse dado. A TACO não informa açúcares; o IBGE informa os totais e os adicionados; o USDA, só os totais. Para completar, ligue o ingrediente a um alimento do IBGE ou digite o rótulo da embalagem.${(f => f.length ? ` Sem açúcares: ${f.map(esc).join(', ')}.` : '')([...new Set([...(n.faltas.acucarTot || []), ...(n.faltas.acucarAd || [])])])}</p>`}
            ${comFaltas.length ? `<p style="margin:0 0 .4rem"><b>* Valores ausentes</b> na tabela (traço, não aplicável ou não analisado) ou em branco no rótulo, contados como zero: ${comFaltas.map(([k, v]) => `${nomesNut[k]}: ${v.map(esc).join(', ')}`).join('; ')}.</p>` : ''}
            <p style="margin:0">Referência: RDC 429/2020 e IN 75/2020 (Anvisa). Valores diários: 2.000 kcal, 300 g de carboidratos, 50 g de proteínas, 65 g de gorduras totais, 20 g de saturadas, 25 g de fibras, 2.000 mg de sódio. Arredondamento simplificado. Confira o rótulo final com um nutricionista.</p>
          </div>
        </section>
        <section class="card origem">
          <div class="card-titulo"><h2>Origem dos dados${aj('nutriOrigem')}</h2><span class="small muted">${(FT.TACO.fontesDe(n.linhas.map(l => l.fonte === 'taco' ? l.taco : null)).join('; ') || FT.TACO.fonte)}${usaRotulo ? ' e rótulos das embalagens' : ''}${aj('taco')}</span></div>
          <div class="tabela-wrap"><table class="tabela num"><thead><tr><th>Ingrediente</th><th class="dir">Quantidade</th><th>Correspondência${aj('correspondencia')}</th></tr></thead><tbody>
            ${n.linhas.map(l => { const ins = store.insumo(l.insumoId); return `<tr><td><b>${esc(l.nome)}</b>${l.aviso ? `<div class="tiny cor-atencao">${esc(l.aviso)}</div>` : ''}</td><td class="dir">${l.g != null ? fmt.num(l.g, 0) + ' g' : '—'}</td>
              <td>${ins ? seloTaco(ins) : ''}${l.fonte === 'rotulo' ? '<div class="tiny muted">Valores digitados por você. Para mudar, edite o insumo em Compras › Insumos.</div>' : l.taco ? `<div class="tiny muted">${esc(l.taco.nome)}</div>` : ''}
              ${ins && l.fonte !== 'rotulo' ? `<select class="input nao-imprimir" style="margin-top:.35rem;min-height:36px;font-size:.82rem" data-vinc="${ins.id}" aria-label="Vincular ${esc(l.nome)} a um alimento da tabela">${opcoesTaco(ins.tacoId)}</select>` : ''}</td></tr>`; }).join('')}
          </tbody></table></div>
          <div class="formula" style="margin-top:1rem"><ul>
            <li>Nutrientes da receita = Σ (valor por 100 g × gramas do ingrediente ÷ 100), com ingredientes crus. O valor por 100 g vem do rótulo da embalagem, quando preenchido, ou da tabela ligada (TACO, IBGE ou USDA).</li><li>Rótulo por porção: valor por 100 g = valor da porção × 100 ÷ tamanho da porção.</li>
            <li>Por 100 g = total ÷ ${n.usouPesoFinal ? `peso final da receita (${fmt.num(n.pesoFinal, 0)} g)` : `soma dos ingredientes (${fmt.num(n.pesoFinal, 0)} g); informe o peso final na ficha para considerar a cocção`} × 100.</li>
            <li>Ingredientes em ml foram convertidos como 1 ml = 1 g. Unidades usam o peso por unidade do insumo.</li>
          </ul></div>
        </section>
      </div>`,
      montar(el) {
        $('#nFicha', el).onchange = e => ir('nutricao/' + e.target.value);
        const guarda = () => { nutriOpc[f.id] = { porcao: fmt.parse($('#nPorc', el).value) || porcaoPadrao, porEmb: fmt.parse($('#nEmb', el).value) || 1, medida: $('#nMed', el).value }; };
        ['#nPorc', '#nEmb', '#nMed'].forEach(s => $(s, el).addEventListener('change', () => { guarda(); A.render(); }));
        el.addEventListener('change', e => {
          const t = e.target; if (!t.dataset.vinc) return;
          const ins = store.insumo(t.dataset.vinc); ins.tacoId = t.value ? +t.value : null; ins.tacoMatch = t.value ? 'manual' : 'nenhuma'; store.save();
          toast(t.value ? `${esc(ins.nome)} ligado a ${esc(FT.TACO.get(+t.value).nome)} (${rotuloBase(FT.TACO.get(+t.value), t.value)}).` : `${esc(ins.nome)} ficou sem correspondência.`); A.render();
        });
      }
    };
  };

  /* =================== RELATÓRIOS =================== */
  telas.relatorios = () => {
    const S = store.get(), c = S.cfg;
    const ms = store.medias('salao'), md = store.medias('delivery'), pe = store.equilibrio();
    const linhas = S.fichas.map(f => ({ f, s: store.fichaCalc(f, 'salao'), d: store.fichaCalc(f, 'delivery') }));
    const porCat = {};
    linhas.forEach(x => { if (!x.s.valido) return; const k = x.f.categoria || 'Sem categoria'; (porCat[k] = porCat[k] || []).push(x.s.cmvPct); });
    const catLinhas = Object.entries(porCat).map(([k, v]) => ({ rotulo: k, valores: [{ v: v.reduce((a, b) => a + b, 0) / v.length, serie: 's' }] })).sort((a, b) => b.valores[0].v - a.valores[0].v);
    const variacoes = S.insumos.map(i => ({ i, v: store.variacao(i.id), p: store.variacaoPeriodo(i.id) })).filter(x => x.v).sort((a, b) => Math.max(b.v.pct, b.p ? b.p.pct : -1) - Math.max(a.v.pct, a.p ? a.p.pct : -1));
    const combos = S.combos.map(cb => ({ cb, s: store.comboCalc(cb, 'salao'), d: store.comboCalc(cb, 'delivery') }));
    return {
      titulo: 'Relatórios',
      topo: '<button class="btn btn-claro btn-sm" id="csv">⬇ Exportar CSV</button><button class="btn btn-primario btn-sm" data-imprimir>' + FT.ic('imprimir') + 'Imprimir ou salvar PDF</button>',
      html: `
      <div class="relatorio-cab"><div><span class="small muted">Diagnóstico do cardápio</span><h2 style="margin:.2rem 0">${esc(c.negocio)}</h2><span class="small muted">Gerado em ${new Date().toLocaleDateString('pt-BR')} · meta de margem ${n2(c.metaMargem)}% · CMV máximo ${n2(c.metaCMV)}%${S.demo ? ' · <b>DADOS DE DEMONSTRAÇÃO</b>' : ''}</span></div>
        <p class="small muted nao-imprimir" style="margin:0;max-width:340px">Para gerar o PDF, clique em <b>Imprimir ou salvar PDF</b> e escolha “Salvar como PDF” como destino.</p></div>
      <div class="grade g4">
        <div class="card kpi"><span class="rot">CMV médio (salão)${aj('cmvMedio')}</span><span class="val">${fmt.pct(ms.cmvPct)}</span><span class="sub">ponderado pelo faturamento</span></div>
        <div class="card kpi"><span class="rot">Margem média (salão)${aj('margemMedia')}</span><span class="val">${fmt.pct(ms.margem)}</span><span class="sub">ponderada pelo faturamento</span></div>
        <div class="card kpi"><span class="rot">Margem média (delivery)${aj('margemMedia')}</span><span class="val">${fmt.pct(md.margem)}</span><span class="sub">ponderada pelo faturamento</span></div>
        <div class="card kpi"><span class="rot">Ponto de equilíbrio</span><span class="val">${pe.valido ? fmt.brl(pe.mensal) : '—'}</span><span class="sub">por mês</span></div>
      </div>
      <div class="grade g2">
        <section class="card"><div class="card-titulo"><h2>Margem por ficha e canal${aj('graficoMargem')}</h2></div>
          ${A.barras({ linhas: linhas.map(x => ({ rotulo: x.f.nome, valores: [{ v: x.s.valido ? x.s.margem : NaN, serie: 'salao' }, { v: x.d.valido ? x.d.margem : NaN, serie: 'delivery' }] })).sort((a, b) => (a.valores[0].v || 0) - (b.valores[0].v || 0)), series: [{ id: 'salao', nome: 'Salão', cor: '#1B3F73' }, { id: 'delivery', nome: 'Delivery', cor: '#8FA9CF' }], meta: c.metaMargem / 100, metaRotulo: `Meta (${n2(c.metaMargem)}%)` })}</section>
        <section class="card"><div class="card-titulo"><h2>CMV médio por categoria (salão)${aj('cmvCategoria')}</h2><span class="small muted">média simples das fichas</span></div>
          ${A.barras({ linhas: catLinhas, series: [{ id: 's', nome: 'CMV', cor: '#1B3F73' }], meta: c.metaCMV / 100, metaRotulo: `CMV máximo (${n2(c.metaCMV)}%)` })}</section>
      </div>
      <section class="card" style="padding:.8rem"><div class="card-titulo" style="padding:.3rem .4rem 0"><h2>Diagnóstico por ficha${aj('diagnostico')}</h2></div>
        <div class="tabela-wrap"><table class="tabela num"><thead><tr><th>Ficha</th><th class="dir">Custo</th><th class="dir">Preço salão</th><th class="dir">CMV</th><th class="dir">Lucro</th><th class="dir">Margem</th><th class="dir">Preço delivery</th><th class="dir">Lucro</th><th class="dir">Margem</th><th class="dir">Preço mínimo p/ meta${aj('precoMinMeta')}</th></tr></thead><tbody>
        ${linhas.map(x => `<tr><td><b>${esc(x.f.nome)}</b></td><td class="dir">${fmt.brl(x.s.cmv)}</td><td class="dir">${fmt.brl(x.s.preco)}</td><td class="dir">${fmt.pct(x.s.cmvPct)}</td><td class="dir">${fmt.brl(x.s.lucro)}</td><td class="dir ${corMargem(x.s)}"><b>${fmt.pct(x.s.margem)}</b></td>
          <td class="dir">${x.d.vende ? fmt.brl(x.d.preco) : '—'}</td><td class="dir">${x.d.vende ? fmt.brl(x.d.lucro) : '—'}</td><td class="dir ${corMargem(x.d)}"><b>${x.d.vende ? fmt.pct(x.d.margem) : '—'}</b></td>
          <td class="dir small">${fmt.brl(x.s.sugeridoMeta)} / ${fmt.brl(x.d.sugeridoMeta)}</td></tr>`).join('')}
        </tbody></table></div></section>
      <div class="grade g2">
        <section class="card"><div class="card-titulo"><h2>Combos${aj('relCombos')}</h2></div>${combos.length ? `<div class="tabela-wrap"><table class="tabela num"><thead><tr><th>Combo</th><th class="dir">Desconto (salão)</th><th class="dir">Margem salão</th><th class="dir">Margem delivery</th></tr></thead><tbody>${combos.map(x => `<tr><td>${esc(x.cb.nome)}</td><td class="dir">${x.s.desconto != null ? fmt.brl(x.s.desconto) + ' (' + fmt.pct(x.s.descontoPct) + ')' : '—'}</td><td class="dir ${corMargem(x.s)}">${fmt.pct(x.s.margem)}</td><td class="dir ${corMargem(x.d)}">${fmt.pct(x.d.margem)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted small">Sem combos.</p>'}</section>
        <section class="card"><div class="card-titulo"><h2>Variação de preço dos insumos${aj('relVariacao')}</h2><span class="small muted">contra a compra anterior e somando ~30 dias</span></div>${variacoes.length ? `<div class="tabela-wrap"><table class="tabela num"><thead><tr><th>Insumo</th><th class="dir">Antes</th><th class="dir">Agora</th><th class="dir">Variação</th><th class="dir">Em ~30 dias</th></tr></thead><tbody>${variacoes.map(x => { const pp = store.variacaoPeriodo(x.i.id); const seta = v => `${v > 0 ? '▲' : v < 0 ? '▼' : ''} ${fmt.pct(v)}`; const cor = v => v > 0 ? 'cor-ruim' : v < 0 ? 'cor-ok' : ''; return `<tr><td>${esc(x.i.nome)}${x.v.manual ? ' <span class="tiny muted">(preço digitado)</span>' : ''}</td><td class="dir">${fmt.brl(x.v.de)}</td><td class="dir">${fmt.brl(x.v.para)}</td><td class="dir ${cor(x.v.pct)}">${seta(x.v.pct)}</td><td class="dir ${pp ? cor(pp.pct) : ''}">${pp ? `${seta(pp.pct)}<br><span class="tiny muted">desde ${fmt.data(pp.dataDe)}</span>` : '<span class="muted">—</span>'}</td></tr>`; }).join('')}</tbody></table></div>` : '<p class="muted small">Registre pelo menos duas compras de um insumo.</p>'}</section>
      </div>
      <section class="card"><details class="formulas" open><summary>Premissas e fórmulas deste relatório</summary><div class="formula" style="margin-top:.5rem"><ul>
        <li>Impostos ${n2(c.impostoPct)}% · cartão (salão) ${n2(c.taxaCartaoPct)}% · aplicativo (delivery) ${n2(c.taxaAppPct)}% · frete absorvido ${fmt.brl(c.freteAbsorvido)} por pedido, dividido por ${n2(c.itensPorPedido)} itens (combos levam o frete inteiro) · despesas fixas ${n2(c.custoOperacionalPct)}% da venda.</li>
        <li><code>CMV</code> = custo ÷ preço, com custo = ingredientes + embalagens. <code>Margem</code> = lucro ÷ preço, com lucro = preço − custo − frete − preço × (impostos + taxa + despesas fixas).</li>
        <li><code>Médias</code> ponderadas pelo faturamento estimado de cada ficha e de cada combo com vendas por mês (preço × vendas por mês).</li>
        <li><code>Preço mínimo p/ meta</code> = o menor preço que cumpre a margem de ${n2(c.metaMargem)}% e o CMV de até ${n2(c.metaCMV)}%. Se o seu preço já está acima, não precisa baixar: é um piso, não uma sugestão.</li>
        <li><code>Ponto de equilíbrio</code> = despesas do mês, fixas e extras (${fmt.brl(pe.despesas)}) ÷ margem de contribuição média (${fmt.pct(pe.mcPct, 2)}), que é a margem antes das despesas fixas.</li>
      </ul></div></details></section>`,
      montar(el) {
        $('#csv').onclick = () => {
          const cab = ['Ficha', 'Categoria', 'Custo (R$)', 'Preço salão (R$)', 'CMV salão (%)', 'Lucro salão (R$)', 'Margem salão (%)', 'Preço delivery (R$)', 'CMV delivery (%)', 'Lucro delivery (R$)', 'Margem delivery (%)'];
          const nb = v => (v == null || !isFinite(v)) ? '' : String(Math.round(v * 100) / 100).replace('.', ',');
          const linhasCsv = linhas.map(x => [x.f.nome, x.f.categoria || '', nb(x.s.cmv), nb(x.s.preco), nb(x.s.cmvPct * 100), nb(x.s.lucro), nb(x.s.margem * 100), x.d.vende ? nb(x.d.preco) : '', x.d.vende ? nb(x.d.cmvPct * 100) : '', x.d.vende ? nb(x.d.lucro) : '', x.d.vende ? nb(x.d.margem * 100) : '']);
          const csv = '﻿' + [cab, ...linhasCsv].map(r => r.map(v => { let s = String(v); if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(,\d+)?$/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; }).join(';')).join('\r\n');
          const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
          a.download = 'diagnostico-cardapio.csv'; document.body.appendChild(a); a.click(); a.remove();
          toast('Planilha CSV gerada (separador ponto e vírgula).');
        };
      }
    };
  };
})();
