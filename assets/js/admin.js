/* Soluções A & B · Área do administrador
 * Quem decide o acesso é o banco: todas as funções admin_* conferem a tabela "admins" no Supabase.
 * Esta página só mostra e organiza o que essas funções devolvem.
 */
(function () {
  const N = FT.nuvem;
  const $ = (s, el = document) => el.querySelector(s);
  document.addEventListener('click', e => { if (e.target.closest('[data-recarregar]')) location.reload(); });
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const raiz = $('#adm'), dlg = $('#dlgCliente'), dlgCf = $('#dlgConfirma');
  const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const brl = v => (v == null || v === '' ? '—' : BRL.format(+v));
  const hojeISO = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const dataBR = iso => { if (!iso) return '—'; const [a, m, d] = String(iso).slice(0, 10).split('-'); return `${d}/${m}/${a}`; };
  const dataHora = t => (t ? new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
  const diasAte = iso => { const [a, m, d] = iso.split('-').map(Number); const alvo = new Date(a, m - 1, d); const h = new Date(); h.setHours(0, 0, 0, 0); return Math.round((alvo - h) / 864e5); };
  function relativo(t) {
    if (!t) return 'nunca';
    const min = Math.round((Date.now() - new Date(t)) / 6e4);
    if (min < 2) return 'agora';
    if (min < 60) return `há ${min} min`;
    const h = Math.round(min / 60); if (h < 24) return `há ${h} h`;
    const d = Math.round(h / 24); return d === 1 ? 'ontem' : `há ${d} dias`;
  }
  const dias = n => `${n} ${Math.abs(n) === 1 ? 'dia' : 'dias'}`;

  /* Planos do site (valores provisórios). meses = quanto o vencimento avança a cada pagamento; 0 = sem vencimento */
  const PLANOS = [['Grátis (teste)', null, 0], ['Mensal', 19.9, 1], ['Anual', 179.9, 12], ['Vitalício', 199.9, 0]];
  const planoDe = nome => PLANOS.find(p => p[0].toLowerCase() === String(nome || '').toLowerCase());
  const vitalicio = c => /vital/i.test(c.plano || '');

  function status(c) {
    if (c.bloqueado) return { id: 'bloqueado', rot: 'Bloqueado', cls: 'selo-ruim' };
    if (c.cancelado) return { id: 'cancelado', rot: 'Cancelado', cls: 'selo-nv' };
    if (vitalicio(c)) return c.ultimo_pagamento ? { id: 'emdia', rot: 'Vitalício pago', cls: 'selo-ok' } : { id: 'sem', rot: 'Vitalício a pagar', cls: 'selo-atencao' };
    if (!c.vence_em) return { id: 'sem', rot: 'Sem cobrança', cls: 'selo-azul' };
    const d = diasAte(c.vence_em);
    if (d < 0) return { id: 'atrasado', rot: `Atrasado ${dias(-d)}`, cls: 'selo-ruim', d };
    if (d <= 5) return { id: 'vence', rot: d === 0 ? 'Vence hoje' : `Vence em ${dias(d)}`, cls: 'selo-atencao', d };
    return { id: 'emdia', rot: 'Em dia', cls: 'selo-ok', d };
  }
  const selo = c => { const s = status(c); return `<span class="selo ${s.cls}">${esc(s.rot)}</span>`; };
  const nome = c => c.negocio && c.negocio !== 'Restaurante Exemplo' ? c.negocio : (c.negocio ? `${c.negocio} (exemplo)` : 'Sem dados salvos');
  const fone = t => { const d = String(t || '').replace(/\D/g, ''); return d ? (d.length <= 11 ? '55' + d : d) : ''; };
  const whats = (t, msg) => `https://wa.me/${fone(t)}?text=${encodeURIComponent(msg)}`;

  let toastT;
  function toast(msg, erro) {
    const t = $('#toast'); t.textContent = msg; t.className = 'adm-toast' + (erro ? ' erro' : ''); t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, erro ? 6000 : 3500);
  }
  /* Pergunta antes de ações que mudam dados. digitar: texto que a pessoa precisa digitar para liberar o botão */
  function confirmar({ titulo, texto, botao, perigo, digitar }) {
    return new Promise(res => {
      dlgCf.innerHTML = `<form method="dialog"><div class="adm-dlg-cab"><h2 id="cfTit">${esc(titulo)}</h2></div>
        <div class="adm-corpo"><p>${texto}</p>${digitar ? `<label class="campo"><span>Digite <b>${esc(digitar)}</b> para confirmar</span><input class="input" id="cfTxt" autocomplete="off"></label>` : ''}</div>
        <div class="adm-dlg-rod"><button class="btn btn-claro" value="nao">Cancelar</button><button class="btn ${perigo ? 'btn-perigo' : 'btn-primario'}" value="sim" id="cfOk" ${digitar ? 'disabled' : ''}>${esc(botao)}</button></div></form>`;
      if (digitar) $('#cfTxt', dlgCf).addEventListener('input', e => { $('#cfOk', dlgCf).disabled = e.target.value.trim().toLowerCase() !== digitar.toLowerCase(); });
      dlgCf.onclose = () => res(dlgCf.returnValue === 'sim');
      dlgCf.showModal();
    });
  }
  /* ---------- Cópia de segurança (baixa tudo para o computador do administrador) ---------- */
  const CHAVE_BACKUP = 'ft360:admin:ultimoBackup';
  const ultimoBackup = () => { try { return localStorage.getItem(CHAVE_BACKUP); } catch (e) { return null; } };
  function avisoBackup() {
    const u = ultimoBackup(); const d = u ? Math.floor((Date.now() - new Date(u)) / 864e5) : null;
    if (d != null && d < 7) return `<p class="adm-backup-ok small muted">Última cópia de segurança neste computador: ${dataHora(u)}.</p>`;
    return `<div class="adm-backup" role="status"><div><b>${u ? `Faz ${dias(d)} sem cópia de segurança` : 'Nenhuma cópia de segurança feita neste computador'}</b>
        <span class="small">O plano grátis do banco não guarda cópias sozinho. Baixe uma por semana e guarde num lugar seguro (por exemplo, uma pasta particular do Google Drive).</span></div>
      <button class="btn btn-ouro btn-sm" data-backup>Fazer a cópia agora</button></div>`;
  }
  async function fazerBackup(btn) {
    await agir(btn, async () => {
      const lista = await N.rpc('admin_clientes');
      const saida = [];
      for (let i = 0; i < lista.length; i++) {
        const c = lista[i];
        if (btn && btn.isConnected) btn.textContent = `Copiando ${i + 1} de ${lista.length}…`;
        const dados = c.salvo_em ? await N.rpc('admin_dados', { p_cliente: c.user_id }) : null;
        const pagamentos = await N.rpc('admin_pagamentos', { p_cliente: c.user_id });
        saida.push({ ...c, dados, pagamentos });
      }
      const arq = { app: 'Gestão A & B', tipo: 'copia-de-seguranca', versao: 1, gerado_em: new Date().toISOString(), por: N.usuario && N.usuario.email, clientes: saida };
      const nomeArq = `solucoes-ab-copia-de-seguranca-${hojeISO()}.json`;
      baixar(nomeArq, JSON.stringify(arq), 'application/json');
      try { localStorage.setItem(CHAVE_BACKUP, arq.gerado_em); } catch (e) { /* sem armazenamento: só não lembra a data */ }
      telaPrincipal();
      toast(`Cópia baixada: ${nomeArq} (${lista.length} cliente${lista.length === 1 ? '' : 's'}).`);
    });
  }

  async function agir(btn, fn, okMsg) {
    const rot = btn && btn.textContent; if (btn) { btn.disabled = true; btn.textContent = 'Aguarde…'; }
    try { const r = await fn(); if (okMsg) toast(okMsg); return r; }
    catch (e) { toast(e.message || 'Não foi possível concluir.', true); }
    finally { if (btn && btn.isConnected) { btn.disabled = false; btn.textContent = rot; } }
  }

  /* ---------- Estado ---------- */
  let clientes = [], recebido = { total: 0, quantidade: 0 }, filtro = 'todos', busca = '', aberto = null, aba = 'resumo';

  async function carregar() {
    const h = new Date();
    const ini = `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-01`;
    const [lista, rec] = await Promise.all([N.rpc('admin_clientes'), N.rpc('admin_recebido', { p_inicio: ini, p_fim: hojeISO() })]);
    clientes = lista || [];
    recebido = (rec && rec[0]) || { total: 0, quantidade: 0 };
  }

  const FILTROS = [
    ['todos', 'Todos', () => true],
    ['atrasado', 'Atrasados', c => status(c).id === 'atrasado'],
    ['vence', 'Vencem em 5 dias', c => status(c).id === 'vence'],
    ['emdia', 'Em dia', c => status(c).id === 'emdia'],
    ['sem', 'Sem cobrança', c => status(c).id === 'sem'],
    ['naoconf', 'E-mail não confirmado', c => !c.confirmado],
    ['bloqueado', 'Bloqueados', c => c.bloqueado]
  ];

  function telaPrincipal() {
    const ativos7 = clientes.filter(c => c.ultimo_login && Date.now() - new Date(c.ultimo_login) < 7 * 864e5).length;
    const conta = id => clientes.filter(c => status(c).id === id).length;
    const aReceber = clientes.filter(c => ['atrasado', 'vence'].includes(status(c).id)).reduce((s, c) => s + (+c.valor || 0), 0);
    const f = FILTROS.find(x => x[0] === filtro) || FILTROS[0];
    const q = busca.trim().toLowerCase();
    const vis = clientes.filter(f[2]).filter(c => !q || [c.email, c.negocio, c.telefone, c.plano].some(v => String(v || '').toLowerCase().includes(q)));
    raiz.innerHTML = `${avisoBackup()}
      <section class="adm-kpis" aria-label="Resumo">
        <div class="adm-kpi"><div class="rot">Clientes</div><div class="val">${clientes.length}</div><div class="det">${ativos7} entraram nos últimos 7 dias</div></div>
        <div class="adm-kpi ok"><div class="rot">Em dia</div><div class="val">${conta('emdia')}</div><div class="det">pagamento válido por mais de 5 dias</div></div>
        <div class="adm-kpi atencao"><div class="rot">Vencem em 5 dias</div><div class="val">${conta('vence')}</div><div class="det">lembrar antes de atrasar</div></div>
        <div class="adm-kpi ruim"><div class="rot">Atrasados</div><div class="val">${conta('atrasado')}</div><div class="det">${brl(aReceber)} a receber (atrasados e vencendo)</div></div>
        <div class="adm-kpi ouro"><div class="rot">Recebido no mês</div><div class="val">${brl(recebido.total)}</div><div class="det">${recebido.quantidade} pagamento(s) registrado(s)</div></div>
      </section>
      <section class="card">
        <div class="adm-filtros">
          <input class="input" type="search" id="busca" placeholder="Buscar por e-mail, restaurante ou telefone" value="${esc(busca)}" aria-label="Buscar clientes">
          <div class="dir"><button class="btn btn-claro btn-sm" id="atualizar">Atualizar</button><button class="btn btn-claro btn-sm" id="csv">Baixar planilha</button><button class="btn btn-claro btn-sm" data-backup>Cópia de segurança</button></div>
        </div>
        <div class="adm-filtros" role="group" aria-label="Filtrar por situação">
          ${FILTROS.map(([id, rot, fn]) => `<button class="adm-chip" data-filtro="${id}" aria-pressed="${filtro === id}">${rot}<span class="n">${clientes.filter(fn).length}</span></button>`).join('')}
        </div>
        ${vis.length ? `<div class="tabela-wrap"><table class="tabela adm-tabela">
          <thead><tr><th>Restaurante</th><th>Cadastro</th><th>Último acesso</th><th class="dir">Fichas</th><th>Cobrança</th><th>Vencimento</th><th></th></tr></thead>
          <tbody>${vis.map(c => `<tr data-id="${c.user_id}">
            <td><b>${esc(nome(c))}</b>${c.administrador ? ' <span class="selo selo-ouro">admin</span>' : ''}<span class="sub">${esc(c.email)}${c.confirmado ? '' : ' · e-mail não confirmado'}</span></td>
            <td data-rot="Cadastro">${dataBR(c.criado_em)}</td>
            <td data-rot="Último acesso">${relativo(c.ultimo_login)}</td>
            <td data-rot="Fichas" class="dir">${c.fichas}</td>
            <td data-rot="Cobrança">${selo(c)}<span class="sub">${esc(c.plano)}${c.valor != null ? ' · ' + brl(c.valor) : ''}</span></td>
            <td data-rot="Vencimento">${dataBR(c.vence_em)}</td>
            <td data-rot=""><button class="btn btn-claro btn-sm" data-abrir="${c.user_id}">Abrir</button></td>
          </tr>`).join('')}</tbody></table></div>`
        : `<p class="adm-vazio">${clientes.length ? 'Nenhum cliente neste filtro.' : 'Ainda não há clientes cadastrados.'}</p>`}
      </section>`;
    const b = $('#busca'); b.addEventListener('input', () => { busca = b.value; const pos = b.selectionStart; telaPrincipal(); const nb = $('#busca'); nb.focus(); nb.setSelectionRange(pos, pos); });
  }

  raiz.addEventListener('click', async e => {
    const f = e.target.closest('[data-filtro]'); if (f) { filtro = f.dataset.filtro; telaPrincipal(); return; }
    if (e.target.closest('#atualizar')) { await agir(e.target.closest('#atualizar'), carregar); telaPrincipal(); return; }
    if (e.target.closest('#csv')) { baixarCsv(); return; }
    if (e.target.closest('[data-backup]')) { fazerBackup(e.target.closest('[data-backup]')); return; }
    const tr = e.target.closest('[data-abrir], tbody tr[data-id]'); if (tr) abrir(tr.dataset.abrir || tr.dataset.id, 'resumo');
  });

  function baixar(nomeArq, conteudo, tipo) {
    const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
    const a = Object.assign(document.createElement('a'), { href: url, download: nomeArq });
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  function baixarCsv() {
    const col = ['negocio', 'email', 'telefone', 'plano', 'valor', 'vence_em', 'situacao', 'ultimo_pagamento', 'criado_em', 'ultimo_login', 'fichas', 'insumos', 'confirmado', 'bloqueado'];
    const cel = v => { let s = v == null ? '' : String(v); if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(,\d+)?$/.test(s)) s = "'" + s; /* nome de cliente não vira fórmula no Excel */ return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const linhas = clientes.map(c => col.map(k => cel(k === 'situacao' ? status(c).rot : k === 'valor' && c.valor != null ? (+c.valor).toFixed(2).replace('.', ',') : c[k])).join(';'));
    baixar(`clientes-solucoes-ab-${hojeISO()}.csv`, '﻿' + [col.join(';'), ...linhas].join('\n'), 'text/csv;charset=utf-8');
  }

  /* ---------- Janela do cliente ---------- */
  const cli = () => clientes.find(c => c.user_id === aberto);
  const ABAS = [['resumo', 'Resumo'], ['cobranca', 'Cobrança'], ['suporte', 'Suporte'], ['historico', 'Histórico']];

  function abrir(id, novaAba) {
    aberto = id; if (novaAba) aba = novaAba;
    const c = cli(); if (!c) return;
    dlg.innerHTML = `<div class="adm-dlg-cab"><div><h2 id="dlgTit">${esc(nome(c))}</h2><div class="muted">${esc(c.email)} · ${selo(c)}</div></div>
        <button class="btn btn-fantasma btn-sm fechar" data-fechar aria-label="Fechar">✕</button></div>
      <div class="adm-abas" role="tablist">${ABAS.map(([k, r]) => `<button role="tab" data-aba="${k}" aria-selected="${aba === k}">${r}</button>`).join('')}</div>
      <div class="adm-corpo" id="corpo" role="tabpanel"><p class="muted">Carregando…</p></div>`;
    if (!dlg.open) dlg.showModal();
    ({ resumo: abaResumo, cobranca: abaCobranca, suporte: abaSuporte, historico: abaHistorico })[aba](c, $('#corpo', dlg));
  }
  dlg.addEventListener('click', e => {
    if (e.target === dlg || e.target.closest('[data-fechar]')) { dlg.close(); return; }
    const a = e.target.closest('[data-aba]'); if (a) abrir(aberto, a.dataset.aba);
  });
  dlg.addEventListener('close', () => { aberto = null; });
  async function recarregarCliente() { await carregar(); telaPrincipal(); if (aberto && cli()) abrir(aberto); else if (dlg.open) dlg.close(); }

  function abaResumo(c, el) {
    el.innerHTML = `<dl class="adm-fatos">
        <div><dt>Restaurante</dt><dd>${esc(c.negocio || '—')}</dd></div>
        <div><dt>Tipo de cozinha</dt><dd>${esc(c.segmento || '—')}</dd></div>
        <div><dt>Cadastro</dt><dd>${dataHora(c.criado_em)}</dd></div>
        <div><dt>Último acesso</dt><dd>${dataHora(c.ultimo_login)}</dd></div>
        <div><dt>Último salvamento</dt><dd>${dataHora(c.salvo_em)}</dd></div>
        <div><dt>E-mail confirmado</dt><dd>${c.confirmado ? 'Sim' : 'Não'}</dd></div>
        <div><dt>Fichas · insumos · compras</dt><dd>${c.fichas} · ${c.insumos} · ${c.compras}</dd></div>
        <div><dt>Tamanho dos dados</dt><dd>${c.tamanho_kb} KB</dd></div>
        <div><dt>Telefone</dt><dd>${esc(c.telefone || '—')}</dd></div>
      </dl>
      ${c.observacoes ? `<p class="small"><b>Anotações:</b> ${esc(c.observacoes)}</p>` : ''}
      <div class="adm-acoes">
        ${c.telefone ? `<a class="btn btn-ouro btn-sm" target="_blank" rel="noopener" href="${whats(c.telefone, `Olá! Aqui é da Soluções A & B. Tudo certo com o app?`)}">Chamar no WhatsApp</a>` : ''}
        <a class="btn btn-claro btn-sm" href="mailto:${esc(c.email)}?subject=${encodeURIComponent('Soluções A & B')}">Enviar e-mail</a>
        <button class="btn btn-claro btn-sm" id="verFichas" ${c.salvo_em ? '' : 'disabled'}>Ver fichas do cliente</button>
      </div>
      <div id="fichasCli"></div>
      <p class="tiny muted">Abrir as fichas fica registrado no histórico do cliente. Use só para atendimento.</p>`;
    $('#verFichas', el).onclick = e => agir(e.target, async () => {
      const d = await N.rpc('admin_dados', { p_cliente: c.user_id });
      const fichas = (d && d.fichas) || [];
      $('#fichasCli', el).innerHTML = `<div class="adm-secao"><h3>Fichas (${fichas.length})</h3>${fichas.length ? `<ul class="adm-fichas">${fichas.map(f => `<li>${esc(f.nome)}${f.demo ? ' <span class="tiny muted">(exemplo)</span>' : ''}</li>`).join('')}</ul>` : '<p class="muted">Nenhuma ficha.</p>'}</div>`;
    });
  }

  /* Soma meses como o Postgres (31/01 + 1 mês = 28/02) */
  function somarMeses(iso, n) {
    const [a, m, d] = iso.split('-').map(Number);
    const ult = new Date(a, m - 1 + n + 1, 0).getDate();
    const r = new Date(a, m - 1 + n, Math.min(d, ult));
    return `${r.getFullYear()}-${String(r.getMonth() + 1).padStart(2, '0')}-${String(r.getDate()).padStart(2, '0')}`;
  }
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const linkApp = () => new URL('app.html', location.href).href;
  const valorTxt = v => (v != null ? (+v).toFixed(2).replace('.', ',') : '');
  /* Mensagem para o cliente depois do pagamento. ate = novo vencimento (null = sem vencimento) */
  function msgLiberado({ plano, valor, pagoEm, forma, ate }) {
    const prazo = ate ? `até ${dataBR(ate)}` : (/vital/i.test(plano) ? 'sem data de vencimento' : '');
    return `Olá! Recebemos o seu pagamento de ${brl(valor)}${forma ? ' (' + forma + ')' : ''} em ${dataBR(pagoEm)}. ✅\n\n`
      + `Seu acesso à Soluções A & B está liberado no plano ${plano}${prazo ? ', ' + prazo : ''}.\n\n`
      + `Para entrar: ${linkApp()}\n\nObrigado pela confiança!`;
  }
  const msgRecibo = (p, plano) => `Olá! Confirmamos o recebimento de ${brl(p.valor)} em ${dataBR(p.pago_em)}${p.forma ? ' (' + p.forma + ')' : ''}${p.referencia ? ', referente a ' + p.referencia : ''}. Plano: ${plano}.\n\nObrigado! Soluções A & B`;
  let liberado = null; // { cliente, msg }: o último pagamento registrado, para mostrar a mensagem depois de recarregar

  function caixaMensagem(c, msg, titulo, sub) {
    return `<div class="adm-liberado" id="caixaMsg">
        <div class="adm-liberado-cab"><span class="ok-ic" aria-hidden="true">✓</span><div><b>${titulo}</b>${sub ? `<div class="small muted">${sub}</div>` : ''}</div>
          <button class="btn btn-fantasma btn-sm" type="button" data-fechar-msg aria-label="Fechar mensagem">✕</button></div>
        <label class="campo"><span>Mensagem para o cliente (pode editar)</span><textarea class="input" id="txtMsg" rows="6">${esc(msg)}</textarea></label>
        <div class="adm-acoes" style="margin-top:.6rem">
          ${c.telefone ? `<a class="btn btn-ouro btn-sm" id="msgWhats" target="_blank" rel="noopener" href="${whats(c.telefone, msg)}">Enviar no WhatsApp</a>` : ''}
          <button class="btn btn-claro btn-sm" type="button" id="msgCopiar">Copiar mensagem</button>
          ${c.telefone ? '' : '<span class="tiny muted" style="align-self:center">Sem WhatsApp cadastrado: copie e envie por onde preferir.</span>'}
        </div>
      </div>`;
  }
  function ligarMensagem(c, el) {
    const t = $('#txtMsg', el); if (!t) return;
    const w = $('#msgWhats', el);
    t.addEventListener('input', () => { if (w) w.href = whats(c.telefone, t.value); });
    $('#msgCopiar', el).onclick = async () => {
      try { await navigator.clipboard.writeText(t.value); toast('Mensagem copiada.'); }
      catch (e) { t.select(); toast('Selecionei o texto: copie com Ctrl+C.'); }
    };
    $('[data-fechar-msg]', el).onclick = () => { liberado = null; $('#caixaMsg', el).remove(); };
  }

  async function abaCobranca(c, el) {
    const s = status(c);
    const atual = planoDe(c.plano);
    const pago = PLANOS.filter(p => p[1] != null);
    const inicial = atual && atual[1] != null ? atual : pago[0];
    const msgCobranca = c.vence_em ? (s.id === 'atrasado'
      ? `Olá! Aqui é da Soluções A & B. O plano ${c.plano}${c.valor != null ? ' de ' + brl(c.valor) : ''} venceu em ${dataBR(c.vence_em)}. Consegue acertar? Qualquer dúvida, é só responder.`
      : `Olá! Aqui é da Soluções A & B. Passando para lembrar que o plano ${c.plano}${c.valor != null ? ' de ' + brl(c.valor) : ''} vence em ${dataBR(c.vence_em)}.`) : '';
    const situacao = vitalicio(c) ? (c.ultimo_pagamento ? 'sem vencimento' : 'aguardando o pagamento')
      : c.vence_em ? `vence em ${dataBR(c.vence_em)}` : 'sem vencimento cadastrado';
    el.innerHTML = `
      ${liberado && liberado.cliente === c.user_id ? caixaMensagem(c, liberado.msg, liberado.tit || 'Pagamento registrado e acesso liberado', 'Agora avise o cliente:') : ''}
      <div class="adm-situacao">
        <div><span class="rot">Plano atual</span><span><b>${esc(c.plano || 'Grátis (teste)')}</b>${c.valor != null ? ` · ${brl(c.valor)}` : ''}</span></div>
        <div><span class="rot">Situação</span>${selo(c)} <span class="small muted">${esc(situacao)}</span></div>
        <div><span class="rot">Último pagamento</span><b>${c.ultimo_pagamento ? dataBR(c.ultimo_pagamento) : '—'}</b></div>
        ${c.telefone && msgCobranca && s.id !== 'emdia' ? `<a class="btn btn-claro btn-sm" target="_blank" rel="noopener" href="${whats(c.telefone, msgCobranca)}">${s.id === 'atrasado' ? 'Cobrar no WhatsApp' : 'Lembrar no WhatsApp'}</a>` : ''}
      </div>

      <div class="adm-secao"><h3>Registrar pagamento</h3>
        <form class="adm-form" id="fPag">
          <fieldset class="todo adm-planos"><legend class="rot">Plano pago</legend>
            ${pago.map(p => `<label class="adm-plano"><input type="radio" name="plano" value="${esc(p[0])}" ${p === inicial ? 'checked' : ''}><span><b>${esc(p[0])}</b><span class="sub">${brl(p[1])}${p[2] === 1 ? ' por mês' : p[2] === 12 ? ' por ano' : ' uma vez'}</span></span></label>`).join('')}
          </fieldset>
          <label class="campo"><span>Valor recebido (R$)</span><input class="input" name="valor" inputmode="decimal" required value="${valorTxt(inicial[1])}"></label>
          <label class="campo"><span>Data do pagamento</span><input class="input" type="date" name="data" required value="${hojeISO()}"></label>
          <label class="campo"><span>Forma</span><select class="input" name="forma"><option>Pix</option><option>Dinheiro</option><option>Cartão</option><option>Boleto</option><option>Transferência</option><option>Outro</option></select></label>
          <label class="campo"><span>Libera por (meses)</span><input class="input" type="number" name="meses" min="0" max="24" value="${inicial[2]}"></label>
          <label class="campo"><span>WhatsApp do cliente</span><input class="input" name="telefone" inputmode="tel" value="${esc(c.telefone || '')}" placeholder="(16) 99999-9999"></label>
          <label class="campo"><span>Referência</span><input class="input" name="ref" maxlength="120"></label>
          <p class="todo adm-previa" id="previa" aria-live="polite"></p>
          <div class="todo"><button class="btn btn-ouro" type="submit">Registrar pagamento e liberar</button></div>
        </form>
      </div>

      <div class="adm-secao"><h3>Trocar de plano</h3><p class="small muted" style="margin:-.3rem 0 .7rem">Sem registrar pagamento: para cortesia, teste, mudança de plano ou voltar ao grátis.</p>
        <form class="adm-form" id="fTroca">
          <fieldset class="todo adm-planos q4"><legend class="rot">Novo plano</legend>
            ${PLANOS.map(p => `<label class="adm-plano"><input type="radio" name="plano" value="${esc(p[0])}" ${(atual ? p === atual : p[1] == null) ? 'checked' : ''}><span><b>${esc(p[0].replace(' (teste)', ''))}${p === atual ? ' <span class="adm-atual">atual</span>' : ''}</b><span class="sub">${p[1] == null ? 'sem cobrança' : brl(p[1]) + (p[2] === 1 ? ' por mês' : p[2] === 12 ? ' por ano' : ' uma vez')}</span></span></label>`).join('')}
          </fieldset>
          <label class="campo"><span>Vencimento</span><select class="input" name="modo"></select></label>
          <label class="campo" id="campoData" hidden><span>Data do vencimento</span><input class="input" type="date" name="data"></label>
          <label class="campo"><span>Valor do plano (R$)</span><input class="input" name="valor" inputmode="decimal" placeholder="0,00"></label>
          <p class="todo adm-previa" id="previaTroca" aria-live="polite"></p>
          <div class="todo"><button class="btn btn-primario" type="submit">Trocar plano</button></div>
        </form>
      </div>

      <div class="adm-secao"><h3>Pagamentos</h3><div id="pags"><p class="muted">Carregando…</p></div></div>

      <details class="adm-secao adm-manual"><summary><h3>Outros ajustes</h3><span class="small muted">Mudar só o vencimento, o WhatsApp, as anotações ou cancelar a assinatura.</span></summary>
        <form class="adm-form" id="fAss" style="margin-top:.8rem">
          <label class="campo"><span>Próximo vencimento</span><input class="input" type="date" name="vence" value="${c.vence_em || ''}"></label>
          <label class="campo"><span>WhatsApp do cliente</span><input class="input" name="telefone" inputmode="tel" value="${esc(c.telefone || '')}" placeholder="(16) 99999-9999"></label>
          <label class="campo todo"><span>Anotações (o cliente não vê)</span><input class="input" name="obs" value="${esc(c.observacoes || '')}" maxlength="500" placeholder="Ex.: paga todo dia 10 por Pix"></label>
          <label class="campo todo" style="flex-direction:row;gap:.5rem;align-items:center"><input type="checkbox" name="cancelado" ${c.cancelado ? 'checked' : ''}> <span>Assinatura cancelada</span></label>
          <div class="todo"><button class="btn btn-primario btn-sm" type="submit">Salvar cobrança</button></div>
        </form>
      </details>`;
    ligarMensagem(c, el);
    const num = v => { const t = String(v || '').trim(); if (!t) return null; const n = +t.replace(/\./g, '').replace(',', '.'); return isFinite(n) ? n : NaN; };

    /* ---- Registrar pagamento ---- */
    const f = $('#fPag', el);
    let refManual = false;
    const plano = () => planoDe((f.querySelector('[name=plano]:checked') || {}).value);
    const refAuto = () => {
      const p = plano(), d = f.data.value; if (!p || !d) return '';
      const [a, m] = d.split('-').map(Number), meses = Math.max(0, +f.meses.value || 0);
      if (!meses) return p[0];
      if (meses === 1) return `${p[0]} · ${MESES[m - 1]}/${a}`;
      return `${p[0]} · ${meses} meses a partir de ${dataBR(d)}`;
    };
    /* Mesma conta do banco: o vencimento avança a partir dele, ou da data do pagamento se já passou */
    const novoVence = () => {
      const meses = Math.max(0, +f.meses.value || 0), d = f.data.value;
      if (!meses || !d) return vitalicio({ plano: plano() && plano()[0] }) ? null : (c.vence_em || null);
      return somarMeses(!c.vence_em || c.vence_em < d ? d : c.vence_em, meses);
    };
    const previa = () => {
      if (!refManual) f.ref.value = refAuto();
      const p = plano(), ate = novoVence(), v = num(f.valor.value);
      const prazo = ate ? `acesso liberado até <b>${dataBR(ate)}</b>` : (p && /vital/i.test(p[0]) ? 'acesso liberado <b>sem vencimento</b>' : 'o vencimento não muda');
      const base = ate && c.vence_em && c.vence_em >= f.data.value && +f.meses.value > 0 ? ` <span class="muted">(soma ${f.meses.value} ${+f.meses.value === 1 ? 'mês' : 'meses'} ao vencimento atual, ${dataBR(c.vence_em)})</span>` : '';
      $('#previa', el).innerHTML = p ? `Ao registrar: <b>${brl(v)}</b> no plano <b>${esc(p[0])}</b>, ${prazo}.${base}` : '';
    };
    f.addEventListener('change', e => {
      if (e.target.name === 'plano') { const p = plano(); if (p) { f.valor.value = valorTxt(p[1]); f.meses.value = p[2]; } }
      previa();
    });
    f.addEventListener('input', e => { if (e.target.name === 'ref') refManual = !!e.target.value.trim(); else previa(); });
    previa();
    f.onsubmit = e => {
      e.preventDefault();
      const p = plano(), valor = num(f.valor.value), meses = Math.max(0, +f.meses.value || 0);
      if (!p) { toast('Escolha o plano.', true); return; }
      if (valor == null || Number.isNaN(valor) || valor < 0) { toast('Digite o valor recebido.', true); f.valor.focus(); return; }
      if (!f.data.value) { toast('Escolha a data do pagamento.', true); f.data.focus(); return; }
      agir(f.querySelector('[type=submit]'), async () => {
        const ehVital = /vital/i.test(p[0]);
        /* 1) plano, valor e WhatsApp do cliente; reativa se estava cancelada */
        await N.rpc('admin_salvar_assinatura', { p_cliente: c.user_id, p_plano: p[0], p_valor: p[1], p_vence: ehVital ? null : (c.vence_em || null), p_telefone: f.telefone.value, p_observacoes: c.observacoes || '', p_cancelado: false });
        /* 2) o pagamento, que empurra o vencimento */
        const novo = await N.rpc('admin_registrar_pagamento', { p_cliente: c.user_id, p_valor: valor, p_pago_em: f.data.value, p_forma: f.forma.value, p_referencia: f.ref.value, p_meses: ehVital ? 0 : meses });
        liberado = { cliente: c.user_id, msg: msgLiberado({ plano: p[0], valor, pagoEm: f.data.value, forma: f.forma.value, ate: ehVital ? null : novo }) };
        await recarregarCliente();
        toast(`Pagamento de ${brl(valor)} registrado.${!ehVital && novo ? ' Liberado até ' + dataBR(novo) + '.' : ''}`);
      });
    };

    /* ---- Trocar de plano (sem pagamento) ---- */
    const ft = $('#fTroca', el);
    const planoT = () => planoDe((ft.querySelector('[name=plano]:checked') || {}).value);
    const opcoes = () => {
      const p = planoT(); if (!p) return;
      const ops = [];
      if (p[2] > 0 && c.vence_em) ops.push(['manter', `Manter o atual (${dataBR(c.vence_em)})`]);
      if (p[2] > 0) ops.push(['liberar', `Liberar por ${p[2] === 1 ? '1 mês' : p[2] + ' meses'} a partir de hoje`]);
      ops.push(['sem', 'Sem vencimento']);
      ops.push(['data', 'Escolher a data']);
      ft.modo.innerHTML = ops.map(([v, r]) => `<option value="${v}">${r}</option>`).join('');
      ft.modo.value = ops[0][0];
      ft.valor.value = valorTxt(p[1]);
    };
    const venceT = () => {
      const p = planoT(), m = ft.modo.value;
      if (m === 'manter') return c.vence_em;
      if (m === 'liberar') return somarMeses(hojeISO(), p[2]);
      if (m === 'data') return ft.data.value || null;
      return null;
    };
    const previaT = () => {
      const p = planoT(); if (!p) return;
      $('#campoData', el).hidden = ft.modo.value !== 'data';
      const v = num(ft.valor.value), ate = venceT();
      const mesmo = p === atual && (ate || null) === (c.vence_em || null) && (v == null ? c.valor == null : +v === +c.valor) && !c.cancelado;
      $('#previaTroca', el).innerHTML = mesmo ? 'Nada muda: o cliente já está assim.'
        : `Vai ficar: plano <b>${esc(p[0])}</b>${v != null && !Number.isNaN(v) ? ` (${brl(v)})` : ''}, ${ate ? `acesso até <b>${dataBR(ate)}</b>` : '<b>sem vencimento</b>'}${c.cancelado ? ', assinatura reativada' : ''}. Nenhum pagamento é registrado.`;
      ft.querySelector('[type=submit]').disabled = mesmo;
    };
    ft.addEventListener('change', e => { if (e.target.name === 'plano') opcoes(); previaT(); });
    ft.addEventListener('input', previaT);
    opcoes(); previaT();
    ft.onsubmit = e => {
      e.preventDefault();
      const p = planoT(), v = num(ft.valor.value), ate = venceT();
      if (Number.isNaN(v) || (v != null && v < 0)) { toast('Confira o valor do plano.', true); ft.valor.focus(); return; }
      if (ft.modo.value === 'data' && !ate) { toast('Escolha a data do vencimento.', true); ft.data.focus(); return; }
      agir(ft.querySelector('[type=submit]'), async () => {
        await N.rpc('admin_salvar_assinatura', { p_cliente: c.user_id, p_plano: p[0], p_valor: v, p_vence: ate, p_telefone: c.telefone || '', p_observacoes: c.observacoes || '', p_cancelado: false });
        const nomeP = p[0].replace(' (teste)', '');
        liberado = { cliente: c.user_id, tit: 'Plano alterado', msg: `Olá! Seu plano na Soluções A & B agora é o ${nomeP}${ate ? ', com acesso liberado até ' + dataBR(ate) : (/vital/i.test(p[0]) ? ', sem data de vencimento' : '')}.\n\nPara entrar: ${linkApp()}\n\nQualquer dúvida, é só responder.` };
        await recarregarCliente();
        toast(`Plano trocado para ${nomeP}.`);
      });
    };

    /* ---- Editar à mão ---- */
    const fa = $('#fAss', el);
    fa.onsubmit = e => {
      e.preventDefault();
      agir(fa.querySelector('[type=submit]'), async () => {
        await N.rpc('admin_salvar_assinatura', { p_cliente: c.user_id, p_plano: c.plano, p_valor: c.valor, p_vence: fa.vence.value || null, p_telefone: fa.telefone.value, p_observacoes: fa.obs.value, p_cancelado: fa.cancelado.checked });
        await recarregarCliente();
      }, 'Cobrança salva.');
    };

    /* ---- Lista de pagamentos ---- */
    try {
      const pags = await N.rpc('admin_pagamentos', { p_cliente: c.user_id });
      if (!el.isConnected) return;
      $('#pags', el).innerHTML = pags.length ? `<ul class="adm-lista">${pags.map((p, i) => `<li><span><b>${brl(p.valor)}</b> · ${dataBR(p.pago_em)}${p.forma ? ' · ' + esc(p.forma) : ''}${p.referencia ? `<br><span class="sub">${esc(p.referencia)}</span>` : ''}</span>
          <span class="adm-acoes" style="margin:0"><button class="btn btn-claro btn-sm" data-recibo="${i}">Recibo</button><button class="btn btn-fantasma btn-sm" data-apagar-pag="${p.id}" data-valor="${p.valor}">Apagar</button></span></li>`).join('')}</ul>` : '<p class="muted">Nenhum pagamento registrado.</p>';
      el.querySelectorAll('[data-recibo]').forEach(b => b.onclick = () => {
        const p = pags[+b.dataset.recibo];
        const velha = $('#caixaMsg', el); if (velha) velha.remove();
        el.insertAdjacentHTML('afterbegin', caixaMensagem(c, msgRecibo(p, c.plano || 'Grátis (teste)'), `Recibo de ${brl(p.valor)} · ${dataBR(p.pago_em)}`, 'Mensagem de confirmação para mandar ao cliente:'));
        ligarMensagem(c, el); el.scrollTop = 0;
      });
      el.querySelectorAll('[data-apagar-pag]').forEach(b => b.onclick = async () => {
        if (!(await confirmar({ titulo: 'Apagar pagamento?', texto: `O pagamento de <b>${brl(b.dataset.valor)}</b> sai da lista. O vencimento não muda sozinho: ajuste em "Editar a cobrança à mão" se precisar.`, botao: 'Apagar pagamento', perigo: true }))) return;
        agir(b, async () => { await N.rpc('admin_apagar_pagamento', { p_id: +b.dataset.apagarPag }); await recarregarCliente(); }, 'Pagamento apagado.');
      });
    } catch (e) { if (el.isConnected) $('#pags', el).innerHTML = `<p class="muted">${esc(e.message)}</p>`; }
  }

  async function abaSuporte(c, el) {
    const euMesmo = N.usuario && c.user_id === N.usuario.id;
    el.innerHTML = `<div class="adm-ferramentas">
      <div class="adm-ferramenta"><p><b>Abrir a conta no app (modo suporte)</b>Abre as fichas do cliente no app, sem precisar da senha dele, para importar uma planilha ou arrumar algo. O que você mudar é salvo na conta dele; a versão anterior fica guardada e o acesso fica registrado.</p>${euMesmo ? '<button class="btn btn-claro btn-sm" disabled title="É a sua própria conta">Abrir no modo suporte</button>' : `<a class="btn btn-primario btn-sm" target="_blank" rel="noopener" href="app.html?suporte=${encodeURIComponent(c.user_id)}">Abrir no modo suporte</a>`}</div>
      <div class="adm-ferramenta"><p><b>Esqueceu a senha</b>Envia para ${esc(c.email)} um link para criar uma senha nova.</p><button class="btn btn-claro btn-sm" id="tSenha">Enviar link de nova senha</button></div>
      ${c.confirmado ? '' : `<div class="adm-ferramenta"><p><b>Não recebeu a confirmação</b>Envia de novo o e-mail de confirmação, ou confirme você mesmo se já conferiu que o e-mail é da pessoa.</p><span class="adm-acoes" style="margin:0"><button class="btn btn-claro btn-sm" id="tReenviar">Reenviar e-mail</button><button class="btn btn-claro btn-sm" id="tConfirmar">Confirmar agora</button></span></div>`}
      <div class="adm-ferramenta"><p><b>Cópia dos dados</b>Baixa um arquivo com tudo o que o cliente salvou (fichas, compras, configurações).</p><button class="btn btn-claro btn-sm" id="tBackup" ${c.salvo_em ? '' : 'disabled'}>Baixar cópia</button></div>
      <div class="adm-ferramenta"><p><b>Apagou algo sem querer</b>Volte os dados para uma versão anterior. O app guarda uma versão a cada 3 horas de uso, até 15.</p><button class="btn btn-claro btn-sm" id="tVersoes">Ver versões</button></div>
      <div id="versoes"></div>
      <div class="adm-ferramenta ${c.bloqueado ? '' : 'perigo'}"><p><b>${c.bloqueado ? 'Acesso bloqueado' : 'Bloquear acesso'}</b>${c.bloqueado ? 'O cliente não consegue entrar. Os dados continuam guardados.' : 'Impede o cliente de entrar (por exemplo, por falta de pagamento). Os dados não são apagados.'}</p><button class="btn ${c.bloqueado ? 'btn-claro' : 'btn-perigo'} btn-sm" id="tBloq" ${euMesmo ? 'disabled title="Não dá para bloquear a própria conta"' : ''}>${c.bloqueado ? 'Desbloquear' : 'Bloquear'}</button></div>
      <div class="adm-ferramenta perigo"><p><b>Apagar cliente</b>Apaga a conta, as fichas, as versões e os pagamentos registrados. Não tem como desfazer.</p><button class="btn btn-perigo btn-sm" id="tApagar" ${euMesmo ? 'disabled title="Para apagar a própria conta, use Configurações no app"' : ''}>Apagar cliente</button></div>
    </div>`;
    $('#tSenha', el).onclick = e => agir(e.target, async () => { await N.recuperar(c.email); await N.rpc('admin_registrar', { p_cliente: c.user_id, p_acao: 'enviou link de nova senha' }); }, 'Link de nova senha enviado.');
    if ($('#tReenviar', el)) $('#tReenviar', el).onclick = e => agir(e.target, async () => { await N.reenviarConfirmacao(c.email); await N.rpc('admin_registrar', { p_cliente: c.user_id, p_acao: 'reenviou a confirmação' }); }, 'E-mail de confirmação reenviado.');
    if ($('#tConfirmar', el)) $('#tConfirmar', el).onclick = async e => {
      if (!(await confirmar({ titulo: 'Confirmar o e-mail?', texto: `Confirme só se tiver certeza de que <b>${esc(c.email)}</b> é da pessoa que falou com você.`, botao: 'Confirmar e-mail' }))) return;
      agir(e.target, async () => { await N.rpc('admin_confirmar_email', { p_cliente: c.user_id }); await recarregarCliente(); }, 'E-mail confirmado. O cliente já pode entrar.');
    };
    $('#tBackup', el).onclick = e => agir(e.target, async () => {
      const d = await N.rpc('admin_dados', { p_cliente: c.user_id });
      baixar(`backup-${(c.negocio || c.email).replace(/[^\w.-]+/g, '-').toLowerCase()}-${hojeISO()}.json`, JSON.stringify(d, null, 2), 'application/json');
    }, 'Cópia baixada.');
    $('#tVersoes', el).onclick = e => agir(e.target, async () => {
      const vs = await N.rpc('admin_versoes', { p_cliente: c.user_id });
      const box = $('#versoes', el);
      box.innerHTML = vs.length ? `<ul class="adm-lista">${vs.map(v => `<li><span><b>${dataHora(v.versao_de || v.guardado_em)}</b><br><span class="sub">${v.fichas} fichas · ${v.tamanho_kb} KB${v.motivo !== 'automatico' ? ' · ' + esc(v.motivo) : ''}</span></span><button class="btn btn-claro btn-sm" data-restaurar="${v.id}" data-quando="${esc(dataHora(v.versao_de || v.guardado_em))}">Restaurar</button></li>`).join('')}</ul>`
        : '<p class="muted small">Ainda não há versões anteriores. Elas começam a ser guardadas conforme o cliente usa o app.</p>';
      box.querySelectorAll('[data-restaurar]').forEach(b => b.onclick = async () => {
        if (!(await confirmar({ titulo: 'Restaurar esta versão?', texto: `Os dados do cliente voltam para <b>${b.dataset.quando}</b>. A versão atual fica guardada nas versões, então dá para voltar atrás.<br><br>Peça para o cliente <b>fechar o app</b> antes e abrir de novo depois, para não sobrescrever.`, botao: 'Restaurar' }))) return;
        agir(b, async () => { await N.rpc('admin_restaurar_versao', { p_versao: +b.dataset.restaurar }); await recarregarCliente(); }, 'Versão restaurada.');
      });
    });
    $('#tBloq', el).onclick = async e => {
      const bloquear = !c.bloqueado;
      if (bloquear && !(await confirmar({ titulo: 'Bloquear o acesso?', texto: `<b>${esc(c.email)}</b> não vai conseguir entrar até você desbloquear. Se o app estiver aberto, a pessoa sai em até 1 hora.`, botao: 'Bloquear', perigo: true }))) return;
      agir(e.target, async () => { await N.rpc('admin_bloquear', { p_cliente: c.user_id, p_bloquear: bloquear }); await recarregarCliente(); }, bloquear ? 'Acesso bloqueado.' : 'Acesso liberado.');
    };
    $('#tApagar', el).onclick = async e => {
      if (!(await confirmar({ titulo: 'Apagar o cliente?', texto: `A conta <b>${esc(c.email)}</b> e todos os dados dela serão apagados para sempre. Baixe uma cópia antes, se precisar.`, botao: 'Apagar para sempre', perigo: true, digitar: c.email }))) return;
      agir(e.target, async () => { await N.rpc('admin_apagar_cliente', { p_cliente: c.user_id }); await recarregarCliente(); }, 'Cliente apagado.');
    };
  }

  async function abaHistorico(c, el) {
    try {
      const h = await N.rpc('admin_historico', { p_cliente: c.user_id });
      if (!el.isConnected) return;
      el.innerHTML = `<p class="small muted">Tudo o que um administrador fez nesta conta.</p>` + (h.length ? `<ul class="adm-lista">${h.map(x => `<li><span><b>${esc(x.acao)}</b><br><span class="sub">${dataHora(x.em)} · ${esc(x.admin_email || '—')}</span></span></li>`).join('')}</ul>` : '<p class="muted">Nenhuma ação registrada.</p>');
    } catch (e) { el.innerHTML = `<p class="muted">${esc(e.message)}</p>`; }
  }

  /* ---------- Entrada ---------- */
  function topo() {
    $('#topoDir').innerHTML = N.usuario ? `<span>${esc(N.usuario.email)}</span><a class="btn btn-claro btn-sm" href="app.html">Abrir o app</a><button class="btn btn-fantasma btn-sm" id="sair" style="color:#fff">Sair</button>` : '';
    const s = $('#sair'); if (s) s.onclick = async () => { await N.sair(); location.reload(); };
  }
  (async () => {
    if (!N.ativo) { raiz.innerHTML = '<div class="adm-aviso card"><h1>Contas desligadas</h1><p>Preencha assets/js/nuvem-config.js para usar a administração.</p></div>'; return; }
    const u = await N.sessao();
    topo();
    if (!u) { raiz.innerHTML = '<div class="adm-aviso card"><h1>Administração</h1><p>Entre com a conta de administrador.</p><p><a class="btn btn-ouro" href="conta.html?voltar=admin#entrar">Entrar</a></p></div>'; return; }
    if (!(await N.souAdmin())) { raiz.innerHTML = `<div class="adm-aviso card"><h1>Acesso restrito</h1><p>A conta <b>${esc(u.email)}</b> não é de administrador.</p><p><a class="btn btn-claro" href="app.html">Voltar ao app</a></p></div>`; return; }
    try { await carregar(); telaPrincipal(); }
    catch (e) { raiz.innerHTML = `<div class="adm-aviso card"><h1>Não foi possível carregar</h1><p>${esc(e.message)}</p><p><button class="btn btn-claro" data-recarregar>Tentar de novo</button></p></div>`; }
  })();
})();
