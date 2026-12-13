"""Play two winning study traces through the standalone game without setting outcomes.

A frozen display clock keeps browser speed out of the comparison. Each key, skill,
focus and chart click enters through the shipped handler. The ordinary tour and
helm advance a tick at a time. Only the simulation may complete an encounter.
"""
import argparse
import hashlib
import json
import os
from datetime import timedelta
from pathlib import Path

from playwright.sync_api import sync_playwright
from voyage_browser import ARTIFACT, LAYOUT, ROOT, STAMP, check

OUT = ROOT / "test-results" / "voyage-replay"
BUILD = json.loads((ROOT / "dist" / "build.json").read_text())

DRIVE = """({orders,stop})=>{
    const {world:w,app:a}=ironChoir, held=new Set(a.keys);
    const key=(k,down)=>{
        const event=new KeyboardEvent(down?'keydown':'keyup',{
            key:k==='shift'?'Shift':k,code:k==='shift'?'ShiftLeft':
              k==='1'||k==='2'?'Digit'+k:'Key'+k.toUpperCase(),bubbles:true,cancelable:true});
        document.getElementById('space').dispatchEvent(event);
    };
    const controls=keys=>{
        for(const k of held)if(!keys.includes(k)){key(k,false);held.delete(k);}
        for(const k of keys)if(!held.has(k)){key(k,true);held.add(k);}
    };
    let i=0;
    while(w.tick<stop&&!w.ended){
        while(orders[i]?.tick===w.tick){
            const {tick,...o}=orders[i++];
            if(o.type==='keys')controls(o.keys);
            else if(o.type==='ability'){
                const k=['boost','reverse','breach','slide','pivot','brake'].includes(o.ability)?'1':'2';
                key(k,true);key(k,false);
            }else if(o.type==='mission'&&o.mission.kind==='move'&&!a.view.hero){
                if(!a.order(o).ok)throw Error('Move was rejected');
            }else if(o.type==='target'){
                if(a.view.hero)a.pilot.target(o.target);
                else if(!a.order(o).ok)throw Error('Fleet focus was rejected');
            }else throw Error('Unknown study input');
        }
        if(a.view.hero)a.pilot.tick();
        a.tour.step(1);
        if(!a.view.hero)a.voyage.hud.track(1/30);
    }
    if(w.ended)controls([]);
    if(a.view.hero&&!w.ended)a.pilot.update(.1);
    a.renderUI(true);
    a.renderer.render(w,w.time);
    return {tick:w.tick,shots:w.metrics.shots,collisions:w.metrics.collisions,
        ended:w.ended,winner:w.winner,orders:i,paused:w.paused,errors:a.runtimeErrors};
}"""


def store_cover(page):
    # Export the same lettering and embedded illustration, without HUD or
    # spoilers. This separate page never alters the game under test.
    art = page.locator("#ic").evaluate("el=>getComputedStyle(el).getPropertyValue('--art-cover')")
    logo = page.locator(".ic-word").evaluate("el=>el.outerHTML")
    check("data:image/webp" in art and "Iron Choir" in logo, "Title art unavailable")
    css = (ROOT / "scripts" / "store-cover.css").read_text()
    cover = page.context.new_page()
    try:
        cover.set_viewport_size({"width":1260, "height":1000})
        cover.set_content(f"<!doctype html><style>body{{margin:0;--art-cover:{art}}}{css}</style>"
                          f'<main id="store-cover">{logo}</main>')
        cover.screenshot(path=OUT / "cover.png")
    finally:
        cover.close()


REFERENCES = {'pilot': ('keys-tern-upgrades.json', 42), 'admiral': ('watch-brave.json', 7104)}


def winning_trace(directory, mode, reference=False):
    options = []
    for file in sorted(directory.glob("**/*.json")):
        if (mode == "pilot") != file.name.startswith("keys-"):
            continue
        data = json.loads(file.read_text())
        if "runs" not in data or data["settings"]["mode"] != mode:
            continue
        # This replay starts with an empty archive and the fleet's ordinary
        # captains. The separate directed trials also issue flank and strike.
        if data["settings"].get("archive") or data["settings"].get("direct"):
            continue
        check(data["build"] == BUILD, f"Trace comes from another build {file}")
        for run in data["runs"]:
            if reference and (file.name, run["seed"]) != REFERENCES[mode]:
                continue
            if run.get("completed", True) and run["won"]:
                options.append((file.name, run))
    check(options, f"No natural wins found for {mode}")
    if reference:
        check(len(options) == 1, f"Expected a single reference trace for {mode}")
        return options[0]
    # Prefer the alternate victory, then a varied run with a paid second pick.
    return max(options, key=lambda pair: (
        pair[1]["sites"][-1].get("transmitter", {}).get("arrived", 0) > 0,
        any(e.get("buy") for e in pair[1]["sites"]),
        pair[1]["ending"] == "open",
        -pair[1]["ticks"]))


