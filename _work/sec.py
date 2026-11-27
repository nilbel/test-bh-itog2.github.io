import pymupdf
d = pymupdf.open(r"C:\Users\Nikita\Downloads\Тесты по биохимии с ответами.pdf")
sel=[3]+list(range(26,36))
with open(r"d:\sm\_work\section_raw.txt","w",encoding="utf-8") as f:
    for n in sel:
        f.write(f"\n===== PAGE {n} =====\n")
        f.write(d[n-1].get_text())
print("ok")
