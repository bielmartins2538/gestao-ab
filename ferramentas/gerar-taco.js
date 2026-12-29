// Gera assets/js/taco.js com TODOS os alimentos da TACO a partir dos CSV públicos (raulfdm/taco-api).
const fs = require('fs'), path = require('path');
const D = process.argv[2], OUT = process.argv[3], CONFERIR = process.argv[4] === 'conferir';
function csv(f) {
  const txt = fs.readFileSync(path.join(D, f), 'utf8').replace(/\r/g, '').trim();
  const linhas = txt.split('\n').map(l => { const out = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; });
  const cab = linhas.shift(); return linhas.map(c => Object.fromEntries(cab.map((h, i) => [h, c[i]])));
}
const num = v => v === undefined || v === '' ? null : Number(v);
const cats = Object.fromEntries(csv('categories.csv').map(c => [c.id, c.name]));
const nut = Object.fromEntries(csv('nutrients.csv').map(n => [n.foodId, n]));
const ga = Object.fromEntries(csv('fatty-acids.csv').map(n => [n.foodId, n]));
const rows = csv('food.csv').map(f => {
  const n = nut[f.id] || {}, g = ga[f.id] || {};
  const t1 = num(g['18:1t']), t2 = num(g['18:2t']);
  const trans = t1 == null && t2 == null ? null : Math.round(((t1 || 0) + (t2 || 0)) * 100) / 100;
  return [+f.id, f.name, num(n.kcal), num(n.carbohydrates), num(n.protein), num(n.lipids), num(g.saturated), trans, num(n.dietaryFiber), num(n.sodium), +f.categoryId];
});
if (CONFERIR) {
  // compara com o recorte atual do app (50 alimentos transcritos antes)
  const atual = fs.readFileSync(OUT, 'utf8');
  const velhos = [...atual.matchAll(/^\s*\[(\d+), '((?:[^'\\]|\\.)*)', ([^\]]*)\]/gm)].map(m => [+m[1], m[2].replace(/\\'/g, "'"), ...m[3].split(',').map(s => s.trim() === 'null' ? null : Number(s))]);
  let dif = 0;
  velhos.forEach(v => { const r = rows.find(x => x[0] === v[0]); const iguais = r && r[1] === v[1] && v.slice(2).every((x, i) => x === r[i + 2] || (x != null && r[i + 2] != null && Math.abs(x - r[i + 2]) < 1e-9)); if (!iguais) { dif++; console.log('DIFERENTE', JSON.stringify(v), '\n   base  ', JSON.stringify(r)); } });
  console.log(`conferidos ${velhos.length}, diferentes ${dif}, total na base ${rows.length}`);
  process.exit(0);
}
const js = s => "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
const v = x => x == null ? 'null' : String(x);
const corpo = rows.map(r => `    [${r[0]}, ${js(r[1])}, ${r.slice(2, 10).map(v).join(', ')}, ${r[10]}]`).join(',\n');
fs.writeFileSync(OUT, `/* Soluções A & B · TACO completa (Tabela Brasileira de Composição de Alimentos)
 * Fonte: NEPA/UNICAMP, TACO 4ª edição revisada e ampliada (2011), ${rows.length} alimentos.
 * Valores por 100 g de parte comestível, gerados automaticamente (não digitados à mão) a partir do conjunto
 * de dados público github.com/raulfdm/taco-api (licença MIT; references/csv: food, nutrients, fatty-acids, categories).
 * null = campo vazio na base (pode ser traço, "não aplicável" ou "não analisado").
 * A TACO não traz açúcares totais nem açúcares adicionados.
 * Gorduras trans = soma dos isômeros 18:1t e 18:2t quando presentes na base.
 * Campos: [id, nome, kcal, carboidratos g, proteínas g, gorduras totais g,
 *          gorduras saturadas g, gorduras trans g, fibra alimentar g, sódio mg, grupo]
 */
(function () {
  const GRUPOS = ${JSON.stringify(cats)};
  const rows = [
${corpo}
  ];
  const keys = ['kcal', 'carb', 'prot', 'gord', 'sat', 'trans', 'fibra', 'sodio'];
  const map = {};
  rows.forEach(r => {
    const o = { id: r[0], nome: r[1], grupo: GRUPOS[r[10]] || 'Outros' };
    keys.forEach((k, i) => { o[k] = r[i + 2]; });
    map[r[0]] = o;
  });
  window.FT = window.FT || {};
  FT.TACO = {
    fonte: 'TACO 4ª ed. (NEPA/UNICAMP, 2011)',
    keys,
    grupos: Object.values(GRUPOS),
    lista: rows.map(r => map[r[0]]).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    get: id => map[id] || null
  };
})();
`);
console.log('gerado', rows.length, 'alimentos,', fs.statSync(OUT).size, 'bytes');
