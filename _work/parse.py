import pymupdf, re, json

d = pymupdf.open(r"C:\Users\Nikita\Downloads\Тесты по биохимии с ответами.pdf")

def yellow(colors):
    s = colors.get("stroke") or []
    if len(s) != 3: return False
    r,g,b = s
    return r > 0.85 and g > 0.7 and b < 0.5

questions = []
cur = None
for pno in range(26, 33):
    page = d[pno-1]
    hrects = [a.rect for a in (page.annots() or []) if a.type[1] == "Highlight" and yellow(a.colors)]
    lines = []
    for b in page.get_text("dict")["blocks"]:
        for l in b.get("lines", []):
            txt = "".join(s["text"] for s in l["spans"]).strip()
            if txt:
                lines.append({"text": txt, "bbox": l["bbox"]})
    lines.sort(key=lambda x: (round(x["bbox"][1],1), x["bbox"][0]))
    for ln in lines:
        t = ln["text"]
        if re.fullmatch(r"\d{1,3}", t):  # page number
            continue
        mq = re.match(r"^(\d{1,3})\.\s*(.*)$", t)
        mo = re.match(r"^([1-4])\)\s*(.*)$", t)
        if mq and 120 <= int(mq.group(1)) <= 165:
            cur = {"n": int(mq.group(1)), "q": mq.group(2).strip(), "opts": [], "page": pno}
            questions.append(cur)
        elif mo and cur is not None:
            cur["opts"].append({"i": int(mo.group(1)), "text": mo.group(2).strip(), "bbox": ln["bbox"]})
        elif cur is not None:
            if cur["opts"]:
                cur["opts"][-1]["text"] += " " + t
                cur["opts"][-1].setdefault("extra", []).append(ln["bbox"])
            else:
                cur["q"] += " " + t
    for q in questions:
        if q["page"] != pno: continue
        for o in q["opts"]:
            rects = [o["bbox"]] + o.get("extra", [])
            hi = False
            ratios = []
            for r in rects:
                R = pymupdf.Rect(r)
                inter = sum(max(0, min(R.x1,H.x1)-max(R.x0,H.x0))*max(0,min(R.y1,H.y1)-max(R.y0,H.y0)) for H in hrects)
                area = max(1e-6, R.width*R.height)
                ratios.append(inter/area)
            o["hi"] = max(ratios) > 0.45
            o["ratio"] = round(max(ratios),2)
            o.pop("bbox", None); o.pop("extra", None)

# dedupe
seen=set(); qs=[]
for q in questions:
    if q["n"] in seen: continue
    seen.add(q["n"]); qs.append(q)
qs.sort(key=lambda x:x["n"])
json.dump(qs, open(r"d:\sm\_work\nuc_parsed.json","w",encoding="utf-8"), ensure_ascii=False, indent=1)
with open(r"d:\sm\_work\nuc_report.txt","w",encoding="utf-8") as f:
    for q in qs:
        f.write(f"{q['n']}. {q['q']}\n")
        for o in q["opts"]:
            f.write(f"   {'[X]' if o['hi'] else '[ ]'} {o['i']}) {o['text']}  (r={o['ratio']})\n")
        f.write("\n")
print("questions:", len(qs), "highlighted opts:", sum(o['hi'] for q in qs for o in q['opts']), "total opts:", sum(len(q['opts']) for q in qs))
print("no-hi questions:", [q['n'] for q in qs if not any(o['hi'] for o in q['opts'])])
print("no-opts questions:", [q['n'] for q in qs if len(q['opts'])<2])
