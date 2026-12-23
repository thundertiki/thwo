"""Build the website into a temporary folder and check that it stands alone, and that the kit's copy is as it came:
python scripts/check_site.py. A copy from Beacon, as site_build.py is: change it there, not here."""
import hashlib
import json
import re
import tempfile
from pathlib import Path

from site_build import ROOT, SITE, SPEC, build  # noqa: E402


def copied() -> int:
    stamp = json.loads((SITE / "kit" / "COPY.json").read_text(encoding="utf-8"))
    for rel, want in stamp["files"].items():
        got = hashlib.sha256((ROOT / rel).read_bytes()).hexdigest()
        assert got == want, f"{rel} was changed here; it is a copy ({stamp['from']}): change it in Beacon and copy it again"
    extra = {p.relative_to(ROOT).as_posix() for p in (SITE / "kit").iterdir()} - set(stamp["files"]) - {"site/kit/COPY.json"}
    assert not extra, f"not part of the copy: {sorted(extra)}"
    return len(stamp["files"])


def main() -> None:
    n = copied()
    with tempfile.TemporaryDirectory() as tmp:
        out = Path(tmp) / "dist"
        build(out)
        html = (out / "index.html").read_text(encoding="utf-8")
        named = re.findall(r'(?:src|href)="([^":]+)"', html) + [SPEC["card"]]
        for css in out.rglob("*.css"):
            named += [(css.parent / u).relative_to(out).as_posix() for u in re.findall(r'url\("([^":]+)"\)', css.read_text(encoding="utf-8")) if not u.startswith("/")]
        named += [i["src"] for i in json.loads((out / SPEC["manifest"]).read_text(encoding="utf-8"))["icons"]]
        missing = [f for f in named if not (out / f).is_file()]
        assert not missing, missing
        order = [html.index(f'src="{f}"') for f in ("site.js", "kit/local.js", "kit/page.js")]
        assert order == sorted(order), "local.js stands before page.js"
        assert "__" not in (out / "sw.js").read_text(encoding="utf-8")
        print(f"ok: {len(named)} named files are all there, {n} copied files as they came")


if __name__ == "__main__":
    main()
