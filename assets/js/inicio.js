/* Soluções A & B · Página inicial: menu, fotos, conta do prato e movimento */
(function () {
  const menu = document.getElementById('menu');
  document.getElementById('menuBtn').addEventListener('click', () => menu.showModal());
  document.getElementById('menuFechar').addEventListener('click', () => menu.close());
  menu.addEventListener('click', e => { if (e.target === menu || e.target.closest('a')) menu.close(); });
})();

/* Fotos do topo: trocam sozinhas até a pessoa pausar ou escolher uma cozinha */
(function () {
  const palco = document.getElementById('palco');
  const fotos = [...palco.querySelectorAll('.ini-fotos img')];
  const botoes = [...palco.querySelectorAll('[aria-pressed]')];
  const fundos = [...document.querySelectorAll('#fundo img')];
  const casa = document.getElementById('hCasa'), cheio = document.getElementById('hCheio');
  const pausa = document.getElementById('palcoPausa');
  const parado = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let atual = 0, pedido = 0, rodando = !parado, emCima = false;

  async function mostrar(i) {
    const vez = ++pedido, foto = fotos[i];
    if (foto.dataset.src) { foto.src = foto.dataset.src; delete foto.dataset.src; }
    try { await foto.decode(); } catch (e) { return; }
    if (vez !== pedido) return;
    atual = i;
    fotos.forEach((f, n) => f.classList.toggle('ativa', n === i));
    botoes.forEach((b, n) => b.setAttribute('aria-pressed', n === i));
    if (fundos[i].dataset.src) { fundos[i].src = fundos[i].dataset.src; delete fundos[i].dataset.src; }
    fundos.forEach((f, n) => f.classList.toggle('ativa', n === i));
    escrever(botoes[i].dataset);
  }
  /* O título acompanha a foto: restaurante, hamburgueria, pizzaria, delivery */
  function escrever({ casa: c, cheio: h }) {
    if (casa.textContent === c) return;
    casa.textContent = c; cheio.textContent = h;
    if (!parado) [casa, cheio].forEach((e, n) => e.animate([{ opacity: 0, transform: 'translateY(.35em)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: n * 70, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'backwards' }));
  }
  function rodar(sim) { rodando = sim; pausa.textContent = sim ? 'Pausar' : 'Continuar'; }

  botoes.forEach((b, i) => b.addEventListener('click', () => { rodar(false); mostrar(i); }));
  pausa.addEventListener('click', () => rodar(!rodando));
  palco.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') emCima = true; });
  palco.addEventListener('pointerleave', () => { emCima = false; });
  pausa.hidden = parado;
  palco.querySelector('.ini-cozinhas').hidden = false;
  if (!parado) setInterval(() => {
    if (rodando && !emCima && !document.hidden && scrollY < innerHeight) mostrar((atual + 1) % fotos.length);
  }, 4500);
})();

/* Conta do prato: mesmos números do exemplo das fichas (impostos 6% + cartão 3% + despesas fixas 15%) */
(function () {
  const INGREDIENTES = 11.515, TAXAS = .24;
  const el = id => document.getElementById(id), faixa = el('cFaixa');
  const reais = v => 'R$ ' + Math.abs(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function contar() {
    const preco = Number(faixa.value);
    const sobra = Math.round((preco * (1 - TAXAS) - INGREDIENTES) * 100) / 100;
    el('cPreco').textContent = reais(preco);
    el('cTaxas').textContent = '− ' + reais(preco - 11.52 - sobra);
    el('cSobra').textContent = reais(sobra);
    el('cRot').textContent = sobra < 0 ? 'Prejuízo' : 'Sobra';
    el('cSobra').parentElement.classList.toggle('neg', sobra < 0);
    faixa.setAttribute('aria-valuetext', reais(preco) + ', ' + (sobra < 0 ? 'prejuízo de ' : 'sobra ') + reais(sobra));
  }
  faixa.addEventListener('input', contar);
  faixa.value = 39.9;
  contar();
  faixa.closest('.ini-preco').hidden = false;

  /* Na primeira vez que aparece, o preço sobe sozinho até R$ 39,90 para mostrar que dá para mexer */
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let mexeu = false;
  ['pointerdown', 'keydown', 'focus'].forEach(t => faixa.addEventListener(t, () => { mexeu = true; }));
  const olho = new IntersectionObserver(v => {
    if (!v.some(x => x.isIntersecting)) return;
    olho.disconnect();
    const inicio = performance.now();
    (function passo(agora) {
      if (mexeu) return;
      const t = Math.min(1, Math.max(0, (agora - inicio) / 1500));
      faixa.value = 9.9 + 30 * (1 - Math.pow(1 - t, 3));
      contar();
      if (t < 1) requestAnimationFrame(passo);
    })(inicio);
  }, { threshold: .6 });
  olho.observe(document.getElementById('conta'));
})();

/* Blocos que surgem ao rolar */
(function () {
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const grupos = ['.ini-dupla', '.ini-acao', '.ini-lista label', '.ini-passos li', '.ini-maos li', '.ini-faq details', '.ini-retrato', '.ini-nome', '.ini-bio', '.ini-comp li', '.ini-braco > img', '.ini-ext article', '.contato-card'];
  const alvos = [...document.querySelectorAll('main .secao-cab')];
  grupos.forEach(g => document.querySelectorAll(g).forEach(e => {
    e.style.setProperty('--d', [...e.parentElement.children].indexOf(e) * .08 + 's');
    alvos.push(e);
  }));
  document.querySelectorAll('.esc-quadro .f').forEach((e, i) => e.style.setProperty('--d', .3 + i * .07 + 's'));
  const olho = new IntersectionObserver(vistos => vistos.forEach(v => {
    if (v.isIntersecting) { v.target.classList.add('visto'); olho.unobserve(v.target); }
  }), { threshold: .12 });
  alvos.forEach(e => { e.classList.add('surge'); olho.observe(e); });
  document.documentElement.classList.add('anima');
})();

/* Faixa de pratos: anda conforme a pessoa rola a página */
(function () {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const faixa = document.getElementById('faixa'), caixa = faixa.parentElement;
  let marcado = false;
  function andar() {
    marcado = false;
    const r = caixa.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    const t = (innerHeight - r.top) / (innerHeight + r.height);
    faixa.style.transform = `translate3d(${-t * Math.max(0, faixa.scrollWidth - caixa.clientWidth)}px,0,0)`;
  }
  const pedir = () => { if (!marcado) { marcado = true; requestAnimationFrame(andar); } };
  addEventListener('scroll', pedir, { passive: true });
  addEventListener('resize', pedir);
  pedir();
})();

/* Entrar: o mesmo login do conta.html (nuvem.js), aberto aqui. Sem JavaScript, o link leva ao conta.html */
(function () {
  const el = id => document.getElementById(id);
  const janela = el('login'), form = el('loginForm'), msg = el('lMsg'), enviar = form.querySelector('[type=submit]');
  let carga = null;
  const script = src => new Promise((ok, erro) => { const t = document.createElement('script'); t.src = src; t.onload = ok; t.onerror = erro; document.head.appendChild(t); });
  // só baixa o módulo de login quando a pessoa clica em Entrar
  function carregar() {
    if (!carga) carga = script('assets/js/nuvem-config.js?v=107').then(() => script('assets/js/nuvem.js?v=107')).then(() => FT.nuvem).catch(e => { carga = null; throw e; });
    return carga;
  }
  async function abrir(e) {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    msg.textContent = '';
    janela.showModal();
    el('lEmail').focus();
    try {
      const N = await carregar();
      if (!N.ativo) { location.href = 'conta.html#entrar'; return; }
      const u = await N.sessao();
      form.hidden = !!u; el('loginDentro').hidden = !u;
      if (u) el('lQuem').textContent = u.email;
    } catch (x) { msg.textContent = 'Não foi possível abrir o login agora. Confira a internet e tente de novo.'; }
  }
  document.querySelectorAll('[data-entrar]').forEach(a => a.addEventListener('click', abrir));
  el('loginFechar').addEventListener('click', () => janela.close());
  janela.addEventListener('mousedown', e => { if (e.target === janela) janela.close(); });
  janela.addEventListener('close', () => { el('lSenha').value = ''; });
  el('lVer').addEventListener('click', () => {
    const i = el('lSenha'), ver = i.type === 'password';
    i.type = ver ? 'text' : 'password';
    el('lVer').textContent = ver ? 'Ocultar' : 'Mostrar';
    el('lVer').setAttribute('aria-label', ver ? 'Ocultar senha' : 'Mostrar senha');
  });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const erro = (t, foco) => { msg.textContent = t; if (foco) el(foco).focus(); };
    msg.textContent = '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(el('lEmail').value.trim())) return erro('Digite um e-mail válido.', 'lEmail');
    if (!el('lSenha').value) return erro('Digite a sua senha.', 'lSenha');
    enviar.disabled = true; enviar.textContent = 'Aguarde…';
    try {
      const N = await carregar();
      await N.entrar(el('lEmail').value, el('lSenha').value);
      location.href = 'app.html';
      return;
    } catch (x) { erro(x instanceof Error ? x.message : 'Sem conexão com a internet. Tente de novo.'); }
    enviar.disabled = false; enviar.textContent = 'Entrar';
  });
})();

/* Áreas do trabalho presencial: abas (sem JavaScript, as seis aparecem uma embaixo da outra) */
(function () {
  const abas = [...document.querySelectorAll('.ini-abas [role=tab]')];
  const parado = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function abrir(i, foco) {
    abas.forEach((a, n) => {
      const sim = n === i, painel = document.getElementById(a.getAttribute('aria-controls'));
      a.setAttribute('aria-selected', sim); a.tabIndex = sim ? 0 : -1;
      if (sim && painel.hidden && !parado) painel.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.7,.3,1)' });
      painel.hidden = !sim;
    });
    if (foco) abas[i].focus();
  }
  abas.forEach((a, i) => {
    a.addEventListener('click', () => abrir(i));
    a.addEventListener('keydown', e => {
      const para = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: abas.length - 1 }[e.key];
      if (para === undefined) return;
      e.preventDefault(); abrir((para + abas.length) % abas.length, true);
    });
  });
  abrir(0);
  abas[0].parentElement.hidden = false;
  FT.abrirArea = id => { abrir(abas.findIndex(a => a.id === 'aba-' + id)); abas[0].parentElement.scrollIntoView({ block: 'start' }); };
})();

/* Lista de sinais: conta, aponta as áreas e monta a mensagem do WhatsApp */
(function () {
  const el = id => document.getElementById(id);
  const caixas = [...document.querySelectorAll('.ini-lista input')], botao = el('sEnviar');
  function atualizar() {
    const sim = caixas.filter(c => c.checked), vezes = {};
    sim.forEach(c => { vezes[c.dataset.area] = (vezes[c.dataset.area] || 0) + 1; });
    el('sN').textContent = sim.length;
    el('sTxt').textContent = sim.length === 1 ? 'marcado' : 'marcados';
    el('sAreas').hidden = !sim.length;
    el('sLista').replaceChildren(...Object.keys(vezes).sort((a, b) => vezes[b] - vezes[a]).map(k => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = el('aba-' + k).textContent; b.addEventListener('click', () => FT.abrirArea(k));
      return b;
    }));
    botao.textContent = sim.length ? 'Enviar a lista para o André' : 'Falar com o André';
    botao.href = FT.contato.linkWhats(sim.length
      ? 'Olá, André! Marquei no site da Soluções A & B o que acontece na minha operação:\n' + sim.map(c => '- ' + c.value).join('\n') + '\nQuero conversar sobre as soluções.'
      : botao.dataset.whats);
  }
  caixas.forEach(c => c.addEventListener('change', atualizar));
  window.addEventListener('pageshow', atualizar);
})();

/* Como funciona: a linha vermelha avança com a rolagem */
(function () {
  const passos = document.getElementById('passos');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let marcado = false;
  const andar = () => {
    marcado = false;
    const r = passos.getBoundingClientRect();
    passos.style.setProperty('--p', Math.min(1, Math.max(0, (innerHeight * .85 - r.top) / (r.height + innerHeight * .25))));
  };
  const pedir = () => { if (!marcado) { marcado = true; requestAnimationFrame(andar); } };
  addEventListener('scroll', pedir, { passive: true }); addEventListener('resize', pedir); pedir();
})();
