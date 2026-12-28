import sys, json
from playwright.sync_api import sync_playwright

URL = sys.argv[1]
SHOT = sys.argv[2] if len(sys.argv) > 2 else None
DESK_SHOT = sys.argv[3] if len(sys.argv) > 3 else None

SEED_NAMES = ["Fretland Bygg AS","AH Bygg","Tharaso AS","Einarsen Eigedom","Årdal Boligbyggelag","Byggmeister Tore Hovland AS","SBM AS","Sogn Snikkarlag AS","Sognehus AS","Årdal Byggservice AS","Kollsete og Liheim Byggteam AS","Skjeldestad Bygg AS","Veidekke Entreprenør AS, Avd. Sogndal","Kleiven Sogn AS","Nordbohus Sogn AS","Hjelmeland Byggforretning AS"]

def overflow(page):
    return page.evaluate("({sw: document.documentElement.scrollWidth, bw: document.body.scrollWidth, iw: window.innerWidth})")

def nav_geometry(page):
    return page.evaluate("""() => {
      const nav = document.querySelector('nav[aria-label="Primary navigation"]');
      const btns = [...nav.querySelectorAll('button')];
      const items = btns.map(b => {
        const r = b.getBoundingClientRect();
        const label = b.querySelector('span:last-child');
        const lr = label.getBoundingClientRect();
        return {label: label.textContent, x: r.x, right: r.right, labelLeft: lr.x, labelRight: lr.right,
                clipped: label.scrollWidth > label.clientWidth + 0.5, lines: Math.round(lr.height / parseFloat(getComputedStyle(label).lineHeight || '12'))};
      });
      let overlap = false;
      for (let i = 1; i < items.length; i++) if (items[i].labelLeft < items[i-1].labelRight - 0.5) overlap = true;
      const nr = nav.getBoundingClientRect();
      return {count: items.length, labels: items.map(i => i.label), overlap, anyClipped: items.some(i => i.clipped),
              navTop: nr.top, navBottom: nr.bottom, firstLeft: items[0].x, lastRight: items[items.length-1].right, iw: innerWidth};
    }""")

