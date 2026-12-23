# Gera assets/js/tabelas-extra.js com duas tabelas oficiais que completam a TACO:
#  - IBGE, POF 2008-2009: "Tabelas de Composição Nutricional dos Alimentos Consumidos no Brasil"
#    (ftp.ibge.gov.br/Orcamentos_Familiares/Pesquisa_de_Orcamentos_Familiares_2008_2009/
#     Tabelas_de_Composicao_Nutricional_dos_Alimentos_Consumidos_no_Brasil/tabelacompleta.zip),
#    convertida para CSV (UTF-8) com o LibreOffice: soffice --headless --convert-to csv tabelacompleta.xls
#  - USDA FoodData Central, SR Legacy (abril de 2018, domínio público CC0), só os itens de
#    ferramentas/usda-selecao.json, com o nome traduzido para o português.
# Uso: py -3 -I ferramentas/gerar-tabelas.py <csv do IBGE> <pasta do SR Legacy> assets/js/tabelas-extra.js
import csv, json, re, sys, os

IBGE_CSV, USDA_DIR, SAIDA = sys.argv[1], sys.argv[2], sys.argv[3]
AQUI = os.path.dirname(os.path.abspath(__file__))

GRUPOS = ['Cereais e derivados', 'Verduras, hortaliças e derivados', 'Frutas e derivados', 'Gorduras e óleos',
          'Pescados e frutos do mar', 'Carnes e derivados', 'Leite e derivados', 'Bebidas (alcoólicas e não alcoólicas)',
          'Ovos e derivados', 'Produtos açucarados', 'Miscelâneas', 'Outros alimentos industrializados',
          'Alimentos preparados', 'Leguminosas e derivados', 'Nozes e sementes']
GI = {g: i for i, g in enumerate(GRUPOS)}

# Grupo do IBGE pelos 3 primeiros dígitos do código do alimento na POF
PREFIXO = {'630': 'Cereais e derivados', '640': 'Verduras, hortaliças e derivados', '650': 'Cereais e derivados',
           '657': 'Alimentos preparados', '660': 'Nozes e sementes', '670': 'Verduras, hortaliças e derivados',
           '680': 'Frutas e derivados', '681': 'Frutas e derivados', '690': 'Produtos açucarados', '691': 'Produtos açucarados',
           '700': 'Miscelâneas', '701': 'Miscelâneas', '707': 'Miscelâneas', '710': 'Carnes e derivados', '711': 'Carnes e derivados',
           '720': 'Pescados e frutos do mar', '726': 'Pescados e frutos do mar', '727': 'Pescados e frutos do mar',
           '740': 'Pescados e frutos do mar', '744': 'Carnes e derivados', '760': 'Pescados e frutos do mar',
           '770': 'Outros alimentos industrializados', '780': 'Carnes e derivados', '790': 'Leite e derivados',
           '800': 'Cereais e derivados', '801': 'Cereais e derivados', '810': 'Carnes e derivados',
           '820': 'Bebidas (alcoólicas e não alcoólicas)', '821': 'Bebidas (alcoólicas e não alcoólicas)',
           '827': 'Bebidas (alcoólicas e não alcoólicas)', '830': 'Bebidas (alcoólicas e não alcoólicas)',
           '840': 'Gorduras e óleos', '850': 'Alimentos preparados', '857': 'Alimentos preparados',
           '880': 'Verduras, hortaliças e derivados'}

PREPARO = {'NAO SE APLICA': '', 'COZIDO(A)': 'cozido', 'FRITO(A)': 'frito', 'ASSADO(A)': 'assado', 'REFOGADO(A)': 'refogado',
           'CRU(A)': 'cru', 'ENSOPADO': 'ensopado', 'GRELHADO(A)/BRASA/CHURRASCO': 'grelhado ou na brasa',
           'MOLHO VERMELHO': 'ao molho vermelho', 'EMPANADO(A)/A MILANESA': 'empanado (à milanesa)', 'SOPA': 'em sopa',
           'AO VINAGRETE': 'ao vinagrete', 'MOLHO BRANCO': 'ao molho branco', 'AO ALHO E OLEO': 'ao alho e óleo',
           'COM MANTEIGA/OLEO': 'com manteiga ou óleo', 'MINGAU': 'em mingau'}

