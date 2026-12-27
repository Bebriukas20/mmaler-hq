import sys, os, base64, tempfile
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4173/"
SAVE_SHOT = sys.argv[2] if len(sys.argv) > 2 else ""

# Tiny valid 2x2 PNG for synthetic receipt upload
TINY_PNG_B64 = "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGP4z8AARAwQCgAf7gP9i18U1AAAAABJRU5ErkJggg=="

def check_layout(page, label, width):
    info = page.evaluate("""() => {
        const docW = document.documentElement.scrollWidth;
        const winW = window.innerWidth;
        const smallInputs = [];
        for (const el of document.querySelectorAll("input, select, textarea")) {
            const st = getComputedStyle(el);
            if (st.display === "none" || st.visibility === "hidden" || el.classList.contains("sr-only")) continue;
            const rect = el.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) continue;
            if (el.type === "checkbox" || el.type === "radio") continue;
            const fs = parseFloat(st.fontSize);
            if (fs < 16) smallInputs.push({ tag: el.tagName, type: el.type, fs });
        }
        return { docW, winW, overflow: docW > winW, smallInputs };
    }""")
    if info["overflow"]:
        raise AssertionError(f"Horizontal overflow on {label} ({width}px): scrollWidth={info['docW']} > innerWidth={info['winW']}")
    if info["smallInputs"]:
        raise AssertionError(f"Inputs < 16px on {label} ({width}px): {info['smallInputs']}")

