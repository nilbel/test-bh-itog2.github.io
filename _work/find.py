import pymupdf, re
d = pymupdf.open(r"C:\Users\Nikita\Downloads\Тесты по биохимии с ответами.pdf")
out=[]
for i,p in enumerate(d):
    t=p.get_text()
    for line in t.splitlines():
        s=line.strip()
        if len(s)>3 and re.search(r"НУКЛЕИН|НУКЛЕОТИД", s.upper()):
            out.append(f"p{i+1}: {s}")
open(r"d:\sm\_work\nuc_hits.txt","w",encoding="utf-8").write("\n".join(out))
print(len(out))
