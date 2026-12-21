"""Gera o modelo de planilha de importação da Gestão A & B.

Uso:  py ferramentas/gerar-modelo.py
Saída: assets/modelo-importacao-gestao-ab.xlsx

O app lê as abas "Insumos" e "Fichas" pelos nomes das colunas (assets/js/planilha.js).
Se mudar um título de coluna aqui, confira se planilha.js ainda o reconhece.
"""
from pathlib import Path

from openpyxl import Workbook
from openpyxl.drawing.image import Image as XLImage
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.datavalidation import DataValidation

RAIZ = Path(__file__).resolve().parent.parent
SAIDA = RAIZ / "assets" / "modelo-importacao-gestao-ab.xlsx"
LOGO = RAIZ / "assets" / "img" / "logo-160.png"

AZUL = "03264C"
VERMELHO = "C8161D"
CINZA_EX = "7A8394"
FUNDO_EX = "F2F4F8"

fonte_cab = Font(name="Arial", bold=True, color="FFFFFF", size=11)
fundo_cab = PatternFill("solid", fgColor=AZUL)
fonte_ex = Font(name="Arial", italic=True, color=CINZA_EX, size=10)
fundo_ex = PatternFill("solid", fgColor=FUNDO_EX)
fonte = Font(name="Arial", size=10)
linha_fina = Border(bottom=Side(style="thin", color="D5DAE3"))
centro = Alignment(horizontal="center", vertical="center", wrap_text=True)


def cabecalho(ws, titulos, larguras):
    for i, (t, w) in enumerate(zip(titulos, larguras), start=1):
        c = ws.cell(row=1, column=i, value=t)
        c.font, c.fill, c.alignment = fonte_cab, fundo_cab, centro
        ws.column_dimensions[c.column_letter].width = w
    ws.row_dimensions[1].height = 36
    ws.freeze_panes = "A2"


def exemplos(ws, linhas, formatos):
    for r, valores in enumerate(linhas, start=2):
        for col, v in enumerate(valores, start=1):
            c = ws.cell(row=r, column=col, value=v)
            c.font, c.fill, c.border = fonte_ex, fundo_ex, linha_fina
            if col in formatos:
                c.number_format = formatos[col]


def formatar_vazias(ws, ate_linha, colunas, formatos):
    for r in range(len(list(ws.iter_rows(min_row=2, max_row=ws.max_row))) + 2, ate_linha + 1):
        for col in range(1, colunas + 1):
            c = ws.cell(row=r, column=col)
            c.font = fonte
            if col in formatos:
                c.number_format = formatos[col]


def lista(ws, opcoes, intervalo, titulo, msg):
    dv = DataValidation(type="list", formula1='"' + ",".join(opcoes) + '"', allow_blank=True)
    dv.error, dv.errorTitle = "Escolha uma das opções da lista.", "Valor fora da lista"
    dv.prompt, dv.promptTitle = msg, titulo
    dv.showErrorMessage = False  # avisa, mas não trava quem cola dados de outra planilha
    ws.add_data_validation(dv)
    dv.add(intervalo)


wb = Workbook()

# ---------- Aba 1: Como preencher ----------
ws = wb.active
ws.title = "Como preencher"
ws.sheet_view.showGridLines = False
ws.column_dimensions["A"].width = 4
ws.column_dimensions["B"].width = 30
ws.column_dimensions["C"].width = 92
try:  # a logo só entra se o Pillow estiver instalado (pip install pillow)
    img = XLImage(str(LOGO))
    img.width = img.height = 96
    ws.add_image(img, "B2")
except ImportError:
    pass
ws["C2"] = "Gestão A&B · Modelo de importação de fichas técnicas"
ws["C2"].font = Font(name="Arial", bold=True, size=16, color=AZUL)
ws["C3"] = "Preencha as abas Insumos e Fichas, salve como .xlsx e importe no app em Configurações › Importar planilha de fichas."
ws["C3"].font = Font(name="Arial", size=11, color="333F55")
ws["C3"].alignment = Alignment(wrap_text=True, vertical="top")
ws.row_dimensions[3].height = 32