def play(browser, directory, mode, report, repeat=False, capture_batch=None, reference=False):
    source, run = winning_trace(directory, mode, reference)
    row = report[mode+("-repeat" if repeat else "")] = {
        "trace": source, "starter": run["starter"], "seed": run["seed"],
        "ending": run["ending"], "battles": [], "screens": [], "runtimeDifferences": []}
    context = browser.new_context(viewport={"width": 1600, "height": 900})
    page = context.new_page()
    page.set_default_timeout(6000)
    page.context.set_offline(True)
    page.on("pageerror", lambda exc: report["errors"].append(str(exc)))
    page.on("console", lambda msg: report["errors"].append(msg.text) if msg.type == "error" else None)
    page.on("request", lambda req: report["requests"].append(req.url)
            if req.url.startswith(("http:", "https:")) else None)
    page.on("websocket", lambda ws: report["requests"].append(ws.url))
    page.clock.install(time=STAMP-timedelta(days=1))
    page.clock.pause_at(STAMP)

    def snap(name):
        if repeat:
            return
        layout = page.evaluate(LAYOUT)
        path = f"{mode}-{name}.png"
        page.screenshot(path=OUT / path, animations="disabled")
        row["screens"].append(path)
        check(not layout["problems"], f"{name} layout {layout}")

    def click(selector):
        element = page.locator(selector)
        check(element.count() == 1 and element.is_enabled() and element.is_visible(), f"No control {selector}")
        element.click(force=True)
        page.clock.run_for(32)

    def action(name):
        click(f'#ic [data-action="{name}"]')

    def show_lane(lane):
        tab = page.locator(f'[data-action="lane:{lane}"]')
        if tab.get_attribute('aria-pressed') != "true":
            action('lane:'+lane)

    def verify_cards(lane, expected):
        tab = page.locator(f'[data-action="lane:{lane}"]')
        if not expected:
            check(tab.is_disabled(), f"{label} unexpected {lane} options")
            return
        show_lane(lane)
        got = page.locator(".ic-card").evaluate_all("els=>els.map(e=>e.dataset.action.split(':')[1])")
        check(got == expected, f"{label} {lane} hand changed {got} vs {expected}")

    try:
        page.goto(ARTIFACT.as_uri(), wait_until="load")
        page.clock.run_for(96)
        if mode == "pilot" and not repeat:
            store_cover(page)
        snap("title")
        action("modes")
        snap("seats")
        action(f"hangar:{mode}")
        action("berth:"+run["starter"])
        page.locator("#ic-seed").fill(str(run["seed"]), force=True)
        snap("hangar")
        action("start")
        check(page.locator('[data-action="contract:free"]').get_attribute("aria-pressed") == "true"
              and page.locator('[data-action="veteran"]').get_attribute("aria-pressed") == "false",
              "Study replay requires an independent departure without a hunter")
        snap("contracts")
        action("cast-off")
        for n, site in enumerate(run["sites"], start=1):
            label = f"{n:02d}-{site['id']}"
            for repair in site["repairs"]:
                idx = repair.get("index")
                if idx is None:
                    idx = [s["name"] for s in site["fleet"]].index(repair["name"])
                action(f"repair:{idx}")
            if mode == "admiral":
                action("formation:"+site["formation"])
            click(f'.ic-fork[data-fork="{site["fork"]}"]')
            if n in (1, 4, 7, 9):
                snap(label+"-chart")
            action("launch")
            opening = page.evaluate("""() => {
                const {app:a,world:w}=ironChoir;
                const d=a.tour.active.voyage;
                return {seed:w.seed,site:d.site.id,tick:w.tick,paused:w.paused,
                    mods:d.roots.map(id=>w.ships.find(s=>s.id===id).initial.mods??[])};
            }""")
            fitted = [site["mods"]] if mode == "pilot" else [s["mods"] for s in site["fleet"]]
            check(opening == {"seed":site["battleSeed"],"site":site["id"],"tick":0,"paused":True,"mods":fitted},
                  f"{label} on wrong deployment {opening}")
            clock_label = "Time remaining" if site["kind"] in ("convoy", "survive") else "Elapsed time"
            check(page.locator("#voyage-clock").get_attribute("aria-label") == clock_label,
                  f"{label} expected {clock_label}")
            # Start normally. The browser clock stays frozen during each batch,
            # so screenshots do not grant one side extra simulation ticks.
            page.keyboard.press("Space")
            last = 0
            ticks = site["ticks"]
            # Replay the inputs exactly. Different V8 releases can diverge in
            # a long collision chain. Preserve both measurements and require
            # two identical independent Chromium runs, including every loss.
            # Untimed fights use the study's observation budget for divergent replays.
            stop_tick = site.get("deadline", 300) * 30 + 1
            marks = sorted(set([min(ticks-1, 205), ticks // 2, ticks, stop_tick]))
            applied = 0
            for stop in marks:
                inputs = [o for o in site["orders"] if last <= o["tick"] < stop]
                if capture_batch:
                    actual = capture_batch(page, mode, n, last, stop, inputs)
                else:
                    actual = page.evaluate(DRIVE, {"orders": inputs, "stop": stop})
                applied += actual["orders"]
                check(not actual["errors"] and actual["orders"] == sum(o["tick"]<actual["tick"] for o in inputs)
                      and (actual["tick"] == stop or actual["ended"]), f"{label} bad input batch {actual}")
                if actual["ended"]:
                    break
                last = stop
                if stop < ticks:
                    snap(label+f"-{stop:04d}")
            expected = {"tick":ticks, "winner":0, "shots":site.get("fleetShots", site.get("shots")),
                        "collisions":site["collisions"], "paused":True}
            observed = {key:actual[key] for key in expected}
            if expected != observed:
                row["runtimeDifferences"].append({"site":site["id"],"node":expected,"chromium":observed})
            check(actual["ended"] and actual["paused"] and actual["winner"] == 0,
                  f"{label} did not end in a natural victory {actual}")
            page.clock.run_for(96)
            check(page.locator("#see-debrief").is_visible(), f"{label} missing aftermath")
            if n in (3, 6, 9):
                snap(label+"-aftermath")
            performance = page.locator("#outcome-fit").text_content()
            volley = page.locator("#outcome-volley").text_content()
            check(not performance or any(fitted), f"{label} credited an upgrade before installation")
            row["battles"].append({"site":site["id"],**observed,"inputs":applied,
                                   "system":performance,"volley":volley})
            print("PASS", mode, label, actual["tick"], "ticks", actual["shots"], "shots", flush=True)
            click("#see-debrief")
            if n in (1, 3, 5, 6, 8):
                check(site.get("story"), f"{label} study omitted the story choice")
                if n == 1:
                    snap(label+"-story")
                action("story:"+site["story"])
                choice = page.evaluate("mode=>ironChoir.app.voyage.store.data.runs[mode].orders.at(-1)", mode)
                check(choice == {"type":"story","id":site["story"]}, f"{label} wrong story order {choice}")
            if "listen" in site:
                if n == 4:
                    snap(label+"-signal")
                action("listen" if site["listen"] else "leave")
            if "pick" in site:
                for index, hand in enumerate(site["hands"]):
                    if index:
                        action("reroll")
                    verify_cards('refit', hand)
                    verify_cards('upgrade', site['workshops'][index])
                if n in (2, 5):
                    snap(label+"-salvage")
                    footer = page.locator(".ic-rewards .ic-foot").bounding_box()
                    check(footer and 0 <= footer["y"] and footer["y"] + footer["height"] <= page.viewport_size["height"],
                          f"{label} clipped salvage controls at {page.viewport_size}: {footer}")
                if site["lane"] != 'scrap':
                    show_lane(site["lane"])
                action("take:"+site["pick"])
                if "buy" in site:
                    action("yard")
                    show_lane("upgrade" if site["buy"].startswith("mod-") else "refit")
                    snap(label+"-spares")
                    action("buy:"+site["buy"])
        action("ending:"+run["ending"])
        snap("ending")
        saved = page.evaluate("JSON.parse(localStorage.getItem('iron-choir.profile.v1'))")
        expected = {k: run[k] for k in ["starter","seed","cleared","ticks","ending","cause","build","losses",
                                       "remix","signals","recovered"]}
        expected["ticks"] = sum(e["tick"] for e in row["battles"])
        check(saved["records"] == [expected] and saved["victories"] == 1 and saved["cleared"] == 9
              and saved["patterns"] == run["unlocks"], f"Record mismatch {saved['records']} vs {expected}")
        check(saved["honors"]["wins"] == [run["starter"]] and not saved["honors"]["veterans"] and
              saved["honors"]["broadcasts"] == [{k:run[k] for k in ("seed","signals","ending")}],
              f"Wrong archive honors after {mode} victory: {saved['honors']}")
        page.reload(wait_until="load")
        page.clock.run_for(96)
        action("modes")
        action(f"hangar:{mode}")
        action("berth:"+("votive" if mode == "pilot" else "vigil"))
        page.locator("#ic-seed").fill("42", force=True)
        snap("unlocked")
        action("start")
        action("cast-off")
        action("launch")
        check(page.evaluate("ironChoir.world.ships[0].cap.reserveCraft") == (12 if mode == "pilot" else 16),
              "Missing reserves on the newly earned flagship")
        if mode == "pilot":
            page.keyboard.press("2")
            check(page.evaluate("ironChoir.world.ships[0].scrambleUntil>0"), "Scramble unavailable")
        if mode == "admiral":
            toggle = page.locator("#voyage-map")
            check(toggle.get_attribute("aria-pressed") == "true", "Missing fleet tracking")
            page.keyboard.down("ArrowLeft")
            page.clock.run_for(80)
            page.keyboard.up("ArrowLeft")
            check(toggle.get_attribute("aria-pressed") == "false", "Camera fought a manual pan")
            page.keyboard.press("v")
            check(toggle.get_attribute("aria-pressed") == "true", "V did not restore tracking")
            page.evaluate("ironChoir.step(95)")
            check("Deck" in page.locator("#voyage-ships button").first.inner_text(),
                  "Bomber preparation was invisible to the Admiral")
        # Opening craft are staged in transit. After four seconds of powered
        # work they can launch. Pilot Scramble can bring that forward.
        launch = page.evaluate("""() => {
            const {world:w}=ironChoir;
            while(w.tick<180&&!w.ended&&!w.metrics.craftLaunched)ironChoir.step(15);
            return {byTick:w.tick, launches:w.metrics.craftLaunched,
                reserves:w.ships[0].cap.reserveCraft,
                active:w.ships.filter(s=>s.team===0 && s.sortie).length};
        }""")
        row["carrier"] = launch
        # These short post-win checks use the paused step API. Reframe the
        # formation once before capturing it, as a player can do with V.
        if mode == "admiral":
            page.keyboard.press("v")
        page.clock.run_for(64)
        check(launch["active"] > 0 and launch["launches"] == (12 if mode=="pilot" else 16)-launch["reserves"],
              f"Carrier did not spend finite deck stock on its new wing {launch}")
        snap("new-command")
        check(not report["requests"] and not report["errors"], str(report["errors"]))
        row["verified"] = True
    except Exception:
        page.screenshot(path=OUT / f"{mode}-failure.png", animations="disabled")
        raise
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    parser.add_argument('--reference', action='store_true',
                        help='Require the two named regression routes. Never substitute a faster winning crew.')
    args = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    sha = hashlib.sha256(ARTIFACT.read_bytes()).hexdigest()
    check(sha == BUILD["artifactHash"], "Stale offline build")
    report = {"build":BUILD, "errors":[], "requests":[], "passed":False}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, executable_path=os.getenv("CHROMIUM"),
                                     args=["--disable-dev-shm-usage"])
        report["chromium"] = browser.version
        failures = []
        try:
            for mode in ("pilot","admiral"):
                try:
                    play(browser, args.directory, mode, report, reference=args.reference)
                    play(browser, args.directory, mode, report, repeat=True, reference=args.reference)
                    check(report[mode]["battles"] == report[mode+"-repeat"]["battles"],
                          f"{mode} replay diverged within the same browser")
                except Exception as exc:
                    print("FAIL", mode, str(exc), flush=True)
                    failures.append(f"{mode} · {exc}")
            check(not failures, "\n".join(failures))
            captures = ["cover.png", *report["pilot"]["screens"], *report["admiral"]["screens"]]
            report["captures"] = {name: hashlib.sha256((OUT / name).read_bytes()).hexdigest()
                                  for name in captures}
            report["passed"] = True
        finally:
            browser.close()
            (OUT / "report.json").write_text(json.dumps(report, indent=2)+"\n")


if __name__ == "__main__":
    main()
