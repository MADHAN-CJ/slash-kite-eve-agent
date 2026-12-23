"""What the new chat shell does, in a real browser, on sample data (/lab/chat). Needs the dev server.

  /usr/bin/python3 scripts/v3-shell-check.py
"""
import os
import sys
from concurrent.futures import ThreadPoolExecutor

from playwright.sync_api import sync_playwright

URL = os.environ.get("APP_BASE_URL", "http://localhost:3000") + "/lab/chat"
box = "#box"


def gone(p, sel):
    """Menus fade out before they are hidden."""
    p.locator(sel).wait_for(state="hidden")
    return True



def ask_flow(p, ok):
    p.goto(URL)
    p.locator(".starts button").first.click()
    ok("a starter fills the box and does not send", p.input_value(box) == "Where’s support on Reliance?" and p.locator(".msg.me").count() == 0)
    p.keyboard.press("Enter")
    p.wait_for_timeout(90)
    ok("the typed text is travelling", p.locator(".fly").count() == 1)
    p.locator(".msg.me").wait_for()
    p.wait_for_timeout(900)
    ok("it landed in its bubble", p.locator(".fly").count() == 0 and p.evaluate("document.querySelector('.msg.me').style.color") == "")
    ok("the box is empty and at the bottom", p.input_value(box) == "" and p.locator("#field").bounding_box()["y"] > 700)
    ok("the chat is listed and selected", p.locator(".sb-item.on .t").inner_text() == "Where’s support on Reliance?")
    ok("send became stop", p.locator("#send").get_attribute("aria-label") == "Stop")
    p.fill(box, "next")
    p.keyboard.press("Enter")
    ok("no second question while answering", p.locator(".msg.me").count() == 1 and p.input_value(box) == "next")
    p.locator("#attach").click()
    p.keyboard.press("Escape")
    ok("Escape closes a menu without stopping the answer", gone(p, "#cmenu") and p.locator("#send").get_attribute("aria-label") == "Stop")
    p.keyboard.press("Escape")
    ok("Escape then stops the answer", p.locator("#send").get_attribute("aria-label") == "Send")
    p.locator("[data-nav=new]").click()
    p.wait_for_timeout(200)
    ok("New chat brings the empty screen back", p.locator(".hello").is_visible() and p.evaluate("getComputedStyle(document.querySelector('.hello')).opacity") == "1")
    p.fill(box, "two\nlines")
    p.locator("#send").click()
    p.locator(".msg.me").wait_for()
    p.wait_for_timeout(800)
    ok("a two-line question sends too", p.locator(".msg.me").inner_text() == "two\nlines" and p.locator(".fly").count() == 0)


def composer(p, ok):
    p.goto(URL)
    selected = "(()=>{const b=document.querySelector('#box');return b.value.slice(b.selectionStart,b.selectionEnd)})()"
    p.locator("#attach").click()
    p.locator("#cmenu button", has_text="Set a watcher").click()
    ok("a ready-made ask selects its first blank", p.evaluate(selected) == "[stock]")
    p.keyboard.type("TCS")
    p.keyboard.press("Tab")
    ok("Tab goes to the next blank", p.evaluate(selected) == "[level]")
    p.keyboard.type("4000")
    ok("the text reads right", p.input_value(box) == "Tell me when TCS crosses 4000")
    p.locator("#attach").click()
    p.locator("#cmenu button", has_text="Set a watcher").click()
    p.locator("#attach").click()
    p.locator("#cmenu button", has_text="Set a watcher").click()
    ok("picking the same ask again selects the blank again", p.evaluate(selected) == "[stock]")
    p.fill(box, " today")
    p.keyboard.press("Home")
    p.keyboard.type("Compare @hdf")
    p.keyboard.press("Enter")
    ok("@ picks a stock in the middle of the text", p.input_value(box) == "Compare HDFC Bank  today" and p.evaluate("document.querySelector('#box').selectionStart") == 18, p.input_value(box))
    ok("and does not send", p.locator(".msg.me").count() == 0)
    p.fill(box, "")
    p.keyboard.type("@zzz")
    ok("no match says so", "No match" in p.locator("#cmenu").inner_text())
    p.locator("#kp").click()
    p.locator("#cmenu .opt", has_text="15 min delayed").click()
    ok("price choice shows in the box and the strip", "15 min delayed" in p.locator("#kp").inner_text() and "15 min delayed" in p.locator(".tkr-l").inner_text().lower())
    p.locator("#kp").click()
    p.mouse.click(900, 200)
    ok("a click outside closes the menu", gone(p, "#cmenu"))
    p.fill(box, "\n".join("line" for _ in range(20)))
    ok("the box stops growing", p.locator(box).bounding_box()["height"] <= 161)


