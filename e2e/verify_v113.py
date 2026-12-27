import sys, json
from playwright.sync_api import sync_playwright
URL = sys.argv[1]
SHOT = sys.argv[2] if len(sys.argv) > 2 else ""

def run(pw, w, h):
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=1)
    page = ctx.new_page()
    errs = []
    page.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errs.append("page: " + str(e)))
    page.on("requestfailed", lambda r: errs.append("req: " + r.url))
    page.on("response", lambda r: errs.append(f"http {r.status} {r.url}") if r.status >= 400 else None)
    page.goto(URL, wait_until="networkidle")
    page.locator("text=M.Maler HQ >> visible=true").first.wait_for()
    page.wait_for_timeout(800)
    desktop = w >= 1024
    pill = page.locator("[data-testid='cashflow-month-pill']").first
    heading = page.locator("span:text-is('Cashflow') >> visible=true").first
    svg = page.locator("svg.cashflow-chart").first
    pb, hb, sb = pill.bounding_box(), heading.bounding_box(), svg.bounding_box()
    style = pill.evaluate("e => { const s = getComputedStyle(e); return {fs: s.fontSize, bg: s.backgroundColor, color: s.color, text: e.textContent}; }")
    svginfo = svg.evaluate("""e => ({
      h: e.getBoundingClientRect().height,
      vb: e.getAttribute('viewBox'),
      rects: e.querySelectorAll('rect[fill="#11161C"]').length,
      texts: [...e.querySelectorAll('text')].map(t => [t.textContent, t.getAttribute('font-size')]),
      revStroke: [...e.querySelectorAll('path')].map(p => [p.getAttribute('stroke'), p.getAttribute('stroke-width')]),
      dots: [...e.querySelectorAll('circle')].map(c => c.getAttribute('r')),
    })""")
    overflow = page.evaluate("() => [document.documentElement.scrollWidth, window.innerWidth]")
    fab = None
    if not desktop:
        fabEl = page.locator("button[aria-label='Quick add']")
        fb = fabEl.bounding_box()
        cap = page.locator("text=/expenses:/").first.bounding_box()
        fab = {"fabTop": fb["y"], "captionBottom": cap["y"] + cap["height"], "captionRight": cap["x"] + cap["width"], "fabLeft": fb["x"]}
    # click another month point (Sep) and confirm pill text follows
    pts = svg.locator("g[style*='cursor']")
    pts.nth(0).dispatch_event("click")
    page.wait_for_timeout(200)
    after = pill.text_content()
    res = {
        "viewport": f"{w}x{h}",
        "pill": {"x": round(pb["x"]), "y": round(pb["y"]), "w": round(pb["width"]), "h": round(pb["height"]), **style},
        "heading": {"x": round(hb["x"]), "y": round(hb["y"]), "bottom": round(hb["y"] + hb["height"])},
        "svg": {"x": round(sb["x"]), "y": round(sb["y"]), **svginfo},
        "pillAfterClickFirstMonth": after,
        "overflow": overflow,
        "fab": fab,
        "errors": errs,
    }
    if SHOT and w == 2560:
        page.screenshot(path=SHOT, full_page=False)
    b.close()
    return res

with sync_playwright() as pw:
    out = [run(pw, 390, 844), run(pw, 2560, 1440)]
print(json.dumps(out, indent=1))
