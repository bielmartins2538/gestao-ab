/* Soluções A & B · Lê planilhas (.xlsx e .csv) no próprio navegador, sem biblioteca de fora,
 * e transforma o modelo de importação (abas "Insumos" e "Fichas") no mesmo formato do .json de importação.
 * .xlsx é um arquivo .zip com XML dentro: o zip é aberto com DecompressionStream e o XML com DOMParser.
 */
(function () {
  window.FT = window.FT || {};
  const norm = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const MAX_LINHAS = 20000;

  /* ---------- .zip / .xlsx ---------- */
  async function inflar(bytes, metodo) {
    if (metodo === 0) return bytes;
    if (metodo !== 8) throw new Error('Planilha com compactação que o app não conhece. Salve de novo como .xlsx.');
    if (typeof DecompressionStream === 'undefined') throw new Error('Este navegador não consegue abrir .xlsx. Atualize o navegador ou salve a planilha como .csv.');
    const ds = new DecompressionStream('deflate-raw');
    const saida = new Blob([bytes]).stream().pipeThrough(ds);
    return new Uint8Array(await new Response(saida).arrayBuffer());
  }
  async function abrirZip(buf) {
    const b = new Uint8Array(buf), v = new DataView(buf);
    let fim = -1;
    for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { fim = i; break; }
    if (fim < 0) throw new Error('O arquivo não parece uma planilha .xlsx válida.');
    const total = v.getUint16(fim + 10, true); let p = v.getUint32(fim + 16, true);
    const arquivos = {}; const dec = new TextDecoder();
    for (let n = 0; n < total && p + 46 <= b.length; n++) {
      if (v.getUint32(p, true) !== 0x02014b50) break;
      const metodo = v.getUint16(p + 10, true), tam = v.getUint32(p + 20, true);
      const lNome = v.getUint16(p + 28, true), lExtra = v.getUint16(p + 30, true), lCom = v.getUint16(p + 32, true), local = v.getUint32(p + 42, true);
      const nome = dec.decode(b.subarray(p + 46, p + 46 + lNome));
      arquivos[nome.replace(/^\/+/, '')] = { metodo, tam, local };
      p += 46 + lNome + lExtra + lCom;
    }
    return async nome => {
      const a = arquivos[nome]; if (!a) return null;
      const ini = a.local + 30 + v.getUint16(a.local + 26, true) + v.getUint16(a.local + 28, true);
      return dec.decode(await inflar(b.subarray(ini, ini + a.tam), a.metodo));
    };
  }
  const xml = s => new DOMParser().parseFromString(s, 'application/xml');
  const tags = (no, nome) => Array.from(no.getElementsByTagNameNS('*', nome));
  function colunaDe(ref) { let c = 0; for (const ch of String(ref).replace(/\d+/g, '').toUpperCase()) c = c * 26 + ch.charCodeAt(0) - 64; return c - 1; }

  async function lerXlsx(buf) {
    const ler = await abrirZip(buf);
    const wb = await ler('xl/workbook.xml'); if (!wb) throw new Error('O arquivo não parece uma planilha .xlsx válida.');
    const rels = xml((await ler('xl/_rels/workbook.xml.rels')) || '<r/>');
    const alvo = {}; tags(rels, 'Relationship').forEach(r => { alvo[r.getAttribute('Id')] = r.getAttribute('Target'); });
    const textos = []; const ss = await ler('xl/sharedStrings.xml');
    if (ss) tags(xml(ss), 'si').forEach(si => textos.push(tags(si, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('')));
    const abas = [];
    for (const sh of tags(xml(wb), 'sheet')) {
      const rid = sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || sh.getAttribute('r:id');
      let caminho = alvo[rid]; if (!caminho) continue;
      caminho = caminho.startsWith('/') ? caminho.slice(1) : 'xl/' + caminho.replace(/^\.\//, '');
      const conteudo = await ler(caminho); if (!conteudo) continue;
      const linhas = []; let proxLinha = 0;
      for (const row of tags(xml(conteudo), 'row')) {
        const r = row.getAttribute('r') ? Number(row.getAttribute('r')) - 1 : proxLinha; proxLinha = r + 1;
        if (r >= MAX_LINHAS) break;
        const linha = []; let proxCol = 0;
        for (const c of tags(row, 'c')) {
          const col = c.getAttribute('r') ? colunaDe(c.getAttribute('r')) : proxCol; proxCol = col + 1;
          if (col > 60) continue;
          const t = c.getAttribute('t'); const vEl = tags(c, 'v')[0]; const bruto = vEl ? vEl.textContent : '';
          let val;
          if (t === 's') val = textos[Number(bruto)] ?? '';
          else if (t === 'inlineStr') val = tags(c, 't').map(x => x.textContent).join('');
          else if (t === 'str' || t === 'e') val = bruto;
          else if (t === 'b') val = bruto === '1';
          else val = bruto === '' ? '' : Number(bruto);
          linha[col] = val;
        }
        linhas[r] = linha;
      }
      abas.push({ nome: sh.getAttribute('name') || 'Planilha', linhas: Array.from(linhas, l => l || []) });
    }
    return abas;
  }

  /* ---------- .csv ---------- */
  function decodificar(buf) {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(buf).replace(/^\uFEFF/, ''); }
    catch (e) { return new TextDecoder('windows-1252').decode(buf); }
  }
  function lerCsv(buf) {
    const txt = decodificar(buf);
    const primeira = txt.split(/\r?\n/).find(l => l.trim()) || '';
    const sep = [';', ',', '\t'].map(s => [s, primeira.split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
    const linhas = []; let linha = [], campo = '', aspas = false;
    for (let i = 0; i < txt.length; i++) {
      const ch = txt[i];
      if (aspas) { if (ch === '"') { if (txt[i + 1] === '"') { campo += '"'; i++; } else aspas = false; } else campo += ch; continue; }
      if (ch === '"') aspas = true;
      else if (ch === sep) { linha.push(campo); campo = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && txt[i + 1] === '\n') i++; linha.push(campo); linhas.push(linha); linha = []; campo = ''; if (linhas.length >= MAX_LINHAS) break; }
      else campo += ch;
    }
    if (campo || linha.length) { linha.push(campo); linhas.push(linha); }
    return [{ nome: 'CSV', linhas }];
  }

  /* ---------- números e unidades escritos de jeitos diferentes ---------- */
  function numero(v) {
    if (typeof v === 'number') return isFinite(v) ? v : NaN;
    let s = String(v == null ? '' : v).replace(/R\$|%|\s/gi, '').trim();
    if (!s) return NaN;
    if (s.includes(',') && s.includes('.')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else if (s.includes(',')) s = s.replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    const n = Number(s); return isFinite(n) ? n : NaN;
  }
  const UN_COMPRA = { kg: 'kg', quilo: 'kg', kilo: 'kg', kgs: 'kg', l: 'L', lt: 'L', lts: 'L', litro: 'L', litros: 'L', un: 'un', und: 'un', unid: 'un', unidade: 'un', unidades: 'un', pc: 'un', peca: 'un', pecas: 'un', pct: 'un', pacote: 'un', cx: 'un', caixa: 'un', g: 'g', gr: 'g', grs: 'g', grama: 'g', gramas: 'g', ml: 'ml' };
  const UN_USO = { g: 'g', gr: 'g', grs: 'g', grama: 'g', gramas: 'g', kg: 'kg', quilo: 'kg', kilo: 'kg', ml: 'ml', l: 'L', lt: 'L', litro: 'L', litros: 'L', un: 'un', und: 'un', unid: 'un', unidade: 'un', unidades: 'un', pc: 'un', peca: 'un', pecas: 'un', fatia: 'un', fatias: 'un', folha: 'un', folhas: 'un' };
  const FAMILIA = { g: 'kg', kg: 'kg', ml: 'L', L: 'L', un: 'un' };
  const unidade = (mapa, v) => mapa[norm(v).replace(/\.$/, '')] || null;

  /* ---------- acha a linha de cabeçalho e as colunas pelo nome ---------- */
  const COL_INS = {
    nome: ['nome', 'insumo', 'produto', 'item'], tipo: ['tipo'], unidade: ['unidade de compra', 'unid', 'comprado por', 'medida'],
    preco: ['preco', 'valor', 'custo'], categoria: ['categoria', 'grupo', 'setor']
  };
  const COL_FIC = {
    ficha: ['ficha', 'prato', 'receita'], categoria: ['categoria', 'grupo'], rendimento: ['rende', 'rendimento', 'porcoes'],
    precoSalao: ['preco salao', 'preco de venda salao', 'salao'], precoDelivery: ['preco delivery', 'preco de venda delivery', 'delivery'],
    insumo: ['ingrediente', 'insumo', 'item'], qtd: ['quantidade', 'qtd', 'qtde'], unidade: ['unid', 'medida'], perda: ['perda', 'quebra'],
    canal: ['canal'], preparo: ['modo de preparo', 'preparo', 'observ']
  };
  function acharCabecalho(linhas, cols, obrigatorias) {
    for (let r = 0; r < Math.min(linhas.length, 25); r++) {
      const cab = (linhas[r] || []).map(norm); const mapa = {};
      Object.entries(cols).forEach(([k, nomes]) => {
        for (const n of nomes) { const i = cab.findIndex((c, j) => c && c.startsWith(n) && !Object.values(mapa).includes(j)); if (i >= 0) { mapa[k] = i; break; } }
      });
      if (obrigatorias.every(k => mapa[k] != null)) return { linha: r, mapa };
    }
    return null;
  }
  const ehExemplo = v => /^ex\s*[.:]/.test(norm(v));

  /* ---------- planilha -> mesmo formato do .json de importação ---------- */
  function paraImportacao(abas, nomeArquivo) {
    const avisos = []; const insumos = []; const porNome = {}; let exemplos = 0;
    const abaIns = abas.find(a => /insumo/.test(norm(a.nome)));
    const abaFic = abas.find(a => /ficha/.test(norm(a.nome)));
    let tIns = abaIns && acharCabecalho(abaIns.linhas, COL_INS, ['nome', 'unidade', 'preco']);
    let tFic = abaFic && acharCabecalho(abaFic.linhas, COL_FIC, ['ficha', 'insumo', 'qtd']);
    let fonteIns = abaIns, fonteFic = abaFic;
    abas.forEach(a => {
      if (a === fonteIns || a === fonteFic) return;
      if (!tFic) { const t = acharCabecalho(a.linhas, COL_FIC, ['ficha', 'insumo', 'qtd']); if (t) { tFic = t; fonteFic = a; return; } }
      if (!tIns) { const t = acharCabecalho(a.linhas, COL_INS, ['nome', 'unidade', 'preco']); if (t) { tIns = t; fonteIns = a; } }
    });
    if (!tIns && !tFic) throw new Error('Não achei as colunas do modelo nesta planilha. Baixe o "Modelo de planilha" em Configurações, copie os seus dados para ele e importe de novo.');

    if (tIns) {
      const m = tIns.mapa; const cel = (l, k) => (m[k] != null ? l[m[k]] : '');
      fonteIns.linhas.slice(tIns.linha + 1).forEach((l, i) => {
        const nome = String(cel(l, 'nome') ?? '').trim(); if (!nome) return;
        if (ehExemplo(nome)) { exemplos++; return; }
        const n = i + tIns.linha + 2;
        let un = unidade(UN_COMPRA, cel(l, 'unidade')); let preco = numero(cel(l, 'preco'));
        if (!un) { if (String(cel(l, 'unidade') ?? '').trim()) avisos.push(`Insumos, linha ${n} (${nome}): unidade "${cel(l, 'unidade')}" não reconhecida; ficou "un".`); un = 'un'; }
        if (un === 'g' || un === 'ml') { if (preco > 0) preco = preco * 1000; un = un === 'g' ? 'kg' : 'L'; avisos.push(`Insumos, linha ${n} (${nome}): preço por ${un === 'kg' ? 'grama convertido para preço por kg' : 'ml convertido para preço por litro'}.`); }
        if (!(preco >= 0)) { if (String(cel(l, 'preco') ?? '').trim()) avisos.push(`Insumos, linha ${n} (${nome}): preço "${cel(l, 'preco')}" não é um número; ficou sem preço.`); preco = 0; }
        const tipo = /embal/.test(norm(cel(l, 'tipo'))) ? 'embalagem' : 'ingrediente';
        const k = norm(nome);
        if (porNome[k]) { avisos.push(`Insumos, linha ${n}: "${nome}" aparece mais de uma vez; ficou a primeira.`); return; }
        const o = { nome: nome.slice(0, 120), unidade: un, preco: Math.round(preco * 10000) / 10000, categoria: String(cel(l, 'categoria') || (tipo === 'embalagem' ? 'Embalagens' : 'Sem categoria')).slice(0, 60), tipo };
        insumos.push(o); porNome[k] = o;
      });
    }

    const fichas = []; const porFicha = {}; const faltando = new Set();
    if (tFic) {
      const m = tFic.mapa; const cel = (l, k) => (m[k] != null ? l[m[k]] : '');
      let atual = null;
      fonteFic.linhas.slice(tFic.linha + 1).forEach((l, i) => {
        const n = i + tFic.linha + 2;
        const nomeF = String(cel(l, 'ficha') ?? '').trim();
        if (nomeF && ehExemplo(nomeF)) { exemplos++; atual = 'exemplo'; return; }
        if (!nomeF && atual === 'exemplo') return;
        if (nomeF) {
          const k = norm(nomeF);
          atual = porFicha[k] || (porFicha[k] = { nome: nomeF.slice(0, 120), categoria: '', rendimento: 1, precoSalao: null, precoDelivery: null, modoPreparo: '', ingredientes: [], embalagens: [] });
          if (!fichas.includes(atual)) fichas.push(atual);
        }
        const nomeI = String(cel(l, 'insumo') ?? '').trim();
        if (!atual || atual === 'exemplo') { if (nomeI) avisos.push(`Fichas, linha ${n}: "${nomeI}" está sem o nome da ficha; ficou de fora.`); return; }
        if (!atual.categoria && cel(l, 'categoria')) atual.categoria = String(cel(l, 'categoria')).slice(0, 60);
        const rend = numero(cel(l, 'rendimento')); if (rend > 0 && atual.rendimento === 1) atual.rendimento = rend;
        const ps = numero(cel(l, 'precoSalao')); if (ps > 0 && !atual.precoSalao) atual.precoSalao = ps;
        const pd = numero(cel(l, 'precoDelivery')); if (pd > 0 && !atual.precoDelivery) atual.precoDelivery = pd;
        const prep = String(cel(l, 'preparo') ?? '').trim(); if (prep) atual.modoPreparo = (atual.modoPreparo ? atual.modoPreparo + '\n' : '') + prep;
        if (!nomeI) return;
        const qtd = numero(cel(l, 'qtd'));
        if (!(qtd > 0)) { avisos.push(`Fichas, linha ${n} (${atual.nome}): "${nomeI}" está sem quantidade; ficou de fora.`); return; }
        const kI = norm(nomeI); let ins = porNome[kI];
        const canalTxt = norm(cel(l, 'canal'));
        const canal = /amb/.test(canalTxt) ? 'ambos' : /sal/.test(canalTxt) ? 'salao' : /deliv/.test(canalTxt) ? 'delivery' : '';
        let un = unidade(UN_USO, cel(l, 'unidade'));
        if (!ins) {
          faltando.add(nomeI);
          const fam = un ? FAMILIA[un] : 'un';
          ins = { nome: nomeI.slice(0, 120), unidade: fam, preco: 0, categoria: canal ? 'Embalagens' : 'Sem categoria', tipo: canal ? 'embalagem' : 'ingrediente' };
          insumos.push(ins); porNome[kI] = ins;
        }
        if (ins.tipo === 'embalagem' || canal) {
          atual.embalagens.push({ insumo: nomeI, qtd, canal: canal || 'delivery' });
          return;
        }
        if (!un) { un = { kg: 'g', L: 'ml', un: 'un' }[ins.unidade]; avisos.push(`Fichas, linha ${n} (${atual.nome}): "${nomeI}" sem unidade; usei "${un}".`); }
        else if (FAMILIA[un] !== ins.unidade) { avisos.push(`Fichas, linha ${n} (${atual.nome}): "${nomeI}" usa "${un}", mas é comprado por "${ins.unidade}". Confira a quantidade na ficha.`); un = { kg: 'g', L: 'ml', un: 'un' }[ins.unidade]; }
        let perda = numero(cel(l, 'perda')); perda = !(perda > 0) ? 0 : perda >= 1 ? perda / 100 : perda;
        atual.ingredientes.push({ insumo: nomeI, qtd, unidade: un, perda: Math.min(perda, 0.95) });
      });
    }
    if (faltando.size) avisos.unshift(`${faltando.size} ${faltando.size === 1 ? 'item das fichas não está' : 'itens das fichas não estão'} na aba Insumos (${[...faltando].slice(0, 8).join(', ')}${faltando.size > 8 ? '…' : ''}). Se ainda não existirem no app, entram sem preço.`);
    if (tIns && !tFic && abaFic) avisos.unshift('A aba de fichas não está no formato do modelo, então só os insumos foram lidos. Para trazer as fichas, copie-as para a aba Fichas do modelo.');
    if (exemplos) avisos.push(`${exemplos} ${exemplos === 1 ? 'linha de exemplo (começa com "Ex.:") foi ignorada' : 'linhas de exemplo (começam com "Ex.:") foram ignoradas'}.`);
    fichas.forEach(f => { if (!f.ingredientes.length && !f.embalagens.length) avisos.push(`A ficha "${f.nome}" ficou sem ingredientes.`); });
    if (!insumos.length && !fichas.length) throw new Error('A planilha está no modelo, mas não achei nenhum insumo ou ficha preenchido.');
    return { app: 'Gestão A & B', tipo: 'importacao-fichas', origem: String(nomeArquivo || 'planilha').slice(0, 120), insumos, fichas, avisos: avisos.slice(0, 200) };
  }

  /* Lê o arquivo escolhido e devolve o objeto de importação (o mesmo formato do .json) */
  async function lerArquivo(f) {
    const buf = await f.arrayBuffer(); const b = new Uint8Array(buf.slice(0, 8));
    if (b[0] === 0xD0 && b[1] === 0xCF && b[2] === 0x11 && b[3] === 0xE0) throw new Error('Esta planilha está no formato antigo .xls. No Excel, use "Salvar como" e escolha "Pasta de Trabalho do Excel (.xlsx)" e importe de novo.');
    if (b[0] === 0x50 && b[1] === 0x4B) {
      if (/\.(ods|numbers)$/i.test(f.name)) throw new Error('Esse formato de planilha não é aceito. Salve como .xlsx ou .csv.');
      return paraImportacao(await lerXlsx(buf), f.name);
    }
    const txt = decodificar(buf).trim();
    if (txt.startsWith('{')) return JSON.parse(txt);
    return paraImportacao(lerCsv(buf), f.name);
  }

  FT.planilha = { lerArquivo, lerXlsx, lerCsv, paraImportacao, numero };
})();