def sidebar(p, ok):
    p.goto(URL)
    side = lambda: round(p.locator("#sb").bounding_box()["width"])
    p.locator("[data-rail]").click()
    p.wait_for_timeout(700)
    ok("collapses", side() <= 64, side())
    p.reload()
    p.locator("#sb").wait_for()
    p.wait_for_timeout(500)
    ok("stays collapsed after a reload", side() <= 64)
    p.mouse.click(40, 500)
    p.wait_for_timeout(700)
    ok("a click on its empty part opens it", side() == 300, side())
    p.locator(".sb-rs").focus()
    p.keyboard.press("ArrowRight")
    p.wait_for_timeout(400)
    ok("arrow keys resize", side() == 316, side())
    e = p.locator(".sb-rs").bounding_box()
    p.mouse.move(e["x"] + e["width"] / 2, 400)
    p.mouse.down()
    p.mouse.move(900, 400, steps=4)
    p.mouse.up()
    p.wait_for_timeout(400)
    ok("dragging stops at the widest", side() == 480, side())
    p.reload()
    p.locator("#sb").wait_for()
    p.wait_for_timeout(500)
    ok("the width is remembered", side() == 480, side())
    p.locator(".sb-rs").dblclick()
    p.wait_for_timeout(400)
    ok("double-click resets", side() == 300, side())
    row = p.locator(".sb-row").nth(1)
    row.hover()
    row.locator(".sb-more").click()
    p.locator(".rmenu button", has_text="Delete").click()
    ok("delete asks, with Cancel focused", p.evaluate("document.activeElement.textContent").strip() == "Cancel")
    p.keyboard.press("Escape")
    ok("Escape keeps the chat", p.locator(".cf").count() == 0 and p.locator(".sb-row").count() == 6)
    row.hover()
    row.locator(".sb-more").click()
    p.locator(".rmenu button", has_text="Delete").click()
    p.locator(".cf-del").click()
    ok("Delete removes only that chat", p.locator(".sb-row").count() == 5 and "Crude oil range this week" not in p.locator(".sb-list").inner_text())
    row.hover()
    row.locator(".sb-more").click()
    p.locator(".rmenu button", has_text="Rename").click()
    ok("Rename opens with the name selected", p.evaluate("getSelection().toString()") == p.locator(".rn-i").input_value() != "")
    p.keyboard.type("   ")
    ok("an empty name cannot be saved", p.locator(".cf .pri").is_disabled())
    p.keyboard.press("Escape")
    ok("Escape keeps the old name and returns to the dots", row.locator(".t").inner_text().startswith("Bank Nifty RSI") and p.evaluate("document.activeElement.className") == "sb-more")
    p.keyboard.press("Enter")
    p.locator(".rmenu button", has_text="Rename").click()
    p.keyboard.type("Bank Nifty check")
    p.keyboard.press("Enter")
    ok("Enter saves the new name", row.locator(".t").inner_text() == "Bank Nifty check" and p.locator(".cf").count() == 0)
    row.hover()
    row.locator(".sb-more").click()
    p.locator(".rmenu button", has_text="Share").click()
    ok("Share takes that chat", "Bank Nifty check" in p.locator("#toast2").inner_text() and p.locator(".rmenu").count() == 0)
    p.locator(".sb-foot").focus()
    p.keyboard.press("Enter")
    ok("the account menu opens from the keyboard", p.locator("#amenu").is_visible())
    p.keyboard.press("Escape")
    ok("and gives focus back", gone(p, "#amenu") and p.evaluate("document.activeElement.className") == "sb-foot")
    p.locator(".sb-foot").click()
    before = p.evaluate("document.documentElement.dataset.theme")
    p.locator("#amenu button", has_text="Theme").click()
    ok("Theme switches and the menu stays", p.evaluate("document.documentElement.dataset.theme") != before and p.locator("#amenu").is_visible())
    p.locator("#amenu button", has_text="Disconnect Kite").click()
    p.locator(".sb-foot").click()
    ok("Disconnect turns into Connect", p.locator("#amenu button", has_text="Connect Kite").count() == 1 and p.locator("#amenu", has_text="Disconnect Kite").count() == 0)
    p.keyboard.press("Escape")
    p.keyboard.press("Meta+k")
    p.keyboard.type("n")
    p.keyboard.press("ArrowDown")
    want = p.locator(".find-l .on span").inner_text()
    p.keyboard.press("Enter")
    ok("search opens the chosen chat", p.locator(".find").count() == 0 and p.locator("#ttl").inner_text() == want)


