/* Soluções A & B · Colar uma lista em texto (do WhatsApp, do bloco de notas, do Excel) e cadastrar de uma vez
 * Insumos: uma linha por produto, com nome, preço e unidade ("Salmão 72,90 kg", "Arroz; 15,90; kg", "Cebola - R$ 5,49/kg").
 * Cardápio: uma linha por prato com o preço ("Temaki de salmão 32,90" ou "Temaki; 32,90; 36,90" para salão e delivery);
 * uma linha sem preço vira a categoria dos pratos de baixo. Tudo aparece para revisar antes de salvar; nada é apagado.
 */
(function () {
  window.FT = window.FT || {};
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const UNID = u => { u = norm(u); if (/^(kg|kilo|quilo|quilos)$/.test(u)) return 'kg'; if (/^(l|lt|litro|litros)$/.test(u)) return 'L'; return 'un'; };
  const paraNum = t => { t = String(t).trim(); if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); return parseFloat(t); };

  /* Separa uma linha em nome e números. Aceita ; | tab e, numa linha de planilha (CSV), a vírgula. */
  function partes(linha) {
    let l = linha.replace(/^\s*(?:[-•*–>]+|\d{1,3}[.)])\s*/, '').trim();
    if (/[;\t|]/.test(l)) return l.split(/[;\t|]/).map(x => x.trim()).filter(Boolean);
    if (/^[^,]*[^\d\s,]\s*,\s*\d+(?:\.\d{1,2})?\s*(?:,|$)/.test(l)) return l.split(',').map(x => x.trim()).filter(Boolean);
    return [l];
  }
  const UN_PAL = /^(kg|kilo|quilo|quilos|l|lt|litro|litros|un|und|unid|unidade|unidades|pct|pacote|cx|caixa|dz|duzia)$/i;
  const NUM = /^(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)$/;
  const SEP = /^(-|–|:|=|\||\/|por|r\$|cada|o|a)$/i;
  /* Lê de trás para frente: [unidade] preço [preço] [separadores]. O resto é o nome.
   * Assim "Coca-cola 2L 9,90" fica com o nome "Coca-cola 2L", e "Azeite 500 ml - 29,90" com "Azeite 500 ml". */
  function lerLinha(linha) {
    const ps = partes(linha);
    let nome, precos = [], un = null;
    if (ps.length > 1) {
      nome = ps[0];
      ps.slice(1).forEach(p => { const t = p.replace(/r\$\s*/i, '').replace(/^\//, '').trim(); const m = t.match(/^(\d[\d.,]*)\s*(?:\/?\s*([a-z]+))?$/i);
        if (UN_PAL.test(t)) un = UNID(t); else if (m && NUM.test(m[1])) { precos.push(paraNum(m[1])); if (m[2] && UN_PAL.test(m[2])) un = UNID(m[2]); } });
    } else {
      const tok = ps[0].replace(/(\d)\s*\/\s*([a-z]+)\b/gi, '$1 /$2').replace(/r\$\s*(?=\d)/gi, 'R$ ').split(/\s+/);
      let k = tok.length, estado = 0;
      while (k > 0) {
        const t = tok[k - 1].replace(/[:;,]+$/, ''), sem = t.replace(/^\//, '');
        if (estado === 0 && UN_PAL.test(sem)) { un = UNID(sem); estado = 1; k--; continue; }
        if (estado === 1 && /^(o|a|por|cada|\/)$/i.test(t)) { k--; continue; }
        if (estado <= 2 && NUM.test(t) && precos.length < 2) { precos.unshift(paraNum(t)); estado = 2; k--; continue; }
        if (estado >= 2 && (SEP.test(t) || t === '')) { estado = 3; k--; continue; }
        break;
      }
      if (!precos.length) { un = null; k = tok.length; }
      nome = tok.slice(0, k).join(' ');
    }
    nome = String(nome || '').replace(/[\s\-–:=|/]+$/, '').trim();
    return { nome: nome.slice(0, 120), precos: precos.filter(v => isFinite(v) && v >= 0), un };
  }

  function interpretar(texto, tipo) {
    const linhas = String(texto || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean).slice(0, 500);
    const S = FT.store.get(); const res = []; let categoria = '';
    const existeIns = new Set(S.insumos.map(i => norm(i.nome))), existeF = new Set(S.fichas.map(f => norm(f.nome)));
    const vistos = new Set();
    linhas.forEach(l => {
      const r = lerLinha(l);
      if (!r.nome) return;
      if (/^(nome|insumo|produto|item|prato)\b/i.test(r.nome) && !r.precos.length) return; // cabeçalho de planilha
      if (tipo === 'cardapio' && !r.precos.length) { categoria = r.nome.replace(/[:\-–]+$/, '').trim(); return; }
      const k = norm(r.nome); const repetido = vistos.has(k); vistos.add(k);
      const existe = tipo === 'insumos' ? existeIns.has(k) : existeF.has(k);
      res.push(tipo === 'insumos'
        ? { nome: r.nome, preco: r.precos.length ? r.precos[r.precos.length - 1] : null, un: r.un || (/\d\s*(ml|l|g|kg)\b|lata|garrafa|pacote|caixa|sacola|embalagem|pote|copo|hashi|ovo|p[aã]o\b/i.test(r.nome) ? 'un' : 'kg'), semUn: !r.un, existe, repetido, ok: !existe && !repetido }
        : { nome: r.nome, salao: r.precos[0] != null ? r.precos[0] : null, delivery: r.precos[1] != null ? r.precos[1] : null, categoria: categoria || 'Cardápio', existe, repetido, ok: !existe && !repetido });
    });
    return res;
  }

  const EX = {
    insumos: 'Salmão inteiro 72,90 kg\nArroz japonês 15,90 kg\nCream cheese; 44,90; kg\nAlga nori - R$ 0,95 un\nShoyu 17,90 litro',
    cardapio: 'Temakis\nTemaki de salmão 32,90 36,90\nTemaki de atum 34,90\nBebidas\nRefrigerante lata 7,00'
  };

  async function abrir(tipo) {
    tipo = tipo === 'cardapio' ? 'cardapio' : 'insumos';
    const A = FT.app, esc = A.esc, n2 = A.n2, store = FT.store, fmt = FT.fmt;
    if (!store.get()) { A.toast('Abra o app e escolha o tipo de cozinha antes.'); return; }
    let itens = [];
    const ehIns = () => tipo === 'insumos';
    const tabela = () => {
      if (!itens.length) return '<p class="small muted" style="margin:.4rem 0 0">Cole a lista acima. Os itens aparecem aqui para você conferir antes de salvar.</p>';
      const n = itens.filter(x => x.ok).length;
      return `<p class="small" style="margin:.6rem 0 .3rem"><b>${n}</b> de ${itens.length} ${ehIns() ? 'insumos' : 'pratos'} marcados para salvar. Confira e corrija o que precisar.</p>
        <div class="tabela-wrap colar-tab"><table class="tabela num"><thead><tr><th></th><th>Nome</th>${ehIns() ? '<th class="dir">Preço</th><th>Por</th>' : '<th class="dir">Salão</th><th class="dir">Delivery</th><th>Categoria</th>'}</tr></thead><tbody>
        ${itens.map((x, k) => `<tr class="${x.ok ? '' : 'colar-fora'}"><td><input type="checkbox" data-k="${k}" data-c="ok" ${x.ok ? 'checked' : ''} aria-label="Salvar ${esc(x.nome)}"></td>
          <td><input class="input" data-k="${k}" data-c="nome" value="${esc(x.nome)}" aria-label="Nome">${x.existe ? '<span class="tiny cor-atencao">já existe no app</span>' : x.repetido ? '<span class="tiny cor-atencao">repetido na lista</span>' : ''}</td>
          ${ehIns()
            ? `<td class="dir"><input class="input num" inputmode="decimal" data-k="${k}" data-c="preco" value="${x.preco != null ? esc(n2(x.preco)) : ''}" aria-label="Preço"></td><td><select class="input" data-k="${k}" data-c="un" aria-label="Unidade de compra">${['kg', 'L', 'un'].map(u => `<option ${u === x.un ? 'selected' : ''}>${u}</option>`).join('')}</select>${x.semUn ? '<span class="tiny muted">confira</span>' : ''}</td>`
            : `<td class="dir"><input class="input num" inputmode="decimal" data-k="${k}" data-c="salao" value="${x.salao != null ? esc(n2(x.salao)) : ''}" aria-label="Preço no salão"></td><td class="dir"><input class="input num" inputmode="decimal" data-k="${k}" data-c="delivery" value="${x.delivery != null ? esc(n2(x.delivery)) : ''}" aria-label="Preço no delivery"></td><td><input class="input" data-k="${k}" data-c="categoria" value="${esc(x.categoria)}" aria-label="Categoria"></td>`}
        </tr>`).join('')}</tbody></table></div>`;
    };
    const corpo = `<div class="colar-tipo" role="group" aria-label="O que você vai colar">
        <button type="button" class="btn btn-sm ${ehIns() ? 'btn-primario' : 'btn-claro'}" data-tipo="insumos">Insumos e preços</button>
        <button type="button" class="btn btn-sm ${ehIns() ? 'btn-claro' : 'btn-primario'}" data-tipo="cardapio">Cardápio</button></div>
      <p class="small" id="colAjuda" style="margin:.6rem 0 .4rem"></p>
      <textarea class="input" id="colTxt" rows="6" spellcheck="false" aria-labelledby="colAjuda"></textarea>
      <div id="colPrev" aria-live="polite"></div>`;
    const ajuda = () => ehIns()
      ? 'Cole um insumo por linha com o <b>preço</b> e a <b>unidade</b> (kg, L ou un). Pode vir do WhatsApp, do bloco de notas ou do Excel.'
      : 'Cole um prato por linha com o <b>preço</b>. Dois preços = salão e delivery. Uma linha sem preço vira a <b>categoria</b> dos pratos de baixo. Os ingredientes você coloca depois, em cada ficha.';
    const ok = await A.modal({
      titulo: 'Colar lista',
      corpo,
      acoes: [{ rotulo: 'Cancelar', classe: 'btn-claro', valor: null }, { rotulo: 'Salvar', classe: 'btn-primario', valor: 'ok', submit: true }],
      aoAbrir: dlg => {
        const txt = dlg.querySelector('#colTxt'), prev = dlg.querySelector('#colPrev');
        const atualizar = () => { itens = interpretar(txt.value, tipo); prev.innerHTML = tabela(); };
        const trocar = t => { tipo = t; dlg.querySelectorAll('[data-tipo]').forEach(b => { b.classList.toggle('btn-primario', b.dataset.tipo === t); b.classList.toggle('btn-claro', b.dataset.tipo !== t); }); dlg.querySelector('#colAjuda').innerHTML = ajuda(); txt.placeholder = 'Exemplo:\n' + EX[t]; atualizar(); };
        trocar(tipo);
        txt.addEventListener('input', atualizar);
        dlg.querySelector('.colar-tipo').addEventListener('click', e => { const b = e.target.closest('[data-tipo]'); if (b) trocar(b.dataset.tipo); });
        prev.addEventListener('input', e => { const t = e.target, x = itens[+t.dataset.k]; if (!x) return; const c = t.dataset.c;
          if (c === 'ok') { x.ok = t.checked; t.closest('tr').classList.toggle('colar-fora', !t.checked); const p = prev.querySelector('p b'); if (p) p.textContent = itens.filter(y => y.ok).length; }
          else if (c === 'nome' || c === 'categoria' || c === 'un') x[c] = t.value;
          else { const v = fmt.parse(t.value); x[c] = v >= 0 ? v : null; } });
        prev.addEventListener('change', e => { if (e.target.dataset.c === 'un') itens[+e.target.dataset.k].un = e.target.value; });
        setTimeout(() => txt.focus(), 50);
      },
      aoConfirmar: () => {
        const sel = itens.filter(x => x.ok && x.nome.trim());
        if (!sel.length) { A.toast('Cole a lista e deixe marcado pelo menos um item.', 'aviso'); return false; }
      }
    });
    if (ok !== 'ok') return;
    const S = store.get(), sel = itens.filter(x => x.ok && x.nome.trim());
    if (tipo === 'insumos') {
      const novos = sel.map(x => ({ id: store.uid('ins'), nome: x.nome.trim(), tipo: /sacola|embalagem|caixa|pote|hashi|guardanapo|copo|tampa|marmitex|talher/i.test(x.nome) ? 'embalagem' : 'ingrediente', categoria: 'Sem categoria', unidade: x.un, preco: x.preco > 0 ? x.preco : 0, tacoId: null, tacoMatch: 'nenhuma', gUn: null }));
      S.insumos.push(...novos); if (FT.tacoAuto) FT.tacoAuto.aplicar(novos);
      store.save(); A.toast(`${novos.length} insumo${novos.length === 1 ? '' : 's'} cadastrado${novos.length === 1 ? '' : 's'}.${novos.some(i => !i.preco) ? ' Alguns ficaram sem preço: preencha para o custo das fichas sair certo.' : ''}`);
      A.ir('compras/insumos');
    } else {
      const novas = sel.map(x => ({ id: store.uid('fic'), nome: x.nome.trim(), categoria: (x.categoria || 'Cardápio').trim(), emoji: '🍽️', foto: null, rendimento: 1, porcaoDesc: '1 porção', pesoFinal: null,
        precoSalao: x.salao > 0 ? x.salao : null, precoDelivery: x.delivery > 0 ? x.delivery : null, vendasMes: 0, modoPreparo: '', ingredientes: [], embalagens: [] }));
      S.fichas.push(...novas);
      store.save(); A.toast(`${novas.length} prato${novas.length === 1 ? '' : 's'} cadastrado${novas.length === 1 ? '' : 's'}. Agora abra cada um e coloque os ingredientes.`);
      A.ir('fichas');
    }
    A.render();
  }

  FT.colar = { abrir, interpretar, lerLinha };
})();
