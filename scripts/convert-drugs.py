# Converts the Ministry of Health "הורד רשימה" export (registries.health.gov.il/Medicines)
# into public/drugs.json. Usage: python3 scripts/convert-drugs.py Medicines.xlsx public/drugs.json
import json, re, sys, openpyxl, collections
wb = openpyxl.load_workbook(sys.argv[1], read_only=True)
ws = wb.worksheets[0]
rows = ws.iter_rows(values_only=True)
hdr = next(rows)
ix = {h: i for i, h in enumerate(hdr)}
def route(form, adm):
    f = (form or "").upper(); a = adm or ""
    if "תת-עורי" in a or "תת עורי" in a: return "subcutaneous"
    if re.search(r"INJ|INFUS|הזרק|עירוי", f): return "subcutaneous"
    if re.search(r"INHAL|משאף|אינהל", f) or "שאיפה" in a: return "inhaler"
    if re.search(r"DROP|טיפ", f): return "drops"
    if re.search(r"CREAM|OINT|GEL|משחה|קרם|ג'ל|LOTION|תחליב", f) or "עורי" in a: return "ointment"
    if re.search(r"CAPS|כמוס|קפסול", f): return "capsule"
    if re.search(r"TAB|טבלי|קפלי", f): return "tablet"
    if re.search(r"SYRUP|סירופ", f): return "liquid"
    if re.search(r"SUSP|SOLUTION|תרחיף|תמיסה|ORAL", f) and "פומי" in a: return "oral_syringe"
    return ""
out = []; seen = set(); c = collections.Counter()
for r in rows:
    if not r or not r[0]: continue
    if (r[ix["שימוש וטרינרי"]] or "") == "כן": c["vet"] += 1; continue
    he = re.sub(r"\s+", " ", (r[ix["שם מסחרי בעברית"]] or "")).strip()
    en = re.sub(r"\s+", " ", (r[ix["שם מסחרי באנגלית"]] or "")).strip()
    form_full = (r[ix["צורת מינון"]] or "").strip()
    form = form_full.split(",")[0].strip()
    rt = route(form_full, r[ix["דרך מתן"]])
    active = re.sub(r"\s+", " ", (r[ix["מרכיב פעיל"]] or "")).strip()
    active = ", ".join(re.sub(r"\s*\d.*$", "", a).strip() for a in active.split(","))[:80]
    reg = str(r[0]).strip()
    if reg in seen: continue
    seen.add(reg); c[rt or "none"] += 1
    out.append([reg, he, en, form, rt, active])
json.dump(out, open(sys.argv[2], "w"), ensure_ascii=False, separators=(",", ":"))
print(len(out), dict(c))
