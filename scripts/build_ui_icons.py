"""Writes app/static/ui-icons.json: every icon name quoted in the panel and admin scripts that exists in the bundled MDI set.
Run after changing a script:  python3 scripts/build_ui_icons.py"""
import gzip, json, re
from pathlib import Path
app = Path(__file__).resolve().parent.parent / "app"
mdi = json.load(gzip.open(app / "mdi.json.gz", "rt"))
names = set()
for f in ("static/panel/app.js", "static/admin/admin.js", "layout.py"):
    src = (app / f).read_text()
    names |= set(re.findall(r"""['"]([a-z0-9]+(?:-[a-z0-9]+)*)['"]""", src))
out = {n: mdi[n] for n in sorted(names) if n in mdi}
(app / "static" / "ui-icons.json").write_text(json.dumps(out, separators=(",", ":")))
print(len(out), "icons")
