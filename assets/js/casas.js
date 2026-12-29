/* Soluções A & B · Casas do grupo
 * Uma conta pode ter várias casas. O app trabalha sempre em uma: fichas, insumos, compras, despesas, metas e taxas são só dela.
 * As outras ficam guardadas dentro dos mesmos dados (store.casas), e trocar de casa troca tudo de uma vez. */
(function () {
  const { store, app: A } = FT;
  const { esc, $, toast, modal, confirmar, ir, aj } = A;
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  const resumo = c => `${plural(c.fichas, 'ficha', 'fichas')} · ${plural(c.insumos, 'insumo', 'insumos')}`;

  function depois(msg) {
    A.zerar.forEach(f => f()); // filtros, nota e cotação em digitação eram da outra casa
    const tela = location.hash.replace(/^#\//, '').split('/')[0] || 'painel';
    ir(tela); toast(msg);
  }
  function trocar(id) {
    if (!store.trocarCasa(id)) return;
    depois(`Agora você está em <b>${esc(store.nomeCasa())}</b>.`);
  }

  const lista = () => `<div class="lista-itens casas">${store.casas().map(c => `<div class="item-linha ${c.atual ? 'casa-atual' : ''}">
      <div><div class="tit">${esc(c.nome)}</div><div class="det">${resumo(c)}</div></div>
      <div class="acoes">${c.atual ? '<span class="selo selo-ok">Você está aqui</span>' : `<button type="button" class="btn btn-primario btn-sm" data-casa-ir="${esc(c.id)}">Trabalhar nesta</button>`}</div></div>`).join('')}</div>`;

  function abrir() {
    const p = modal({
      titulo: 'Casas',
      corpo: `<p class="small" style="margin-top:0">Escolha em qual casa trabalhar. Fichas, insumos, compras, despesas e metas são separados: só aparece o que é da casa escolhida.</p>${lista()}`,
      acoes: [{ rotulo: 'Fechar', valor: null }, { rotulo: '+ Nova casa', classe: 'btn-claro', valor: 'nova', submit: true }],
      aoAbrir: dlg => dlg.querySelectorAll('[data-casa-ir]').forEach(b => { b.onclick = () => { dlg.close(); trocar(b.dataset.casaIr); }; })
    });
    p.then(v => { if (v === 'nova') nova(); });
  }

  const marcar = (cats, nome) => `<div class="chips-f" role="group">${cats.map(c => `<label><input type="checkbox" name="${nome}" value="${esc(c)}"><span>${esc(c)}</span></label>`).join('')}</div>`;
  async function nova() {
    const S = store.get(), cf = store.categoriasFichas(), ci = store.categoriasInsumos();
    let criada = null;
    await modal({
      titulo: 'Nova casa',
      corpo: `<div class="campos">
        <div class="campo largo"><label for="ncNome">Nome da casa</label><input class="input" id="ncNome" maxlength="60" required placeholder="Ex.: Pizzaria Centro"></div>
        <div class="campo largo"><label for="ncSeg">Tipo de cozinha</label><select class="input" id="ncSeg">${store.segmentos().map(s => `<option value="${esc(s.id)}" ${s.id === S.cfg.segmento ? 'selected' : ''}>${esc(s.nome)}</option>`).join('')}</select></div>
        <div class="campo todo"><span class="rotulo-campo">O que vai para ela</span>
          <label class="linha-cx"><input type="radio" name="ncModo" value="vazia" checked><span>Nada, começar vazia</span></label>
          <label class="linha-cx"><input type="radio" name="ncModo" value="copiar"><span>Copiar insumos e fornecedores<small>Os preços vão junto. As fichas ficam só em ${esc(store.nomeCasa())}.</small></span></label>
          ${cf.length || ci.length ? `<label class="linha-cx"><input type="radio" name="ncModo" value="mover"><span>Separar uma parte de ${esc(store.nomeCasa())}<small>As categorias marcadas saem daqui e vão para a casa nova.</small></span></label>` : ''}</div>
        <div class="campo todo" id="ncMover" hidden>
          ${cf.length ? `<span class="rotulo-campo">Categorias de fichas que são da casa nova</span>${marcar(cf, 'ncF')}` : ''}
          ${ci.length ? `<span class="rotulo-campo">Categorias de insumos que são da casa nova</span>${marcar(ci, 'ncI')}` : ''}
          <span class="ajuda">Os insumos usados nas fichas marcadas vão junto. O que as duas casas usam fica nas duas.</span></div>
        <div class="campo todo"><span class="ajuda">Metas e taxas começam iguais às daqui. As despesas começam em branco, para você colocar as da casa nova.</span></div>
      </div>`,
      acoes: [{ rotulo: 'Cancelar', valor: null }, { rotulo: 'Criar casa', classe: 'btn-primario', valor: 'ok', submit: true }],
      aoAbrir: dlg => {
        dlg.querySelectorAll('[name=ncModo]').forEach(r => { r.onchange = () => { $('#ncMover', dlg).hidden = $('[name=ncModo]:checked', dlg).value !== 'mover'; }; });
        $('#ncNome', dlg).focus();
      },
      aoConfirmar: f => {
        const nome = $('#ncNome', f).value.trim(), modo = $('[name=ncModo]:checked', f).value;
        const vals = n => [...f.querySelectorAll(`[name=${n}]:checked`)].map(x => x.value);
        if (!nome) { $('#ncNome', f).focus(); toast('Dê um nome para a casa.', 'aviso'); return false; }
        if (store.casas().some(c => c.nome.toLowerCase() === nome.toLowerCase())) { $('#ncNome', f).focus(); toast('Já existe uma casa com esse nome.', 'aviso'); return false; }
        const catsFichas = modo === 'mover' ? vals('ncF') : [], catsInsumos = modo === 'mover' ? vals('ncI') : [];
        if (modo === 'mover' && !catsFichas.length && !catsInsumos.length) { toast('Marque pelo menos uma categoria.', 'aviso'); return false; }
        criada = store.criarCasa({ nome, segmento: $('#ncSeg', f).value, copiar: modo === 'copiar', catsFichas, catsInsumos });
      }
    });
    if (criada) trocar(criada);
  }

  async function excluir(id) {
    const c = store.casas().find(x => x.id === id); if (!c || c.atual) return;
    if (await confirmar('Excluir a casa?', `<b>${esc(c.nome)}</b> tem ${resumo(c)}. Tudo dela é apagado, também as compras e as despesas. As outras casas não mudam. Não é possível desfazer.`, 'Excluir casa', 'btn-perigo')) {
      store.excluirCasa(id); A.render(); toast('Casa excluída.');
    }
  }

  /* Cartão em Configurações */
  function secao() {
    const cs = store.casas();
    return `<section class="card" id="secCasas"><div class="card-titulo"><h2>Casas${aj('casas')}</h2></div>
      <p class="small" style="margin-top:0">Tem mais de uma operação? Cada casa guarda as próprias fichas, insumos, compras, despesas e metas.</p>
      ${cs.length > 1 ? `<div class="lista-itens casas">${cs.map(c => `<div class="item-linha ${c.atual ? 'casa-atual' : ''}"><div><div class="tit">${esc(c.nome)}</div><div class="det">${resumo(c)}</div></div>
        <div class="acoes">${c.atual ? '<span class="selo selo-ok">Você está aqui</span>' : `<button type="button" class="btn btn-claro btn-sm" data-casa-ir="${esc(c.id)}">Trabalhar nesta</button><button type="button" class="btn btn-fantasma btn-sm" data-casa-del="${esc(c.id)}">Excluir</button>`}</div></div>`).join('')}</div>
        <p class="tiny muted">Para mudar o nome da casa em que você está, use "Nome do negócio" acima.</p>` : ''}
      <div class="ferramentas"><button type="button" class="btn btn-claro btn-sm" data-casa-nova>+ Nova casa</button></div></section>`;
  }
  document.addEventListener('click', e => {
    if (e.target.closest('[data-acao="casas"]')) { abrir(); return; }
    const sec = e.target.closest('#secCasas'); if (!sec) return;
    const b = e.target.closest('button'); if (!b) return;
    if ('casaNova' in b.dataset) nova();
    else if (b.dataset.casaIr) trocar(b.dataset.casaIr);
    else if (b.dataset.casaDel) excluir(b.dataset.casaDel);
  });

  FT.casas = { abrir, nova, trocar, secao };
})();
