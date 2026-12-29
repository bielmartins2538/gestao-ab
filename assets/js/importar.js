/* Soluções A & B · Importar fichas de um arquivo: planilha no modelo (.xlsx ou .csv, lida por planilha.js) ou .json de importação
 * Junta ao que já existe: insumos com o mesmo nome são aproveitados (o preço de quem já está no app não muda;
 * só quem estava sem preço, na mesma unidade, recebe o do arquivo)
 * e fichas com um nome que já existe ficam de fora, para nada ser apagado ou duplicado.
 */
(function () {
  window.FT = window.FT || {};
  const LISTAS = ['insumos', 'fichas', 'combos', 'fornecedores', 'compras', 'cotacoes', 'despesas'];
  const UN = ['kg', 'L', 'un'];
  const UN_USO = { kg: ['g', 'kg'], L: ['ml', 'L'], un: ['un'] };
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  const texto = (v, max) => String(v == null ? '' : v).slice(0, max);

  /* Confere o arquivo e devolve só o que interessa, já limpo */
  function ler(arq) {
    if (!arq || arq.app !== 'Gestão A & B' || arq.tipo !== 'importacao-fichas' || !Array.isArray(arq.insumos) || !Array.isArray(arq.fichas)) {
      throw new Error('Este arquivo não é uma importação de fichas da Soluções A & B.');
    }
    const insumos = arq.insumos.filter(i => i && i.nome).slice(0, 3000).map(i => ({
      nome: texto(i.nome, 120).trim(), unidade: UN.includes(i.unidade) ? i.unidade : 'un', preco: Math.max(0, num(i.preco, 0)),
      categoria: texto(i.categoria || 'Sem categoria', 60), tipo: i.tipo === 'embalagem' ? 'embalagem' : 'ingrediente'
    }));
    const fichas = arq.fichas.filter(f => f && f.nome).slice(0, 2000).map(f => ({
      nome: texto(f.nome, 120).trim(), categoria: texto(f.categoria || 'Sem categoria', 60), emoji: texto(f.emoji || '🍽️', 8),
      rendimento: num(f.rendimento, 1) > 0 ? f.rendimento : 1, porcaoDesc: texto(f.porcaoDesc || 'porção', 60),
      precoSalao: num(f.precoSalao, 0) > 0 ? f.precoSalao : null, precoDelivery: num(f.precoDelivery, 0) > 0 ? f.precoDelivery : null,
      modoPreparo: texto(f.modoPreparo, 4000),
      ingredientes: (Array.isArray(f.ingredientes) ? f.ingredientes : []).map(l => ({ insumo: norm(l.insumo), qtd: Math.max(0, num(l.qtd, 0)), unidade: l.unidade, perda: Math.min(Math.max(num(l.perda, 0), 0), 0.95) })),
      embalagens: (Array.isArray(f.embalagens) ? f.embalagens : []).map(e => ({ insumo: norm(e.insumo), qtd: Math.max(0, num(e.qtd, 0)), canal: ['salao', 'delivery', 'ambos'].includes(e.canal) ? e.canal : 'ambos' }))
    }));
    return { origem: texto(arq.origem, 120), insumos, fichas, avisos: (Array.isArray(arq.avisos) ? arq.avisos : []).map(a => texto(a, 300)) };
  }

  /* Monta o novo estado sem mexer no atual. apagarDemo tira os itens de exemplo antes. */
  function mesclar(S, imp, { apagarDemo }) {
    const N = JSON.parse(JSON.stringify(S));
    const uid = FT.store.uid;
    const r = { insNovos: 0, insExistentes: 0, fichasNovas: 0, fichasRepetidas: [], semPreco: 0, precosCompletados: [], exemplosMantidos: [] };
    if (apagarDemo) {
      /* Itens de exemplo que algo do próprio cliente ainda usa (uma compra, cotação, ficha ou combo dele)
       * ficam e viram itens normais; os outros exemplos saem. */
      const usa = { insumos: new Set(), fornecedores: new Set(), fichas: new Set() };
      const deles = k => (N[k] || []).filter(x => !x.demo);
      deles('compras').concat(deles('cotacoes')).forEach(c => { usa.insumos.add(c.insumoId); usa.fornecedores.add(c.fornecedorId); });
      deles('fichas').forEach(f => (f.ingredientes || []).concat(f.embalagens || []).forEach(l => usa.insumos.add(l.insumoId)));
      deles('combos').forEach(c => (c.itens || []).forEach(x => usa.fichas.add(x.fichaId)));
      (N.fichas || []).filter(f => f.demo && usa.fichas.has(f.id)).forEach(f => (f.ingredientes || []).concat(f.embalagens || []).forEach(l => usa.insumos.add(l.insumoId)));
      LISTAS.forEach(k => {
        N[k] = (N[k] || []).filter(x => {
          if (!x.demo) return true;
          if (usa[k] && usa[k].has(x.id)) { delete x.demo; r.exemplosMantidos.push(x.nome); return true; }
          return false;
        });
      });
      N.demo = false;
    }
    const porNome = {}; N.insumos.forEach(i => { porNome[norm(i.nome)] = i; });
    const criados = new Set();
    imp.insumos.forEach(i => {
      const k = norm(i.nome);
      if (porNome[k]) {
        if (criados.has(k)) return;
        const e = porNome[k]; r.insExistentes++;
        if (!(e.preco > 0) && i.preco > 0 && e.unidade === i.unidade) { e.preco = i.preco; r.precosCompletados.push(e.nome); }
        return;
      }
      criados.add(k);
      const o = { id: uid('ins'), nome: i.nome, unidade: i.unidade, preco: i.preco, categoria: i.categoria, tipo: i.tipo, tacoId: null, tacoMatch: 'nenhuma', gUn: null };
      N.insumos.push(o); porNome[k] = o; r.insNovos++; if (!(i.preco > 0)) r.semPreco++;
    });
    const fichasExist = new Set(N.fichas.map(f => norm(f.nome)));
    imp.fichas.forEach(f => {
      if (fichasExist.has(norm(f.nome))) { r.fichasRepetidas.push(f.nome); return; }
      const ingredientes = f.ingredientes.filter(l => porNome[l.insumo]).map(l => {
        const ins = porNome[l.insumo];
        return { insumoId: ins.id, qtd: l.qtd, unidade: UN_USO[ins.unidade].includes(l.unidade) ? l.unidade : UN_USO[ins.unidade][0], perda: l.perda };
      });
      const embalagens = f.embalagens.filter(e => porNome[e.insumo]).map(e => ({ insumoId: porNome[e.insumo].id, qtd: e.qtd, canal: e.canal }));
      N.fichas.push({ id: uid('fic'), nome: f.nome, categoria: f.categoria, emoji: f.emoji, foto: null, rendimento: f.rendimento, porcaoDesc: f.porcaoDesc,
        pesoFinal: null, precoSalao: f.precoSalao, precoDelivery: f.precoDelivery, vendasMes: 0, modoPreparo: f.modoPreparo, ingredientes, embalagens });
      fichasExist.add(norm(f.nome)); r.fichasNovas++;
    });
    return { N, r };
  }

  function escolherArquivo() {
    return new Promise(res => {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.xlsx,.csv,.json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,application/json'; inp.id = 'importarArquivo'; inp.hidden = true;
      inp.setAttribute('aria-label', 'Arquivo de importação de fichas');
      document.querySelectorAll('#importarArquivo').forEach(x => x.remove()); document.body.append(inp);
      inp.addEventListener('change', () => { res(inp.files && inp.files[0] || null); inp.remove(); }); inp.click();
    });
  }

  async function abrir(arquivo) {
    const A = FT.app, esc = A.esc, store = FT.store;
    if (!store.get()) { A.toast('Abra o app e escolha o tipo de cozinha antes de importar.'); return; }
    const f = arquivo || await escolherArquivo(); if (!f) return;
    let imp;
    try {
      if (f.size > 5 * 1024 * 1024) throw new Error('Arquivo grande demais (máximo 5 MB).');
      imp = ler(FT.planilha ? await FT.planilha.lerArquivo(f) : JSON.parse(await f.text()));
    } catch (e) {
      await A.modal({ titulo: 'Não deu para importar', corpo: `<p>${esc(e.message && !/JSON|Unexpected token/.test(e.message) ? e.message : 'Não consegui ler o arquivo. Use o modelo de planilha (.xlsx ou .csv).')}</p><p class="small"><a href="assets/modelo-importacao-solucoes-ab.xlsx" download>Baixar o modelo de planilha</a></p>`, acoes: [{ rotulo: 'Fechar', classe: 'btn-primario', valor: null }] });
      return;
    }
    const S = store.get(); const temDemo = LISTAS.some(k => (S[k] || []).some(x => x.demo));
    const prev = mesclar(S, imp, { apagarDemo: temDemo }).r;
    const ok = await A.modal({
      titulo: 'Importar fichas',
      corpo: `<p>Arquivo: <b>${esc(f.name)}</b>${imp.origem ? `<br><span class="small muted">Feito a partir de ${esc(imp.origem)}</span>` : ''}</p>
        <ul class="small">
          <li><b>${prev.fichasNovas}</b> fichas novas${prev.fichasRepetidas.length ? ` · ${prev.fichasRepetidas.length} ficaram de fora porque já existe uma com o mesmo nome` : ''}</li>
          <li><b>${prev.insNovos}</b> insumos novos${prev.insExistentes ? ` · ${prev.insExistentes} já existiam e foram aproveitados (preço já preenchido não muda)` : ''}</li>
          ${prev.precosCompletados.length ? `<li><b>${prev.precosCompletados.length}</b> ${prev.precosCompletados.length === 1 ? 'insumo que estava sem preço recebe' : 'insumos que estavam sem preço recebem'} o preço do arquivo: ${prev.precosCompletados.map(x => esc(x)).join(', ')}.</li>` : ''}
          ${prev.exemplosMantidos.length ? `<li>Exemplos que ficam porque algo seu usa: ${prev.exemplosMantidos.map(x => esc(x)).join(', ')}.</li>` : ''}
          ${prev.semPreco ? `<li><b>${prev.semPreco}</b> insumos vêm sem preço: o custo das fichas que usam esses itens fica menor até você preencher.</li>` : ''}
        </ul>
        ${temDemo ? '<label class="check"><input type="checkbox" name="apagarDemo" checked> Apagar os dados de exemplo antes (recomendado)</label>' : ''}
        ${imp.avisos.length ? `<details class="small"><summary>Pontos para conferir na planilha (${imp.avisos.length})</summary><ul>${imp.avisos.map(a => `<li>${esc(a)}</li>`).join('')}</ul></details>` : ''}
        <p class="tiny muted">Nada do que você já preencheu é apagado ou alterado${temDemo ? ', fora os exemplos se a opção acima estiver marcada' : ''}.</p>`,
      acoes: [{ rotulo: 'Cancelar', classe: 'btn-claro', valor: null }, { rotulo: 'Importar', classe: 'btn-primario', valor: 'ok', submit: true }],
      aoConfirmar: form => { abrir.apagarDemo = !!(form.elements.apagarDemo && form.elements.apagarDemo.checked); }
    });
    if (ok !== 'ok') return;
    const { N, r } = mesclar(store.get(), imp, { apagarDemo: temDemo && abrir.apagarDemo });
    store.substituir(N);
    if (!store.save()) return;
    A.toast(`Importação feita: ${r.fichasNovas} fichas e ${r.insNovos} insumos novos${r.precosCompletados.length ? `, ${r.precosCompletados.length} preços completados` : ''}.`);
    A.ir('fichas'); A.render();
  }

  FT.importar = { ler, mesclar, abrir };
})();
