"""Build index.html by inlining src/engine.js into src/index.src.html."""
from pathlib import Path

root = Path(__file__).resolve().parent.parent
page = (root / "src" / "index.src.html").read_text(encoding="utf-8")
engine = (root / "src" / "engine.js").read_text(encoding="utf-8")
assert "/*ENGINE*/" in page, "placeholder missing in src/index.src.html"
(root / "index.html").write_text(page.replace("/*ENGINE*/", engine), encoding="utf-8")
print("Built index.html")
