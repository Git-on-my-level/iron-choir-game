"""Two real-time openings with the downloaded game and unmodified animation loop.

Only Playwright's mouse and keyboard interact with the game. Measurement reads
the clock on requestAnimationFrame. No stepped time, forced hits or retries.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import os

from playwright.sync_api import sync_playwright
from package_browser import ROOT, packages, check

OUT = ROOT / "test-results/voyage-live"
READ_PROFILE = "JSON.parse(localStorage.getItem('iron-choir.profile.v1'))"
SAMPLE = """() => {
    const w = ironChoir.world;
    const intervals = [];
    let start, prev;
    const report = window.pacing = {};
    function sample(t) {
        if (!w.paused || w.ended) {
            if (prev!==undefined) intervals.push(t - prev);
            start ??= t;
            prev = t;
        }
        if (!w.ended) return requestAnimationFrame(sample);
        intervals.sort((a,b) => a-b);
        const duration = (t - start)/1000;
        Object.assign(report, {
            ticks:w.tick, shots:w.metrics.shots, winner:w.winner,
            speed:w.speed, battleSeconds:w.time, wallSeconds:duration,
            sampledFrames:intervals.length, refreshHz:intervals.length/duration,
            frameMs95:intervals[Math.floor(intervals.length*.95)],
            slowestMs:intervals.at(-1), ratio:w.time/duration
        });
    }
    requestAnimationFrame(sample);
}"""


def trial(browser, game, seat, report):
    pilot = seat == "pilot"
    log = report[seat] = {"seed": 42, "starter": "tern" if pilot else "watch", "errors": []}
    context = browser.new_context(viewport={"width": 1440, "height": 900}, offline=True)
    page = context.new_page()
    page.set_default_timeout(8000)
    page.on("pageerror", lambda exc: log["errors"].append(str(exc)))
    page.on("console", lambda msg: log["errors"].append(msg.text) if msg.type == "error" else None)
    page.on("request", lambda req: log["errors"].append(req.url)
            if req.url.startswith(("http:", "https:")) else None)
    page.on("websocket", lambda ws: log["errors"].append(ws.url))

    def action(code):
        page.locator(f'#ic [data-action="{code}"]').click()

    def snap(stem):
        page.screenshot(path=OUT / f"{seat}-{stem}.jpg", type="jpeg", quality=94)
        check(not page.evaluate("ironChoir.app.runtimeErrors") and not log["errors"], str(log["errors"]))

    try:
        page.goto(game)
        action("modes")
        action("hangar:" + seat)
        action("berth:" + log["starter"])
        page.locator("#ic-seed").fill("42")
        action("start")
        check(page.locator('[data-action="contract:free"]').get_attribute("aria-pressed") == "true"
              and page.locator('[data-action="veteran"]').get_attribute("aria-pressed") == "false",
              "Expected independent departure without a hunter")
        snap("contracts")
        action("cast-off")
        action("launch")
        check(page.evaluate("ironChoir.app.tour.active.voyage.site.id==='toll' && ironChoir.world.tick===0"),
              "Seed 42 opening changed")
        if pilot:
            page.keyboard.down("w")
        else:
            page.keyboard.press("1")
            page.keyboard.press("h")
            check(page.evaluate("""() => {
                const team = ironChoir.app.selected();
                return team.length===3 && team.every(s=>s.intents.some(i=>i.actor==='player'&&i.mission?.kind==='hold'));
            }"""), "Hold did not reach all three ships")
        page.evaluate(SAMPLE)
        page.keyboard.press("Space")
        page.wait_for_function("ironChoir.world.tick>=24")
        if pilot:
            log["forwardSpeed"] = page.evaluate("ironChoir.world.ships[0].vx")
            check(log["forwardSpeed"] > 0, "Held W did not thrust")
            page.wait_for_function("ironChoir.world.tick>=48")
            page.keyboard.up("w")
            page.keyboard.press("2")
            check(page.evaluate("ironChoir.world.ships[0].abilityReady?.salvo>0"),
                  "Heavy salvo was not fired")
        else:
            page.locator("#resume-captain").click()
            check(page.evaluate("""ironChoir.app.selected().every(s=>
                !s.intents.some(i=>i.actor==='player'&&i.mission?.kind==='hold'))"""), "Captains did not resume")
        page.wait_for_function("window.pacing?.ticks>0", timeout=210_000)
        metrics = log["pacing"] = page.evaluate("window.pacing")
        check(metrics["speed"] == 1 and metrics["shots"] > 0 and metrics["sampledFrames"] > 0,
              f"Expected live 1× combat {metrics}")
        snap("impact")
        log["debrief"] = page.locator("#outcome-time").inner_text()
        check(("Rustjack" if pilot else "of 3 hostiles disabled") in log["debrief"],
              "The battlefield did not explain how the encounter ended")
        before = page.evaluate(READ_PROFILE)
        order = before["runs"][seat]["orders"][-1]
        check(order["type"] == "result" and order["ticks"] == metrics["ticks"] and
              (order["cause"] == "clear") == (metrics["winner"] == 0), "Terminal result did not reach disk")
        # Leave the aftermath up for two real seconds, then explicitly request the report.
        page.evaluate("() => new Promise(resolve=>setTimeout(resolve,2000))")
        check(page.locator("#see-debrief").is_visible() and page.evaluate("ironChoir.world.tick") == order["ticks"],
              "The result took over or the battle advanced during aftermath")
        page.locator("#see-debrief").click()
        if metrics["winner"] == 0:
            story = page.locator('.ic-transmission [data-action^="story:"]:enabled').first
            log["story"] = story.get_attribute("data-action")
            snap("story")
            story.click()
            check(page.evaluate(READ_PROFILE)["runs"][seat]["orders"][-1] ==
                  {"type":"story", "id":log["story"].split(":")[1]}, "Story choice was not saved")
            pick = page.locator(".ic-card").first
            log["pick"] = pick.get_attribute("data-action")
            pick.click()
        else:
            action("retry")
            action("cast-off")
        page.locator(".ic-route").wait_for()
        saved = page.evaluate(READ_PROFILE)
        log["orders"] = saved["runs"][seat]["orders"]
        page.reload()
        action("continue:" + seat)
        page.locator(".ic-route").wait_for()
        check(saved == page.evaluate(READ_PROFILE), "Reload changed the next jump")
        snap("continued")
        print("PASS", seat, metrics, flush=True)
    except Exception:
        page.screenshot(path=OUT / f"{seat}-failure.jpg")
        raise
    finally:
        context.close()


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    report = {"passed": False}
    try:
        with TemporaryDirectory(dir=OUT) as tmp, sync_playwright() as pw:
            report["receipt"] = packages(Path(tmp))
            game = (Path(tmp) / "PLAY.html").as_uri()
            browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=["--disable-dev-shm-usage"])
            report["chromium"] = browser.version
            try:
                for seat in ("pilot", "admiral"):
                    trial(browser, game, seat, report)
            finally:
                browser.close()
            report["passed"] = True
    finally:
        (OUT / "report.json").write_text(json.dumps(report, indent=2) + "\n")


if __name__ == "__main__":
    main()
