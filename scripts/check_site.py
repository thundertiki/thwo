"""Build the site into a temporary folder and check that it stands alone: python scripts/check_site.py"""
import json
import re
import tempfile
from pathlib import Path

from site_build import build  # noqa: E402


def main() -> None:
    with tempfile.TemporaryDirectory() as tmp:
        out = Path(tmp) / "dist"
        build(out)
        html, css = ((out / f).read_text(encoding="utf-8") for f in ("index.html", "style.css"))
        named = re.findall(r'(?:src|href)="([^":]+)"', html) + re.findall(r'url\("([^"]+)"\)', css)
        named += [i["src"] for i in json.loads((out / "manifest.webmanifest").read_text(encoding="utf-8"))["icons"]] + ["card.png"]
        missing = [f for f in named if not (out / f).is_file()]
        assert not missing, missing
        assert "__" not in (out / "sw.js").read_text(encoding="utf-8")
        print(f"ok: {len(named)} named files are all there")


if __name__ == "__main__":
    main()
