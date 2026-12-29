/* Soluções A & B · Modo suporte
 * O administrador abre a conta de um cliente no app (app.html?suporte=<id do cliente>) sem saber a senha dele.
 * Ele continua logado como administrador: os dados do cliente ficam só na memória desta aba
 * (os dados do próprio administrador neste navegador não são tocados) e cada mudança é enviada
 * por admin_salvar_dados, que confere se é administrador, guarda a versão anterior e registra o acesso.
 */
(function () {
  window.FT = window.FT || {};
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const st = { ativo: false, cliente: null, base: null, estado: 'salvo', erro: '', timer: null, pendente: false, travado: false };

  const pedido = () => { const id = new URLSearchParams(location.search).get('suporte'); return id && UUID.test(id) ? id.toLowerCase() : null; };
  const hora = iso => { try { return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };

  function rotulo() {
    if (st.estado === 'salvando') return 'Salvando na conta do cliente…';
    if (st.estado === 'erro') return 'Não salvou: ' + st.erro;
    if (st.estado === 'conflito') return 'Parado: o cliente alterou os dados. Recarregue a página.';
    return st.base ? 'Salvo na conta do cliente às ' + hora(st.base) : 'Ainda sem dados salvos na conta do cliente';
  }
  function status() {
    const esc = FT.app.esc, cor = ['erro', 'conflito'].includes(st.estado) ? 'cor-atencao' : '';
    return `<span class="${cor}">${esc(rotulo())}</span><br><span class="tiny">Modo suporte · ${esc(st.cliente.email)}</span><br><a href="admin.html">Sair do modo suporte</a>`;
  }
  function faixa() {
    const esc = FT.app.esc, c = st.cliente;
    return `<div class="faixa-suporte nao-imprimir" role="note">
      <span class="selo selo-suporte">Modo suporte</span>
      <span>Você está na conta de <b>${esc(c.email)}</b>${c.negocio ? ` · ${esc(c.negocio)}` : ''}. O que mudar aqui é salvo na conta do cliente, e o acesso fica registrado.</span>
      <span class="small" id="estadoSuporte">${esc(rotulo())}</span>
      ${st.estado === 'erro' ? '<button class="btn btn-claro btn-sm" data-suporte="tentar">Tentar de novo</button>' : ''}
      <a class="btn btn-claro btn-sm" href="admin.html">Sair do modo suporte</a>
    </div>`;
  }
  function secaoConta() {
    const esc = FT.app.esc;
    return `<section class="card"><div class="card-titulo"><h2>Conta do cliente</h2></div>
      <p class="small">Modo suporte na conta <b>${esc(st.cliente.email)}</b>. Para mexer na sua própria conta, saia do modo suporte.</p>
      <p class="tiny muted">Antes da primeira mudança, a versão anterior do cliente é guardada. Se algo der errado, volte em Administração › cliente › Suporte › Ver versões.</p>
      <div class="ferramentas"><button class="btn btn-claro btn-sm" data-acao="importar">${FT.ic('importar')}Importar planilha de fichas</button><a class="btn btn-fantasma btn-sm" href="assets/modelo-importacao-solucoes-ab.xlsx" download>⬇️ Baixar modelo de planilha</a><button class="btn btn-claro btn-sm" data-acao="sem-demo">Apagar exemplos e começar do zero</button><a class="btn btn-fantasma btn-sm" href="admin.html">Sair do modo suporte</a></div></section>`;
  }

  function mudar(e) {
    st.estado = e;
    const s = document.getElementById('estadoSuporte'); if (s) s.textContent = rotulo();
    const n = document.getElementById('nuvemStatus'); if (n) n.innerHTML = status();
    if (e === 'erro' || e === 'conflito') FT.app.render();
  }
  function salvar() {
    if (st.travado) return;
    st.pendente = true; if (st.estado !== 'salvando') mudar('salvando');
    clearTimeout(st.timer); st.timer = setTimeout(enviar, 1200);
  }
  async function enviar() {
    try {
      const em = await FT.nuvem.rpc('admin_salvar_dados', { p_cliente: st.cliente.user_id, p_dados: FT.store.get(), p_base: st.base });
      st.base = em; st.pendente = false; mudar('salvo');
    } catch (e) {
      const msg = String((e && e.message) || e);
      if (/alterou os dados/i.test(msg)) {
        st.travado = true; mudar('conflito');
        const v = await FT.app.modal({ titulo: 'O cliente mudou os dados', corpo: '<p>Enquanto você editava, o cliente salvou mudanças na conta dele. Para não apagar o que ele fez, nada mais será salvo nesta aba.</p><p>Recarregue a página para ver a versão dele e refaça a sua alteração.</p>', acoes: [{ rotulo: 'Agora não', classe: 'btn-claro', valor: null }, { rotulo: 'Recarregar', classe: 'btn-primario', valor: 'r' }] });
        if (v === 'r') { st.pendente = false; location.reload(); }
      } else {
        st.erro = /negocios_tamanho|8 ?MB|check constraint/i.test(msg) ? 'passou do limite de 8 MB da conta' : msg.slice(0, 160);
        mudar('erro');
      }
    }
  }

  async function iniciar() {
    const A = FT.app, N = FT.nuvem, store = FT.store, esc = A.esc, raiz = document.getElementById('raiz');
    const parar = msg => { raiz.innerHTML = `<div class="carregando" role="alert">${esc(msg)}<br><br><a class="btn btn-claro btn-sm" href="admin.html">Voltar à administração</a> <a class="btn btn-fantasma btn-sm" href="app.html">Abrir o meu app</a></div>`; };
    const id = pedido();
    raiz.innerHTML = '<div class="carregando" role="status">Abrindo a conta do cliente…</div>';
    if (!N || !N.ativo) return parar('A nuvem não está ligada neste site.');
    let eu = null; try { eu = await N.sessao(); } catch (e) { eu = null; }
    if (!eu) return parar('Entre na sua conta de administrador para usar o modo suporte.');
    let adm = false; try { adm = await N.souAdmin(); } catch (e) { adm = false; }
    if (!adm) return parar('Só o administrador pode abrir a conta de um cliente.');
    if (id === eu.id) { location.replace('app.html'); return; }
    let c, dados;
    try {
      c = ((await N.rpc('admin_clientes')) || []).find(x => x.user_id === id);
      if (!c) return parar('Cliente não encontrado.');
      dados = await N.rpc('admin_dados', { p_cliente: id });
    } catch (e) { return parar('Não consegui abrir a conta do cliente: ' + ((e && e.message) || e)); }
    st.ativo = true; st.cliente = c; st.base = c.salvo_em || null;
    store.modoExterno(dados, salvar);
    window.addEventListener('beforeunload', ev => { if (st.pendente) { ev.preventDefault(); ev.returnValue = ''; } });
    window.addEventListener('hashchange', A.render);
    document.addEventListener('click', e => { if (e.target.closest('[data-suporte="tentar"]')) { mudar('salvando'); enviar(); } });
    A.render();
    A.toast(`Conta de ${esc(c.email)} aberta no modo suporte.`);
  }

  FT.suporte = { pedido, iniciar, faixa, status, secaoConta, get ativo() { return st.ativo; }, _st: st };
})();