def states(p, ok):
    def go(s):
        p.goto(f"{URL}?s={s}")
        p.locator("#sb").wait_for()
    go("ended")
    p.locator("#field").click(position={"x": 200, "y": 30}, force=True)
    ok("Kite ended: the box is shut and a tap asks for Kite", p.locator(box).is_disabled() and "Connect Kite" in p.locator("#toast2").inner_text())
    ok("paused count shows", p.locator(".bd9").inner_text() == "2 paused" and p.locator(".tk-i").first.inner_text().startswith("2 watchers paused"))
    go("waiting")
    ok("login under way: spinner and Cancel", p.locator("#mban .spn").count() == 1 and p.locator("#mban button").inner_text() == "Cancel")
    for s in ("full", "out"):
        go(s)
        ok(f"{s}: a card replaces the box", p.locator("#field").is_hidden() and p.locator(".longbar").is_visible())
    go("long")
    ok("long: the note is above a working box", p.locator("#field").is_visible() and p.locator(".longbar").is_visible())
    p.evaluate("document.querySelector('#scroll').scrollTop=0")
    go("nochats")
    ok("no chats: no heading", p.locator(".sb-sec").is_hidden())
    go("many")
    ok("five running: three pills and +2", p.locator(".wch").count() == 4 and p.locator(".wch.more").inner_text() == "+2" and p.locator(".wcnt").inner_text() == "5")
    ok("the strip shows the check time", "below 2,861 · checked 14:30" in p.locator(".tk-i").first.inner_text())
    p.locator(".wch").first.click()
    ok("a pill opens Watchers", p.locator("#wview").is_visible() and p.locator(".dock").is_hidden())
    go("many")
    p.set_viewport_size({"width": 1440, "height": 420})
    p.locator(".sb-row").last.scroll_into_view_if_needed()
    p.locator(".sb-row").last.hover()
    p.locator(".sb-row").last.locator(".sb-more").click()
    m = p.locator(".rmenu").bounding_box()
    ok("a menu near the bottom stays on screen", m["y"] >= 0 and m["y"] + m["height"] <= 420, m)


def scrolling(p, ok):
    p.set_viewport_size({"width": 1440, "height": 520})
    p.goto(f"{URL}?s=chat")
    p.locator(".msg.me").first.wait_for()
    p.wait_for_timeout(300)
    gap = "(()=>{const s=document.querySelector('#scroll');return s.scrollHeight-s.scrollTop-s.clientHeight})()"
    ok("a chat opens at its end", p.evaluate(gap) < 5, p.evaluate(gap))
    p.evaluate("document.querySelector('#scroll').scrollTop=0")
    p.wait_for_timeout(350)
    ok("Latest appears after scrolling up", "on" in p.locator("#toend").get_attribute("class").split())
    p.locator("#toend").click()
    p.wait_for_timeout(900)
    ok("and goes back to the end", p.evaluate(gap) < 5, p.evaluate(gap))
    p.fill(box, "one more")
    p.keyboard.press("Enter")
    p.wait_for_timeout(300)
    ok("a new question is in view", p.evaluate(gap) < 5, p.evaluate(gap))


def small(p, ok):
    for w, h in ((320, 640), (390, 844), (768, 1024), (861, 800), (1024, 768)):
        p.set_viewport_size({"width": w, "height": h})
        for s in ("new", "many", "ended", "full", "chat"):
            p.goto(f"{URL}?s={s}")
            p.locator("#sb").wait_for(state="attached")
            wide = p.evaluate("Math.max(document.documentElement.scrollWidth, document.querySelector('.main').scrollWidth + document.querySelector('.main').getBoundingClientRect().left)")
            ok(f"{w} wide, {s}: nothing spills out", wide <= w + 1, wide)
            low = p.evaluate("(()=>{const e=document.querySelector('#field').offsetParent&&document.querySelector('#field');return e?e.getBoundingClientRect().bottom:0})()")
            ok(f"{w} wide, {s}: the box is on screen", low <= h, low)
    p.set_viewport_size({"width": 390, "height": 844})
    p.goto(URL)
    p.locator("#menu").click()
    p.wait_for_timeout(350)
    p.locator("[data-nav=watchers]").click()
    p.wait_for_timeout(350)
    ok("phone: choosing a page closes the drawer", "drawer" not in p.locator("#app").get_attribute("class"))
    p.locator("#menu").click()
    p.wait_for_timeout(350)
    p.locator("[data-rail]").click()
    p.wait_for_timeout(350)
    ok("phone: the panel button closes it and does not collapse it", "drawer" not in p.locator("#app").get_attribute("class") and p.evaluate("localStorage.getItem('chat-rail')") is None)


def run(test):
    out = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        p = b.new_context(viewport={"width": 1440, "height": 900}).new_page()
        p.set_default_timeout(6000)
        p.on("pageerror", lambda e: out.append((False, "page error", str(e)[:300])))
        p.on("console", lambda m: m.type == "error" and out.append((False, "console error", m.text[:300])))
        try:
            test(p, lambda name, good, seen="": out.append((bool(good), name, "" if good else seen)))
        except Exception as e:
            out.append((False, "stopped early", str(e)[:300]))
        b.close()
    return test.__name__, out


if __name__ == "__main__":
    bad = total = 0
    with ThreadPoolExecutor(4) as pool:
        for name, out in pool.map(run, (ask_flow, composer, sidebar, states, scrolling, small)):
            for good, what, seen in out:
                total += 1
                bad += not good
                if not good:
                    print("FAIL", name, "·", what, seen)
    print(f"{total - bad}/{total} pass")
    sys.exit(bool(bad))