def run_viewport(pw, width, height, full_flow=False):
    browser = pw.chromium.launch()
    ctx = browser.new_context(viewport={"width": width, "height": height}, device_scale_factor=2)
    page = ctx.new_page()
    console_errs = []
    page_errs = []
    failed_reqs = []
    page.on("console", lambda m: console_errs.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: page_errs.append(str(e)))
    page.on("requestfailed", lambda r: failed_reqs.append(f"{r.url} ({r.failure})") if "fonts.g" not in r.url else None)

    page.goto(URL, wait_until="networkidle")
    page.locator("text=M.Maler HQ >> visible=true").first.wait_for()
    check_layout(page, "Overview", width)

    if SAVE_SHOT and width == 390:
        page.screenshot(path=SAVE_SHOT, full_page=False)

    # Interactive radial ring: tap Expenses legend tile
    page.locator("button:has-text('Expenses')").first.click()
    page.wait_for_timeout(150)
    check_layout(page, "Overview ring tapped", width)

    # Jobs tab
    page.locator("nav button:has-text('Jobs')").click()
    page.wait_for_selector("text=Shift Timer")
    check_layout(page, "Jobs", width)

    # Open Add Job modal via FAB -> Add Job
    page.locator("button[aria-label='Quick add']").click()
    page.locator("button:has-text('Add Job')").click()
    page.wait_for_selector("text=New Job")
    check_layout(page, "Add Job Sheet", width)

    if full_flow:
        page.fill("input[placeholder='e.g. Kitchen Fronts Spray']", "E2E Oak Doors Spray")
        page.locator("form button:has-text('Workshop')").click()
        page.fill("input[placeholder='e.g. 24500 or 24500,50']", "14 250,50")
        page.locator("button:has-text('Save Job')").click()
        page.locator("button:has-text('E2E Oak Doors Spray')").wait_for()

        # Start persisted shift timer and verify it survives reload
        page.locator("button:has-text('Start')").click()
        page.wait_for_selector("text=Shift Timer Running")
        page.reload(wait_until="networkidle")
        page.locator("nav button:has-text('Jobs')").click()
        page.wait_for_selector("text=Shift Timer Running")
        page.locator("button:has-text('Stop')").click()
        page.wait_for_selector("text=Shift Timer")
    else:
        page.locator("button:has-text('Cancel')").click()

    # Calendar tab
    page.locator("nav button:has-text('Calendar')").click()
    page.wait_for_selector("text=This Week")
    check_layout(page, "Calendar", width)

    # Expenses tab
    page.locator("nav button:has-text('Expenses')").click()
    page.wait_for_selector("text=Total Expenses")
    check_layout(page, "Expenses", width)

    # Open Add Expense modal
    page.locator("button:has-text('+ Add Expense')").click()
    page.wait_for_selector("text=New Expense")
    check_layout(page, "Add Expense Sheet", width)

    if full_flow:
        # Check no-key prompt is shown
        page.wait_for_selector("text=Add Gemini key in Settings to auto-fill")
        # Upload synthetic receipt photo -> IndexedDB
        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tf:
            tf.write(base64.b64decode(TINY_PNG_B64))
            tmp_png = tf.name
        try:
            page.locator("input[type='file'][accept='image/*']").set_input_files(tmp_png)
            page.wait_for_selector("text=Photo saved on device.")
        finally:
            os.unlink(tmp_png)
        # Test Fiken Konto auto-mapping (Ads -> 7320) & manual override
        page.locator("form button:has-text('Ads')").click()
        konto_val = page.locator("input[placeholder='4000']").input_value()
        assert konto_val == "7320", f"Expected Ads Konto 7320, got {konto_val}"
        page.fill("input[placeholder='4000']", "7325")
        page.fill("input[placeholder='e.g. Jotun Lady Wonderwall 10L']", "E2E Local Ad Boost")
        page.fill("input[placeholder='e.g. 1250,50']", "950,50")
        page.locator("button:has-text('Save Expense')").click()
        page.wait_for_selector("text=E2E Local Ad Boost")
        page.wait_for_selector("text=Konto 7325")

        # Reload and confirm IndexedDB receipt persists
        page.reload(wait_until="networkidle")
        page.locator("nav button:has-text('Expenses')").click()
        page.wait_for_selector("text=E2E Local Ad Boost")
        page.locator("button[aria-label='View receipt photo']").first.click()
        page.wait_for_selector("img[alt='Stored receipt']")
        page.locator("button[aria-label='Close receipt viewer']").click()
    else:
        page.locator("button:has-text('Cancel')").click()

    # Tax & MVA tab
    page.locator("nav button:has-text('Tax & MVA')").click()
    page.wait_for_selector("text=MVA Pot · 25%")
    page.wait_for_selector("text=Income Tax Pot")
    check_layout(page, "Tax & MVA", width)

    if full_flow:
        page.locator("button:has-text('Export Expenses CSV (Fiken Konto)')").click()
        page.wait_for_selector("text=Exported")

        # Settings sheet: Gemini key masked input + Clear Sample Data
        page.locator("button[aria-label='Open Settings']").click()
        page.wait_for_selector("text=Gemini API Key")
        check_layout(page, "Settings Sheet", width)
        key_input = page.locator("input[placeholder='AIza...']")
        assert key_input.get_attribute("type") == "password"
        key_input.fill("test-local-only-key")
        page.locator("button:has-text('Save Key')").click()
        saved = page.evaluate("() => localStorage.getItem('mmaler_hq_gemini_key_v1')")
        assert saved == "test-local-only-key"
        page.locator("button:has-text('Clear Key')").click()
        page.locator("button:has-text('Clear Sample Data')").click()
        page.locator("button:has-text('Confirm Wipe')").click()
        page.wait_for_selector("text=All sample data cleared.")
        page.locator("button[aria-label='Close settings']").click()

    browser.close()
    if console_errs or page_errs or failed_reqs:
        raise AssertionError(f"Runtime errors on {width}x{height}: console={console_errs}, page={page_errs}, failed={failed_reqs}")
    print(f"PASS {width}x{height} (full_flow={full_flow}) — 0 console/page/network errors, 0 overflow, all inputs >= 16px")

with sync_playwright() as pw:
    run_viewport(pw, 375, 667, full_flow=False)
    run_viewport(pw, 390, 844, full_flow=True)
