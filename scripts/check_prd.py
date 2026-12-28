"""Check active PRD content and coverage with the Python standard library."""
from pathlib import Path
import re
from xml.etree import ElementTree as ET
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
md = (ROOT / "DAT_MASTER_PRD.md").read_text()
plan = (ROOT / "DAT_MASTER_DEVELOPMENT.md").read_text()
expected, images = [], []
for raw in md.splitlines():
    line = raw.strip()
    if not line or line.startswith("|---"):
        continue
    if line.startswith("!["):
        images.append((ROOT / line.split("](")[1][:-1]).read_bytes())
    elif line.startswith("|"):
        expected.extend(x.strip() for x in line.strip("|").split("|"))
    else:
        expected.append(re.sub(r"^(#+ |- )", "", line).replace("**", ""))

ns = {"w":"http://schemas.openxmlformats.org/wordprocessingml/2006/main",
      "a":"http://schemas.openxmlformats.org/drawingml/2006/main",
      "r":"http://schemas.openxmlformats.org/officeDocument/2006/relationships"}
with ZipFile(ROOT / "DAT_MASTER_PRD.docx") as doc:
    root = ET.fromstring(doc.read("word/document.xml"))
    actual = ["".join(t.text or "" for t in p.findall(".//w:t",ns))
              for p in root.findall(".//w:p",ns)]
    assert list(filter(None,actual)) == expected, "Stale Word text or tables"
    rels = ET.fromstring(doc.read("word/_rels/document.xml.rels"))
    paths = {r.get("Id"): r.get("Target") for r in rels}
    drawings = [doc.read("word/"+paths[el.get("{"+ns["r"]+"}embed")])
                for el in root.findall(".//a:blip",ns)]
    assert images == drawings and len(images)==3, "Missing, reordered or stale diagram"
for prefix, start, end in [("FR-",1,26),("AT-",58,79),("D",1,9)]:
    found = re.findall(r"^\| "+prefix+r"(\d+) ",md,re.M)
    assert list(map(int,found)) == list(range(start,end+1)), prefix
for i in range(1,27):
    row = next(s for s in md.splitlines() if s.startswith(f"| FR-{i:02} "))
    assert f"| A{i:02}. " in row, row
assert md.splitlines()[0].split()[-1] == plan.splitlines()[0].split()[-1]
for text in [md,plan]:
    assert "Hold" in text and "automatic release only" in text
    assert "18 elapsed hours on resume" not in text
    assert "Pause both countdowns" not in text
print("PASS: Word and Markdown align. 3 flowcharts, 26 FRs, 22 ATs, 9 decision groups.")
