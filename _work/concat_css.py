import pathlib
parts=[]
for i in range(1,12):
    p=pathlib.Path(rf"d:\sm\_work\c{i:02d}.css")
    parts.append(p.read_text(encoding="utf-8"))
text="\n".join(parts)
pathlib.Path(r"d:\sm\assets\css\styles.css").write_text(text, encoding="utf-8")
print("css chars", len(text), "lines", text.count("\n")+1)