passos = [
    ("1. Insumos", "Uma linha por produto que você compra: nome, tipo (Ingrediente ou Embalagem), unidade de compra (kg, L ou un) e o preço pago por essa unidade. Ex.: salmão a R$ 72,90 o kg → unidade kg, preço 72,90."),
    ("2. Fichas", "Uma linha por ingrediente de cada ficha. Repita o nome da ficha em cada linha (ou deixe em branco nas linhas de baixo: o app entende que continua a mesma ficha)."),
    ("Dados da ficha", "Categoria, Rende (porções), Preço salão, Preço delivery e Modo de preparo podem ficar só na primeira linha da ficha."),
    ("Quantidade e unidade", "Quanto vai na receita, já limpo, e a unidade: g, kg, ml, L ou un. Ex.: 60 g de salmão; 0,5 un de alga."),
    ("Perda (%)", "Opcional. O que se perde ao limpar ou porcionar. Ex.: salmão inteiro com 50% de perda → escreva 50. O app calcula quanto precisa comprar."),
    ("Embalagens", "Entram na aba Fichas como qualquer item. Na coluna Canal, diga onde a embalagem é usada: Delivery, Salão ou Ambos. Em branco, vale Delivery."),
    ("Item fora da aba Insumos", "Se uma ficha usa algo que não está na aba Insumos, ele é criado sem preço. Depois é só colocar o preço no app (Painel › Insumos e preços)."),
    ("Exemplos", 'As linhas cinza que começam com "Ex.:" são exemplos e não são importadas. Pode apagar ou deixar.'),
    ("Formato do arquivo", "Salve como .xlsx (Excel ou Google Planilhas › Fazer download › .xlsx) ou .csv. O formato antigo .xls não é aceito."),
    ("O que acontece ao importar", "Aparece uma prévia com quantas fichas e insumos entram e os pontos para conferir. Nada do que você já tem no app é apagado, e fichas com um nome que já existe ficam de fora."),
]
r = 6
ws.cell(row=5, column=2, value="Como preencher").font = Font(name="Arial", bold=True, size=12, color=VERMELHO)
for titulo, texto in passos:
    a = ws.cell(row=r, column=2, value=titulo)
    b = ws.cell(row=r, column=3, value=texto)
    a.font = Font(name="Arial", bold=True, size=10, color=AZUL)
    b.font = Font(name="Arial", size=10, color="333F55")
    a.alignment = Alignment(vertical="top", wrap_text=True)
    b.alignment = Alignment(vertical="top", wrap_text=True)
    a.border = b.border = linha_fina
    ws.row_dimensions[r].height = 30 if len(texto) < 110 else 44
    r += 1

# ---------- Aba 2: Insumos ----------
wi = wb.create_sheet("Insumos")
cabecalho(wi, ["Nome do insumo", "Tipo", "Unidade de compra", "Preço (R$ por unidade de compra)", "Categoria"], [36, 16, 20, 22, 24])
formatos_ins = {4: '"R$" #,##0.00'}
exemplos(wi, [
    ["Ex.: Salmão inteiro", "Ingrediente", "kg", 72.90, "Peixes"],
    ["Ex.: Arroz japonês", "Ingrediente", "kg", 15.90, "Mercearia"],
    ["Ex.: Alga nori (folha)", "Ingrediente", "un", 0.95, "Mercearia"],
    ["Ex.: Pote para sushi", "Embalagem", "un", 2.30, "Embalagens"],
], formatos_ins)
formatar_vazias(wi, 300, 5, formatos_ins)
lista(wi, ["Ingrediente", "Embalagem"], "B2:B2000", "Tipo", "Ingrediente vai na receita. Embalagem é pote, sacola, hashi.")
lista(wi, ["kg", "L", "un"], "C2:C2000", "Unidade de compra", "Como você compra: kg, L ou un. O preço é por essa unidade.")

# ---------- Aba 3: Fichas ----------
wf = wb.create_sheet("Fichas")
cabecalho(wf, ["Ficha", "Categoria", "Rende (porções)", "Preço salão (R$)", "Preço delivery (R$)",
               "Ingrediente ou embalagem", "Quantidade", "Unidade", "Perda (%)", "Canal (só embalagem)", "Modo de preparo"],
          [30, 18, 12, 14, 15, 32, 12, 10, 10, 16, 48])
formatos_fic = {4: '"R$" #,##0.00', 5: '"R$" #,##0.00'}
exemplos(wf, [
    ["Ex.: Uramaki de salmão", "Uramaki", 1, 39.90, 44.90, "Arroz japonês", 55, "g", None, None, "Espalhar o arroz sobre a alga, rechear e enrolar."],
    ["Ex.: Uramaki de salmão", None, None, None, None, "Salmão inteiro", 60, "g", 50, None, None],
    ["Ex.: Uramaki de salmão", None, None, None, None, "Alga nori (folha)", 0.5, "un", None, None, None],
    ["Ex.: Uramaki de salmão", None, None, None, None, "Pote para sushi", 1, "un", None, "Delivery", None],
], formatos_fic)
formatar_vazias(wf, 800, 11, formatos_fic)
for col in ("K",):
    for row in wf.iter_rows(min_row=2, max_row=800, min_col=11, max_col=11):
        for c in row:
            c.alignment = Alignment(wrap_text=True, vertical="top")
lista(wf, ["g", "kg", "ml", "L", "un"], "H2:H5000", "Unidade", "Unidade da quantidade usada na receita.")
lista(wf, ["Delivery", "Salão", "Ambos"], "J2:J5000", "Canal", "Só para embalagens: onde ela é usada. Em branco = Delivery.")

wb.active = 0
wb.properties.title = "Modelo de importação · Gestão A&B"
wb.properties.creator = "Gestão A&B"
wb.save(SAIDA)
print("ok", SAIDA)
