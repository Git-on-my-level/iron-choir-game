"""Offline, shared-storage test for the separate All ships playtest."""
import hashlib
import json
import os
from datetime import timedelta

from playwright.sync_api import sync_playwright

from voyage_browser import LAYOUT, ROOT, STAMP, check

ARTIFACT = ROOT / "release" / "ALL-SHIPS.html"
OUT = ROOT / "test-results" / "all-ships"
PROFILE = "iron-choir.profile.v1"
LOG = "iron-choir.voyage-log.v1."
PILOT = {"tern", "rook", "kite", "flint", "votive", "arc", "shrike", "pall"}
ADMIRAL = {"watch", "hook", "procession", "shoal", "vigil", "latch", "loom", "anchor"}


def run(page, report):
    find, js, advance = page.locator, page.evaluate, page.clock.run_for
    # Seed the ordinary keys on the very same document origin as the edition.
    # Different file:// paths need not share localStorage in every browser.
    fresh = dict(version=1, patterns=[], endings=[], runs={}, records=[], victories=0, defeats=0, cleared=0)
    standard = {PROFILE: json.dumps(dict(fresh, patterns=["furnace"])), LOG+"enabled": "0",
                LOG+"0": json.dumps(dict(startedAt=STAMP.isoformat(), ticket={}, samples=[], commands=[], incidents=[]))}
    page.add_init_script("""if (!localStorage.length) {
        for (const [key,value] of Object.entries(%s)) localStorage.setItem(key,value);
    }""" % json.dumps(standard))

    def profile():
        ordinary = js("""([key,prefix])=>Object.fromEntries(Object.entries(localStorage)
            .filter(([k])=>k===key || k.startsWith(prefix)))""", [PROFILE, LOG])
        check(ordinary == standard, "All ships changed standard saves or flight recordings")
        saved = js("k=>JSON.parse(localStorage.getItem('all-ships.'+k))", PROFILE)
        check(saved == js("ironChoir.app.voyage.store.data") and
              js("ironChoir.app.voyage.store.status==='saved'"), "Missing private checkpoint")
        return saved

    def capture(name):
        advance(48)
        page.screenshot(path=OUT / f"{name}.jpg", type="jpeg", quality=89, animations="disabled")
        layout = js(LAYOUT)
        report["screens"][name] = layout
        check(not layout["problems"], f"{name} layout {layout}")
        check(not js("ironChoir.app.runtimeErrors") and not report["errors"] and not report["network"],
              f"{name} runtime or network errors {report}")

    def action(code):
        button = find(f'#ic [data-action="{code}"]')
        check(button.is_visible() and button.is_enabled(), f"Unavailable {code}")
        button.click(force=True)
        advance(32)

    def berths(seat, expected):
        ids = find(".ic-berths .ic-berth:enabled").evaluate_all("bs=>bs.map(b=>b.dataset.action.split(':')[1])")
        check(len(ids) == len(expected) and set(ids) == expected, f"Wrong {seat} roster {ids}")
        report[seat] = ids

    def deployment():
        return js("""() => {
            const {app,world:w}=ironChoir,s=w.ships[0];
            if (!w.paused || w.tick || w.ended || app.view.hero!==s.id || !s.initial.mods?.includes('mender'))
                throw Error('Expected paused Arc with the Shop local fitting');
            return {seed:w.seed, site:app.tour.active.voyage.site.id,
                fleet:w.ships.map(s=>[s.id,s.x,s.y,s.angle,s.initial,s.parts.length])};
        }""")

    page.goto(ARTIFACT.as_uri(), wait_until="load")
    advance(64)
    berths("pilot", PILOT)
    check(find('[data-action="berth:arc"]').get_attribute("aria-pressed") == "true" and
          find("#ic-seed").input_value() == "1", "Expected Arc and seed 1 in the hangar")
    check("All ships" in find(".ic-page-label").evaluate("el=>getComputedStyle(el,'::after').content"),
          "Missing edition label")
    initial = profile()
    unlocked = (PILOT | ADMIRAL) - {"tern", "rook", "watch", "hook"}
    check(dict(initial, patterns=sorted(initial["patterns"])) == dict(fresh, patterns=sorted(unlocked)),
          f"Expected only starter unlocks, no voyage or archive history {initial}")
    check(js("ironChoir.app.voyage.log.enabled && !ironChoir.app.voyage.log.count"),
          "Inherited the standard flight recorder")
    capture("arc-hangar")
    action("start")
    offers = find('.ic-contract-btn[data-action^="contract:"]').evaluate_all("bs=>bs.map(b=>b.dataset.action)")
    check(len(offers) == 3 and offers[0] == "contract:yard", f"Unexpected Arc offers {offers}")
    action(offers[0])
    check(profile() == initial, "Job selection committed the voyage before cast-off")
    capture("arc-job")
    action("cast-off")
    ticket = profile()["runs"]["pilot"]
    check(ticket["starter"] == "arc" and ticket["seed"] == 1 and ticket["contract"] == "yard"
          and ticket["remix"] and not ticket["orders"], f"Unexpected departure {ticket}")
    action("launch")
    checkpoint = profile()
    opening = deployment()
    check("Breach drive" in find("#voyage-skills").inner_text(), "Missing Arc drive")
    page.keyboard.press("1")
    advance(48)
    check(js("""() => {
        const w=ironChoir.world,s=w.ships[0];
        return w.paused && !w.tick && s.driveBurn?.id==='breach' && s.abilityReady?.breach===240;
    }"""), "Key 1 did not activate Breach drive at pause")
    page.keyboard.press("Space")
    advance(320)
    check(js("""() => {
        const w=ironChoir.world,s=w.ships[0];
        return w.tick>0 && s.driveBurn?.id==='breach' && s.vx*Math.cos(s.angle)+s.vy*Math.sin(s.angle)>0;
    }"""), "Breach drive produced no forward movement")
    capture("arc-breach")

    page.reload(wait_until="load")
    advance(64)
    check(find("#ic.ic-title-page").is_visible() and find('[data-action="continue:pilot"]').is_visible()
          and profile() == checkpoint, "Reload lost the voyage or skipped the main menu")
    recorded = js("k=>JSON.parse(localStorage.getItem('all-ships.'+k))", LOG+"0")
    check(js("ironChoir.app.voyage.log.count===1") and recorded["ticket"]["starter"] == "arc" and
          any(c["order"].get("ability") == "breach" for c in recorded["commands"]),
          "Missing private recording of Arc’s drive")
    capture("resume")
    action("modes")
    action("hangar:admiral")
    berths("admiral", ADMIRAL)
    action("home")
    action("continue:pilot")
    check(deployment() == opening and profile() == checkpoint, "Continue changed the deployment checkpoint")
    report["checkpoint"] = checkpoint["runs"]["pilot"]
    report["site"] = opening["site"]
    check(not js("ironChoir.app.runtimeErrors") and not report["errors"] and not report["network"],
          f"Runtime or network errors {report}")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    report = {"passed": False, "artifactSha256": hashlib.sha256(ARTIFACT.read_bytes()).hexdigest(),
              "screens": {}, "network": [], "errors": []}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, executable_path=os.getenv("CHROMIUM"),
                                     args=["--disable-dev-shm-usage"])
        report["chromium"] = browser.version
        page = browser.new_page(viewport={"width": 1366, "height": 768})
        page.context.set_offline(True)
        page.on("request", lambda r: report["network"].append(r.url) if r.url.startswith(("http:", "https:")) else None)
        page.on("websocket", lambda ws: report["network"].append(ws.url))
        page.on("pageerror", lambda e: report["errors"].append(str(e)))
        page.on("console", lambda m: report["errors"].append(m.text) if m.type == "error" else None)
        page.set_default_timeout(5000)
        page.clock.install(time=STAMP-timedelta(days=1))
        page.clock.pause_at(STAMP)
        try:
            run(page, report)
            report["passed"] = True
            print("PASS offline All ships, Arc launch, Breach drive and resume")
        except Exception as exc:
            report["failure"] = str(exc)
            page.screenshot(path=OUT/"failure.png", animations="disabled")
            raise
        finally:
            (OUT/"report.json").write_text(json.dumps(report, indent=2)+"\n")
            browser.close()


if __name__ == "__main__":
    main()
