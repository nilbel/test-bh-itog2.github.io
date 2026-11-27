import pathlib, re, json
root = pathlib.Path(r"d:\sm")
html = (root / "index.html").read_text(encoding="utf-8")
css = (root / "assets/css/styles.css").read_text(encoding="utf-8")
js = (root / "assets/js/app.js").read_text(encoding="utf-8")
qjs = (root / "assets/js/questions.js").read_text(encoding="utf-8")

missing_files = [p for p in ["index.html","assets/css/styles.css","assets/js/app.js","assets/js/questions.js","README.md"] if not (root / p).exists()]
ids = set(re.findall(r'id="([^"]+)"', html))
used = set(re.findall(r"\$\('#([A-Za-z0-9_-]+)'\)", js)) | set(re.findall(r"getElementById\('([A-Za-z0-9_-]+)'\)", js))
missing_ids = sorted(i for i in used if i not in ids)
asset_refs = re.findall(r'(?:src|href)="(assets/[^"]+)"', html)
missing_assets = [a for a in asset_refs if not (root / a).exists()]
views_html = set(re.findall(r'data-view="(\w+)"', html)) - {'home'}
views_used = set(re.findall(r"showView\('(\w+)'\)", js))

# questions
ns = {}
exec(qjs.replace("window.QUESTIONS = QUESTIONS;", ""), ns)
questions = ns["QUESTIONS"]
problems=[]
for q in questions:
    if not (2 <= len(q["options"]) <= 4): problems.append((q["id"],"options"))
    if not q["correct"] or any(c < 1 or c > len(q["options"]) for c in q["correct"]): problems.append((q["id"],"correct"))

print("missing files:", missing_files)
print("missing ids referenced by JS:", missing_ids)
print("missing asset refs:", missing_assets)
print("view sections in HTML:", sorted(views_html), "| showView calls:", sorted(views_used))
print("questions:", len(questions), "| ids:", questions[0]["id"], "-", questions[-1]["id"])
print("multi-answer questions:", sum(len(q["correct"])>1 for q in questions), "| total correct options:", sum(len(q["correct"]) for q in questions))
print("question data problems:", problems)
print("CSS braces:", css.count("{"), css.count("}"), "| CSS chars:", len(css))
print("ring percent CSS ok:", "var(--value, 0%)" in css, "| JS percent ok:", "target + '%'" in js)