# Os nomes do IBGE vêm em maiúsculas e quase sempre sem acento: devolvemos os acentos das palavras comuns
ACENTO = dict(x.split('=') for x in '''nao=não file=filé organico=orgânico organica=orgânica organicos=orgânicos hamburguer=hambúrguer
agua=água macarrao=macarrão pao=pão paes=pães grao=grão camarao=camarão figado=fígado linguica=linguiça feijao=feijão suina=suína
suino=suíno suinos=suínos lingua=língua moida=moída moido=moído abobora=abóbora cabeca=cabeça acem=acém coracao=coração
pedacos=pedaços pedaco=pedaço cafe=café jilo=jiló mocoto=mocotó sanduiche=sanduíche brocolis=brócolis musculo=músculo
miudo=miúdo miudos=miúdos guarana=guaraná agriao=agrião limao=limão pessego=pêssego jacare=jacaré carcaca=carcaça pescoco=pescoço
chicoria=chicória almeirao=almeirão acucar=açúcar maracuja=maracujá adocante=adoçante carre=carré fuba=fubá
instantaneo=instantâneo proteina=proteína maca=maçã pacoca=paçoca sertao=sertão tonica=tônica cha=chá soluvel=solúvel
oleo=óleo oleos=óleos lactea=láctea acai=açaí cuxa=cuxá pimentao=pimentão mamao=mamão melao=melão araca=araçá cupuacu=cupuaçu
picole=picolé requeijao=requeijão chimarrao=chimarrão alcool=álcool lazanha=lasanha xerem=xerém linhaca=linhaça
acafrao=açafrão pure=purê pinhao=pinhão amendoa=amêndoa avela=avelã tucuma=tucumã mucaja=mucajá jucara=juçara india=índia
pataua=patauá salsao=salsão poro=poró oregano=orégano caja=cajá tapereba=taperebá acaja=acajá nespera=nêspera
jamelao=jamelão jamburao=jamburão torrao=torrão pacoquinha=paçoquinha cacarola=caçarola pave=pavê moca=moça
algodao=algodão ioio=ioiô pascoa=páscoa pasteis=pastéis liquido=líquido hortela=hortelã shoyo=shoyu mao=mão guizado=guisado
tracaja=tracajá salmao=salmão colonia=colônia muzarella=muçarela muzzarela=muçarela mussarela=muçarela bufala=búfala
bufalo=búfalo chines=chinês chinesa=chinesa chourico=chouriço pate=patê nescafe=nescafé terere=tereré levedo=lêvedo
energetica=energética dietetico=dietético cachaca=cachaça uisque=uísque cajuina=cajuína alcoolica=alcoólica dende=dendê
acaraje=acarajé abara=abará calabreza=calabresa mungunza=mungunzá tacaca=tacacá vatapa=vatapá baiao=baião salpicao=salpicão
bobo=bobó empadao=empadão pirao=pirão sufle=suflê manicoba=maniçoba manha=manhã jaba=jabá viscera=víscera visceras=vísceras
especie=espécie almondega=almôndega tubaina=tubaína rucula=rúcula ananas=ananás acu=açu inga=ingá roma=romã braco=braço
rizole=risole contrafile=contrafilé cara=cará maionese=maionese pao-de-queijo=pão-de-queijo gelatina=gelatina
cereais=cereais farofa=farofa crua=crua sirio=sírio sirios=sírios rapido=rápido lampiao=lampião coxao=coxão'''.split())

def acentuar(txt):
    def troca(m):
        w = m.group(0); k = w.lower()
        return ACENTO.get(k, k)
    s = re.sub(r"[A-Za-zÀ-ÿ]+", troca, txt.lower())
    s = re.sub(r'\bdo para\b', 'do pará', s)
    s = re.sub(r'\betc\b\.?', 'etc.', s)
    s = re.sub(r'\bc/\s*', 'com ', s)
    s = re.sub(r'\s+', ' ', s).strip(' ,')
    s = re.sub(r'\s*\(\s*', ' (', s); s = re.sub(r'\s*\)', ')', s)
    return s[:1].upper() + s[1:]

