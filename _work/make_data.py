import json, re
qs = json.load(open(r"d:\sm\_work\nuc_parsed.json", encoding="utf-8"))
qs = [q for q in qs if 127 <= q["n"] <= 161]
clean = []
for q in qs:
    text = re.sub(r"\s+", " ", q["q"]).strip()
    opts = []
    for o in q["opts"]:
        t = re.sub(r"\s+", " ", re.sub(r"\s*БИОЛОГИЧЕСКОЕ ОКИСЛЕНИЕ\s*$", "", o["text"])).strip()
        opts.append(t)
    correct = [o["i"] for o in q["opts"] if o["hi"]]
    clean.append({"id": q["n"], "page": q["page"], "q": text, "options": opts, "correct": correct})

# sanity
assert len(clean) == 35, len(clean)
assert [c["id"] for c in clean] == list(range(127, 162))
for c in clean:
    assert 2 <= len(c["options"]) <= 4, c
    assert c["correct"], c
    assert all(1 <= n <= len(c["options"]) for n in c["correct"]), c
    for o in c["options"]:
        assert o and "БИОЛОГИЧЕСКОЕ" not in o, c

lines = []
lines.append("/* \u0422\u0435\u0441\u0442\u044b \u043f\u043e \u0442\u0435\u043c\u0435 \u00ab\u0421\u0442\u0440\u043e\u0435\u043d\u0438\u0435 \u0438 \u0444\u0443\u043d\u043a\u0446\u0438\u0438 \u043d\u0443\u043a\u043b\u0435\u0438\u043d\u043e\u0432\u044b\u0445 \u043a\u0438\u0441\u043b\u043e\u0442\u00bb. */")
lines.append("/* \u041f\u0440\u0430\u0432\u0438\u043b\u044c\u043d\u044b\u0435 \u043e\u0442\u0432\u0435\u0442\u044b \u0441\u043e\u043e\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u0443\u044e\u0442 \u0436\u0451\u043b\u0442\u043e\u0439 \u043f\u043e\u0434\u0441\u0432\u0435\u0442\u043a\u0435 \u0432 \u0438\u0441\u0445\u043e\u0434\u043d\u043e\u043c PDF. */")
lines.append("/* \u041d\u043e\u043c\u0435\u0440\u0430 \u0432\u0430\u0440\u0438\u0430\u043d\u0442\u043e\u0432 \u0432 correct \u2014 1-based, \u043a\u0430\u043a \u0432 PDF. */")
lines.append("const QUESTIONS = [")
for i, c in enumerate(clean):
    lines.append("  {")
    lines.append(f"    id: {c['id']},")
    lines.append(f"    page: {c['page']},")
    lines.append("    q: " + json.dumps(c["q"], ensure_ascii=False) + ",")
    lines.append("    options: [")
    for o in c["options"]:
        lines.append("      " + json.dumps(o, ensure_ascii=False) + ",")
    lines.append("    ],")
    lines.append(f"    correct: [{', '.join(map(str, c['correct']))}],")
    lines.append("  },")
lines.append("];")
lines.append("")
lines.append("window.QUESTIONS = QUESTIONS;")
lines.append("")
open(r"d:\sm\_work\questions_draft.js", "w", encoding="utf-8").write("\n".join(lines))
json.dump(clean, open(r"d:\sm\_work\nuc_clean.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("questions", len(clean), "multi", sum(len(c["correct"])>1 for c in clean), "single", sum(len(c["correct"])==1 for c in clean), "answers", sum(len(c["correct"]) for c in clean))