def mobile(pw, w, h, shot=False):
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, is_mobile=True, has_touch=True, service_workers="block",
                        permissions=["clipboard-read", "clipboard-write"])
    page = ctx.new_page()
    errs = []
    page.on("console", lambda m: errs.append(("console", m.text)) if m.type == "error" else None)
    page.on("pageerror", lambda e: errs.append(("pageerror", str(e))))
    page.goto(URL, wait_until="networkidle")
    page.wait_for_timeout(1500)
    out = {"viewport": f"{w}x{h}"}
    out["overview_overflow"] = overflow(page)
    out["nav_overview"] = nav_geometry(page)
    page.locator('nav[aria-label="Primary navigation"] button', has_text="Builders").click()
    page.wait_for_timeout(600)
    cards = page.locator("[data-builder-card]")
    out["cards"] = cards.count()
    names = page.locator("[data-builder-card] h3").all_inner_texts()
    out["all_seed_names_present"] = all(n in names for n in SEED_NAMES)
    out["builders_overflow"] = overflow(page)
    out["nav_builders"] = nav_geometry(page)
    # note font size
    out["note_font_px"] = page.locator("[data-builder-note]").first.evaluate("e => getComputedStyle(e).fontSize")
    out["sent_dates"] = page.locator("[data-builder-card]").first.inner_text().replace("\n", " | ")
    if shot and SHOT:
        page.screenshot(path=SHOT, full_page=False)
    # status cycle on first card
    first = cards.first
    pill = first.locator("[data-builder-status]")
    out["status_before"] = pill.get_attribute("data-builder-status")
    pill.click()
    page.wait_for_timeout(200)
    out["status_after_tap"] = pill.get_attribute("data-builder-status")
    # full cycle check
    seq = [pill.get_attribute("data-builder-status")]
    for _ in range(4):
        pill.click(); page.wait_for_timeout(100)
        seq.append(pill.get_attribute("data-builder-status"))
    out["cycle_from_replied"] = seq
    # back to Replied: currently Sent -> tap once
    pill.click(); page.wait_for_timeout(150)
    out["status_for_filter"] = pill.get_attribute("data-builder-status")
    # note edit
    note = first.locator("[data-builder-note]")
    note.fill("Test note HQ")
    page.wait_for_timeout(200)
    # copy
    first.locator("[data-copy-email]").click()
    page.wait_for_timeout(200)
    out["copy_label"] = first.locator("[data-copy-email]").inner_text()
    try:
        out["clipboard"] = page.evaluate("navigator.clipboard.readText()")
    except Exception as e:
        out["clipboard"] = "n/a"
    out["mailto"] = first.locator("a[href^='mailto:']").get_attribute("href")
    # filters
    page.locator("[data-builder-filter='Replied']").click(); page.wait_for_timeout(300)
    out["replied_filter_cards"] = cards.count()
    out["replied_pill_text"] = page.locator("[data-builder-filter='Replied']").inner_text().replace("\n", " ")
    out["pass_pill_visible"] = page.locator("[data-builder-filter='Pass']").count()
    page.locator("[data-builder-filter='All']").click(); page.wait_for_timeout(300)
    out["all_filter_cards"] = cards.count()
    # add company
    page.locator("[data-add-company]:visible").first.click()
    page.wait_for_timeout(400)
    sheet = page.locator("[data-add-company-sheet]")
    out["sheet_visible"] = sheet.is_visible()
    out["sheet_overflow"] = overflow(page)
    out["sheet_input_fonts"] = sheet.locator("input").evaluate_all("els => els.map(e => getComputedStyle(e).fontSize)")
    out["sheet_date_value"] = sheet.locator("input[type=date]").input_value()
    sb = sheet.bounding_box()
    out["sheet_box"] = {k: round(v) for k, v in sb.items()}
    sheet.locator("input[type=text]").first.fill("Test Bygg AS")
    sheet.locator("input[placeholder='Sogndal']").fill("Luster")
    sheet.locator("input[type=email]").fill("post@testbygg.example")
    sheet.locator("button[type=submit]").click()
    page.wait_for_timeout(400)
    out["cards_after_add"] = cards.count()
    out["first_card_after_add"] = cards.first.locator("h3").inner_text()
    # reload persistence
    page.reload(wait_until="networkidle")
    page.wait_for_timeout(800)
    page.locator('nav[aria-label="Primary navigation"] button', has_text="Builders").click()
    page.wait_for_timeout(500)
    out["cards_after_reload"] = cards.count()
    fret = page.locator("[data-builder-card]", has_text="Fretland Bygg AS").first
    out["status_after_reload"] = fret.locator("[data-builder-status]").get_attribute("data-builder-status")
    out["note_after_reload"] = fret.locator("[data-builder-note]").input_value()
    out["custom_after_reload"] = page.locator("[data-builder-card]", has_text="Test Bygg AS").count()
    stored = page.evaluate("JSON.parse(localStorage.getItem('mmaler_hq_builders_v1') || '[]').length")
    out["stored_count"] = stored
    # reset test mutations
    page.evaluate("localStorage.removeItem('mmaler_hq_builders_v1')")
    page.reload(wait_until="networkidle")
    page.wait_for_timeout(800)
    page.locator('nav[aria-label="Primary navigation"] button', has_text="Builders").click()
    page.wait_for_timeout(500)
    out["cards_after_reset"] = cards.count()
    out["statuses_after_reset"] = sorted(set(page.locator("[data-builder-status]").evaluate_all("els => els.map(e => e.dataset.builderStatus)")))
    out["notes_after_reset"] = [v for v in page.locator("[data-builder-note]").evaluate_all("els => els.map(e => e.value)") if v]
    # other tabs still reachable
    tabs_ok = {}
    for label in ["Overview", "Jobs", "Calendar", "Expenses", "Tax"]:
        page.locator('nav[aria-label="Primary navigation"] button', has_text=label).first.click()
        page.wait_for_timeout(400)
        tabs_ok[label] = overflow(page)["sw"] <= w
    out["other_tabs_no_overflow"] = tabs_ok
    out["errors"] = errs
    b.close()
    return out

def desktop(pw, w, h, shot=False):
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={"width": w, "height": h}, service_workers="block")
    page = ctx.new_page()
    errs = []
    page.on("console", lambda m: errs.append(("console", m.text)) if m.type == "error" else None)
    page.on("pageerror", lambda e: errs.append(("pageerror", str(e))))
    page.goto(URL, wait_until="networkidle")
    page.wait_for_timeout(5000)
    out = {"viewport": f"{w}x{h}"}
    out["monitor_visible"] = page.locator("[data-live-monitor]").is_visible()
    out["preview_visible"] = page.locator("[data-live-site-preview]").is_visible()
    out["iframe_count"] = page.locator("iframe").count()
    out["overview_overflow"] = overflow(page)
    side = page.locator('nav[aria-label="Desktop navigation"]')
    out["sidebar_items"] = side.locator("button").all_inner_texts()
    side.locator("button", has_text="Builders").click()
    page.wait_for_timeout(700)
    out["cards"] = page.locator("[data-builder-card]").count()
    out["builders_overflow"] = overflow(page)
    out["bottom_nav_visible"] = page.locator('nav[aria-label="Primary navigation"]').is_visible()
    out["h1"] = page.locator("h1.desk-title").inner_text()
    cols = page.locator("[data-builder-card]").evaluate_all("els => new Set(els.map(e => Math.round(e.getBoundingClientRect().x))).size")
    out["grid_columns"] = cols
    if shot and DESK_SHOT:
        page.screenshot(path=DESK_SHOT, full_page=False)
    out["errors"] = errs
    b.close()
    return out

with sync_playwright() as pw:
    res = [mobile(pw, 390, 844, shot=True), mobile(pw, 375, 667), desktop(pw, 1440, 900, shot=True)]
print(json.dumps(res, indent=1, ensure_ascii=False))
