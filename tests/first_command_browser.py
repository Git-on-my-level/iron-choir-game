"""Offline tour and Blackwake flows. Keep synthetic transitions separate from natural battles."""
import json
import os
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "test-results" / "first-command"
STAMP = datetime(2026, 1, 1, tzinfo=timezone.utc)


def check(condition, message):
    if not condition:
        raise AssertionError(message)


def run(page, errors):
    find = page.locator
    js = page.evaluate
    clock = page.clock

    def state():
        return js("""() => {
            const w = ironChoir.world;
            return {seed:w.seed, tick:w.tick, paused:w.paused, ended:w.ended,
                    winner:w.winner, shots:w.metrics.shots};
        }""")

    def clean():
        faults = js("ironChoir.app.runtimeErrors")
        check(not errors and not faults, f"Browser errors {errors}, runtime faults {faults}")

    def shot(name):
        clock.run_for(64)
        clean()
        data = page.screenshot(path=OUT / f"{name}.png", animations="disabled")
        check(len(data) > 15000, f"{name} screenshot is suspiciously small ({len(data)} bytes)")

    def click(selector):
        button = find(selector)
        check(button.is_visible() and button.is_enabled(), f"Unavailable control {selector}")
        # The frozen virtual clock cannot supply Playwright's two stability frames.
        button.click(force=True)
        clock.run_for(48)

    def briefing(index):
        route = find("#fc-route")
        check(route.is_visible() and route.get_attribute("data-index") == str(index),
              f"Expected briefing {index + 1}, got {route.get_attribute('data-index')}")
        check(find("#fc-deploy").is_visible(), "Briefing has no deployment control")

    def launch(selector="#fc-deploy"):
        click(selector)
        clock.run_for(250)
        w = state()
        check(w["paused"] and w["tick"] == 0 and not w["ended"], f"{selector} failed to reset {w}")
        check(not find("#fc-result").is_visible() and not find("#fc-deploy").is_visible(),
              f"{selector} left a panel covering the battle")
        return w["seed"]

    def paused_orders():
        # Keep time and camera fixed when reading actual canvas pixels. Sample just
        # the destination, away from ships, labels, and the selected hull.
        waypoint = {"x": 820, "y": 340}
        js("""p => {
            const {renderer:r} = ironChoir.app, time = performance.now()/1000;
            const read = () => {
                r.render(ironChoir.world, time);
                return r.ctx.getImageData((p.x-14)*r.dpr, (p.y-14)*r.dpr, 28*r.dpr, 28*r.dpr).data;
            };
            const empty = read();
            window.waypointDelta = () => {
                const actual = read();
                let changed = 0;
                for (let i=0; i<actual.length; i+=4) {
                    const d = Math.abs(actual[i]-empty[i]) + Math.abs(actual[i+1]-empty[i+1])
                        + Math.abs(actual[i+2]-empty[i+2]);
                    if (d > 40) changed++;
                }
                return changed;
            };
        }""", waypoint)
        plan = find("#pause-plan")
        for kind in ("move", "orbit", "broadside"):
            if kind in ("orbit", "broadside"):
                click("#tactic-toggle")
            click(f'[data-order="{kind}"]')
            if kind == "move":
                find("#space").click(position=waypoint, force=True)
                clock.run_for(48)
            label = plan.inner_text().lower() if plan.is_visible() else ""
            orders = set(re.findall(r"\b(?:move|orbit|broadside)\b", label))
            check(orders == {kind}, f"Expected only {kind} on the paused helm, got {label!r}")
            check(js("""kind => {
                const orders = ironChoir.app.selected()[0].intents.filter(i => i.actor === 'player' && i.mission);
                return orders.length === 1 && orders[0].mission.kind === kind;
            }""", kind), f"Movement intent was not replaced by {kind}")
            pixels = js("waypointDelta()")
            print(f"PAUSED {kind} waypoint pixels changed={pixels}", flush=True)
            check(pixels > 30 if kind == "move" else pixels < 5, f"{kind} waypoint pixels {pixels}")
            check(state()["tick"] == 0 and state()["paused"], f"{kind} advanced the paused battle")
            shot(f"02-paused-{kind}")
        click("#clear-plan")
        check(not js("ironChoir.app.selected()[0].intents.some(i => i.actor === 'player' && i.mission)"),
              "Clear left a movement order")
        check(not plan.is_visible() or "broadside" not in plan.inner_text().lower(), "Stale plan after clear")
        check(state()["tick"] == 0 and state()["paused"], "Clearing a plan advanced the battle")
        js("delete window.waypointDelta")

    def debrief(mode="fc", *, space=False, capture=None, cargo=False):
        end = state()
        check(end["ended"] and end["paused"], f"Outcome did not freeze immediately {end}")

        def aftermath():
            check(find("#aftermath").is_visible() and find("#see-debrief").is_visible(),
                  f"Missing aftermath controls {end}")
            check(not find("#modal-backdrop").is_visible() and not js("ironChoir.app.modalOpen"),
                  f"Modal covered the aftermath {end}")
            check(state() == end, f"Battle advanced after outcome {end} → {state()}")

        aftermath()
        if capture:
            # Exercise real animation frames as well as virtual timers. Refreeze
            # at a later absolute instant so delayed automatic dialogs also fail.
            clock.resume()
            page.wait_for_timeout(300)
            now = datetime.fromtimestamp(js("Date.now()") / 1000, timezone.utc)
            clock.pause_at(now + timedelta(seconds=10))
            aftermath()
            shot(capture)
        clock.run_for(64)
        aftermath()
        if cargo:
            check(find("#outcome-marker").is_visible(), "Missing location of lost cargo")
            shot("03-cargo-loss")
        if space:
            page.keyboard.press("Space")
            clock.run_for(48)
        else:
            click("#see-debrief")
        check(find(f"#{mode}-result").is_visible() and state() == end, f"Missing or unfrozen debrief {end}")

    def synthetic(winner, wear=False, cargo=False):
        # Transition fixtures only. No simulation steps run after the edits.
        print(f"SYNTHETIC tour winner={winner} armor_wear={wear} cargo_loss={cargo}", flush=True)
        js("""([winner, wear, cargo]) => {
            const {world:w, app} = ironChoir;
            if (w.ended || !w.paused || w.tick !== 0) throw Error('Expected fresh paused sortie');
            if (wear) {
                const armor = w.ships.find(s => s.team === 0 && s.name === 'Resolute')
                    .parts.filter(p => p.kind === 'armor');
                if (!armor.length) throw Error('No friendly armor for wear fixture');
                for (const p of armor) p.hp *= 0.55;
            }
            if (cargo) {
                const o = w.objective;
                const vault = w.ships.find(s => s.root === o.targetRoot).parts.find(p => p.id === o.payloadId);
                if (vault.kind !== 'cargo') throw Error('Expected Pilgrim cargo vault');
                vault.hp = 0;
                o.outcome = 'failure';
            }
            w.ended = true;
            w.winner = winner;
            app.renderUI(true);
        }""", [winner, wear, cargo])
        debrief(cargo=cargo)

    page.goto((ROOT / "PLAY.html").as_uri()+"#training", wait_until="load")
    clock.run_for(96)
    js((ROOT / "tests/render-probes.js").read_text())
    briefing(0)
    shot("01-briefing")
    initial = js("localStorage.getItem('iron-choir.first-command.v1')")
    click("#bw-open")
    check(find("#bw-brief").is_visible(), "Missing Blackwake briefing")
    click("#bw-back")
    briefing(0)
    check(js("localStorage.getItem('iron-choir.first-command.v1')") == initial,
          "Previewing Blackwake wrote a tour checkpoint")
    seed = launch()
    check(js('''() => {
        const box = s => document.querySelector(s).getBoundingClientRect();
        return box('.scoreline').bottom < box('#operation-brief').top &&
               box('#operation-brief').bottom <= box('.panel-switches').top;
    }'''), "Fleet count overlaps the objective or panel controls")
    check(seed == 42, f"Unexpected opening seed {seed}")
    check(find("#visibility-mode").is_disabled(), "Visibility override available during tour")
    click("#btn-foundry")
    briefing(0)
    check(not find("#design-hull").is_visible(), "Sandbox fitting leaked into tour")
    saved = js("localStorage.getItem('iron-choir.first-command.v1')")
    find("#fc-fit").select_option(value="2", force=True)
    check(js("localStorage.getItem('iron-choir.first-command.v1')") == saved, "Preview changed checkpoint")
    click("#modal-close")
    click("#btn-foundry")
    check(find("#fc-fit").input_value() == "0", "Closing a preview kept an undeployed fit")
    find("#fc-fit").select_option(value="2", force=True)
    launch()
    check(js("ironChoir.app.tour.active.start.fit === 2 && JSON.parse(localStorage.getItem('iron-choir.first-command.v1')).fit === 2"),
          "Restart did not commit the proposed fit")
    click("#btn-foundry")
    find("#fc-fit").select_option(value="0", force=True)
    launch()
    paused_orders()
    click('[data-order="hold"]')
    check(js("""ironChoir.app.selected().some(s =>
        s.intents.some(i => i.actor === 'player' && i.mission?.kind === 'hold'))"""),
          "Hold did not reach a selected ship as a player order")
    page.keyboard.press("Space")
    clock.run_for(400)
    check(state()["tick"] > 0, "Space did not start combat")
    check(launch("#restart") == seed, "Restart changed mission seed")
    check(js("!ironChoir.world.ships.some(s => s.intents.some(i => i.actor === 'player'))"),
          "Restart carried player orders into a fresh sortie")

    # Natural, unmodified mission. Use short batches to capture the first exchange.
    captured = False
    for _ in range(180):
        js("ironChoir.step(30)")
        w = state()
        if w["ended"]:
            break
        if not captured and w["shots"] >= 3:
            clock.run_for(48)
            pixels = js("renderProbe.ships()")
            check(pixels["changed"] > 80, f"Missing rendered vessel {pixels}")
            shot("02-battle")
            captured = True
    print("NATURAL first sortie", json.dumps(w), flush=True)
    check(captured, f"No exchange captured in natural sortie {w}")
    check(w["ended"] and w["winner"] == 0 and w["seed"] == seed, f"Expected first victory {w}")
    debrief(space=True, capture="03-aftermath")
    shot("03-debrief")
    launch("#fc-retry")
    synthetic(1)
    check(find("#fc-resume").is_visible(), "A lost replay removed the prior victory")
    click("#fc-resume")
    briefing(1)
    fit = find("#fc-fit")
    check(fit.locator("option").count() == 3, "Expected three refits")
    choice = "1" if fit.input_value() != "1" else "2"
    fit.select_option(value=choice, force=True)
    doctrine = find("#fc-doctrine")
    policy = "aggressive" if doctrine.input_value() != "aggressive" else "balanced"
    doctrine.select_option(value=policy, force=True)
    page.reload(wait_until="load")
    clock.run_for(96)
    briefing(1)
    check(fit.input_value() == choice and doctrine.input_value() == policy, "Service choices lost on reload")
    second_seed = launch()
    weapon = {"1": "beam", "2": "plasma"}[choice]
    check(js("""([policy,weapon]) => ironChoir.world.ships.some(s =>
        s.team === 0 && s.name === 'Resolute' && s.doctrine === policy &&
        s.initial.weapon === weapon && s.parts.some(p => p.kind === weapon))""", [policy, weapon]),
          f"Resolute did not deploy with {weapon} and {policy}")
    synthetic(1, cargo=True)
    check(not find("#fc-next").is_visible() or find("#fc-next").is_disabled(),
          "Defeat allowed advancing the route")
    check(launch("#fc-retry") == second_seed, "Retry changed mission seed")
    synthetic(0, wear=True)
    click("#fc-next")
    briefing(2)
    repair = find("#fc-repair")
    if repair.get_attribute("aria-pressed") == "true":
        click("#fc-repair")
    check(repair.get_attribute("aria-pressed") == "false", "Repair cannot be deselected")
    click("#fc-repair")
    check(repair.get_attribute("aria-pressed") == "true", "Repair selection was ignored")
    shot("04-service")
    for index in (3, 4):
        launch()
        if index == 3:
            check(js("""() => {
                const armor = ironChoir.world.ships.find(s => s.name === 'Resolute')
                    .parts.filter(p => p.kind === 'armor');
                return armor.length > 0 && armor.every(p => p.hp === p.maxHp);
            }"""), "Selected repair did not restore surviving armor")
        synthetic(0)
        click("#fc-next")
        briefing(index)

    def cost():
        label = find("#fc-cost").inner_text()
        match = re.search(r"(\d+)\s*/\s*(\d+)", label)
        check(match, f"Missing fleet cost / budget in {label!r}")
        return tuple(map(int, match.groups()))

    escorts = find("[data-escort]")
    count = escorts.count()
    check(count >= 2, "Finale needs a choice of escorts")
    for i in range(count):
        if escorts.nth(i).get_attribute("aria-pressed") != "true":
            click(f"[data-escort] >> nth={i}")
    spent, limit = cost()
    check(spent > limit and find("#fc-deploy").is_disabled(), f"Overspend allowed {spent}/{limit}")
    for i in reversed(range(count)):
        click(f"[data-escort] >> nth={i}")
        if cost()[0] <= limit:
            break
    check(cost()[0] <= limit and find("#fc-deploy").is_enabled(), f"Valid fleet blocked {cost()}")
    selected = find('[data-escort][aria-pressed="true"]').count()
    check(selected > 0, "No affordable escort")
    shot("05-final-fleet")
    launch()
    check(js("ironChoir.world.ships.filter(s => s.team === 0 && !s.neutral).length") == selected + 1,
          "Deployed fleet size does not match flagship plus selected escorts")
    synthetic(0)
    check(find("#fc-end").is_visible(), "Final victory did not complete the route")
    click("#fc-sandbox")
    check(find('[data-scenario="tutorial"]').is_visible(), "Missing sandbox scenario catalog")
    click("#fc-home")
    check(find("#fc-route").is_visible() or find("#fc-end").is_visible(), "Cannot return home")
    clean()

    # Full natural campaign, with the same intervening state as the headless study.
    click("#fc-new")
    for index in (0, 1, 2, 3, 4, 4):
        briefing(index)
        if index == 4 and js("!!ironChoir.app.tour.state.previous"):
            click("#fc-e1")
        launch()
        # Leave the host running going into the decisive tick. The frozen
        # Playwright clock prevents incidental frame steps before this batch.
        page.keyboard.press("Space")
        check(not state()["paused"], "Tour failed to start")
        js("ironChoir.step(3600)")
        result = state()
        print("NATURAL", index, result, flush=True)
        check(result["ended"], f"Unresolved sortie {result}")
        debrief()
        if index == 4 and result["winner"] != 0:
            click("#fc-plan")
        else:
            check(result["winner"] == 0, f"Expected natural victory in stage {index + 1}")
            click("#fc-next")
            if index == 4:
                break  # A natural first-attempt victory already reached the record.
    check(find("#fc-new").is_visible(), "Natural tour did not reach the final record")
    shot("06-natural-record")
    clean()

    # Enter from a real completed record. A fresh/empty save could mask an
    # accidental reset when changing plans, losing or returning to the tour.
    checkpoint = js("localStorage.getItem('iron-choir.first-command.v1')")
    check(checkpoint and json.loads(checkpoint)["index"] == 5, "Expected a completed tour checkpoint")

    def unchanged():
        check(js("localStorage.getItem('iron-choir.first-command.v1')") == checkpoint,
              "Blackwake changed the First Command checkpoint")

    def choose(plan):
        click(f"#bw-{plan}")
        for option in ("line", "flank"):
            pressed = find(f"#bw-{option}").get_attribute("aria-pressed")
            check(pressed == str(option == plan).lower(), f"Wrong selection after choosing {plan}")
        unchanged()

    click("#bw-open")
    check(find("#bw-brief").is_visible(), "Missing campaign entry from the tour record")
    choose("flank")
    for plan, expected in (("line", 0), ("flank", 1)):
        choose(plan)
        if plan == "line":
            shot("07-blackwake-brief")
        launch("#bw-deploy")
        check(not find("#modal-backdrop").is_visible() and find("#bw-status").is_visible(),
              "Blackwake did not show the battle objective")
        check(js("ironChoir.app.selected().map(s => s.name)") == ["Resolute"],
              "Blackwake must start with only Resolute selected")
        unchanged()
        if plan == "line":
            click("#bw-contest")
            check(js("""ironChoir.app.selected()[0].intents.some(i => i.actor === 'player' &&
                i.mission?.kind === 'move' && i.mission.point.x === 0 && i.mission.point.y === 0)"""),
                  "Resolute did not receive the relay waypoint")
            shot("08-blackwake-orders")
        page.keyboard.press("Space")
        check(not state()["paused"] and state()["tick"] == 0, "Campaign failed to start at tick zero")
        js("ironChoir.step(4000)")
        if plan == "line":
            check(js("ironChoir.world.objective.kind === 'rendezvous' && !ironChoir.world.ended && ironChoir.world.paused"),
                  f"Expected tactical pause at the convoy phase {state()}")
            shot("08-convoy-handoff")
            js("ironChoir.select(['b1', 'b2'])")
            click("#bw-contest")
            check(js("ironChoir.app.selected().every(s => s.intents.some(i => i.actor === 'player' && i.mission?.point?.x < -900))"),
                  "Escort orders did not move to the new beacon")
            page.keyboard.press("Space")
            js("ironChoir.step(1500)")
        result = state()
        print("NATURAL Blackwake", plan, "Resolute → relay" if plan == "line" else "autonomous",
              json.dumps(result), flush=True)
        check(result["ended"] and result["winner"] == expected, f"Unexpected {plan} outcome {result}")
        unchanged()
        debrief("bw", space=plan == "flank", capture="09-blackwake-aftermath" if plan == "line" else None)
        shot(f"10-blackwake-{plan}-result")
        unchanged()
        if plan == "line":
            click("#bw-retry")
            check(find("#bw-brief").is_visible(), "Retry skipped campaign planning")
        else:
            click("#bw-home")
            check(find("#fc-new").is_visible(), "Campaign exit lost the completed tour record")
        unchanged()
    clean()


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, executable_path=os.getenv("CHROMIUM"),
                                     args=["--disable-dev-shm-usage"])
        page = browser.new_page(viewport={"width": 1568, "height": 986})
        page.set_default_timeout(5000)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.clock.install(time=STAMP - timedelta(days=1))
        page.clock.pause_at(STAMP)
        try:
            run(page, errors)
            print("PASS First Command browser flow", flush=True)
        except Exception:
            print("Browser errors:", errors, flush=True)
            page.screenshot(path=OUT / "failure.png", animations="disabled")
            raise
        finally:
            browser.close()


if __name__ == "__main__":
    main()
