/* Soluções A & B · Núcleo do app: navegação, layout, componentes, boas-vindas e configurações */
(function () {
  const { fmt, store } = FT;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  /* Impressão: alguns navegadores (principalmente no celular) não imprimem o que está dentro dos campos.
   * Antes de imprimir, cada campo ganha uma cópia em texto, que só aparece no papel/PDF. */
  function prepararImpressao() {
    if (document.querySelector('.valor-impresso')) return;
    document.querySelectorAll('#tela input:not([type=file]):not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=search]), #tela select, #tela textarea').forEach(el => {
      const v = el.tagName === 'SELECT' ? (el.selectedOptions[0] ? el.selectedOptions[0].textContent.trim() : '') : el.value;
      const s = document.createElement('span');
      s.className = 'valor-impresso' + (el.tagName === 'TEXTAREA' ? ' bloco' : '');
      s.textContent = v;
      el.after(s); el.classList.add('so-tela');
    });
  }
  function limparImpressao() {
    document.querySelectorAll('.valor-impresso').forEach(s => s.remove());
    document.querySelectorAll('.so-tela').forEach(el => el.classList.remove('so-tela'));
  }
  window.addEventListener('beforeprint', prepararImpressao);
  window.addEventListener('afterprint', limparImpressao);
  document.addEventListener('click', e => { if (e.target.closest('[data-imprimir]')) { prepararImpressao(); window.print(); } });
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n2 = v => (v == null || !isFinite(v)) ? '' : fmt.num(v, Math.abs(v % 1) < 1e-9 ? 0 : 2);
  const hoje = () => new Date().toISOString().slice(0, 10);

  const MENU = [
    ['painel', 'painel', 'Painel'], ['fichas', 'fichas', 'Fichas técnicas'], ['cardapio', 'cardapio', 'Cardápio'], ['combos', 'combos', 'Combos'],
    ['insumos', 'insumos', 'Insumos e preços'], ['compras', 'compras', 'Compras'], ['despesas', 'despesas', 'Despesas'], ['nutricao', 'nutricao', 'Nutrição'], ['relatorios', 'relatorios', 'Relatórios'], ['config', 'config', 'Configurações']
  ];
  const INFERIOR = ['painel', 'fichas', 'cardapio', 'compras'];

  const telas = {};

  /* ---------- componentes ---------- */
  /* Número para dentro de um campo: sem ponto de milhar ("1.200" seria lido de volta como 1,2) e com até 4 casas abaixo de 1 */
  const nCampo = v => v == null || !isFinite(v) ? '' : (Math.abs(v) < 1 && Math.abs(v * 100 % 1) > 1e-6 ? String(Math.round(v * 1e4) / 1e4).replace('.', ',') : n2(v).replace(/\./g, ''));
  const campoNum = (attrs, val, extra = '') => `<input class="input num" inputmode="decimal" autocomplete="off" ${attrs} value="${esc(nCampo(val))}" ${extra}>`;
  const grupo = (input, { pre, suf } = {}) => `<div class="input-grupo">${pre ? `<span class="prefixo">${pre}</span>` : ''}${input}${suf ? `<span class="sufixo">${suf}</span>` : ''}</div>`;
  function seloStatus(res) { const s = store.status(res); return `<span class="selo selo-${s.id}"><span aria-hidden="true">${s.icone}</span>${s.rotulo}</span>`; }
  const corMargem = res => !res.valido ? '' : res.prejuizo ? 'cor-ruim' : (res.margemBaixa != null ? res.margemBaixa : res.abaixoMeta) ? 'cor-atencao' : 'cor-ok';
  /* Imagem do prato: foto do usuário, senão a foto ilustrativa que combina com o nome, senão o ícone */
  const imgPrato = (item, pequena) => { const id = FT.pratos && FT.pratos.modeloDe(item); return id ? FT.pratos.src(id, pequena) : null; };
  const tagImg = (src, alt) => `<img class="pimg" src="${src}" alt="${alt}" loading="lazy" decoding="async">`;
  function fotoHtml(item, classe = 'foto-prato') {
    const t = item.foto ? null : imgPrato(item);
    return `<div class="${classe}${t ? ' tem-img' : ''}">${item.foto ? `<img src="${esc(item.foto)}" alt="Foto de ${esc(item.nome)}">` : t ? tagImg(t, 'Foto ilustrativa de ' + esc(item.nome)) : `<span class="prato-base"></span><span class="emoji">${FT.ic('prato')}</span>`}</div>`;
  }
  function miniFoto(item) { const t = item.foto ? null : imgPrato(item, true); return `<span class="mini${t ? ' tem-img' : ''}">${item.foto ? `<img src="${esc(item.foto)}" alt="">` : t ? tagImg(t, '') : FT.ic('prato')}</span>`; }

  /* Reduz a foto para no máximo 640 px e salva como JPEG, para caber no armazenamento do navegador */
  function lerFoto(file) {
    return new Promise((ok, erro) => {
      if (!file || !file.type.startsWith('image/')) return erro(new Error('Arquivo não é uma imagem'));
      const r = new FileReader();
      r.onload = () => {
        const img = new Image();
        img.onload = () => {
          const max = 640, k = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          ok(c.toDataURL('image/jpeg', 0.78));
        };
        img.onerror = erro; img.src = r.result;
      };
      r.onerror = erro; r.readAsDataURL(file);
    });
  }

  /* Gráfico de barras horizontais em HTML (nítido e responsivo).
   * linhas: [{ rotulo, valores: [{ v, serie }] }]; series: [{ id, nome, cor }]; meta: valor da linha de referência */
  function barras({ linhas, series, meta, metaRotulo, formato = v => fmt.pct(v), min = 0 }) {
    if (!linhas.length) return '<p class="muted small">Sem dados para mostrar.</p>';
    const todos = linhas.flatMap(l => l.valores.map(v => v.v)).filter(v => isFinite(v));
    const max = Math.max(meta || 0, ...todos, 0.0001) * 1.08;
    const lo = Math.min(min, ...todos);
    const span = max - lo;
    const pos = v => ((v - lo) / span) * 100;
    const leg = (series.length > 1 ? series.map(s => `<span><i style="background:${s.cor}"></i>${esc(s.nome)}</span>`).join('') : '') + (meta != null ? `<span><i class="tracejado"></i>${esc(metaRotulo || 'Meta')}</span>` : '');
    return `<div class="grafico">${leg ? `<div class="leg">${leg}</div>` : ''}
      <div class="barras-h">${linhas.map(l => `
        <div class="bh-linha">
          <div class="bh-rot" title="${esc(l.rotulo)}">${esc(l.rotulo)}</div>
          <div class="bh-trilhas">${l.valores.map(v => {
            const s = series.find(x => x.id === v.serie) || series[0];
            const ok = isFinite(v.v);
            const a = pos(Math.min(0, ok ? v.v : 0)), b = pos(Math.max(0, ok ? v.v : 0));
            return `<div class="bh-trilha" data-tip="${esc(l.rotulo)} · ${esc(s.nome)}: ${ok ? formato(v.v) : 'não vendido'}">
              ${meta != null ? `<span class="bh-meta" style="left:${pos(meta)}%"></span>` : ''}
              ${lo < 0 ? `<span class="bh-zero" style="left:${pos(0)}%"></span>` : ''}
              ${ok ? `<span class="bh-barra" style="left:${a}%;width:${Math.max(b - a, 0.6)}%;background:${s.cor}"></span>` : ''}
              <span class="bh-val" style="left:calc(${ok ? b : pos(0)}% + 6px)">${ok ? formato(v.v) : '—'}</span>
            </div>`;
          }).join('')}</div>
        </div>`).join('')}</div></div>`;
  }

  /* ---------- toasts e modal ---------- */
  function toast(msg, tipo = '') {
    const el = document.createElement('div');
    el.className = 'toast ' + tipo; el.setAttribute('role', 'status');
    el.innerHTML = `<span>${msg}</span><button class="x" aria-label="Fechar">✕</button>`;
    $('#toasts').appendChild(el);
    const fora = () => el.remove();
    el.querySelector('.x').onclick = fora;
    setTimeout(fora, tipo === 'aviso' ? 9000 : 4500);
  }
  /* modal({ titulo, corpo, acoes:[{rotulo, classe, valor}], aoAbrir(el) }) → Promise com o valor do botão (ou null) */
  function modal({ titulo, corpo, acoes = [{ rotulo: 'Fechar', classe: 'btn-claro', valor: null }], aoAbrir, aoConfirmar }) {
    const dlg = $('#modal');
    dlg.innerHTML = `<form class="modal-in" method="dialog" novalidate><h2>${titulo}</h2><div class="modal-corpo">${corpo}</div>
      <div class="modal-acoes">${acoes.map((a, i) => `<button class="btn ${a.classe || 'btn-claro'}" value="${i}" ${a.submit ? '' : 'formnovalidate'}>${a.rotulo}</button>`).join('')}</div></form>`;
    return new Promise(res => {
      const form = dlg.querySelector('form');
      form.addEventListener('submit', ev => {
        const i = ev.submitter ? +ev.submitter.value : -1;
        const a = acoes[i];
        if (a && a.valor !== null && aoConfirmar) {
          const r = aoConfirmar(form, a.valor);
          if (r === false) { ev.preventDefault(); return; }
        }
        setTimeout(() => res(a ? a.valor : null));
      });
      dlg.addEventListener('cancel', () => res(null), { once: true });
      dlg.showModal();
      if (aoAbrir) aoAbrir(dlg);
    });
  }
  const confirmar = (titulo, texto, rotulo = 'Confirmar', classe = 'btn-primario') =>
    modal({ titulo, corpo: `<p>${texto}</p>`, acoes: [{ rotulo: 'Cancelar', classe: 'btn-claro', valor: null }, { rotulo, classe, valor: true }] }).then(v => v === true);

  /* Tooltip simples para elementos com data-tip */
  let tip = null;
  document.addEventListener('pointerover', e => {
    const t = e.target.closest('[data-tip]');
    if (!t) { if (tip) { tip.remove(); tip = null; } return; }
    if (!tip) { tip = document.createElement('div'); tip.className = 'tooltip'; document.body.appendChild(tip); }
    tip.textContent = t.dataset.tip;
  });
  document.addEventListener('pointermove', e => { if (tip) { tip.style.left = Math.min(e.clientX + 12, innerWidth - 270) + 'px'; tip.style.top = (e.clientY + 14) + 'px'; } });

  /* ---------- roteador ---------- */
  function rota() {
    const h = location.hash.replace(/^#\/?/, '') || 'painel';
    const [tela, ...params] = h.split('/');
    return { tela, params };
  }
  const ir = h => { if (location.hash === '#/' + h) render(); else location.hash = '#/' + h; };

  /* ---------- conta e nuvem ---------- */
  const N = FT.nuvem;
  let ehAdmin = false, avisouCheio = false, meuPlano = null;
  /* Plano da conta (vem do banco: minha_assinatura). null = sem conta ou não deu para ler */
  function infoPlano() {
    if (!meuPlano || !N || !N.usuario) return null;
    const p = meuPlano, nome = p.plano || 'Grátis (teste)';
    const curto = nome.replace(/\s*\(.*\)\s*/, '').trim() || nome;
    const dataBR = iso => { const [a, m, d] = String(iso).slice(0, 10).split('-'); return d + '/' + m + '/' + a; };
    if (p.cancelado) return { nome, curto, cls: 'plano-nv', chip: 'Plano cancelado', det: 'A assinatura está cancelada.' };
    if (/vital/i.test(nome)) return { nome, curto, cls: 'plano-ok', chip: 'Plano Vitalício', det: p.ultimo_pagamento ? 'Pago, sem data de vencimento.' : 'Aguardando o pagamento.' };
    if (!p.vence_em) return { nome, curto, cls: /gr[aá]tis/i.test(nome) ? 'plano-gratis' : 'plano-ok', chip: 'Plano ' + curto, det: /gr[aá]tis/i.test(nome) ? 'Na fase de lançamento, toda conta usa o sistema completo.' : 'Sem data de vencimento cadastrada.' };
    const [a, m, d] = p.vence_em.split('-').map(Number), h = new Date(); h.setHours(0, 0, 0, 0);
    const dias = Math.round((new Date(a, m - 1, d) - h) / 864e5);
    if (dias < 0) return { nome, curto, cls: 'plano-ruim', chip: curto + ' · pagamento atrasado', det: 'Venceu em ' + dataBR(p.vence_em) + '. Fale com a gente para renovar.', renovar: true };
    if (dias <= 5) return { nome, curto, cls: 'plano-atencao', chip: curto + (dias === 0 ? ' · vence hoje' : ' · vence em ' + dias + (dias === 1 ? ' dia' : ' dias')), det: 'Vence em ' + dataBR(p.vence_em) + '.', renovar: true };
    return { nome, curto, cls: 'plano-ok', chip: 'Plano ' + curto, det: 'Liberado até ' + dataBR(p.vence_em) + '.' };
  }
  function chipPlano() {
    const i = infoPlano(); if (!i) return '';
    return `<a class="plano-chip ${i.cls}" href="#/config" title="Seu plano: ${esc(i.det)}"><span class="pt" aria-hidden="true"></span>${esc(i.chip)}</a>`;
  }
  function linhaPlano() {
    const i = infoPlano(); if (!i) return '';
    const msg = i.renovar ? 'Olá! Quero renovar o meu plano ' + i.curto + ' da Soluções A & B. Conta: ' + N.usuario.email
      : /gr[aá]tis/i.test(i.nome) ? 'Olá! Quero assinar um plano da Soluções A & B. Conta: ' + N.usuario.email : '';
    const w = msg && FT.contato && FT.contato.linkWhats(msg);
    return `<div class="plano-linha"><span class="plano-chip ${i.cls}"><span class="pt" aria-hidden="true"></span>${esc(i.chip)}</span>${aj('meuPlano')}<span class="small">${esc(i.det)}</span>
        ${w ? `<a class="btn btn-ouro btn-sm" target="_blank" rel="noopener" href="${w}">${i.renovar ? 'Renovar pelo WhatsApp' : 'Assinar pelo WhatsApp'}</a>` : ''}<a class="btn btn-fantasma btn-sm" href="index.html#planos">Ver os planos</a></div>`;
  }
  function statusNuvem() {
    if (FT.suporte && FT.suporte.ativo) return FT.suporte.status();
    if (!N || !N.ativo) return 'Dados salvos só neste navegador.';
    if (!N.usuario) return 'Dados só neste navegador. <a href="conta.html#criar">Criar conta grátis</a> ou <a href="conta.html#entrar">entrar</a> para salvar na nuvem.';
    const cor = ['erro', 'offline', 'cheio'].includes(N.estado) ? 'cor-atencao' : '';
    return `<span class="${cor}">${esc(N.rotulo())}</span><br><span class="tiny">${esc(N.usuario.email)}</span>${ehAdmin ? '<br><a href="admin.html">Administração</a>' : ''}`;
  }
  const atualizarStatus = () => { const el = document.getElementById('nuvemStatus'); if (el) el.innerHTML = statusNuvem(); };
  function escolherVersao({ remotoEm, localDeOutraConta }) {
    return modal({
      titulo: 'Qual versão manter?',
      corpo: `<p>${localDeOutraConta ? 'Este aparelho tem fichas feitas antes de você entrar em uma conta.' : 'Você mudou dados neste aparelho sem internet, e a conta também foi alterada em outro aparelho.'}</p>
        <p>A sua conta foi alterada pela última vez em <b>${new Date(remotoEm).toLocaleString('pt-BR')}</b>.</p>
        <p class="small muted">A versão que você não escolher será substituída.</p>`,
      acoes: [{ rotulo: 'Usar a deste aparelho', classe: 'btn-claro', valor: 'aparelho' }, { rotulo: 'Usar a da conta', classe: 'btn-primario', valor: 'nuvem' }]
    }).then(v => v || 'nuvem');
  }
  function secaoConta() {
    if (FT.suporte && FT.suporte.ativo) return FT.suporte.secaoConta();
    const botoesLocais = '<button class="btn btn-claro btn-sm" data-acao="importar">' + FT.ic('importar') + 'Importar planilha de fichas</button><a class="btn btn-fantasma btn-sm" href="assets/modelo-importacao-solucoes-ab.xlsx" download>⬇️ Baixar modelo de planilha</a>' + aj('importarPlanilha') + '<button class="btn btn-claro btn-sm" data-acao="colar" data-tipo="insumos">' + FT.ic('colar') + 'Colar lista de insumos</button><button class="btn btn-claro btn-sm" data-acao="colar" data-tipo="cardapio">' + FT.ic('colar') + 'Colar cardápio</button><button class="btn btn-claro btn-sm" data-acao="backup">' + FT.ic('baixar') + 'Baixar cópia de segurança</button><button class="btn btn-claro btn-sm" data-acao="restaurar">Restaurar cópia</button><button class="btn btn-claro btn-sm" data-acao="sem-demo">Apagar só os exemplos</button>';
    if (!N || !N.ativo) return `<section class="card"><div class="card-titulo"><h2>Dados deste navegador</h2></div>
        <p class="muted small">Ainda não há contas. Tudo fica no armazenamento local do navegador.</p>
        <div class="ferramentas">${botoesLocais}<button class="btn btn-perigo btn-sm" id="apagarTudo">Apagar todos os dados</button></div></section>`;
    if (!N.usuario) return `<section class="card"><div class="card-titulo"><h2>Conta e nuvem</h2></div>
        <p class="small">Sem conta, os dados ficam só neste navegador e somem se ele for limpo. Crie uma conta grátis para salvar na nuvem e abrir em qualquer aparelho. As fichas que já estão aqui vão junto.</p>
        <div class="ferramentas"><a class="btn btn-ouro btn-sm" href="conta.html#criar">Criar conta grátis</a><a class="btn btn-claro btn-sm" href="conta.html#entrar">Entrar</a>${botoesLocais}<button class="btn btn-perigo btn-sm" id="apagarTudo">Apagar todos os dados</button></div></section>`;
    return `<section class="card"><div class="card-titulo"><h2>Conta e nuvem</h2></div>
        <p class="small">Conta: <b>${esc(N.usuario.email)}</b> · <span id="nuvemStatus2">${esc(N.rotulo())}</span></p>
        ${linhaPlano()}
        <p class="tiny muted">Cada mudança é salva neste aparelho e enviada para a sua conta em poucos segundos. Se dois aparelhos mudarem ao mesmo tempo, vale a última alteração enviada.</p>
        <div class="ferramentas">${botoesLocais}<button class="btn btn-claro btn-sm" id="sairConta">Sair da conta</button>${ehAdmin ? '<a class="btn btn-ouro btn-sm" href="admin.html">Abrir a administração</a>' : ''}<a class="btn btn-fantasma btn-sm" href="conta.html#nova-senha">Trocar a senha</a><button class="btn btn-perigo btn-sm" id="apagarConta">Apagar minha conta e todos os dados</button></div></section>`;
  }

  function layout(atual, titulo, extraTopo = '') {
    const S = store.get(); const seg = store.segmentoAtual();
    const alertasN = store.alertas().filter(a => !a.lido).length;
    const item = ([id, ic, nome]) => `<li><a href="#/${id}" class="${atual === id ? 'ativo' : ''}" ${atual === id ? 'aria-current="page"' : ''}><span class="ic" aria-hidden="true">${FT.ic(ic)}</span>${nome}${id === 'compras' && alertasN ? `<span class="cont" aria-label="${alertasN} alertas">${alertasN}</span>` : ''}</a></li>`;
    return `<div class="app">
      <aside class="lateral" aria-label="Menu principal">
        <a class="logo" href="index.html"><img class="logo-img" src="assets/img/logo-160.png?v=2" alt="" width="40" height="40">Soluções <b>A&nbsp;&amp;&nbsp;B</b></a>
        <nav><ul class="menu">${MENU.map(item).join('')}</ul></nav>
        <div class="lateral-rodape"><span id="nuvemStatus">${statusNuvem()}</span><br><a href="index.html">Voltar ao site</a> · <a href="privacidade.html">Privacidade</a> · <a href="termos.html">Termos</a></div>
      </aside>
      <div class="principal">
        <header class="barra-topo">
          <a class="logo-topo" href="#/painel" aria-label="Painel"><img src="assets/img/logo-160.png?v=2" alt="" width="34" height="34"></a><h1>${titulo}</h1><span class="esp"></span>${extraTopo}
          ${chipPlano()}
          <button type="button" class="seg-chip" data-acao="casas" aria-haspopup="dialog" title="Trocar de casa">${FT.ic('casa')}<span>${esc(S.casas ? store.nomeCasa() : seg.nome)}</span></button>
        </header>
        <main class="conteudo" id="conteudo">
          ${FT.suporte && FT.suporte.ativo ? FT.suporte.faixa() : ""}${S.demo ? `<div class="faixa-demo nao-imprimir" role="note"><span class="selo selo-demo">Demonstração</span><span><b>Você está vendo dados fictícios</b> de ${esc(seg.nome.toLowerCase())}. Edite à vontade ou apague os exemplos.</span><button class="btn btn-claro btn-sm" data-acao="sem-demo">Apagar os exemplos</button></div>` : ''}${avisoLocal()}
          <div id="tela"></div>
        </main>
      </div>
      <nav class="nav-inferior" aria-label="Menu">
        ${INFERIOR.map(id => { const m = MENU.find(x => x[0] === id); return `<a href="#/${id}" class="${atual === id ? 'ativo' : ''}"><span class="ic" aria-hidden="true">${FT.ic(m[1])}</span>${m[2].split(' ')[0]}</a>`; }).join('')}
        <button type="button" data-acao="mais" class="${INFERIOR.includes(atual) ? '' : 'ativo'}"><span class="ic" aria-hidden="true">${FT.ic('mais')}</span>Mais</button>
      </nav>
    </div>`;
  }

  /* Sem conta, os dados ficam só neste navegador: avisa e oferece conta e cópia. Fecha até a próxima visita. */
  function avisoLocal() {
    if ((N && N.usuario) || (FT.suporte && FT.suporte.ativo) || sessionStorage.getItem('ftAvisoLocal')) return '';
    return `<div class="faixa-local nao-imprimir" role="note"><span><b>Sem conta, seus dados ficam só neste navegador.</b> Crie uma conta ou baixe uma cópia para não perder.</span>
      <span class="ferramentas" style="margin:0">${N && N.ativo ? '<a class="btn btn-ouro btn-sm" href="conta.html#criar">Criar conta grátis</a>' : ''}<button type="button" class="btn btn-claro btn-sm" data-acao="backup">Baixar cópia</button><button type="button" class="aj-fechar" data-acao="fechar-aviso-local" aria-label="Fechar aviso">✕</button></span></div>`;
  }
  /* Cópia de segurança: um arquivo com tudo o que está no app, para guardar ou abrir em outro aparelho */
  function baixarCopia() {
    const S = store.get(); if (!S) return;
    const arq = { app: 'Gestão A & B', tipo: 'copia-de-seguranca', versao: 1, geradoEm: new Date().toISOString(), dados: S };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(arq)], { type: 'application/json' }));
    a.download = `solucoes-ab-copia-${hoje()}.json`; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('Cópia baixada. Guarde o arquivo: com ele você volta tudo em Configurações › Restaurar cópia.');
  }
  async function restaurarCopia() {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json'; inp.hidden = true; document.body.append(inp);
    const f = await new Promise(r => { inp.onchange = () => r(inp.files && inp.files[0]); inp.click(); }); inp.remove(); if (!f) return;
    let arq; try { if (f.size > 20 * 1024 * 1024) throw 0; arq = JSON.parse(await f.text()); } catch (e) { arq = null; }
    if (!arq || arq.app !== 'Gestão A & B' || arq.tipo !== 'copia-de-seguranca' || !arq.dados || !Array.isArray(arq.dados.fichas)) { toast('Este arquivo não é uma cópia de segurança da Soluções A & B.', 'aviso'); return; }
    const d = arq.dados, quando = String(arq.geradoEm || '').slice(0, 10).split('-').reverse().join('/');
    const onde = N && N.usuario ? 'neste aparelho e na sua conta na nuvem' : 'neste navegador';
    if (!(await confirmar('Restaurar a cópia?', `A cópia${quando ? ` de <b>${esc(quando)}</b>` : ''} tem ${d.fichas.length} fichas e ${(d.insumos || []).length} insumos${Array.isArray(d.casas) && d.casas.length ? ` na casa que estava aberta, e mais ${d.casas.length} casa${d.casas.length === 1 ? '' : 's'}` : ''}.<br>Ela <b>substitui tudo</b> o que está ${onde} agora. Se não tiver certeza, baixe antes uma cópia do que está aqui.`, 'Restaurar', 'btn-perigo'))) return;
    store.substituir(d); store.get().tutorial = 'feito'; store.save(); toast('Cópia restaurada.'); ir('painel');
  }

  function abrirMais() {
    const atual = rota().tela;
    const veu = document.createElement('div'); veu.className = 'veu';
    const f = document.createElement('div'); f.className = 'folha'; f.setAttribute('role', 'dialog'); f.setAttribute('aria-label', 'Mais telas');
    f.innerHTML = `<ul class="menu">${MENU.map(([id, ic, nome]) => `<li><a href="#/${id}" class="${atual === id ? 'ativo' : ''}"><span class="ic">${FT.ic(ic)}</span>${nome}</a></li>`).join('')}${ehAdmin ? '<li><a href="admin.html"><span class="ic">' + FT.ic('escudo') + '</span>Administração</a></li>' : ''}<li><a href="index.html"><span class="ic">↩</span>Voltar ao site</a></li></ul>`;
    const fechar = () => { veu.remove(); f.remove(); };
    veu.onclick = fechar; f.onclick = e => { if (e.target.closest('a')) fechar(); };
    document.body.append(veu, f);
  }

  /* ---------- botões "?" de ajuda ----------
   * aj('chave') devolve o botão; o texto fica em FT.ajuda (assets/js/ajuda.js) */
  const aj = k => FT.ajuda && FT.ajuda[k] ? `<button type="button" class="aj" data-aj="${k}" aria-label="Ajuda: ${esc(FT.ajuda[k].t)}" aria-haspopup="dialog" aria-expanded="false"></button>` : '';
  let ajBtn = null;
  function fecharAjuda(devolverFoco) {
    const c = document.getElementById('ajCard'); if (c) c.remove();
    if (ajBtn) { ajBtn.setAttribute('aria-expanded', 'false'); if (devolverFoco && ajBtn.isConnected) ajBtn.focus(); }
    ajBtn = null;
  }
  function posicionarAjuda() {
    const card = document.getElementById('ajCard'); if (!card || !ajBtn) return;
    if (!ajBtn.isConnected) { fecharAjuda(); return; }
    if (innerWidth < 640) { card.classList.add('folha'); card.style.cssText = ''; return; }
    card.classList.remove('folha');
    const r = ajBtn.getBoundingClientRect(), w = Math.min(340, innerWidth - 24);
    card.style.width = w + 'px';
    const h = card.offsetHeight;
    const left = Math.max(12, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 12));
    let top = r.bottom + 8;
    if (top + h > innerHeight - 12) top = r.top - h - 8 >= 12 ? r.top - h - 8 : Math.max(12, innerHeight - h - 12);
    card.style.left = left + 'px'; card.style.top = top + 'px';
  }
  function abrirAjuda(btn) {
    const item = FT.ajuda && FT.ajuda[btn.dataset.aj]; if (!item) return;
    if (ajBtn === btn) { fecharAjuda(true); return; }
    fecharAjuda();
    const S = store.get() || { cfg: {} };
    const card = document.createElement('div');
    card.id = 'ajCard'; card.className = 'aj-card'; card.tabIndex = -1;
    card.setAttribute('role', 'dialog'); card.setAttribute('aria-labelledby', 'ajTit');
    card.innerHTML = `<div class="aj-topo"><b id="ajTit">${esc(item.t)}</b><button type="button" class="aj-fechar" aria-label="Fechar ajuda">✕</button></div><div class="aj-corpo">${item.h(S, S.cfg || {})}</div>`;
    (btn.closest('dialog') || document.body).append(card);
    ajBtn = btn; btn.setAttribute('aria-expanded', 'true');
    posicionarAjuda();
    card.focus({ preventScroll: true });
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('.aj');
    if (b) { e.preventDefault(); e.stopPropagation(); abrirAjuda(b); return; }
    const card = e.target.closest('#ajCard');
    if (card) { if (e.target.closest('.aj-fechar')) fecharAjuda(true); else if (e.target.closest('a')) fecharAjuda(); return; }
    if (ajBtn) fecharAjuda();
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && ajBtn) { e.preventDefault(); e.stopPropagation(); fecharAjuda(true); } }, true);
  addEventListener('scroll', posicionarAjuda, { passive: true, capture: true });
  addEventListener('resize', posicionarAjuda);

  function render() {
    fecharAjuda();
    const S = store.get();
    if (!S) { boasVindas(); return; }
    const { tela, params } = rota();
    const def = telas[tela] || telas.painel;
    const t = def(params) || {};
    $('#raiz').innerHTML = layout(telas[tela] ? tela : 'painel', t.titulo || '', t.topo || '');
    $('#tela').innerHTML = t.html || '';
    document.title = (t.titulo ? t.titulo.replace(/<[^>]+>/g, '').replace('←', '').trim() + ' · ' : '') + 'Soluções A & B';
    if (t.montar) t.montar($('#tela'), params);
    if (!t.manterScroll) window.scrollTo(0, 0);
    if (S.tutorial === 'pendente' && FT.tutorial && !FT.tutorial.ativo && !(FT.suporte && FT.suporte.ativo)) setTimeout(() => FT.tutorial.iniciar({ primeiraVez: true }), 250);
  }

  document.addEventListener('click', async e => {
    const a = e.target.closest('[data-acao]'); if (!a) return;
    if (a.dataset.acao === 'mais') abrirMais();
    if (a.dataset.acao === 'cozinha-tudo') { store.get().cfg.soCozinha = false; store.save(); render(); }
    if (a.dataset.acao === 'importar' && FT.importar) FT.importar.abrir();
    if (a.dataset.acao === 'colar' && FT.colar) FT.colar.abrir(a.dataset.tipo);
    if (a.dataset.acao === 'backup') baixarCopia();
    if (a.dataset.acao === 'restaurar') restaurarCopia();
    if (a.dataset.acao === 'tutorial' && FT.tutorial) FT.tutorial.iniciar();
    if (a.dataset.acao === 'fechar-aviso-local') { sessionStorage.setItem('ftAvisoLocal', '1'); const x = a.closest('.faixa-local'); if (x) x.remove(); }
    if (a.dataset.acao === 'sem-demo') {
      /* Só os exemplos saem. Mostra antes o que sai e o que fica. */
      const p = store.planoSemDemo();
      const NOMES = [['fichas', 'ficha', 'fichas'], ['insumos', 'insumo', 'insumos'], ['compras', 'compra', 'compras'], ['cotacoes', 'cotação', 'cotações'], ['combos', 'combo', 'combos'], ['fornecedores', 'fornecedor', 'fornecedores'], ['despesas', 'despesa', 'despesas']];
      const conta = o => NOMES.filter(([k]) => o[k] > 0).map(([k, um, varios]) => `${o[k]} ${o[k] === 1 ? um : varios}`).join(', ');
      const sai = conta(p.sai), fica = conta(p.fica);
      if (!sai) { toast('Não há exemplos para apagar. Tudo o que está aqui foi cadastrado por você.'); return; }
      const ondeTxt = N && N.usuario ? 'neste aparelho e na sua conta na nuvem' : 'deste navegador';
      const nomes = p.nomesFica.slice(0, 6).map(esc).join(', ') + (p.nomesFica.length > 6 ? ` e mais ${p.nomesFica.length - 6}` : '');
      if (await confirmar('Apagar os exemplos?', `<b>Saem só os exemplos</b> (${sai}), ${ondeTxt}.<br><br>${fica ? `<b>Ficam</b> ${fica}${nomes ? `: ${nomes}` : ''}.` : 'Você ainda não cadastrou nada seu.'}${p.exemplosUsados.length ? `<br>${p.exemplosUsados.length === 1 ? 'O insumo de exemplo' : 'Os insumos de exemplo'} ${p.exemplosUsados.slice(0, 6).map(esc).join(', ')}${p.exemplosUsados.length > 6 ? ` e mais ${p.exemplosUsados.length - 6}` : ''} ${p.exemplosUsados.length === 1 ? 'fica e passa' : 'ficam e passam'} a ser seu${p.exemplosUsados.length === 1 ? '' : 's'}, porque as suas fichas usam.` : ''}<br>Metas e taxas continuam.`, 'Apagar só os exemplos', 'btn-perigo')) {
        store.semDemo(); toast(fica ? 'Pronto: exemplos apagados. Seus itens continuam.' : 'Pronto: tudo limpo. Comece cadastrando seus insumos em Compras.'); ir(fica ? 'painel' : 'compras/insumos');
      }
    }
  });

  /* ---------- boas-vindas: escolha do tipo de cozinha ---------- */
  function boasVindas() {
    let escolhido = 'sushi';
    $('#raiz').innerHTML = `<div class="boas-vindas"><div class="card">
      <a class="logo-grande" href="index.html" aria-label="Soluções A &amp; B, voltar ao site"><img src="assets/img/logo-512.png?v=2" alt="Soluções A&amp;B · Alimentos e Bebidas" width="120" height="120"></a>
      <h1 style="margin-top:1rem;text-align:center;font-size:clamp(1.5rem,3vw,2rem)">Qual é o seu tipo de cozinha?</h1>
      <p class="muted">O app abre com insumos, fichas, compras e um combo de <b>demonstração</b> parecidos com o seu cardápio. Depois você edita, apaga ou começa do zero.</p>
      <div class="seg-grid" role="group" aria-label="Tipos de cozinha">
        ${FT.demo.SEGMENTOS.map(s => `<button type="button" class="seg-opcao" data-seg="${s.id}" aria-pressed="${s.id === escolhido}"><b>${esc(s.nome)}</b><span class="tiny">${s.kit === 'geral' ? 'exemplos de cozinha geral' : 'exemplos do segmento'}</span></button>`).join('')}
        <button type="button" class="seg-opcao" data-seg="outro" aria-pressed="false"><b>Outro segmento</b><span class="tiny">cadastre o seu</span></button>
      </div>
      <div id="outroSeg" hidden class="campos" style="margin-bottom:1rem">
        <div class="campo largo"><label for="oNome">Nome do segmento</label><input class="input" id="oNome" placeholder="Ex.: Comida árabe, Açaí, Cafeteria"></div>
        
        <div class="campo"><label for="oKit">Exemplos baseados em</label><select class="input" id="oKit"><option value="geral">Cozinha geral</option><option value="marmitas">Marmitas</option><option value="lanches">Lanches</option><option value="pizza">Pizzaria</option><option value="sushi">Sushi</option></select></div>
      </div>
      <div style="display:flex;gap:.7rem;flex-wrap:wrap;align-items:center">
        <button class="btn btn-primario" id="comecar">Abrir o app com exemplos</button>
        <a class="btn btn-fantasma" href="index.html">Voltar ao site</a>
      </div>
      ${N && N.ativo ? `<p class="small" style="margin:1.2rem 0 0">Já tem conta? <a href="conta.html#entrar">Entrar</a> para abrir as suas fichas. Sem conta, tudo fica salvo só neste navegador.</p>` : '<p class="small muted" style="margin:1.2rem 0 0">Não é preciso criar conta: tudo fica guardado apenas neste navegador.</p>'}
    </div></div>`;
    $('#raiz').addEventListener('click', function h(e) {
      const b = e.target.closest('[data-seg]');
      if (b) { escolhido = b.dataset.seg; $$('[data-seg]').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#outroSeg').hidden = escolhido !== 'outro'; if (escolhido === 'outro') $('#oNome').focus(); }
      if (e.target.id === 'comecar') {
        if (escolhido === 'outro') {
          const nome = $('#oNome').value.trim();
          if (!nome) { $('#oNome').focus(); toast('Dê um nome ao seu segmento.', 'aviso'); return; }
          const seg = { id: store.uid('seg'), nome, emoji: '🍽️', kit: $('#oKit').value };
          store.iniciar(seg.id, seg);
        } else store.iniciar(escolhido);
        $('#raiz').removeEventListener('click', h);
        location.hash = '#/painel'; render();
      }
    });
  }

  /* ---------- configurações ---------- */
  telas.config = () => {
    const S = store.get(); const c = S.cfg;
    const AJ_CFG = { metaMargem: 'metaMargem', metaCMV: 'metaCMV', alertaAumentoPct: 'alertaAumento', impostoPct: 'impostoPct', taxaCartaoPct: 'taxaCartao', taxaAppPct: 'taxaApp', freteAbsorvido: 'frete', itensPorPedido: 'itensPedido', custoOperacionalPct: 'despesasPct', mixDeliveryPct: 'mixConfig' };
    const num = (id, rot, suf, pre, ajuda) => `<div class="campo"><label for="c_${id}">${rot}</label>${aj(AJ_CFG[id])}${grupo(campoNum(`id="c_${id}" data-cfg="${id}"`, c[id]), { suf, pre })}${ajuda ? `<span class="ajuda">${ajuda}</span>` : ''}</div>`;
    return {
      titulo: 'Configurações',
      html: `
      <section class="card"><div class="card-titulo"><h2>Seu negócio</h2></div>
        <div class="campos">
          <div class="campo largo"><label for="c_negocio">Nome do negócio</label><input class="input" id="c_negocio" value="${esc(c.negocio)}"></div>
          <div class="campo largo"><label for="c_seg">Tipo de cozinha</label>${aj('tipoCozinha')}<select class="input" id="c_seg">${store.segmentos().map(s => `<option value="${s.id}" ${s.id === c.segmento ? 'selected' : ''}>${esc(s.nome)}</option>`).join('')}</select>
          <span class="ajuda">Trocar o tipo não apaga nada.</span></div>
          ${store.categoriasFichas().length > 1 ? `<div class="campo todo">
            <label class="linha-cx"><input type="checkbox" id="c_so" ${c.soCozinha ? 'checked' : ''}><span>Mostrar só os itens desta cozinha<small>Em Fichas, Cardápio, Insumos, Lista de compras e Cotação. Painel, Despesas e Relatórios continuam somando tudo. Para separar também as despesas, crie outra casa.</small></span></label>
            <span class="rotulo-campo" style="margin-top:.8rem">Categorias do cardápio que são de ${esc(store.segmentoAtual().nome)}</span>
            <div class="chips-f" role="group" aria-label="Categorias desta cozinha">${store.categoriasFichas().map(x => `<button type="button" data-segcat="${esc(x)}" aria-pressed="${store.catsCozinha().includes(x)}">${esc(x)}</button>`).join('')}</div>
            <span class="ajuda">${c.soCozinha && !store.catsCozinha().length ? 'Marque pelo menos uma categoria. Enquanto isso, o app mostra tudo.' : 'Toque para marcar ou desmarcar. Cada tipo de cozinha guarda a sua escolha.'}</span></div>` : ''}
        </div>
        <div class="ferramentas" style="margin-top:1rem">
          <button class="btn btn-claro btn-sm" id="novoSeg">+ Cadastrar outro tipo de cozinha</button>
          <button class="btn btn-claro btn-sm" id="recarregar">Carregar exemplos deste tipo</button>
          <button class="btn btn-primario btn-sm" id="verTutorial" data-acao="tutorial">${FT.ic('play')} Ver o tutorial de novo</button>
        </div>
      </section>
      ${FT.casas ? FT.casas.secao() : ''}
      <section class="card"><div class="card-titulo"><h2>Metas</h2></div>
        <div class="campos">${num('metaMargem', 'Meta de margem', '%', '', 'Fichas com margem menor entram no alerta do Painel')}${num('metaCMV', 'CMV máximo desejado', '%', '', 'É o teto: o preço Ideal nunca deixa o CMV passar disso')}${num('alertaAumentoPct', 'Avisar aumento a partir de', '%', '', 'Entre as duas últimas compras registradas')}</div>
      </section>
      <section class="card"><div class="card-titulo"><h2>Taxas e custos sobre a venda</h2><span class="selo selo-ouro">Premissas</span></div>
        <div class="campos">
          ${num('impostoPct', 'Impostos sobre a venda', '%', '', 'Ex.: alíquota do seu regime tributário')}
          ${num('taxaCartaoPct', 'Taxa de cartão (salão)', '%')}
          ${num('taxaAppPct', 'Taxa do aplicativo (delivery)', '%', '', 'Comissão + pagamento online')}
          ${num('freteAbsorvido', 'Frete que você absorve', '', 'R$', 'Por pedido no delivery')}
          ${num('itensPorPedido', 'Itens por pedido (média)', 'itens', '', 'O frete é dividido entre os itens do pedido')}
          ${num('custoOperacionalPct', 'Despesas fixas', '% da venda', '', 'Rateio de aluguel, folha etc. Calcule em Despesas.')}
          ${num('mixDeliveryPct', 'Parte do faturamento no delivery', '%', '', 'Usado no ponto de equilíbrio')}
        </div>
      </section>
      ${secaoConta()}`,
      montar(el) {
        el.addEventListener('input', e => {
          const t = e.target;
          if (t.dataset.cfg) { const v = fmt.parse(t.value); if (isFinite(v)) { S.cfg[t.dataset.cfg] = v; store.save(); } }
          if (t.id === 'c_negocio') { S.cfg.negocio = t.value; store.save(); }
        });
        el.addEventListener('change', e => {
          if (e.target.id === 'c_seg') {
            S.cfg.segmento = e.target.value;
            if (!S.demo && store.categoriasFichas().length > 1 && store.catsCozinha().length) S.cfg.soCozinha = true; // escolheu a cozinha: puxa só o que é dela
            store.save(); toast(store.soCozinha() ? `Mostrando só ${esc(store.segmentoAtual().nome)}.` : 'Tipo de cozinha atualizado.'); render();
          }
          if (e.target.id === 'c_so') { S.cfg.soCozinha = e.target.checked; store.save(); render(); }
        });
        el.addEventListener('click', e => {
          const b = e.target.closest('[data-segcat]'); if (!b) return;
          const x = b.dataset.segcat, on = store.catsCozinha(); S.cfg.segCats = S.cfg.segCats || {};
          S.cfg.segCats[S.cfg.segmento] = on.includes(x) ? on.filter(y => y !== x) : on.concat(x); store.save(); render();
        });
        $('#recarregar', el).onclick = async () => {
          const seg = store.segmentoAtual();
          if (await confirmar('Carregar exemplos?', `Os dados atuais${S.casas ? ` de <b>${esc(store.nomeCasa())}</b>` : ''} serão substituídos pelos exemplos de <b>${esc(seg.nome)}</b>. Metas e taxas continuam.`, 'Substituir pelos exemplos', 'btn-perigo')) {
            store.recarregarExemplos(seg.id); toast('Exemplos carregados.'); ir('painel');
          }
        };
        $('#novoSeg', el).onclick = async () => {
          const v = await modal({ titulo: 'Novo tipo de cozinha', corpo: `<div class="campos"><div class="campo largo"><label for="nsNome">Nome</label><input class="input" id="nsNome" required placeholder="Ex.: Comida mexicana"></div><div class="campo"><label for="nsKit">Exemplos</label><select class="input" id="nsKit"><option value="geral">Cozinha geral</option><option value="marmitas">Marmitas</option><option value="lanches">Lanches</option><option value="pizza">Pizzaria</option><option value="sushi">Sushi</option></select></div></div>`,
            acoes: [{ rotulo: 'Cancelar', valor: null }, { rotulo: 'Cadastrar', classe: 'btn-primario', valor: 'ok', submit: true }],
            aoConfirmar: f => { if (!$('#nsNome', f).value.trim()) { $('#nsNome', f).focus(); return false; } const seg = { id: store.uid('seg'), nome: $('#nsNome', f).value.trim(), emoji: '🍽️', kit: $('#nsKit', f).value }; S.segmentosExtra = S.segmentosExtra || []; S.segmentosExtra.push(seg); S.cfg.segmento = seg.id; store.save(); } });
          if (v) { toast('Tipo de cozinha cadastrado e selecionado.'); render(); }
        };
        if ($('#sairConta', el)) $('#sairConta', el).onclick = async () => {
          if (await confirmar('Sair da conta?', 'Seus dados continuam guardados na sua conta e saem deste aparelho. Para ver de novo, é só entrar.', 'Sair', 'btn-primario')) { await N.sair(); location.hash = ''; render(); toast('Você saiu da conta.'); }
        };
        if ($('#apagarConta', el)) $('#apagarConta', el).onclick = async () => {
          if (await confirmar('Apagar a conta?', 'A sua conta, as fichas, compras, combos, despesas e fotos guardados na nuvem e neste aparelho serão apagados para sempre. Não é possível desfazer.', 'Apagar conta e dados', 'btn-perigo')) {
            try { await N.apagarConta(); location.hash = ''; render(); toast('Conta e dados apagados.'); } catch (e) { toast(esc(e.message), 'aviso'); }
          }
        };
        if ($('#apagarTudo', el)) $('#apagarTudo', el).onclick = async () => {
          if (await confirmar('Apagar todos os dados?', (S.casas ? '<b>De todas as casas.</b> ' : '') + 'Fichas, compras, combos, despesas, fotos e configurações deste navegador serão apagados. Não é possível desfazer.', 'Apagar tudo', 'btn-perigo')) { store.limparTudo(); location.hash = ''; render(); }
        };
      }
    };
  };

  async function iniciar() {
    if (FT.suporte && FT.suporte.pedido()) return FT.suporte.iniciar();
    store.load();
    window.addEventListener('hashchange', render);
    if (N && N.ativo) {
      $('#raiz').innerHTML = '<div class="carregando" role="status">Carregando seus dados…</div>';
      N.ouvir(() => { atualizarStatus(); if (N.estado === 'cheio' && !avisouCheio) { avisouCheio = true; toast(N.erro, 'aviso'); } if (N.estado === 'salvo') avisouCheio = false; const s2 = document.getElementById('nuvemStatus2'); if (s2) s2.textContent = N.rotulo(); });
      let atrasou = false;
      const sync = N.sincronizar(escolherVersao).catch(() => 'erro');
      const r = await Promise.race([sync, new Promise(res => setTimeout(() => { atrasou = true; res('demorou'); }, 10000))]);
      if (r === 'baixou') toast('Dados da sua conta carregados.');
      if (r === 'enviou') toast('Suas fichas foram salvas na sua conta.');
      if (r === 'limpou') toast('Conta nova: escolha o tipo de cozinha para começar.');
      try { ehAdmin = await N.souAdmin(); } catch (e) { ehAdmin = false; }
      if (N.usuario) { try { const r = await N.rpc('minha_assinatura'); meuPlano = (Array.isArray(r) ? r[0] : r) || null; } catch (e) { meuPlano = null; } }
      if (atrasou) sync.then(v => { if (v === 'baixou') { render(); toast('Dados da sua conta carregados.'); } });
    }
    render();
  }

  /* Aviso nas telas filtradas por "Mostrar só os itens desta cozinha" */
  const avisoCozinha = () => store.soCozinha() ? `<div class="aviso-cozinha nao-imprimir" role="note"><span>Mostrando só <b>${esc(store.segmentoAtual().nome)}</b>.</span><span class="ferramentas"><a class="btn btn-fantasma btn-sm" href="#/config">Trocar de cozinha</a><button type="button" class="btn btn-claro btn-sm" data-acao="cozinha-tudo">Mostrar tudo</button></span></div>` : '';
  FT.app = { zerar: [], avisoCozinha, telas, aj, iniciar, render, ir, toast, modal, confirmar, esc, n2, hoje, $, $$, nCampo, campoNum, grupo, seloStatus, corMargem, fotoHtml, miniFoto, lerFoto, barras };
})();
