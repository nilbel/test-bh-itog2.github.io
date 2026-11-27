import pymupdf, json, sys
d = pymupdf.open(r"C:\Users\Nikita\Downloads\Тесты по биохимии с ответами.pdf")
with open(r"d:\sm\_work\full_text.txt", "w", encoding="utf-8") as f:
    for i, p in enumerate(d):
        f.write(f"\n===== PAGE {i+1} =====\n")
        f.write(p.get_text())
info = []
for i, p in enumerate(d):
    ann = list(p.annots() or [])
    if ann:
        info.append((i+1, [(a.type, a.colors, a.rect, a.info.get('content','')[:40]) for a in ann]))
print("pages with annots:", len(info))
for x in info[:20]: print(x)
