"""The new chat shell beside the mockup: same clicks in both, then a pixel count.

  /usr/bin/python3 scripts/v3-shell-compare.py [state ...]

Needs the dev server (APP_BASE_URL, default :3000) and `npm run serve` in markets-hero (:8770). Pictures go to
.v2-compare/shell-v3/. Left out of the count because they differ on purpose: the prototype's DEV controls, the
watcher strip's words and pills (last checked value, not a live price), the entries of the + menu,
and the Theme row's note (the mockup says Light on a first visit in dark).
"""
import os
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / ".v2-compare" / "shell-v3"
OUT.mkdir(parents=True, exist_ok=True)
APP = os.environ.get("APP_BASE_URL", "http://localhost:3000") + "/lab/chat"
HERO = os.environ.get("MARKETS_HERO_URL", "http://localhost:8770/ux") + "/explore/chat-app/"
LIMIT = 0.002
VIEW = {"desktop": {"viewport": {"width": 1440, "height": 900}}, "phone": {"viewport": {"width": 390, "height": 844}, "is_mobile": True, "has_touch": True}}
STILL = ("*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}"
         "nextjs-portal,.dev,.pmenu{display:none!important}.tkr-t,.tkr-l{visibility:hidden!important}.wrow{display:none!important}#amenu button:has(em):nth-of-type(2) :is(svg,em){visibility:hidden}")

type_ = lambda text: lambda p: p.locator("#box").fill(text)
press = lambda sel: lambda p: p.locator(sel).first.click()
phone_menu = lambda p: p.locator("#menu").click() if p.locator("#menu").is_visible() else None


def account(p):
    phone_menu(p)
    p.locator(".sb-foot").click()


def row_menu(p):
    phone_menu(p)
    p.locator(".sb-row").nth(1).hover()
    p.locator(".sb-more").nth(1).click()


def delete(p):
    row_menu(p)
    p.locator(".rmenu button").last.click()


STATES = {
    "new": (None, VIEW),
    "typed": (type_("Where’s support on Reliance?"), VIEW),
    "two-lines": (type_("Compare Reliance and TCS\nover the last month"), VIEW),
    "prices": (press("#kp"), VIEW),
    "account": (account, VIEW),
    "row-menu": (row_menu, VIEW),
    "delete": (delete, VIEW),
    "rail": (press("[data-rail]"), ["desktop"]),
    "drawer": (phone_menu, ["phone"]),
}


def shoot(browser, size, theme, url, act, path):
    ctx = browser.new_context(device_scale_factor=1, reduced_motion="reduce", color_scheme=theme, **VIEW[size])
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(url, wait_until="load")
    page.locator("#box").wait_for()
    page.add_style_tag(content=STILL)
    page.evaluate("document.fonts.ready")
    page.wait_for_timeout(250)
    if act:
        act(page)
        page.wait_for_timeout(700)
    page.screenshot(path=str(path))
    ctx.close()
    return errors


def one(job):
    name, act, size, theme = job
    key = f"{name}-{size}-{theme}"
    ours, ref = OUT / f"{key}.ours.png", OUT / f"{key}.ref.png"
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        try:
            errors = shoot(b, size, theme, f"{APP}?theme={theme}", act, ours)
            shoot(b, size, theme, HERO, act, ref)
        except Exception as e:  # a missing control is a finding, not a crash
            return key, 1.0, str(e).splitlines()[0]
        finally:
            b.close()
    a, r = Image.open(ours).convert("RGB"), Image.open(ref).convert("RGB")
    d = ImageChops.difference(a, r).convert("L").point(lambda v: 255 if v > 24 else 0)
    both = Image.new("RGB", (a.width * 3 + 32, a.height), (255, 0, 255))
    for i, im in enumerate((r, a, Image.composite(Image.new("RGB", a.size, (255, 0, 0)), r.point(lambda v: 160 + v // 3), d))):
        both.paste(im, (i * (a.width + 16), 0))
    both.save(OUT / f"{key}.side.png")
    return key, sum(d.histogram()[255:]) / (a.width * a.height), f"{d.getbbox() or ''} {' '.join(errors)}"


if __name__ == "__main__":
    want = set(sys.argv[1:]) or set(STATES)
    jobs = [(n, act, size, theme) for n, (act, sizes) in STATES.items() if n in want for size in sizes for theme in ("light", "dark")]
    bad = 0
    with ThreadPoolExecutor(4) as pool:
        for key, ratio, note in pool.map(one, jobs):
            ok = ratio <= LIMIT
            bad += not ok
            print(f"{'ok  ' if ok else 'DIFF'} {key:26} {ratio * 100:6.3f} %  {note}")
    print(f"{len(jobs) - bad}/{len(jobs)} within {LIMIT * 100:.1f} %")
    sys.exit(bool(bad))
