/* Soluções A & B · Conta e salvamento na nuvem (Supabase)
 * Depende de: nuvem-config.js. A biblioteca supabase-js é baixada só quando o Supabase está configurado.
 * Sem configuração, FT.nuvem.ativo = false e nada muda: o app segue só no navegador.
 *
 * Como os dados andam:
 *  - O app continua salvando no navegador a cada mudança (funciona sem internet).
 *  - Com a pessoa logada, cada mudança também sobe para a conta, 1,5 s depois da última alteração.
 *    O banco guarda tudo criptografado; o site só fala com ele por funções (supabase/criptografia.sql).
 *  - Ao abrir o app, ele compara o que está no aparelho com o que está na conta e usa o mais novo.
 *    Se os dois mudaram, pergunta qual manter.
 */
(function () {
  window.FT = window.FT || {};
  const CFG = FT.NUVEM_CONFIG || {};
  const ativo = !!(CFG.url && CFG.chave);
  // versão fixa + impressão digital: o navegador recusa o arquivo se ele for alterado no servidor.
  // Para atualizar: troque a versão e gere o novo sha384 do arquivo (veja supabase/COMO-LIGAR.md).
  const LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';
  const LIB_SRI = 'sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV';
  let sb = null;
  const pronto = !ativo ? Promise.resolve(false) : new Promise(res => {
    const criar = () => { try { sb = window.supabase.createClient(CFG.url, CFG.chave, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'ft360:auth' } }); res(true); } catch (e) { res(false); } };
    if (window.supabase && window.supabase.createClient) return criar();
    const tag = document.createElement('script'); tag.src = LIB; tag.integrity = LIB_SRI; tag.crossOrigin = 'anonymous'; tag.referrerPolicy = 'no-referrer'; tag.async = true; tag.onload = criar; tag.onerror = () => res(false);
    document.head.appendChild(tag);
  });
  const MARCA = 'ft360:nuvem'; // { uid, em, pendente } do último envio feito neste aparelho

  let usuario = null, estado = ativo ? 'local' : 'desligado', timer = null, ultimoErro = '';
  const ouvintes = new Set();
  const mudar = e => { estado = e; ouvintes.forEach(f => { try { f(estado); } catch (x) { /* ignora */ } }); };

  const base = () => location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '');
  const lerMarca = () => { try { return JSON.parse(localStorage.getItem(MARCA)); } catch (e) { return null; } };
  const mesmoInstante = (a, b) => !!a && !!b && new Date(a).getTime() === new Date(b).getTime();
  const gravarMarca = m => { if (m) localStorage.setItem(MARCA, JSON.stringify(m)); else localStorage.removeItem(MARCA); };

  const ERROS = [
    [/invalid login credentials/i, 'E-mail ou senha incorretos.'],
    [/email not confirmed/i, 'Confirme o seu e-mail pelo link que enviamos antes de entrar.'],
    [/user already registered|already been registered/i, 'Já existe uma conta com este e-mail. Use Entrar ou Esqueci a senha.'],
    [/password should be at least|weak password/i, 'Use uma senha com pelo menos 8 caracteres, misturando letras e números.'],
    [/rate limit|too many requests|security purposes/i, 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.'],
    [/unable to validate email|invalid email/i, 'Confira o e-mail digitado.'],
    [/failed to fetch|network/i, 'Sem conexão com a internet. Tente de novo quando estiver on-line.'],
    [/same password|different from the old/i, 'A nova senha precisa ser diferente da anterior.'],
    [/negocios_tamanho/i, 'Seus dados passaram do limite de 8 MB da conta e não foram salvos na nuvem. Troque as fotos por outras menores ou apague as que não usa.']
  ];
  function traduzir(err) {
    const msg = (err && (err.message || err.error_description)) || String(err || '');
    const t = ERROS.find(([re]) => re.test(msg));
    return new Error(t ? t[1] : 'Não foi possível concluir agora. Tente de novo em instantes.');
  }
  const exigir = async () => { await pronto; if (!sb) throw new Error(navigator.onLine === false ? 'Sem conexão com a internet. Tente de novo quando estiver on-line.' : 'As contas ainda não estão ligadas neste site.'); };

  /* ---------- Conta ---------- */
  async function sessao() {
    await pronto;
    if (!sb) return null;
    const { data } = await sb.auth.getSession();
    usuario = data && data.session ? data.session.user : null;
    if (usuario && estado === 'local') mudar('salvo');
    return usuario;
  }
  /* Ao trocar de conta no mesmo aparelho, os dados da conta anterior saem do aparelho antes */
  function trocarDeConta(novoId) {
    const m = lerMarca();
    if (m && m.uid && m.uid !== novoId) { localStorage.removeItem('ft360:v1'); gravarMarca(null); adminCache = null; }
  }
  async function entrar(email, senha) {
    await exigir();
    const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password: senha });
    if (error) throw traduzir(error);
    trocarDeConta(data.user.id);
    usuario = data.user; mudar('salvo'); return usuario;
  }
  async function criarConta(email, senha) {
    await exigir();
    const { data, error } = await sb.auth.signUp({ email: email.trim(), password: senha, options: { emailRedirectTo: base() + 'conta.html#confirmada', data: { termos_aceitos: '2026-12-31' } /* versão dos termos e da privacidade: trocar junto com a data das páginas */ } });
    if (error) throw traduzir(error);
    if (data.user && Array.isArray(data.user.identities) && !data.user.identities.length) throw new Error('Já existe uma conta com este e-mail. Use Entrar ou Esqueci a senha.');
    if (data.session) { trocarDeConta(data.user.id); usuario = data.user; mudar('salvo'); }
    return { precisaConfirmar: !data.session };
  }
  async function recuperar(email) {
    await exigir();
    const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: base() + 'conta.html#nova-senha' });
    if (error) throw traduzir(error);
  }
  async function novaSenha(senha) {
    await exigir();
    const { error } = await sb.auth.updateUser({ password: senha });
    if (error) throw traduzir(error);
  }
  /* A Escala 5x2 usa esta mesma sessão e guarda uma cópia aqui. Se ela ainda tem mudança para subir, fica até a pessoa entrar de novo. */
  function limparEscala(tudo) {
    try {
      const uid = usuario && usuario.id; if (!uid || (!tudo && localStorage.getItem('escala5x2:pendente') === uid)) return;
      ['v1', 'base', 'antesExemplo'].forEach(k => localStorage.removeItem('escala5x2:' + k + ':' + uid));
      if (localStorage.getItem('escala5x2:levado') === uid) ['v1', 'levado'].forEach(k => localStorage.removeItem('escala5x2:' + k));
      ['conta', 'pendente'].forEach(k => localStorage.removeItem('escala5x2:' + k));
    } catch (e) { /* sem acesso ao armazenamento */ }
  }
  /* Sair: encerra a sessão e tira os dados deste aparelho (eles continuam na conta) */
  async function sair() {
    await pronto;
    if (!sb) return;
    clearTimeout(timer);
    try { await sb.auth.signOut(); } catch (e) { /* mesmo sem internet, limpa o aparelho */ }
    limparEscala(false);
    usuario = null; adminCache = null; gravarMarca(null);
    if (FT.store) FT.store.limparTudo(); else localStorage.removeItem('ft360:v1');
    mudar('local');
  }
  /* Exclusão definitiva (LGPD): apaga a linha do negócio e o login */
  async function apagarConta() {
    await exigir();
    // as fotos do Checklist CVS 3 ficam em arquivos, que não saem junto com a conta: vão antes
    const fotos = sb.storage.from('checklist-fotos');
    for (;;) {
      const l = await fotos.list(usuario.id, { limit: 1000 }); if (l.error) throw traduzir(l.error);
      if (!l.data.length) break;
      const r = await fotos.remove(l.data.map(f => usuario.id + '/' + f.name)); if (r.error) throw traduzir(r.error);
      if (!r.data.length) throw new Error('Não consegui apagar as fotos do Checklist. A conta não foi apagada: tente de novo.');
    }
    const { error } = await sb.rpc('apagar_minha_conta');
    if (error) throw traduzir(error);
    limparEscala(true);
    await sair();
  }
  const aoMudarSessao = fn => pronto.then(() => sb && sb.auth.onAuthStateChange((evento, s) => { usuario = s ? s.user : null; fn(evento, s); }));

  /* ---------- Dados ---------- */
  async function baixar() {
    const { data, error } = await sb.rpc('negocio_ler');
    if (error) throw error;
    return (data && data[0]) || null;
  }
  async function enviar(dados) {
    const { data: em, error } = await sb.rpc('negocio_salvar', { p_dados: dados });
    if (error) throw error;
    gravarMarca({ uid: usuario.id, em, pendente: false });
    return em;
  }
  /* Chamado pelo store a cada salvamento local */
  function agendar(dados) {
    if (!usuario || !dados) return;
    const m = lerMarca();
    gravarMarca({ uid: usuario.id, em: m && m.uid === usuario.id ? m.em : null, pendente: true });
    mudar('salvando');
    clearTimeout(timer);
    timer = setTimeout(async () => {
      try { await enviar(FT.store.get()); mudar('salvo'); }
      catch (e) { ultimoErro = /negocios_tamanho/i.test(e.message || '') ? traduzir(e).message : (e.message || ''); mudar(navigator.onLine === false ? 'offline' : (/limite de 8 MB/.test(ultimoErro) ? 'cheio' : 'erro')); }
    }, 1500);
  }
  window.addEventListener('online', () => { const m = lerMarca(); if (usuario && m && m.pendente && FT.store && FT.store.get()) agendar(FT.store.get()); });
  window.addEventListener('beforeunload', e => { if (estado === 'salvando') { e.preventDefault(); e.returnValue = ''; } });

  /* Ao abrir o app. escolher(opcoes) é uma função async do app que pergunta à pessoa e devolve 'nuvem' ou 'aparelho'.
   * Devolve o que aconteceu: 'sem-conta' | 'baixou' | 'enviou' | 'igual' | 'offline' */
  async function sincronizar(escolher) {
    await pronto;
    if (!sb) return 'sem-conta';
    if (!(await sessao())) return 'sem-conta';
    const local = FT.store.get();
    const m = lerMarca();
    let remoto;
    try { remoto = await baixar(); }
    catch (e) { mudar('offline'); return 'offline'; }

    const localTemDados = !!(local && ((local.fichas || []).length || (local.insumos || []).length || (local.casas || []).length));
    const localDaConta = m && m.uid === usuario.id;
    const localPendente = localDaConta && m.pendente;
    const itens = local ? [local].concat(local.casas || []).flatMap(c => [].concat(c.fichas || [], c.insumos || [], c.compras || [])) : [];
    const soExemplos = itens.every(i => i && i.demo);
    // dados que outra conta deixou neste aparelho: nunca vão para esta conta
    const deOutraConta = !!(m && m.uid && m.uid !== usuario.id);

    if (deOutraConta) {
      if (remoto) { FT.store.substituir(remoto.dados); gravarMarca({ uid: usuario.id, em: remoto.atualizado_em, pendente: false }); mudar('salvo'); return 'baixou'; }
      FT.store.limparTudo(); gravarMarca({ uid: usuario.id, em: null, pendente: false }); mudar('salvo'); return 'limpou';
    }
    if (!remoto) {                                   // conta nova: sobe o que foi feito neste aparelho antes de entrar
      if (local) { await enviar(local); mudar('salvo'); return 'enviou'; }
      mudar('salvo'); return 'igual';
    }
    const usarNuvem = () => { FT.store.substituir(remoto.dados); gravarMarca({ uid: usuario.id, em: remoto.atualizado_em, pendente: false }); mudar('salvo'); return 'baixou'; };
    const usarAparelho = async () => { await enviar(local); mudar('salvo'); return 'enviou'; };

    if (!local || !localTemDados || (soExemplos && !localDaConta)) return usarNuvem();
    if (localDaConta && !localPendente) return mesmoInstante(m.em, remoto.atualizado_em) ? (mudar('salvo'), 'igual') : usarNuvem();
    if (localDaConta && localPendente && mesmoInstante(m.em, remoto.atualizado_em)) return usarAparelho();
    // os dois lados têm mudanças (ou o aparelho tem dados feitos antes de entrar em qualquer conta)
    const r = await escolher({ remotoEm: remoto.atualizado_em, localDeOutraConta: !localDaConta });
    return r === 'aparelho' ? usarAparelho() : usarNuvem();
  }

  /* ---------- Administrador ---------- */
  let adminCache = null;
  async function souAdmin() {
    if (adminCache !== null) return adminCache;
    if (!(await sessao())) return false;
    const { data, error } = await sb.rpc('eh_admin');
    adminCache = !error && data === true;
    return adminCache;
  }
  async function rpc(nome, args) {
    await exigir();
    const { data, error } = await sb.rpc(nome, args || {});
    if (error) {
      if (error.code === '42501') throw new Error('Acesso restrito ao administrador.');
      throw new Error(error.message && !/fetch|network/i.test(error.message) ? error.message : traduzir(error).message);
    }
    return data;
  }
  /* Envia de novo o e-mail de confirmação de cadastro de outra pessoa (usado no suporte) */
  async function reenviarConfirmacao(email) {
    await exigir();
    const { error } = await sb.auth.resend({ type: 'signup', email, options: { emailRedirectTo: base() + 'conta.html#confirmada' } });
    if (error) throw traduzir(error);
  }

  const ROTULOS = {
    desligado: 'Dados salvos só neste navegador.',
    local: 'Dados só neste navegador.',
    salvando: 'Salvando na nuvem…',
    cheio: 'Não salvou na nuvem: passou do limite de 8 MB. Use fotos menores.',
    salvo: 'Salvo na nuvem.',
    offline: 'Sem internet: salvo neste aparelho e envio quando voltar.',
    erro: 'Não foi possível salvar na nuvem agora. Seus dados estão neste aparelho.'
  };

  FT.nuvem = {
    ativo, pronto, sessao, souAdmin, rpc, reenviarConfirmacao, entrar, criarConta, recuperar, novaSenha, sair, apagarConta, aoMudarSessao,
    agendar, sincronizar,
    get usuario() { return usuario; },
    get estado() { return estado; },
    get erro() { return ultimoErro; },
    rotulo: () => ROTULOS[estado] || '',
    ouvir: fn => { ouvintes.add(fn); return () => ouvintes.delete(fn); }
  };
})();
