"""Port the chat design's stylesheets and icons from markets-hero (read-only there) into this app.

  styles/v3/kit.css, styles/v3/app.css      copied as they are, minus the prototype's own controls
  components/v3/chat/icon-data.ts           the icon sprite and the animated icons as one table
  public/v3/img/                            the pictures the stylesheets use

  python3 scripts/v3-port-kit.py            run again whenever the mockup changes, then review the diff
"""
import json
import os
import re
import shutil
from html.parser import HTMLParser
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(os.environ.get("MARKETS_HERO_DIR", ROOT.parent / "markets-hero")) / "ux" / "explore"
# The DEV group, its States menu and the stand-in for Kite's own window are not part of the product.
PROTOTYPE = re.compile(r"^(\.dev\b|\.dev-t|\.pmenu\b|\.kw[\s.{:-]|\.kw$|#kcw|#pbtn|body:has\(#pmenu)")


def blocks(css):
    """Top-level (prelude, body) pairs; comments stay glued to the prelude that follows them."""
    out, depth, start, open_at, i = [], 0, 0, 0, 0
    while i < len(css):
        if css.startswith("/*", i):
            i = css.index("*/", i) + 2
            continue
        c = css[i]
        if c in "\"'":
            i = css.index(c, i + 1) + 1
            continue
        if c == "{":
            if depth == 0:
                open_at = i
            depth += 1
        elif c == "}":
            depth -= 1
            if depth == 0:
                out.append((css[start:open_at], css[open_at + 1:i]))
                start = i + 1
        elif c == ";" and depth == 0:
            out.append((css[start:i + 1], None))
            start = i + 1
        i += 1
    tail = css[start:]
    return out, tail


def split_selectors(sel):
    parts, depth, cur = [], 0, ""
    for c in sel:
        depth += (c == "(") - (c == ")")
        if c == "," and depth == 0:
            parts.append(cur)
            cur = ""
        else:
            cur += c
    return parts + [cur]


def clean(css):
    rules, tail = blocks(css)
    out = ""
    for prelude, body in rules:
        if body is None:
            out += prelude
            continue
        m = re.match(r"((?:\s|/\*[\s\S]*?\*/)*)([\s\S]*)", prelude)
        lead, sel = m.group(1), m.group(2)
        if sel.startswith("@font-face"):
            out += re.sub(r"/\*[\s\S]*?\*/", "", lead) and lead
            continue
        if sel.startswith(("@media", "@supports")):
            inner = clean(body)
            out += lead + (f"{sel}{{{inner}}}" if inner.strip() else "")
            continue
        if sel.startswith("@"):
            out += f"{lead}{sel}{{{body}}}"
            continue
        keep = [s for s in split_selectors(sel) if not PROTOTYPE.match(s.strip())]
        out += lead + (f"{','.join(keep)}{{{body}}}" if keep else "")
    return out + tail


def css_port(name, src):
    css = clean(src.read_text())
    # The build drops the unprefixed declaration unless the prefixed one comes first.
    css = re.sub(r"(?<!-)backdrop-filter:([^;}]+);-webkit-backdrop-filter:\1", r"-webkit-backdrop-filter:\1;backdrop-filter:\1", css)
    css = re.sub(r"url\((?:\.\./chat-app/)?assets/([\w-]+)\.png\)", r"url(/v3/img/\1.webp)", css)
    css = re.sub(r"\n{3,}", "\n\n", css)
    head = f"/* Ported from markets-hero {src.relative_to(SRC.parent.parent)} by scripts/v3-port-kit.py. Do not edit: change styles/v3/extra.css. */\n"
    (ROOT / "styles" / "v3" / name).write_text(head + css.lstrip())


class Nodes(HTMLParser):
    def __init__(self):
        super().__init__()
        self.symbols, self.stack = {}, []

    def handle_startendtag(self, tag, attrs):
        if self.stack:
            node = {"t": tag, "a": dict(attrs)}
            self.stack[-1].append(node)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "symbol":
            self.symbols[a["id"]] = []
            self.stack.append(self.symbols[a["id"]])
        elif self.stack:
            node = {"t": tag, "a": a, "k": []}
            self.stack[-1].append(node)
            self.stack.append(node["k"])

    def handle_endtag(self, tag):
        if self.stack:
            self.stack.pop()


def icons():
    parser = Nodes()
    html = (SRC / "chat-app" / "index.html").read_text()
    parser.feed(html[html.index("<defs>"):html.index("</defs>")])
    js = (SRC / "chat-kit" / "anim-icons.js").read_text()
    anim = json.loads(js[js.index("window.ANIM_ICONS=") + 18:].strip().rstrip(";"))
    # app.js gives copy one rigid motion so nothing leaves its box.
    rigid = {"rotate": [0, -8, 6, 0], "y": [0, -2, 0], "scale": [1, 1.08, 1], "transition": {"duration": 0.6, "ease": "easeInOut"}}
    for node in anim.get("i-copy", []):
        node["m"], node["s"] = rigid, {"transformOrigin": "center"}
    unused = {"i-up", "i-down", "i-upload", "i-img", "i-file"}  # thumbs and uploads are not in the app
    table = {k: anim.get(k, v) for k, v in parser.symbols.items() if k not in unused}
    lines = "\n".join(f"  {json.dumps(k)}: {json.dumps(v, separators=(',', ':'))}," for k, v in table.items())
    (ROOT / "components" / "v3" / "chat" / "icon-data.ts").write_text(
        "// Generated by scripts/v3-port-kit.py. Lucide (ISC) icons; the animated ones from @animateicons/react (MIT).\n"
        "import type { IconNode } from './icon-motion';\n\n"
        f"const DATA = {{\n{lines}\n}};\n\nexport type IconId = keyof typeof DATA;\nexport const ICONS = DATA as unknown as Record<IconId, readonly IconNode[]>;\n")
    return len(table), sum(k in anim for k in table)


if __name__ == "__main__":
    css_port("kit.css", SRC / "chat-kit" / "kit.css")
    css_port("app.css", SRC / "chat-app" / "app.css")
    img = ROOT / "public" / "v3" / "img"
    img.mkdir(parents=True, exist_ok=True)
    for f in ("watchers-empty", "kite-orange"):  # 1.6 MB PNGs in the mockup
        with Image.open(SRC / "chat-app" / "assets" / f"{f}.png") as im:
            im.thumbnail((1400, 1400))
            im.save(img / f"{f}.webp", quality=86, method=6)
    shutil.copyfile(SRC.parent / "flows" / "connect-kite" / "kite-logo.svg", img / "kite-logo.svg")
    print("icons, animated:", *icons())
