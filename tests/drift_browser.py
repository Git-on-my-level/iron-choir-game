"""Offline Chromium checks. The shot and storm trials use assisted sandbox placement."""
import json
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "test-results" / "drift"
STAMP = datetime(2026, 1, 1, tzinfo=timezone.utc)


def check(condition, message):
    if not condition:
        raise AssertionError(message)


def run(page, errors):
    find, js, advance = page.locator, page.evaluate, page.clock.run_for

    def click(selector):
        button = find(selector)
        check(button.is_visible() and button.is_enabled(), f"Unavailable control {selector}")
        # Frozen time cannot supply the stability frames Playwright normally waits for.
        button.click(force=True)
        advance(48)

    def capture(name):
        advance(48)
        faults = js("ironChoir.app.runtimeErrors")
        check(not errors and not faults, f"Browser errors {errors}, runtime faults {faults}")
        page.screenshot(path=OUT / f"{name}.png", animations="disabled")

    page.goto((ROOT / "PLAY.html").as_uri()+"#training", wait_until="load")
    advance(96)
    js((ROOT / "tests/render-probes.js").read_text())
    click("#fc-sandbox")
    js("ironChoir.scenario('duel', 42)")
    click("#btn-foundry")
    find("#design-hull").select_option("talon")
    find("#design-battery").select_option("recessed")
    advance(48)
    check("Set a pair" in find("#battery-description").inner_text(), "Missing fork tradeoff")
    find("#design-hull").select_option("lancer")
    advance(48)
    check(find("#design-battery").input_value() == "axial" and
          find("#design-battery option[value=recessed]").is_disabled(), "Recessed pair leaked onto a solid hull")
    click("[data-design-hull=petrel]")
    check(find("#design-hull").input_value() == "petrel", "Petrel quick pick lost its hull")
    preview = js("renderProbe.surface('#design-preview')")
    check(preview["colorful"] > 20 and preview["range"] > 40, f"Blank Petrel preview {preview}")
    fleet = find("#design-fleet")
    petrel = fleet.inner_text()
    check(fleet.is_visible() and any(c.isdigit() for c in petrel), f"Missing fleet impact {petrel!r}")
    click("#pin-design")
    check(find("#design-stats em").count() == 0, "Identical fitting showed a signed delta")
    find("#design-preset").select_option("1")  # Existing torpedo Lancer fitting.
    advance(48)
    compare = find("#design-compare")
    check(find("#design-hull").input_value() == "lancer" and fleet.inner_text() != petrel,
          "Preset switch left the Petrel fitting or fleet numbers in place")
    check(compare.is_visible() and "petrel" in compare.inner_text().lower(),
          f"Preset switch lost pinned comparison {compare.inner_text()!r}")
    deltas = find("#design-stats em").all_inner_texts()
    check(deltas and all(d.startswith(("+", "−", "-")) for d in deltas), f"Missing signed deltas {deltas}")
    click("#stock-design")
    check("stock" in compare.inner_text().lower() and find("#stock-design").is_disabled(),
          f"Stock reset kept the pinned opponent {compare.inner_text()!r}")
    click("[data-design-hull=petrel]")
    click("#pin-design")
    click("[data-design-hull=cairn]")
    check("petrel" in compare.inner_text().lower(), "Quick pick cleared pinned fitting")
    capture("01-foundry")
    check("Original fit" in find("#design-hint").inner_text(), "Missing original fitting hint")
    find("#design-name").fill("Field refit")
    advance(48)
    check("Original fit" not in find("#design-hint").inner_text(), "Edited design still shown as original")
    click("#test-design")
    trial = js("ironChoir.world.ships.map(s => [s.team, s.initial.hull])")
    check(trial == [[0, "cairn"], [1, "petrel"]], f"Wrong Foundry duel {trial}")

    # Isolate one pre-damaged boulder. Keep the stock corvette, mounts, cooldowns,
    # power and firing code intact. No hostile contact can account for a shot.
    target = js("""() => {
        ironChoir.scenario('duel', 42);
        const {world:w, app} = ironChoir, [blue, red] = w.ships;
        const rock = w.terrain.find(t => t.kind === 'asteroid' && t.rim && t.radius > 35);
        w.terrain = [rock];
        Object.assign(rock, {x:blue.x+400, y:blue.y, vx:0, vy:0, hp:1});
        Object.assign(red, {x:w.bounds.radius, y:0});
        ironChoir.visibility('sensors');
        const observation = ironChoir.observe();
        if (observation.contacts.length) throw Error('Firing lane has hostile contacts');
        const chart = observation.terrain.find(t => t.id === rock.id);
        Object.assign(app.view, {x:blue.x+200, y:blue.y, zoom:1});
        return {id:chart.id, point:app.renderer.toScreen(chart.x,chart.y), radius:chart.radius};
    }""")
    advance(64)
    canvas = find("#space")
    box = canvas.bounding_box()
    point = target["point"]
    page.mouse.move(box["x"] + point["x"], box["y"] + point["y"])
    advance(32)
    js("""({point:p, radius}) => {
        const {renderer:r} = ironChoir.app, time = performance.now()/1000;
        const half = Math.ceil(radius + 22);
        const read = () => {
            r.render(ironChoir.world, time);
            return r.ctx.getImageData(p.x-half, p.y-half, 2*half, 2*half).data;
        };
        const before = read();
        window.markerPixels = () => {
            const after = read();
            let changed = 0;
            for (let i=0; i<before.length; i+=4) {
                const delta = Math.abs(before[i]-after[i]) + Math.abs(before[i+1]-after[i+1])
                    + Math.abs(before[i+2]-after[i+2]);
                if (delta>40) changed++;
            }
            return changed;
        };
    }""", target)
    canvas.click(button="right", position=point, force=True)
    advance(48)
    plan = js("""id => {
        const {world:w, app} = ironChoir, ship = app.selected()[0];
        const order = w.commandLog.at(-1)?.order;
        return {tick:w.tick, paused:w.paused, order, pixels:markerPixels(),
                locked:ship.intents.some(i => i.actor==='player' && i.channel==='targeting' && i.target===id),
                moved:ship.intents.some(i => i.actor==='player' && i.mission?.kind==='move')};
    }""", target["id"])
    check(plan["paused"] and plan["tick"] == 0 and plan["locked"] and not plan["moved"]
          and plan.get("order", {}).get("type") == "target" and plan["pixels"] > 60,
          f"Right-click failed to plot the asteroid target at pause {plan}")
    capture("02-paused-rock")
    result = js("""id => {
        const {world:w, app} = ironChoir, ship = app.selected()[0];
        while (w.tick < 180 && !w.ended && !w.metrics.rocksFractured) ironChoir.step(1);
        return {seed:w.seed, tick:w.tick, shots:w.metrics.shots, fired:ship.parts.some(p=>p.lastShot>0),
                collisions:w.metrics.collisions, damage:w.metrics.rockDamage, fractures:w.metrics.rocksFractured,
                parent:w.terrain.some(t=>t.id===id), children:w.terrain.filter(t=>t.fracture===1).length,
                reason:ship.trace};
    }""", target["id"])
    print("ASSISTED asteroid", json.dumps({"target": target, "plan": plan, "result": result}), flush=True)
    check(result["fired"] and result["shots"] and not result["collisions"] and result.get("damage", 0) > 0
          and result.get("fractures") == 1 and not result["parent"] and result["children"] == 2,
          f"No shot-driven fracture {result}")
    capture("03-fracture")

    # Same seed, ship and duration on either side of the storm. Clear only
    # the test lane so drifting material cannot account for lost hull health.
    for exposed in (False, True):
        initial = js("""exposed => {
            ironChoir.scenario('duel', 42);
            const {world:w, app} = ironChoir, [blue, red] = w.ships, b = w.bounds;
            if (!Number.isFinite(b.stormRadius)) throw Error('Missing storm boundary');
            blue.x = b.center.x - (exposed ? b.stormRadius + b.band : b.radius * .75);
            blue.y = b.center.y;
            red.x = b.center.x + b.radius * .75;
            w.terrain = w.terrain.filter(t => Math.hypot(t.x-blue.x,t.y-blue.y) > t.radius+blue.radius+450);
            ironChoir.visibility('sensors');
            ironChoir.issue('player', {type:'mission', ships:[blue.id], mission:{kind:'hold'}});
            Object.assign(app.view, {x:blue.x+b.band*.5, y:blue.y, zoom:Math.min(.55, 430/b.band)});
            app.renderUI(true);
            return {hp:blue.parts.reduce((sum,p)=>sum+p.hp,0), x:blue.x, storm:b.stormRadius};
        }""", exposed)
        js("ironChoir.step(90)")
        advance(64)
        end = js("""() => {
            const w = ironChoir.world, blue = w.ships.find(s => s.id==='b1');
            return {tick:w.tick, hp:blue.parts.reduce((sum,p)=>sum+p.hp,0),
                    shots:w.metrics.shots, collisions:w.metrics.collisions, stormDamage:w.metrics.stormDamage || 0};
        }""")
        warning = find("#storm-warning")
        print("ASSISTED storm", json.dumps({"exposed": exposed, "start": initial, "end": end}), flush=True)
        check(end["tick"] == 90 and not end["shots"] and not end["collisions"], f"Contaminated trial {end}")
        check(warning.is_visible() == exposed, f"Wrong warning state for exposure={exposed}")
        if exposed:
            check(warning.inner_text().strip() and end["hp"] < initial["hp"] and end["stormDamage"] > 0,
                  f"No warning text or damage {end}")
            capture("04-outskirts")
        else:
            check(end["hp"] == initial["hp"] and not end["stormDamage"], f"Safe control lost health {end}")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, executable_path=os.getenv("CHROMIUM"),
                                     args=["--disable-dev-shm-usage"])
        page = browser.new_page(viewport={"width": 1568, "height": 986}, device_scale_factor=1)
        page.set_default_timeout(5000)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.clock.install(time=STAMP - timedelta(days=1))
        page.clock.pause_at(STAMP)
        try:
            run(page, errors)
            print("PASS Drift browser flow", flush=True)
        except Exception:
            print("Browser errors:", errors, flush=True)
            page.screenshot(path=OUT / "failure.png", animations="disabled")
            raise
        finally:
            browser.close()


if __name__ == "__main__":
    main()
