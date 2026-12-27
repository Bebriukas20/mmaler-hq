import sys
from playwright.sync_api import sync_playwright
URL = sys.argv[1]
SHOT = sys.argv[2] if len(sys.argv) > 2 else ""

def vis(page, sel):
    loc = page.locator(sel)
    return loc.count() > 0 and loc.first.is_visible()

def check(page, label, w):
    info = page.evaluate("""() => {
      const docW = document.documentElement.scrollWidth, winW = window.innerWidth;
      const small = [];
      for (const el of document.querySelectorAll('input, select, textarea')) {
        if (el.classList.contains('sr-only') || el.type==='checkbox' || el.type==='radio' || el.type==='file') continue;
        const r = el.getBoundingClientRect();
        if (r.width===0 || r.height===0) continue;
        const fs = parseFloat(getComputedStyle(el).fontSize);
        if (fs < 16) small.push([el.tagName, fs]);
      }
      return {docW, winW, small};
    }""")
    assert info["docW"] <= info["winW"], f"overflow {label} {w}: {info}"
    assert not info["small"], f"small inputs {label}: {info['small']}"

def run(pw, w, h):
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={"width": w, "height": h})
    page = ctx.new_page()
    errs = []
    page.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errs.append("page: " + str(e)))
    page.on("requestfailed", lambda r: errs.append("req: " + r.url) if "fonts.g" not in r.url else None)
    page.on("response", lambda r: errs.append(f"http {r.status} {r.url}") if r.status >= 400 else None)
    page.goto(URL, wait_until="networkidle")
    page.locator("text=M.Maler HQ >> visible=true").first.wait_for()
    desktop = w >= 1024
    nav = "nav[aria-label='Desktop navigation']" if desktop else "nav[aria-label='Primary navigation']"
    if desktop:
        assert vis(page, "aside[aria-label='Desktop sidebar']"), "sidebar missing"
        assert not vis(page, "nav[aria-label='Primary navigation']"), "bottom nav visible on desktop"
        assert not vis(page, "button[aria-label='Quick add']"), "FAB visible on desktop"
    else:
        assert not vis(page, "aside[aria-label='Desktop sidebar']"), "sidebar visible on mobile"
        assert vis(page, "nav[aria-label='Primary navigation']"), "bottom nav missing"
        assert vis(page, "button[aria-label='Quick add']"), "FAB missing"
    check(page, "Overview", w)
    if SHOT and w == 1440: page.screenshot(path=SHOT + "/02-v11-desktop-overview-1440.png")
    if SHOT and w == 390: page.screenshot(path=SHOT + "/04-v11-mobile-overview-390.png")

    def modal_centered(name):
        box = page.locator(".sheet-panel").first.bounding_box()
        if desktop:
            assert box["width"] <= 520, f"{name} not dialog width {box}"
            assert box["y"] > 8 and h - (box["y"] + box["height"]) > 8, f"{name} not centered {box}"
        else:
            assert abs((box["y"] + box["height"]) - h) < 3, f"{name} not bottom sheet {box}"

    page.locator(f"{nav} button:has-text('Jobs')").click()
    page.wait_for_selector("text=Shift Timer")
    check(page, "Jobs", w)
    if desktop and SHOT: page.screenshot(path=SHOT + "/desktop-jobs-1440.png")
    if desktop:
        page.get_by_role("button", name="Add Job", exact=True).first.click()
    else:
        page.locator("button[aria-label='Quick add']").click()
        page.locator("button:has-text('Add Job')").click()
    page.wait_for_selector("text=New Job")
    check(page, "Add Job", w)
    modal_centered("Add Job")
    page.locator("button:has-text('Cancel')").click()

    page.locator(f"{nav} button:has-text('Calendar')").click()
    page.wait_for_selector("text=Today")
    check(page, "Calendar", w)
    if desktop and SHOT: page.screenshot(path=SHOT + "/desktop-calendar-1440.png")

    page.locator(f"{nav} button:has-text('Expenses')").click()
    page.wait_for_selector("text=Input MVA" if desktop else "text=Total Expenses")
    check(page, "Expenses", w)
    if desktop:
        assert page.locator("table.desk-ledger").is_visible(), "ledger missing"
        if SHOT: page.screenshot(path=SHOT + "/03-v11-desktop-expenses-1440.png")
        page.get_by_role("button", name="Add Expense", exact=True).first.click()
    else:
        page.locator("button:has-text('+ Add Expense')").click()
    page.wait_for_selector("text=New Expense")
    check(page, "Add Expense", w)
    modal_centered("Add Expense")
    page.locator("button:has-text('Cancel')").click()

    page.locator(f"{nav} button:has-text('Tax & MVA')").click()
    page.wait_for_selector("text=MVA Pot · 25%")
    check(page, "Tax", w)
    if desktop and SHOT: page.screenshot(path=SHOT + "/desktop-tax-1440.png")

    if desktop:
        page.locator("aside button:has-text('Settings')").click()
    else:
        page.locator("button[aria-label='Open Settings']").click()
    page.wait_for_selector("text=Gemini API Key")
    check(page, "Settings", w)
    modal_centered("Settings")
    if desktop and SHOT: page.screenshot(path=SHOT + "/desktop-settings-1440.png")
    page.locator("button[aria-label='Close settings']").click()

    if desktop:
        page.locator("aside button:has-text('New')").first.click()
        page.wait_for_selector("[role='menu']")
        if SHOT: page.screenshot(path=SHOT + "/desktop-newmenu-1440.png")
        page.locator("[role='menuitem']:has-text('Log Hours')").click()
        page.wait_for_timeout(300)
        check(page, "Log Hours", w)
    b.close()
    assert not errs, f"errors {w}: {errs}"
    print(f"PASS {w}x{h}: layout ok, 0 overflow, inputs >=16px, 0 errors")

with sync_playwright() as pw:
    run(pw, 375, 667)
    run(pw, 390, 844)
    run(pw, 1440, 900)
