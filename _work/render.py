import pymupdf, re

d = pymupdf.open(r"C:\Users\Nikita\Downloads\Тесты по биохимии с ответами.pdf")
for pno in range(26, 33):
    page = d[pno-1]
    pix = page.get_pixmap(dpi=110)
    pix.save(rf"d:\sm\_work\page{pno}.png")

# diagnostics: every highlight rect + text inside + option ratios
out=[]
def yellow(colors):
    s=colors.get("stroke") or []
    return len(s)==3 and s[0]>0.85 and s[1]>0.7 and s[2]<0.5
for pno in range(26,33):
    page=d[pno-1]
    out.append(f"===== PAGE {pno} =====")
    for a in (page.annots() or []):
        if a.type[1]=="Highlight" and yellow(a.colors):
            inside=page.get_text("text", clip=a.rect).replace("\n"," | ").strip()
            out.append(f"HI {a.rect} -> {inside!r}")
open(r"d:\sm\_work\highlight_diag.txt","w",encoding="utf-8").write("\n".join(out))
print("images + diag ok")
