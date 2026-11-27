import pathlib
parts=[]
for i in range(1,12):
    p=pathlib.Path(rf"d:\sm\_work\a{i:02d}.js")
    parts.append(p.read_text(encoding="utf-8"))
text="\n".join(parts)
pathlib.Path(r"d:\sm\assets\js\app.js").write_text(text, encoding="utf-8")
print("js chars", len(text), "lines", text.count("\n")+1)
