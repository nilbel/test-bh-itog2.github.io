import pathlib
parts = [pathlib.Path(rf"d:\sm\_work\p0{i}.html").read_text(encoding="utf-8") for i in range(1,7)]
text = "\n".join(parts)
pathlib.Path(r"d:\sm\index.html").write_text(text, encoding="utf-8")
print("chars", len(text), "lines", text.count("\n")+1)
