# Builds docs/safeguarding-learning.xlsx from docs/safeguarding-learning.json. Standard library only.
# Run from the repo folder:  python docs/safeguarding-learning.py
import importlib.util, json, os

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("catalogue", os.path.join(HERE, "tools-catalogue.py"))
cat = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cat)  # reuse its xlsx writer

with open(os.path.join(HERE, "safeguarding-learning.json"), encoding="utf-8") as fh:
    d = json.load(fh)

cases = [[c["id"], c["pseudonym"], c["year"], c["board"], c["harm"], c.get("setting", ""), c["what_went_wrong"],
          "; ".join(c["themes"]), c["learning"], c["url"]] for c in d["cases"]]
# Theme counts come from the cases themselves, so they can't drift from the data.
count = {}
for c in d["cases"]:
    for t in c["themes"]:
        count[t.lower()] = count.get(t.lower(), 0) + 1
themes = sorted(([t["theme"], str(count.get(t["theme"].lower(), 0)), t["learning"]] for t in d["themes"]), key=lambda r: -int(r[1]))
sources = [[s["title"], s.get("publisher", ""), s.get("year", ""), s.get("note", ""), s["url"]] for s in d["sources"]]

assert all(c["url"].startswith("http") for c in d["cases"]), "every case needs a URL"
cat.write_xlsx(os.path.join(HERE, "safeguarding-learning.xlsx"), [
    ("Cases", ["ID", "Person (pseudonym or initials)", "Year", "Board or area", "Type of harm", "Setting", "What went wrong", "Themes", "Learning", "Source URL"],
     cases, [8, 16, 7, 28, 26, 20, 60, 40, 50, 50], True),
    ("Themes", ["Theme", "How many cases", "Learning"], themes, [34, 10, 90], False),
    ("Sources", ["Title", "Publisher", "Year", "Note", "URL"], sources, [50, 30, 7, 50, 60], False),
])
print(len(cases), "cases,", len(themes), "themes,", len(sources), "sources")
