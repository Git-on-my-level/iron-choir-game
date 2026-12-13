"""Local preview only. The opening victory is staged. Pilot inputs use the normal UI."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
from voyage_browser import check, LAYOUT

root = Path(__file__).resolve().parents[1]
out = root / "test-results/carrier-practice"
out.mkdir(exist_ok=True, parents=True)
with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    tab = browser.new_page(viewport={"width":1192,"height":912})
    tab.context.set_offline(True)
    faults = []
    tab.on("pageerror", lambda e: faults.append(str(e)))
    tab.set_default_timeout(4000)
    tab.goto((root / "release/VOTIVE.html").as_uri())
    def action(a):
        tab.locator(f'#ic [data-action="{a}"]').click()
    def capture(file):
        tab.screenshot(path=out / f"{file}.jpg", type="jpeg", quality=91)
        check(not tab.evaluate(LAYOUT)['problems'], "layout "+file)
    capture('mail')
    action("story:knots-sort")
    capture('salvage')
    action("take:bombers")
    action("deck:0")
    action("mix:3")
    capture('mix')
    tab.keyboard.press("Escape")
    action("yard")
    tab.locator('.ic-mod .ic-card').first.click()
    action("launch")
    check(tab.evaluate("ironChoir.world.ships[0].initial.wingMix") == 3, "mixture not carried into battle")
    tab.keyboard.press("Space")
    tab.wait_for_function("ironChoir.world.tick > 30")
    check(tab.evaluate("localStorage.getItem('iron-choir.profile.v1')") is None, "practice used a real save")
    tab.reload()
    check(tab.locator('[data-action="story:knots-sort"]').is_enabled(), "practice failed to reset")
    check(not faults, faults)
    (out/"report.json").write_text(json.dumps(dict(passed=True,seed=2735886036,mix=3,syntheticOpening=True,errors=faults)))
    browser.close()
    print("PASS practice reload, mixed sortie, second purchase and isolated profile")
