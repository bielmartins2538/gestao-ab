/* Soluções A & B · Tutorial guiado
 * Um passo por vez: o destaque anda até o lugar certo da tela e o cartão explica em até duas frases.
 * Aparece sozinho só na primeira entrada (S.tutorial === 'pendente'); depois de concluir ou pular, só pelo botão
 * "Ver o tutorial de novo" em Configurações. Ao terminar na primeira vez, as fichas de exemplo dão lugar a 1 prato modelo completo.
 */
(function () {
  window.FT = window.FT || {};
  const reduzir = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esperar = ms => new Promise(r => setTimeout(r, ms));
  const quadro = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const porTitulo = txt => { const h = $$('#tela h2').find(x => x.textContent.includes(txt)); return h ? h.closest('section, .card') : null; };
  const primeiras = (sel, n) => $$(sel).slice(0, n);
  /* espera a rolagem suave terminar: a posição do alvo fica igual por alguns quadros (no máximo 1,2 s) */
  async function parado(el) {
    let ult = null, iguais = 0; const ini = Date.now();
    while (Date.now() - ini < 1200) { await quadro(); const t = el.getBoundingClientRect().top; if (ult !== null && Math.abs(t - ult) < 0.5) { if (++iguais >= 3) return; } else iguais = 0; ult = t; }
  }
  const modeloId = () => { const f = FT.store.fichaModelo(); return f ? f.id : null; };

  /* rota: para onde o app vai; alvo: o que fica em destaque (sem alvo, o cartão fica no meio) */
  const PASSOS = [
    { rota: 'painel', titulo: 'Bem-vindo à Soluções A & B', texto: 'Aqui você descobre <b>quanto sobra de verdade em cada prato</b>. Em um minuto a gente mostra tudo.' },
    { rota: 'painel', alvo: () => $('#tela .grade.g4'), titulo: 'Seu resumo', texto: '<b>CMV</b> é quanto do preço vai em ingredientes e embalagens. <b>Margem</b> é o que sobra no bolso depois de pagar tudo.' },
    { rota: 'painel', alvo: () => $('#tela .alerta') && $('#tela .alerta').closest('section, .card') || porTitulo('Aumentos de insumos'), titulo: 'O app avisa você', texto: 'Quando um prato sai da meta ou um insumo sobe de preço, o aviso aparece aqui sozinho.' },
    { rota: 'compras/insumos', alvo: () => primeiras('#tela tbody tr', 4), titulo: 'Insumos e preços', texto: 'Aqui fica o preço que você paga em cada coisa. Mudou o preço? <b>Todas as fichas que usam aquele insumo se recalculam na hora.</b>' },
    { rota: 'compras/insumos', alvo: () => $('#tela [data-acao="colar"]'), titulo: 'Cadastrar rápido', texto: 'Tem a lista de preços no WhatsApp ou no Excel? Em <b>Colar lista</b> você cola tudo de uma vez e confere antes de salvar.' },
    { rota: 'compras/insumos', alvo: () => $('#tela [data-edit-ins]'), titulo: 'Pacote e fornecedor de costume', texto: 'Em <b>Editar</b>, diga se o produto vem em pacote ou caixa (ex.: 50 folhas) e de quem você costuma comprar. A compra e a lista já vêm preenchidas.' },
    { rota: () => modeloId() ? 'fichas/' + modeloId() : 'fichas', alvo: () => { const l = $('#linhasIng'); return l ? l.closest('section') : null; }, titulo: 'Ficha técnica', texto: 'Cada ingrediente com a quantidade usada no prato. <b>Perda</b> é o que vai fora na limpeza (pele, casca, espinha), e o app já cobra isso no custo.' },
    { rota: () => modeloId() ? 'fichas/' + modeloId() : 'fichas', alvo: () => { const r = $('#res_delivery'); return r ? r.closest('section') : null; }, titulo: 'Salão × delivery', texto: 'No delivery sobra menos: o aplicativo cobra taxa e entram embalagem e frete. Por isso cada prato tem <b>um preço para cada canal</b>.' },
    { rota: () => modeloId() ? 'fichas/' + modeloId() : 'fichas', alvo: () => { const l = $('#linhasEmb'); return l ? l.closest('section') : null; }, titulo: 'Embalagens', texto: 'Caixa e pote vão <b>1 por prato</b>. Sacola e kit de hashi vão <b>1 por pedido</b>: o app divide pelo número de itens do pedido, sem cobrar a mais.' },
    { rota: 'compras/registrar', alvo: () => { const l = $('#cLinhas'); return l ? l.closest('section') : null; }, titulo: 'Registrar compra', texto: 'Lance a nota do fornecedor, com vários itens de uma vez. O preço do insumo se atualiza sozinho e, se subir demais, vem o alerta.' },
    { rota: 'compras/lista', alvo: () => $('#tela .kpis-mini'), titulo: 'Lista de compras', texto: 'Pela contagem do estoque e pelo que espera vender, o app calcula <b>o que comprar</b> e de qual fornecedor sai mais barato.' },
    { rota: 'compras/cotacao', alvo: () => porTitulo('Comparativo') || $('#tela section'), titulo: 'Cotação', texto: 'Mande a mesma lista para vários fornecedores pelo WhatsApp e compare os preços lado a lado.' },
    { rota: 'compras/fornecedores', alvo: () => primeiras('#tela .grade.g3 > section', 3), titulo: 'Fornecedores', texto: 'Cada fornecedor com o contato, quantas compras você fez e quanto já gastou com ele.' },
    { rota: 'combos', alvo: () => $('#tela .card'), titulo: 'Combos', texto: 'Monte combos e veja na hora se o desconto ainda deixa lucro.' },
    { rota: 'despesas', alvo: () => $('#peRes'), titulo: 'Despesas do mês', texto: 'Coloque aluguel, folha, contas e os <b>extras</b> que você chama por diária, e veja <b>quanto precisa vender por mês</b> para não ter prejuízo.' },
    { rota: 'cardapio', alvo: () => primeiras('#cardGrid > *', 3), titulo: 'Cardápio', texto: 'Seus pratos com foto, preço e quanto sobra em cada um, para decidir o que vale a pena vender.' },
    { rota: () => modeloId() ? 'nutricao/' + modeloId() : 'nutricao', alvo: () => $('#tela .rotulo-nutri') || $('#tela section.card'), titulo: 'Tabela nutricional', texto: 'A tabela do prato sai pronta, calculada com a tabela oficial de alimentos (TACO). É só imprimir.' },
    { rota: 'relatorios', alvo: () => $('#tela .grade'), titulo: 'Relatórios', texto: 'Tudo num lugar só, para imprimir ou salvar em PDF e mostrar ao sócio ou ao contador.' },
    { rota: 'config', alvo: () => $('#verTutorial') || $('#tela section'), titulo: 'Seus números', texto: 'Aqui você coloca suas taxas, impostos e metas. E pode ver este tutorial de novo quando quiser.' },
    { rota: 'config', alvo: () => $('#tela [data-acao="backup"]'), titulo: 'Cópia de segurança', texto: 'Baixe uma cópia de tudo de vez em quando. Com ela, você volta seus dados em <b>Restaurar cópia</b>, até em outro aparelho.' },
    { fim: true, rota: () => modeloId() ? 'fichas/' + modeloId() : 'fichas', titulo: 'Pronto, agora é com você', texto: '' }
  ];

  let i = 0, raiz = null, ativo = false, primeira = false, alvoAtual = null, seq = 0;

  function textoFim() {
    const f = FT.store.fichaModelo();
    return primeira
      ? `Ao começar, fica <b>1 prato modelo completo</b>${f ? ` (${FT.app.esc(f.nome)})` : ''} e os outros exemplos saem. Para montar o seu cardápio, use <b>Duplicar</b> no fim da ficha e troque os ingredientes.`
      : 'Para montar o seu cardápio, abra uma ficha e troque os ingredientes, ou use <b>Duplicar</b> no fim da ficha.';
  }

  function montar() {
    raiz = document.createElement('div'); raiz.id = 'tut'; raiz.className = 'tut' + (reduzir() ? ' tut-parado' : '');
    raiz.innerHTML = `<div class="tut-veu"></div><div class="tut-luz" aria-hidden="true"></div>
      <div class="tut-cartao" role="dialog" aria-modal="true" aria-labelledby="tutTit" aria-describedby="tutTxt" tabindex="-1">
        <div class="tut-topo"><span class="tut-conta" id="tutConta"></span><button type="button" class="tut-pular" data-tut="pular">Pular tutorial</button></div>
        <div class="tut-barra" aria-hidden="true"><span id="tutBarra"></span></div>
        <h2 id="tutTit"></h2><p id="tutTxt"></p>
        <div class="tut-botoes"><button type="button" class="btn btn-claro btn-sm" data-tut="voltar">Voltar</button><button type="button" class="btn btn-primario btn-sm" data-tut="proximo">Próximo</button></div>
      </div>`;
    document.body.append(raiz);
    raiz.addEventListener('click', e => {
      const b = e.target.closest('[data-tut]'); if (!b) return;
      const a = b.dataset.tut;
      if (a === 'pular') terminar(false);
      if (a === 'voltar' && i > 0) ir(i - 1);
      if (a === 'proximo') { if (PASSOS[i].fim) terminar(true); else ir(i + 1); }
    });
    document.addEventListener('keydown', teclas, true);
    addEventListener('resize', reposicionar); addEventListener('scroll', reposicionar, { passive: true, capture: true });
  }
  function teclas(e) {
    if (!ativo) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); terminar(false); }
    if (e.key === 'ArrowRight' && !PASSOS[i].fim) { e.preventDefault(); ir(i + 1); }
    if (e.key === 'ArrowLeft' && i > 0) { e.preventDefault(); ir(i - 1); }
    if (e.key === 'Tab') { /* o foco fica dentro do cartão */
      const f = $$('.tut-cartao button', raiz).filter(b => !b.hidden && !b.disabled); if (!f.length) return;
      const k = f.indexOf(document.activeElement);
      if (e.shiftKey && k <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && k === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  }

  /* Junta o retângulo de um ou vários elementos e corta no que cabe na tela */
  function caixa(alvo) {
    const els = (Array.isArray(alvo) ? alvo : [alvo]).filter(Boolean);
    if (!els.length) return null;
    const rs = els.map(e => e.getBoundingClientRect()).filter(r => r.width && r.height);
    if (!rs.length) return null;
    const m = 8, top = Math.min(...rs.map(r => r.top)) - m, left = Math.min(...rs.map(r => r.left)) - m;
    const bottom = Math.max(...rs.map(r => r.bottom)) + m, right = Math.max(...rs.map(r => r.right)) + m;
    const vh = innerHeight, vw = document.documentElement.clientWidth;
    const t = Math.max(top, 6), b = Math.min(bottom, vh - 6), l = Math.max(left, 6), r = Math.min(right, vw - 6);
    return b - t > 30 && r - l > 30 ? { top: t, left: l, width: r - l, height: b - t } : null;
  }

  function reposicionar() {
    if (!ativo || !raiz) return;
    const luz = $('.tut-luz', raiz), cartao = $('.tut-cartao', raiz);
    const c = alvoAtual ? caixa(alvoAtual) : null;
    const vw = document.documentElement.clientWidth, vh = innerHeight, celular = vw < 640;
    raiz.classList.toggle('tut-centro', !c);
    if (c) Object.assign(luz.style, { top: c.top + 'px', left: c.left + 'px', width: c.width + 'px', height: c.height + 'px' });
    else Object.assign(luz.style, { top: vh / 2 + 'px', left: vw / 2 + 'px', width: '0px', height: '0px' });
    const cw = Math.min(380, vw - 24), ch = cartao.offsetHeight;
    let top, left;
    if (!c) { top = (vh - ch) / 2; left = (vw - cw) / 2; }
    else if (celular) {
      /* no celular o cartão fica embaixo ou em cima, do lado oposto ao destaque */
      left = 12; top = c.top + c.height / 2 > vh / 2 ? 12 : vh - ch - 12;
    } else {
      const baixo = vh - (c.top + c.height), cima = c.top, direita = vw - (c.left + c.width);
      if (baixo >= ch + 16) { top = c.top + c.height + 12; left = c.left; }
      else if (cima >= ch + 16) { top = c.top - ch - 12; left = c.left; }
      else if (direita >= cw + 16) { top = c.top; left = c.left + c.width + 12; }
      else if (c.left >= cw + 16) { top = c.top; left = c.left - cw - 12; }
      else { top = vh - ch - 16; left = (vw - cw) / 2; }
    }
    top = Math.min(Math.max(top, 12), vh - ch - 12); left = Math.min(Math.max(left, 12), vw - cw - 12);
    Object.assign(cartao.style, { width: cw + 'px', top: top + 'px', left: left + 'px' });
  }

  async function ir(n) {
    const meu = ++seq; i = n; const p = PASSOS[i];
    raiz.classList.add('tut-mudando'); /* o cartão some enquanto a tela troca e volta já no lugar novo */
    const rota = typeof p.rota === 'function' ? p.rota() : p.rota;
    if (location.hash !== '#/' + rota) { await esperar(reduzir() ? 0 : 150); location.hash = '#/' + rota; await quadro(); await esperar(60); }
    if (meu !== seq || !ativo) return;
    alvoAtual = p.alvo ? p.alvo() : null;
    if (Array.isArray(alvoAtual) && !alvoAtual.length) alvoAtual = null;
    const primeiro = Array.isArray(alvoAtual) ? alvoAtual[0] : alvoAtual;
    if (primeiro) {
      const r = primeiro.getBoundingClientRect(), alto = r.height > innerHeight * 0.55;
      primeiro.scrollIntoView({ block: alto ? 'start' : 'center', behavior: reduzir() ? 'auto' : 'smooth' });
      await parado(primeiro);
      if (meu !== seq || !ativo) return;
    } else window.scrollTo(0, 0);
    $('#tutConta', raiz).textContent = `${i + 1} de ${PASSOS.length}`;
    $('#tutBarra', raiz).style.width = ((i + 1) / PASSOS.length * 100) + '%';
    $('#tutTit', raiz).textContent = p.titulo;
    $('#tutTxt', raiz).innerHTML = p.fim ? textoFim() : p.texto;
    $('[data-tut="voltar"]', raiz).hidden = i === 0;
    const prox = $('[data-tut="proximo"]', raiz);
    prox.textContent = p.fim ? 'Começar' : i === 0 ? 'Vamos lá' : 'Próximo';
    $('[data-tut="pular"]', raiz).hidden = !!p.fim;
    const cartao = $('.tut-cartao', raiz);
    cartao.classList.remove('tut-entra'); void cartao.offsetWidth; cartao.classList.add('tut-entra');
    reposicionar(); raiz.classList.remove('tut-mudando');
    prox.focus({ preventScroll: true });
  }

  function iniciar({ primeiraVez = false } = {}) {
    if (ativo) return;
    if (!FT.store.get()) return;
    primeira = primeiraVez; ativo = true; i = 0;
    if (!raiz) montar();
    raiz.hidden = false; document.body.classList.add('tut-aberto');
    ir(0);
  }

  function terminar(concluiu) {
    if (!ativo) return;
    ativo = false; seq++;
    raiz.hidden = true; document.body.classList.remove('tut-aberto');
    const S = FT.store.get();
    let saiu = null;
    if (S.tutorial === 'pendente') {
      /* primeira vez: deixa só o prato modelo no lugar das fichas de exemplo */
      saiu = FT.store.ficarSoModelo();
      S.tutorial = concluiu ? 'feito' : 'pulado';
      FT.store.save();
    }
    const f = FT.store.fichaModelo();
    if (concluiu && f) { location.hash = '#/fichas/' + f.id; FT.app.render(); }
    else FT.app.render();
    if (saiu && saiu.fichas) FT.app.toast(`Ficou 1 prato modelo para você copiar${f ? `: ${FT.app.esc(f.nome)}` : ''}. Os outros exemplos saíram.`);
    else if (!concluiu) FT.app.toast('Tutorial fechado. Ele fica em Configurações, se quiser ver de novo.');
  }

  FT.tutorial = { iniciar, get ativo() { return ativo; }, PASSOS };
})();
