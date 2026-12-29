/* Soluções A & B · Página de conta: entrar, criar conta, esqueci a senha, nova senha */
(function () {
  const N = FT.nuvem;
  const raiz = document.getElementById('conta');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
  const senhaOk = v => v.length >= 8 && /[a-zA-Z]/.test(v) && /\d/.test(v);
  const AJUDA_SENHA = 'Pelo menos 8 caracteres, com letras e números.';

  const campoEmail = (id = 'cEmail') => `<div class="campo todo"><label for="${id}">E-mail</label><input class="input" type="email" id="${id}" autocomplete="email" inputmode="email" required></div>`;
  const campoSenha = (id, rotulo, novo) => `<div class="campo todo"><label for="${id}">${rotulo}</label><div class="senha-grupo"><input class="input" type="password" id="${id}" autocomplete="${novo ? 'new-password' : 'current-password'}" required minlength="8"><button type="button" class="btn btn-fantasma btn-sm" data-ver="${id}" aria-label="Mostrar senha">Mostrar</button></div>${novo ? `<span class="ajuda">${AJUDA_SENHA}</span>` : ''}</div>`;
  const aviso = (msg, tipo = 'erro') => `<p class="aviso-conta aviso-${tipo}" role="${tipo === 'erro' ? 'alert' : 'status'}">${msg}</p>`;

  const TELAS = {
    entrar: () => `<h1>Entrar</h1><p class="muted">Seus dados ficam salvos na sua conta e aparecem em qualquer aparelho.</p>
      <form id="f" class="campos" novalidate>${campoEmail()}${campoSenha('cSenha', 'Senha')}
        <div class="campo todo"><button class="btn btn-primario" type="submit">Entrar</button></div></form>
      <div id="msg"></div>
      <p class="links-conta"><a href="#esqueci">Esqueci a senha</a> · Não tem conta? <a href="#criar">Criar conta grátis</a></p>`,
    criar: () => `<h1>Criar conta grátis</h1><p class="muted">Grátis nesta fase. Não pedimos cartão.</p>
      <form id="f" class="campos" novalidate>${campoEmail()}${campoSenha('cSenha', 'Crie uma senha', true)}${campoSenha('cSenha2', 'Repita a senha', true).replace(`<span class="ajuda">${AJUDA_SENHA}</span>`, '')}
        <div class="campo todo"><label class="check"><input type="checkbox" id="cAceite" required> <span>Li e aceito os <a href="termos.html" target="_blank">termos de uso</a> e a <a href="privacidade.html" target="_blank">política de privacidade</a>.</span></label></div>
        <div class="campo todo"><button class="btn btn-primario" type="submit">Criar conta</button></div></form>
      <div id="msg"></div>
      <p class="links-conta">Já tem conta? <a href="#entrar">Entrar</a></p>
      <p class="tiny muted">Se você já usou o app neste aparelho, as fichas que estão aqui vão para a sua conta.</p>`,
    esqueci: () => `<h1>Esqueci a senha</h1><p class="muted">Enviamos um link para você criar uma senha nova.</p>
      <form id="f" class="campos" novalidate>${campoEmail()}<div class="campo todo"><button class="btn btn-primario" type="submit">Enviar link</button></div></form>
      <div id="msg"></div><p class="links-conta"><a href="#entrar">Voltar para entrar</a></p>`,
    'nova-senha': () => `<h1>Crie uma senha nova</h1>
      <form id="f" class="campos" novalidate>${campoSenha('cSenha', 'Senha nova', true)}${campoSenha('cSenha2', 'Repita a senha nova', true).replace(`<span class="ajuda">${AJUDA_SENHA}</span>`, '')}
        <div class="campo todo"><button class="btn btn-primario" type="submit">Salvar senha nova</button></div></form><div id="msg"></div>`,
    confirmada: () => `<h1>E-mail confirmado</h1><p>Sua conta está pronta.</p><p><a class="btn btn-ouro" href="app.html">Abrir o app</a></p>`,
    logado: () => `<h1>Você já está na sua conta</h1><p class="muted">${esc(N.usuario.email)}</p><p><a class="btn btn-ouro" href="${destino()}">${destino() === 'admin.html' ? 'Abrir a administração' : 'Abrir o app'}</a></p><p class="links-conta"><button type="button" class="btn btn-claro btn-sm" id="sair">Sair e usar outra conta</button></p>`,
    desligado: () => `<h1>Contas em breve</h1><p>O cadastro de contas ainda não está ligado neste site, e nenhuma conta é criada por aqui.</p><p class="muted small">Você já pode usar o app completo. Os dados ficam salvos neste navegador.</p><p><a class="btn btn-ouro" href="app.html">Testar o app</a></p>`
  };

  function mostrar(nome) {
    if (!N.ativo) nome = 'desligado';
    raiz.innerHTML = (TELAS[nome] || TELAS.entrar)();
    document.title = (raiz.querySelector('h1') || {}).textContent + ' · Soluções A & B';
    const f = raiz.querySelector('#f'); if (f) { f.addEventListener('submit', e => { e.preventDefault(); enviar(nome, f); }); const p = f.querySelector('input'); if (p) p.focus(); }
    const s = raiz.querySelector('#sair'); if (s) s.onclick = async () => { await N.sair(); location.hash = '#entrar'; mostrar('entrar'); };
  }
  raiz.addEventListener('click', e => {
    const b = e.target.closest('[data-ver]'); if (!b) return;
    const i = document.getElementById(b.dataset.ver); const ver = i.type === 'password';
    i.type = ver ? 'text' : 'password'; b.textContent = ver ? 'Ocultar' : 'Mostrar'; b.setAttribute('aria-label', ver ? 'Ocultar senha' : 'Mostrar senha');
  });

  async function enviar(nome, f) {
    const msg = raiz.querySelector('#msg'), btn = f.querySelector('[type=submit]');
    const val = id => (f.querySelector('#' + id) || {}).value || '';
    const erro = (t, foco) => { msg.innerHTML = aviso(t); if (foco) f.querySelector('#' + foco).focus(); };
    if (nome !== 'nova-senha' && !emailOk(val('cEmail'))) return erro('Digite um e-mail válido.', 'cEmail');
    if ((nome === 'entrar') && !val('cSenha')) return erro('Digite a sua senha.', 'cSenha');
    if (nome === 'criar' || nome === 'nova-senha') {
      if (!senhaOk(val('cSenha'))) return erro(AJUDA_SENHA, 'cSenha');
      if (val('cSenha') !== val('cSenha2')) return erro('As duas senhas não são iguais.', 'cSenha2');
    }
    if (nome === 'criar' && !f.querySelector('#cAceite').checked) return erro('Para criar a conta, aceite os termos de uso e a política de privacidade.', 'cAceite');
    const rotulo = btn.textContent; btn.disabled = true; btn.textContent = 'Aguarde…'; msg.innerHTML = '';
    try {
      if (nome === 'entrar') { await N.entrar(val('cEmail'), val('cSenha')); location.href = destino(); return; }
      if (nome === 'criar') {
        const r = await N.criarConta(val('cEmail'), val('cSenha'));
        if (r.precisaConfirmar) { raiz.innerHTML = `<h1>Confira o seu e-mail</h1><p>Enviamos um link de confirmação para <b>${esc(val('cEmail'))}</b>. Abra o e-mail e toque no link para ativar a conta.</p><p class="muted small">Não chegou em alguns minutos? Veja a caixa de spam ou lixo eletrônico.</p><p class="links-conta"><a href="#entrar">Já confirmei: entrar</a></p>`; return; }
        location.href = 'app.html'; return;
      }
      if (nome === 'esqueci') { await N.recuperar(val('cEmail')); msg.innerHTML = aviso('Se existir uma conta com este e-mail, o link para criar uma senha nova chega em alguns minutos. Veja também o spam.', 'ok'); }
      if (nome === 'nova-senha') { await N.novaSenha(val('cSenha')); raiz.innerHTML = `<h1>Senha nova salva</h1><p><a class="btn btn-ouro" href="app.html">Abrir o app</a></p>`; return; }
    } catch (e) { msg.innerHTML = aviso(esc(e.message)); }
    btn.disabled = false; btn.textContent = rotulo;
  }

  // depois de entrar, volta para a página de onde a pessoa veio (só as páginas do próprio site)
  const destino = () => (new URLSearchParams(location.search).get('voltar') === 'admin' ? 'admin.html' : 'app.html');
  const telaDoHash = () => (location.hash.replace('#', '') || 'entrar');
  // com alguém logado, Entrar e Criar conta mostram a conta atual e o botão de sair (para não misturar contas)
  window.addEventListener('hashchange', () => { const h = telaDoHash(); mostrar(N.usuario && ['entrar', 'criar', 'esqueci'].includes(h) ? 'logado' : h); });
  (async () => {
    if (!N.ativo) { mostrar('desligado'); return; }
    let recuperando = /type=recovery/.test(location.hash) || telaDoHash() === 'nova-senha';
    N.aoMudarSessao(evento => { if (evento === 'PASSWORD_RECOVERY') { recuperando = true; mostrar('nova-senha'); } });
    const u = await N.sessao();
    const h = telaDoHash();
    if (recuperando) { mostrar(u ? 'nova-senha' : 'esqueci'); return; }
    if (/access_token|type=signup/.test(location.hash) || h === 'confirmada') { mostrar(u ? 'confirmada' : 'entrar'); return; }
    mostrar(u ? 'logado' : (TELAS[h] ? h : 'entrar'));
  })();
})();
