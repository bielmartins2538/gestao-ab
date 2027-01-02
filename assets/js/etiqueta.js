/* Soluções A & B · Etiqueta de validade a partir da ficha técnica.
 * Prazos iguais aos do Checklist (Portaria CVS 3/2026, arts. 44 e 63). Se mudar aqui, mude em checklist-cvs3/assets/js/regras.js.
 * O tipo nunca é adivinhado: a pessoa escolhe na primeira vez e a ficha lembra em f.etiqueta = { cat, dias }. */
(function () {
  const TIPOS = {
    cozido: { nome: 'Cozido ou assado, sem pescado', h: 72, cons: 'até 4 °C' },
    carne: { nome: 'Carne ou ave crua', h: 72, cons: 'até 4 °C' },
    temperada: { nome: 'Carne moída, temperada, espeto ou bife rolê', h: 48, cons: 'até 4 °C' },
    pescadocru: { nome: 'Pescado cru', h: 72, cons: 'até 2 °C' },
    pescadocoz: { nome: 'Pescado cozido', h: 24, cons: 'até 2 °C' },
    arroz: { nome: 'Arroz de sushi temperado', h: 8, cons: 'ambiente, protegido', art: 63 },
    frios: { nome: 'Frios e embutidos fatiados', h: 72, cons: 'até 4 °C' },
    maionese: { nome: 'Maionese e misturas com maionese', h: 48, cons: 'até 4 °C' },
    doce: { nome: 'Sobremesa, recheio ou preparo com laticínio', h: 72, cons: 'até 4 °C' },
    horti: { nome: 'Fruta, verdura ou legume lavado ou cortado, suco', h: 72, cons: 'até 5 °C' },
    demais: { nome: 'Outros preparados', h: 72, cons: 'até 4 °C' },
    cong18: { nome: 'Congelado entre −11 e −18 °C', h: 720, cons: 'de −11 a −18 °C' },
    cong19: { nome: 'Congelado abaixo de −18 °C', h: 2160, cons: 'abaixo de −18 °C' }
  };
  const PAPEIS = [['60x40', 'Etiqueta 60 × 40 mm'], ['50x30', 'Etiqueta 50 × 30 mm'], ['outro', 'Outro tamanho de etiqueta'], ['A4', 'Folha A4 comum, para recortar']];
  const GUARDA = 'ft360:etiqueta', DIA = 864e5, MAX = 60;
  const p2 = n => String(n).padStart(2, '0');
  const isoDia = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const isoHora = d => `${isoDia(d)}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
  const fimDoDia = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d, 23, 59); };
  const diasEntre = (a, b) => Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()) - new Date(a.getFullYear(), a.getMonth(), a.getDate())) / DIA);
  const quando = d => `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${p2(d.getFullYear() % 100)} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
  const limite = (cat, em) => new Date(em.getTime() + TIPOS[cat].h * 36e5);
  /* dia escolhido antes do limite vale até o fim desse dia; nunca passa do limite da portaria */
  function validade(cat, em, dia) {
    const lim = limite(cat, em); if (!dia || TIPOS[cat].h < 24) return lim;
    const d = fimDoDia(dia); return d > lim ? lim : d;
  }
  const lerGuarda = () => { try { const g = JSON.parse(localStorage.getItem(GUARDA)); return g && typeof g === 'object' ? g : {}; } catch (e) { return {}; } };
  const mm = (v, min, pad) => { const n = Math.round(parseFloat(String(v).replace(',', '.'))); return n >= min && n <= 150 ? n : pad; };

  /* x: { nome, em, val, cons, qtd, quem, casa }; as medidas internas são em "em" e crescem com o papel */
  function quadro(x, w, h, folga) {
    const esc = FT.app.esc, pe = [x.qtd, x.quem && 'Por ' + x.quem].filter(Boolean).map(esc).join(' · ');
    return `<div class="etq" style="width:${w}mm;height:${h - (folga || 0)}mm;font-size:${(8.5 * Math.min(w / 60, h / 40)).toFixed(2)}pt"><strong>${esc(x.nome)}</strong><p>Preparo ${quando(x.em)}</p><p class="etq-val">Validade <b>${x.val ? quando(x.val) : '--/--/--'}</b></p><p>Conservar ${esc(x.cons || '…')}</p>${pe ? `<p>${pe}</p>` : ''}<p class="etq-casa">${esc(x.casa)}</p></div>`;
  }

  let limpar = null;
  function imprimir(x, papel, n) {
    if (limpar) limpar();
    const a4 = papel === 'A4', [w, h] = a4 ? [60, 40] : papel.split('x').map(Number);
    const area = document.createElement('div'), st = document.createElement('style');
    area.id = 'impressaoEtq'; if (a4) area.className = 'a4'; area.innerHTML = quadro(x, w, h, a4 ? 0 : .5).repeat(n);
    st.textContent = `@media print { @page { size: ${a4 ? 'A4; margin: 10mm' : `${w}mm ${h}mm; margin: 0`}; } }`;
    document.head.append(st); document.body.append(area); document.body.classList.add('imprime-etq');
    limpar = () => { st.remove(); area.remove(); document.body.classList.remove('imprime-etq'); limpar = null; };
    const estas = limpar;
    window.addEventListener('afterprint', () => setTimeout(() => { if (limpar === estas) estas(); }, 1200), { once: true }); // no iPhone o aviso pode chegar antes de a folha ficar pronta
    window.print();
  }
  document.addEventListener('click', e => { if (limpar && e.target.closest('[data-imprimir]')) limpar(); }, true);

  function abrir(f) {
    const { esc, modal, toast, $ } = FT.app, store = FT.store, S = store.get(), g = lerGuarda(), agora = new Date();
    const ja = f.etiqueta && TIPOS[f.etiqueta.cat] ? f.etiqueta : null, casa = S.casas ? store.nomeCasa() : S.cfg.negocio;
    const papel0 = PAPEIS.some(p => p[0] === g.papel) ? g.papel : '60x40';
    const op = (v, n, s) => `<option value="${v}"${s ? ' selected' : ''}>${n}</option>`;
    const campo = (id, rot, html, cls = '', dica = '') => `<div class="campo ${cls}"><label for="${id}">${rot}</label>${html}${dica ? `<span class="ajuda">${dica}</span>` : ''}</div>`;
    const ler = form => {
      const v = id => $('#' + id, form).value.trim(), cat = v('etTipo'), em = new Date(v('etEm')), ok = !isNaN(em);
      const val = cat && ok ? validade(cat, em, v('etVal')) : null, papel = v('etPapel');
      const w = mm(v('etW'), 30, 0), h = mm(v('etH'), 20, 0), n = parseInt(v('etN'), 10);
      let erro = '', foco = '';
      const falta = (t, id) => { if (!erro) { erro = t; foco = id; } };
      if (!v('etNome')) falta('Escreva o nome que vai na etiqueta.', 'etNome');
      if (!cat) falta('Escolha o tipo de preparo para o app calcular a validade.', 'etTipo');
      if (!ok) falta('Informe o dia e a hora do preparo.', 'etEm');
      else if (em > new Date(Date.now() + 6e4)) falta('O preparo não pode ser no futuro.', 'etEm');
      if (val && val <= new Date()) falta('Com essa data o preparo já venceu. Não reetiquete: descarte.', 'etEm');
      if (val && val < em) falta('A validade não pode ser antes do preparo.', 'etVal');
      if (papel === 'outro' && !(w && h)) falta('O tamanho vai de 30 a 150 mm de largura e de 20 a 150 mm de altura.', 'etW');
      if (!(n >= 1 && n <= MAX)) falta(`Imprima de 1 a ${MAX} etiquetas por vez.`, 'etN');
      return { cat, em: ok ? em : agora, val, papel, w, h, n, erro, foco, x: { nome: v('etNome'), em: ok ? em : agora, val, cons: cat ? TIPOS[cat].cons : '', qtd: v('etQtd'), quem: v('etQuem'), casa } };
    };
    return modal({
      titulo: 'Etiqueta de validade',
      corpo: `<div class="campos etq-form">
        ${campo('etNome', 'Nome na etiqueta', `<input class="input" id="etNome" maxlength="60" autocomplete="off" value="${esc(f.nome)}">`, 'todo')}
        ${campo('etTipo', 'Tipo de preparo', `<select class="input" id="etTipo">${op('', 'Escolha…', !ja)}${Object.entries(TIPOS).map(([k, t]) => op(k, t.nome, ja && ja.cat === k)).join('')}</select>`, 'todo', 'Tem mais de um tipo na receita? Escolha o de prazo menor. A ficha lembra a sua escolha.')}
        ${campo('etEm', 'Preparado em', `<input class="input" type="datetime-local" id="etEm" value="${isoHora(agora)}" max="${isoHora(agora)}">`, 'largo')}
        <div class="campo largo" id="etCxVal"><label for="etVal">Usar até o dia</label><input class="input" type="date" id="etVal"><span class="ajuda">Pode ser antes, nunca depois do limite.</span></div>
        ${campo('etQtd', 'Quantidade (opcional)', '<input class="input" id="etQtd" maxlength="20" autocomplete="off" placeholder="Ex.: 500 g">', 'largo')}
        ${campo('etQuem', 'Quem preparou (opcional)', `<input class="input" id="etQuem" maxlength="30" autocomplete="off" value="${esc(typeof g.quem === 'string' ? g.quem : '')}">`, 'largo')}
        ${campo('etPapel', 'Papel', `<select class="input" id="etPapel">${PAPEIS.map(([v, n]) => op(v, n, v === papel0)).join('')}</select>`, 'largo')}
        ${campo('etN', 'Quantas', `<input class="input" type="number" inputmode="numeric" id="etN" min="1" max="${MAX}" value="1">`, 'largo')}
        <div class="todo etq-med" id="etMed" hidden>${campo('etW', 'Largura (mm)', `<input class="input" type="number" inputmode="numeric" id="etW" min="30" max="150" value="${mm(g.w, 30, 80)}">`)}${campo('etH', 'Altura (mm)', `<input class="input" type="number" inputmode="numeric" id="etH" min="20" max="150" value="${mm(g.h, 20, 50)}">`)}</div>
      </div>
      <div class="etq-prev" id="etPrev" aria-live="polite"></div>
      <p class="tiny muted" id="etNorma" style="margin:.6rem 0 0"></p><p class="cor-ruim small" id="etErro" role="alert" style="margin:.4rem 0 0" hidden></p>`,
      acoes: [{ rotulo: 'Cancelar', classe: 'btn-claro', valor: null }, { rotulo: 'Imprimir etiqueta', classe: 'btn-primario', valor: true }],
      aoAbrir(dlg) {
        const val = $('#etVal', dlg);
        const datas = () => { // recalcula o limite; usa o prazo que a ficha já tinha, se for menor
          const cat = $('#etTipo', dlg).value, em = new Date($('#etEm', dlg).value); $('#etCxVal', dlg).hidden = !cat || TIPOS[cat].h < 24;
          if (!cat || isNaN(em)) { val.value = ''; return; }
          const max = isoDia(limite(cat, em)), d = ja && ja.cat === cat && Number.isInteger(ja.dias) && ja.dias >= 0 ? isoDia(new Date(em.getFullYear(), em.getMonth(), em.getDate() + ja.dias)) : max;
          val.min = isoDia(em); val.max = max; val.value = d < max ? d : max;
        };
        const ver = () => {
          const r = ler(dlg), [w, h] = r.papel === 'outro' ? [r.w || 80, r.h || 50] : r.papel === 'A4' ? [60, 40] : r.papel.split('x').map(Number), k = Math.min(60 / w, 60 / h);
          $('#etMed', dlg).hidden = r.papel !== 'outro'; $('#etPrev', dlg).innerHTML = quadro(r.x, w * k, h * k);
          $('#etNorma', dlg).textContent = r.cat ? `Prazo do art. ${TIPOS[r.cat].art || 44} da Portaria CVS 3/2026 (São Paulo). Se o fabricante ou a sua cidade pedir prazo menor, vale o menor.` : '';
          $('#etErro', dlg).hidden = true;
        };
        datas(); ver();
        const fm = $('.modal-in', dlg); fm.addEventListener('input', e => { if (e.target.id === 'etTipo' || e.target.id === 'etEm') datas(); ver(); });
      },
      aoConfirmar(form) {
        const r = ler(form);
        if (r.erro) { const e = $('#etErro', form); e.textContent = r.erro; e.hidden = false; $('#' + r.foco, form).focus(); return false; }
        const max = diasEntre(r.em, limite(r.cat, r.em)), dias = diasEntre(r.em, r.val), nova = dias < max ? { cat: r.cat, dias } : { cat: r.cat };
        if (JSON.stringify(f.etiqueta) !== JSON.stringify(nova)) { f.etiqueta = nova; store.save(); }
        try { localStorage.setItem(GUARDA, JSON.stringify({ papel: r.papel, w: r.w || g.w, h: r.h || g.h, quem: r.x.quem })); } catch (e) { /* só deixa de lembrar */ }
        imprimir(r.x, r.papel === 'outro' ? `${r.w}x${r.h}` : r.papel, r.n);
      }
    });
  }
  const botao = f => `<button type="button" class="btn btn-fantasma btn-icone etq-bt" data-etiqueta="${f.id}" aria-label="Imprimir etiqueta de ${FT.app.esc(f.nome)}" title="Imprimir etiqueta">${FT.ic('etiqueta')}</button>`;
  document.addEventListener('click', e => { const b = e.target.closest('[data-etiqueta]'), f = b && FT.store.ficha(b.dataset.etiqueta); if (f) abrir(f); });
  FT.etiqueta = { TIPOS, validade, abrir, botao };
})();