# O preparo concorda com o alimento: "Macaxeira, crua", "Peito de frango, cozido"
FEM = {'cozido': 'cozida', 'frito': 'frita', 'assado': 'assada', 'refogado': 'refogada', 'cru': 'crua', 'ensopado': 'ensopada',
       'grelhado ou na brasa': 'grelhada ou na brasa', 'empanado (à milanesa)': 'empanada (à milanesa)'}
FEM_PALAVRAS = {'carne', 'parte', 'pele', 'massa', 'couve', 'alface', 'vagem', 'acelga', 'fraldinha', 'picanha', 'costela', 'paleta', 'maminha', 'lingua', 'língua'}
MASC_A = {'dia', 'mapa', 'sofá', 'guaraná', 'maracujá', 'cajá', 'chá', 'fubá', 'jabá', 'cará', 'jacaré'}
def feminino(nome):
    ps = [w for w in re.findall(r"[a-zà-ÿ]+", nome.lower()) if w not in ('mini',)]
    if not ps: return False
    w = ps[0]
    if w in FEM_PALAVRAS: return True
    if w in MASC_A: return False
    return w.endswith('a') or w.endswith('ã') or w.endswith('agem') or w.endswith('ção')

REGIOES = {'N': 'Norte', 'NE': 'Nordeste', 'SE': 'Sudeste', 'SUL': 'Sul', 'CO': 'Centro-Oeste'}

def num(v):
    v = (v or '').strip()
    if v in ('', '-', 'NA', 'Tr'): return None
    try: return float(v.replace('.', '').replace(',', '.')) if ',' in v else float(v)
    except ValueError: return None

def arred(v, casas):
    if v is None: return None
    r = round(v, casas)
    return int(r) if casas == 0 else (int(r) if r == int(r) else r)

linhas = []

# ---------- IBGE ----------
rows = list(csv.reader(open(IBGE_CSV, encoding='utf-8')))
cab = [' '.join(h.split()) for h in rows[3]]
col = {nome: i for i, nome in enumerate(cab)}
def c(r, nome): return num(r[col[nome]])
vistos = {}
for r in rows[4:]:
    if not r or not r[0].strip().isdigit(): continue
    cod, desc, pcod, prep = r[0].strip(), r[1].strip(), r[2].strip(), r[3].strip()
    m = re.match(r'^PRATO DE COMIDA (N|NE|SE|SUL|CO)$', desc)
    nome = f'Prato feito típico da região {REGIOES[m.group(1)]}' if m else acentuar(desc)
    p = PREPARO.get(prep, acentuar(prep).lower())
    if p and feminino(nome): p = FEM.get(p, p)
    if p: nome = f'{nome}, {p}'
    vals = [arred(c(r, 'ENERGIA (kcal)'), 0), arred(c(r, 'CARBOIDRATO (g)'), 1), arred(c(r, 'PROTEÍNA (g)'), 1),
            arred(c(r, 'LIPÍDEOS TOTAIS (g)'), 1), arred(c(r, 'ÁCIDOS GRAXOS SATURADOS (g)'), 1),
            arred(c(r, 'ÁCIDOS GRAXOS TRANS TOTAL (g)'), 2), arred(c(r, 'FIBRA ALIMENTAR TOTAL (g)'), 1),
            arred(c(r, 'SÓDIO (mg)'), 0), arred(c(r, 'AÇÚCAR TOTAL (g)'), 1), arred(c(r, 'AÇÚCAR DE ADIÇÃO (g)'), 1)]
    chave = nome.lower()
    if chave in vistos:
        if vistos[chave] == vals: continue          # repetido, igual: fica um só
        nome = f'{nome} (cód. IBGE {cod})'          # mesmo nome, valores diferentes: identifica pelo código
    vistos[chave] = vals
    grupo = PREFIXO.get(cod[:3], 'Miscelâneas')
    linhas.append([int(cod) * 100 + int(pcod), nome, *vals, GI[grupo], 'I'])

n_ibge = len(linhas)

