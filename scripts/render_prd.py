"""Refresh DAT_MASTER_PRD.docx from active Markdown. Run at repo root with python-docx."""
from pathlib import Path
import re
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH

ROOT = Path(__file__).resolve().parents[1]
doc = Document()
sec = doc.sections[0]
sec.page_height, sec.page_width = Inches(11), Inches(8.5)
sec.top_margin = sec.bottom_margin = Inches(.82)
sec.header_distance = sec.footer_distance = Inches(.43)
sec.left_margin = sec.right_margin = Inches(.85)
for name, size, before, after, color in [
    ("Normal",10.5,0,6,"15283D"),("List Bullet",10.5,0,6,"15283D"),
    ("Title",24,0,10,"173A60"),("Heading 1",17,9,6,"173A60"),
    ("Heading 2",14,10,5,"0B6566")]:
    style = doc.styles[name]
    style.font.size, style.font.color.rgb = Pt(size), RGBColor.from_string(color)
    style.font.name = "Calibri" if name.startswith(("Heading","Title")) else "Cambria"
    for f in style.element.xpath("./w:rPr/w:rFonts"):
        for k in ["asciiTheme","hAnsiTheme"]:
            f.attrib.pop(qn("w:"+k),None)
    for el in style.element.xpath("./w:pPr/w:contextualSpacing"):
        el.getparent().remove(el)
    fmt = style.paragraph_format
    fmt.space_before,fmt.space_after,fmt.line_spacing = Pt(before),Pt(after),1.05
    fmt.widow_control=True

def tag(name,**attrs):
    e=OxmlElement("w:"+name)
    for key,value in attrs.items():
        e.set(qn("w:"+key),str(value))
    return e

def table(rows):
    cols=rows[0]
    widths={
        "Gate":[1.22,2.85,2.73], "Workstream":[1.52,1.31,1.19,1.64,1.14],
        "Outcome or mode":[1.62,2.33,2.85],"Risk and trigger":[2.1,3.32,1.38],
        "ID":[.49,1.38,3.36,1.57],"Stage":[1.2,2.85,2.75],
        "Requirement":[1.59,1.01,4.2],"Test":[.7,2.28,3.82],
    }[cols[0]]
    t=doc.add_table(rows=0,cols=len(cols))
    t.autofit=False
    for col,w in zip(t.columns,widths):col.width=Inches(w)
    margins=tag("tblCellMar")
    for side in ["top","bottom","left","right"]:
        margins.append(tag(side,w=90 if side in ["top","bottom"] else 90,type="dxa"))
    t._tbl.tblPr.append(margins)
    for i,record in enumerate(rows):
        assert len(record)==len(cols)
        row=t.add_row()
        pr=row._tr.get_or_add_trPr()
        pr.append(tag("cantSplit"))
        if not i:pr.append(tag("tblHeader"))
        for j,(cell,value) in enumerate(zip(row.cells,record)):
            cell.width=Inches(widths[j])
            cell.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER
            cell._tc.get_or_add_tcPr().append(tag("shd",fill="193E60" if not i else ("ECF4F7" if i%2 else "F8FAFD")))
            p=cell.paragraphs[0]
            p.paragraph_format.space_after=Pt(0)
            p.paragraph_format.line_spacing=1.03
            r=p.add_run(value)
            r.bold=not i or not j
            r.font.name="Calibri"
            r.font.size=Pt(10 if cols[0]=="Test" else 10.5)
            if not i:r.font.color.rgb=RGBColor.from_string("FFFFFF")
    doc.add_paragraph().paragraph_format.line_spacing=Pt(2)

lines=(ROOT/"DAT_MASTER_PRD.md").read_text().splitlines()
version=lines[0].split()[-1]
rows=[]
for raw in lines+[""]:
    line=raw.strip()
    if line.startswith("|"):
        if not line.startswith("|---"):
            rows.append([s.strip() for s in line.strip("|").split("|")])
        continue
    if rows:
        table(rows)
        rows=[]
    if not line:continue
    if line.startswith("!["):
        alt,path=re.fullmatch(r"!\[(.*)\]\((.*)\)",line).groups()
        p=doc.add_paragraph()
        p.alignment=WD_ALIGN_PARAGRAPH.CENTER
        pic=p.add_run().add_picture(str(ROOT/path),width=Inches(5.58 if "intake" in path else 6.76))
        pic._inline.docPr.set("descr",alt)
        continue
    style="Normal"
    for marker,sty in [("# ","Title"),("## ","Heading 1"),("### ","Heading 2"),("- ","List Bullet")]:
        if line.startswith(marker):
            line,style=line[len(marker):],sty
            break
    p=doc.add_paragraph(style=style)
    if style.startswith("Heading") and re.match(r"^(2\.[258] |3\. |[567]\. |5\.[23] |6\.[2345] |7\.[234] )",line):
        p.paragraph_format.page_break_before=True
        p.paragraph_format.space_before=Pt(0)
    for i,part in enumerate(line.split("**")):
        if part:
            run=p.add_run(part)
            if i%2:run.bold=True
for p,txt in [(sec.header.paragraphs[0],"DAT     /     Master PRD "+version),
              (sec.footer.paragraphs[0],"Director Approval Tracker     /     Product and delivery baseline")]:
    run=p.add_run(txt)
    run.font.size=Pt(9)
    run.font.color.rgb=RGBColor.from_string("46627A")
p.add_run()._r.append(tag("ptab",alignment="right",relativeTo="margin",leader="none"))
p._p.append(tag("fldSimple",instr="PAGE"))
doc.core_properties.title=lines[0][2:]
doc.core_properties.author="DAT"
doc.save(ROOT/"DAT_MASTER_PRD.docx")
