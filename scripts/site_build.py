"""Build this tool's website: python scripts/site_build.py [folder, dist]

A copy from Beacon, the private server this page is also a tool of (site/kit/COPY.json says which version): change it there, not here.
Takes the tool's page/ as it is, puts the page kit's copy beside it in place of Beacon's own (site/kit/local.js answers from the browser's
storage), makes the addresses relative, and adds what a website needs from site/: the icons, the picture a shared link shows, the
manifest and the service worker (offline). What is this site's own is in site/site.json. No other build step."""
import hashlib
import html as text
import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "site"
SPEC = json.loads((SITE / "site.json").read_text(encoding="utf-8"))
TOOL = ROOT / SPEC["tool"]
MAN = json.loads((TOOL / "tool.json").read_text(encoding="utf-8"))
NAME = MAN["name"]
NOT_SERVED = {"site.json", "COPY.json", "sw.js"}  # sw.js goes to the top of the site, filled in


def head() -> str:
    q = {k: text.escape(v, quote=True) for k, v in SPEC.items() if isinstance(v, str)}
    return f"""<title>{q["title"]}</title>
<meta name="description" content="{q["about"]}">
<meta property="og:title" content="{q["title"]}">
<meta property="og:description" content="{q["about"]}">
<meta property="og:type" content="website">
<meta property="og:url" content="{q["home"]}">
<meta property="og:image" content="{q["home"]}{q["card"]}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="{q["theme"]}">
<link rel="manifest" href="{q["manifest"]}">
<link rel="apple-touch-icon" href="{q["touch_icon"]}">
<link rel="icon" href="{q["icon"]}">"""


def index() -> str:
    page = (TOOL / "page" / MAN.get("entry", "index.html")).read_text(encoding="utf-8")
    page = re.sub(r'<meta name="(?:robots|referrer)"[^\n]*\n|<link rel="icon"[^\n]*\n', "", page)
    kit = '<script src="site.js" defer></script>\n<script src="kit/local.js" defer></script>\n<script src="kit/page.js" defer></script>'
    page, n = re.subn(r'<script src="/p/_kit/page\.js" defer></script>', kit, page)
    page = page.replace("/p/_kit/", "kit/").replace(f"/p/{NAME}/", "")
    page, m = re.subn(r"<title>[^<]*</title>", lambda _: head(), page)
    if (n, m) != (1, 1) or "/p/" in page:
        raise SystemExit("index.html is not what this script expects")
    return page


def build(out: Path) -> None:
    if out.exists():
        shutil.rmtree(out)
    private = {*MAN.get("private", []), *MAN.get("reader", [])}
    shutil.copytree(TOOL / "page", out, ignore=lambda d, names: [n for n in names if (Path(d) / n).relative_to(TOOL / "page").as_posix() in private])
    shutil.copytree(SITE, out, dirs_exist_ok=True, ignore=lambda d, names: [n for n in names if n in NOT_SERVED or n.endswith(".html")])  # .html: the drawings the pictures were made from
    (out / "index.html").write_text(index(), encoding="utf-8")
    site = {"name": NAME, "title": MAN.get("title", NAME), "tabs": MAN.get("tabs", []), "doc_keys": MAN.get("doc_keys", []), "worker": "sw.js"}
    (out / "site.js").write_text("window.BeaconSite = " + json.dumps(site, ensure_ascii=False) + ";\n", encoding="utf-8")
    files = sorted(p.relative_to(out).as_posix() for p in out.rglob("*") if p.is_file() and p.name != SPEC["card"] and p.suffix != ".txt")
    version = hashlib.sha256(b"".join((out / f).read_bytes() for f in files)).hexdigest()[:12]
    sw = (SITE / "kit" / "sw.js").read_text(encoding="utf-8")
    for word, value in (("__NAME__", NAME), ("__VERSION__", version), ("__FILES__", json.dumps(["./", *files]))):
        sw = sw.replace(word, value)
    (out / "sw.js").write_text(sw, encoding="utf-8")
    print(f"wrote {out}: {len(files)} files, version {version}")


if __name__ == "__main__":
    build(Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "dist")