# ---------- USDA ----------
sel = json.load(open(os.path.join(AQUI, 'usda-selecao.json'), encoding='utf-8'))
foods = list(csv.DictReader(open(os.path.join(USDA_DIR, 'food.csv'), encoding='utf-8')))
escolha, faltou = {}, []
for pat, nome, grupo in sel:
    rx = re.compile(pat)
    m = [f for f in foods if rx.search(f['description'])]
    if not m: faltou.append(pat); continue
    escolha[m[0]['fdc_id']] = (nome, grupo, m[0]['description'])
NUT = {'1008': 'kcal', '1005': 'carb', '1003': 'prot', '1004': 'gord', '1258': 'sat', '1257': 'trans', '1079': 'fibra', '1093': 'sodio', '2000': 'acucarTot'}
val = {k: {} for k in escolha}
with open(os.path.join(USDA_DIR, 'food_nutrient.csv'), encoding='utf-8') as fh:
    for r in csv.DictReader(fh):
        if r['fdc_id'] in val and r['nutrient_id'] in NUT and r['amount'] != '':
            val[r['fdc_id']][NUT[r['nutrient_id']]] = float(r['amount'])
for fid, (nome, grupo, desc) in escolha.items():
    v = val[fid]
    linhas.append([int(fid), nome, arred(v.get('kcal'), 0), arred(v.get('carb'), 1), arred(v.get('prot'), 1), arred(v.get('gord'), 1),
                   arred(v.get('sat'), 1), arred(v.get('trans'), 2), arred(v.get('fibra'), 1), arred(v.get('sodio'), 0),
                   arred(v.get('acucarTot'), 1), None, GI[grupo], 'U'])

ids = [l[0] for l in linhas]
assert len(ids) == len(set(ids)), 'id repetido'
assert all(i > 1000 for i in ids), 'id colide com a TACO'

def js(x):
    if x is None: return 'null'
    if isinstance(x, str): return "'" + x.replace('\\', '\\\\').replace("'", "\\'") + "'"
    return repr(x)
corpo = ',\n'.join('    [' + ', '.join(js(x) for x in l) + ']' for l in linhas)
open(SAIDA, 'w', encoding='utf-8', newline='\n').write(f'''/* Gestão A & B · Tabelas que completam a TACO na tabela nutricional (geradas por ferramentas/gerar-tabelas.py, não digitadas à mão)
 * IBGE: Tabelas de Composição Nutricional dos Alimentos Consumidos no Brasil, POF 2008-2009 (IBGE, 2011),
 *   {n_ibge} alimentos e preparações. Sódio = sódio do próprio alimento (o sal da receita entra como ingrediente na ficha).
 * USDA: FoodData Central, SR Legacy (abril de 2018), domínio público (CC0). {len(linhas) - n_ibge} itens escolhidos
 *   para cozinha profissional, nomes traduzidos. O USDA não separa açúcar adicionado.
 * Valores por 100 g. null = a tabela não traz o valor.
 * Campos: [id, nome, kcal, carboidratos g, proteínas g, gorduras totais g, saturadas g, trans g, fibra g, sódio mg,
 *          açúcares totais g, açúcares adicionados g, grupo, fonte (I = IBGE, U = USDA)]
 * id do IBGE = código do alimento × 100 + código do preparo; id do USDA = fdc_id. Nenhum colide com a TACO (1 a 597).
 */
(function () {{
  const GRUPOS = {json.dumps(GRUPOS, ensure_ascii=False)};
  const rows = [
{corpo}
  ];
  const keys = ['kcal', 'carb', 'prot', 'gord', 'sat', 'trans', 'fibra', 'sodio', 'acucarTot', 'acucarAd'];
  const FONTE = {{ I: 'IBGE', U: 'USDA' }};
  if (!window.FT || !FT.TACO || !FT.TACO.adicionar) return;
  FT.TACO.adicionar(rows.map(r => {{
    const o = {{ id: r[0], nome: r[1], grupo: GRUPOS[r[12]], fonte: FONTE[r[13]] }};
    keys.forEach((k, i) => {{ o[k] = r[i + 2]; }});
    return o;
  }}));
}})();
''')
print('IBGE', n_ibge, 'USDA', len(linhas) - n_ibge, 'faltou:', faltou)
