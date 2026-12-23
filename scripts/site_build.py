"""Build the website: python scripts/site_build.py [folder, dist]

Takes tools/thwo/page/ as it is, leaves Beacon's script out of index.html, makes its addresses relative, and adds what a website needs from
site/: the icons, the picture a shared link shows, the manifest (Add to Home Screen) and the service worker (offline). No other build step."""
import hashlib
import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PAGE, SITE = ROOT / "tools" / "thwo" / "page", ROOT / "site"
HOME = "https://thundertiki.github.io/thwo/"
ABOUT = "Put the sound laws in order until every word comes out as it was written down. A machine for historical linguistics."
HEAD = f"""<title>Thwo: a machine for sound change</title>
<meta name="description" content="{ABOUT}">
<meta property="og:title" content="Thwo: a machine for sound change">
<meta property="og:description" content="{ABOUT}">
<meta property="og:type" content="website">
<meta property="og:url" content="{HOME}">
<meta property="og:image" content="{HOME}card.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0c252a">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icon-180.png">"""


def build(out: Path) -> None:
    if out.exists():
        shutil.rmtree(out)
    shutil.copytree(PAGE, out)
    for f in SITE.iterdir():
        if f.suffix != ".html":  # the drawings the pictures were made from
            shutil.copyfile(f, out / f.name)
    html = (PAGE / "index.html").read_text(encoding="utf-8")
    html = re.sub(r'<script src="/p/_kit/[^\n]*\n|<meta name="robots"[^\n]*\n|<meta name="referrer"[^\n]*\n', "", html).replace("/p/thwo/", "")
    html = html.replace("<title>Thwo</title>", HEAD).replace('<link rel="icon" href="data:,">', '<link rel="icon" href="icon-192.png">')
    if "/p/" in html or HEAD not in html:
        raise SystemExit("index.html is not what this script expects")
    (out / "index.html").write_text(html, encoding="utf-8")
    files = sorted(p.relative_to(out).as_posix() for p in out.rglob("*") if p.is_file() and p.name not in ("sw.js", "card.png") and p.suffix != ".txt")
    version = hashlib.sha256(b"".join((out / f).read_bytes() for f in files)).hexdigest()[:12]
    sw = (SITE / "sw.js").read_text(encoding="utf-8").replace("__VERSION__", version).replace("__FILES__", json.dumps(["./", *files]))
    (out / "sw.js").write_text(sw, encoding="utf-8")
    print(f"wrote {out}: {len(files)} files, version {version}")


if __name__ == "__main__":
    build(Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "dist")
