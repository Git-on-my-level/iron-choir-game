"""Exercise the offline tour. Transition fixtures are followed by a full unmodified campaign with a fleet retry."""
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

    def synthetic(winner, wear=False):
        # Transition fixtures only. The wear fixture changes no topology, and no
        # physics steps run between the nonlethal edit and the debrief.
        print(f"SYNTHETIC transition winner={winner} armor_wear={wear}", flush=True)
        js("""([winner, wear]) => {
            const {world:w, app} = ironChoir;
            if (w.ended || !w.paused || w.tick !== 0) throw Error('Expected fresh paused sortie');
            if (wear) {
                const armor = w.ships.find(s => s.team === 0 && s.name === 'Resolute')
                    .parts.filter(p => p.kind === 'armor');
                if (!armor.length) throw Error('No friendly armor for wear fixture');
                for (const p of armor) p.hp *= 0.55;
            }
            w.ended = true;
            w.winner = winner;
            app.renderUI(true);
        }""", [winner, wear])
        clock.run_for(64)
        check(find("#fc-result").is_visible(), f"Missing synthetic debrief {state()}")

    page.goto((ROOT / "PLAY.html").as_uri(), wait_until="load")
    clock.run_for(96)
    js((ROOT / "tests/render-probes.js").read_text())
    briefing(0)
    shot("01-briefing")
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
    clock.run_for(64)
    check(find("#fc-result").is_visible(), "Natural victory did not open a debrief")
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
    synthetic(1)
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
        js("ironChoir.step(3600)")
        result = state()
        print("NATURAL", index, result, flush=True)
        check(result["ended"] and find("#fc-result").is_visible(), f"Unresolved sortie {result}")
        if index == 4 and result["winner"] != 0:
            click("#fc-plan")
        else:
            check(result["winner"] == 0, f"Expected natural victory in stage {index + 1}")
            click("#fc-next")
    check(find("#fc-new").is_visible(), "Natural tour did not reach the final record")
    shot("06-natural-record")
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
