"""Offline voyage UI. Real inputs and fixed ticks, explicitly synthetic battle outcomes."""
import hashlib
import json
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ARTIFACT = ROOT / "PLAY.html"
OUT = ROOT / "test-results" / "voyage-browser"
STAMP = datetime(2026, 1, 1, tzinfo=timezone.utc)


def check(condition, message):
    if not condition:
        raise AssertionError(message)


# Check controls in local scroll containers for horizontal overflow, and check
# actual visible primary controls and HUD panels against their neighbors.
LAYOUT = """() => {
    const root = document.querySelector('body.ic-open #ic');
    const problems = [];
    const rect = el => el.getBoundingClientRect();
    const visible = el => el && rect(el).width && rect(el).height && getComputedStyle(el).visibility!=='hidden';
    const name = el => el.id || el.dataset.action || el.className;
    if (document.documentElement.scrollWidth > innerWidth+2) problems.push('document too wide');
    if (root) {
        for (const el of [root,...root.querySelectorAll('.ic-wrap,.ic-top,.ic-foot,.ic-map,.ic-cards,.ic-options,.ic-side,.ic-offer,.ic-inspect,.ic-comparison,.ic-metrics')])
            if (visible(el) && el.scrollWidth > el.clientWidth+3) problems.push(name(el)+' horizontal overflow');
    }
    const groups = root ? ['#ic button, #ic input:not([type=file])'] :
        document.body.classList.contains('mission-over') ? ['#see-debrief'] :
        ['.v-brief,.v-wing,#hero-indicator,#helm-actions,#helm-guide,.bottom-dock,.minimap',
         '#voyage-hud button,#helm-actions button,#hero-indicator button'];
    for (const group of groups) {
        const boxes = [...document.querySelectorAll(group)].filter(visible);
        for (const [i,a] of boxes.entries()) {
            const r=rect(a);
            if (r.left < -3 || r.right > innerWidth+3 || (!root && (r.top < -3 || r.bottom > innerHeight+3)))
                problems.push(name(a)+' outside viewport');
            if (r.bottom<=0 || r.top>=innerHeight) continue;
            for (const b of boxes.slice(i+1)) {
                if(a.contains(b)||b.contains(a)) continue;
                const s=rect(b);
                if(Math.min(r.right,s.right)-Math.max(r.left,s.left)>3 &&
                   Math.min(r.bottom,s.bottom,innerHeight)-Math.max(r.top,s.top,0)>3)
                    problems.push(name(a)+' overlaps '+name(b));
            }
        }
    }
    return {width:innerWidth,height:innerHeight,problems};
}"""


def run(page, log):
    find, js, advance = page.locator, page.evaluate, page.clock.run_for

    def clean():
        faults = js("ironChoir.app.runtimeErrors")
        check(not faults and not log["errors"] and not log["network"],
              f"Runtime {faults}, browser {log['errors']}, network {log['network']}")

    def capture(name):
        advance(48)
        clean()
        page.screenshot(path=OUT / f"{name}.jpg", type="jpeg", quality=89, animations="disabled")
        layout = js(LAYOUT)
        log["screens"][name] = layout
        check(not layout["problems"], f"{name} layout {layout}")

    def resized_capture(name, width, height):
        # The smaller storefront frame and the taller desktop window used in
        # playtesting must keep controls separate during an actual resize.
        before = page.viewport_size
        page.set_viewport_size({"width":width, "height":height})
        capture(name)
        if "upgrades-" in name:
            box = find(".ic-rewards .ic-foot").bounding_box()
            check(box and 0 <= box["y"] and box["y"] + box["height"] <= height,
                  f"Salvage actions below the initial viewport at {width}×{height}: {box}")
        if 'assisted-loss' in name or 'assisted-ending' in name:
            check(find(".ic-final .ic-scheme svg").is_visible(), "Missing the final fitting")
            for action in ("retry","hangar:pilot"):
                box = find(f'#ic [data-action="{action}"]').bounding_box()
                check(box and 0 <= box["y"] and box["y"] + box["height"] <= height,
                      f"{action} outside the initial viewport at {width}×{height}: {box}")
        if "pilot" in name or "admiral" in name:
            framed = js("""() => {
                const {app,world:w}=ironChoir, r=app.renderer;
                const ships=w.ships.filter(s=>s.team===0||s.id==='r1');
                return ships.every(s=>{
                    const p=r.toScreen(s.x,s.y);
                    return p.x>0&&p.x<r.width&&p.y>0&&p.y<r.height;
                });
            }""")
            check(framed, "Opening resize hid a ship or target in " + name)
        page.set_viewport_size(before)
        advance(48)

    def click(selector):
        locator = find(selector)
        check(locator.is_visible() and locator.is_enabled(), f"Unavailable {selector}")
        # A frozen clock cannot supply Playwright's two stability frames.
        locator.click(force=True)
        advance(32)

    def action(code):
        click(f'#ic [data-action="{code}"]')

    def key(value):
        page.keyboard.press(value)
        advance(48)

    def profile():
        data = js("ironChoir.app.voyage.store.data")
        status = js("ironChoir.app.voyage.store.status")
        check(status == "saved", f"Persistence degraded to {status}")
        check(data == js("JSON.parse(localStorage.getItem('iron-choir.profile.v1'))"), "Unsaved profile")
        return data

    def reload_menu():
        clean()
        page.reload(wait_until="load")
        advance(64)
        check(find("#ic.ic-title-page").is_visible(), "Reload skipped the title page")

    def deployment():
        return js("""() => {
            const {world:w,app} = ironChoir;
            if (!w.paused || w.tick || w.ended) throw Error('Expected paused deployment at tick zero');
            return {seed:w.seed,site:app.tour.active.voyage.site.id,hero:app.view.hero,
                fleet:w.ships.map(s=>[s.id,s.x,s.y,s.angle,s.initial,s.parts.length]),
                terrain:w.terrain.map(t=>[t.id,t.x,t.y,t.radius])};
        }""")

    def assisted_result(winner, screenshot=None):
        # The player has not won these battles. Only the terminal flags are
        # injected. Settlement, save, rewards and navigation run in the game.
        outcome = js("""winner => {
            const {world:w,app} = ironChoir;
            if (!w.paused || w.ended || !app.tour.active?.voyage) throw Error('Expected paused voyage');
            if (!w.tick) ironChoir.step(1);
            if (w.ended) throw Error('Unexpected natural outcome');
            const d=app.tour.active.voyage;
            w.ended=true; w.winner=winner;
            app.renderUI(true);
            return {mode:d.mode,site:d.site.id,seed:w.seed,tick:w.tick,winner};
        }""", winner)
        log["syntheticOutcomes"].append(outcome)
        advance(64)
        check(find("#aftermath").is_visible() and find("#see-debrief").is_visible()
              and js("ironChoir.world.paused && ironChoir.world.tick") == outcome["tick"],
              f"Outcome failed to freeze {outcome}")
        if screenshot:
            capture(screenshot)
        click("#see-debrief")
        check(find("#ic.ic-run-page").is_visible(), "Outcome did not open the voyage")

    page.goto(ARTIFACT.as_uri(), wait_until="load")
    advance(96)
    check(page.url == ARTIFACT.as_uri(), "Expected file navigation")
    # Synthetic worn-plate checkpoints produced by advance() and dock() at
    # e76263e. Seed them once, without an init script that could repair changes
    # on reload. These four values belong to the older modes.
    old = json.loads((ROOT / "tests/v018-checkpoints.json").read_text())
    stored = {key: json.dumps(value, separators=(",", ":")) for key, value in old.items()}
    js("entries=>{for (const [key,value] of Object.entries(entries)) localStorage.setItem(key,value)}", stored)
    reload_menu()
    prior = js("""() => {
        const {tour,trials}=ironChoir.app;
        return [tour.state,tour.passage.state,tour.campaign.best,trials.notes];
    }""")
    check(prior == [old["iron-choir.first-command.v1"], old["iron-choir.passage.v1"],
                    old["iron-choir.blackwake.v1"], old["iron-choir.command-deck.notes.v1"]["notes"]],
          "The preview's checkpoint or pilot notes failed to load")
    log["version"] = js("ironChoir.version")
    capture("01-title")
    resized_capture("01b-window-title", 1246, 975)
    action("guide")
    check("Admiral" in find(".ic-instructions").inner_text(), "Missing fleet controls")
    key("Escape")
    action("modes")
    capture("02-seats")
    action("hangar:pilot")
    action("berth:tern")
    find("#ic-seed").fill("42", force=True)
    capture("03-tern")
    check(find('[data-action="berth:kite"]').is_disabled(), "Locked berth is enabled")
    action("start")
    ticket = profile()["runs"]["pilot"]
    check(ticket["seed"] == 42 and ticket["starter"] == "tern", f"Wrong route {ticket}")
    chart = find(".ic-brief").inner_text()
    capture("04-chart")
    action("plans")
    capture("04b-ship-plan")
    check(find(".ic-machinery").is_visible() and find(".ic-plans .ic-berth").count() == 1,
          "Ship plan is missing its installed components")
    key("Escape")
    check(profile()["runs"]["pilot"] == ticket, "Inspection changed the departure")
    reload_menu()
    action("continue:pilot")
    check(find(".ic-brief").inner_text() == chart and profile()["runs"]["pilot"] == ticket,
          "Chart did not survive reload")
    action("launch")
    first = deployment()
    check(first["hero"] == "b1" and first["site"] == "toll" and find("#voyage-vitals").is_visible(),
          "Pilot did not take Tern's helm")
    capture("05-pilot")
    check("Crash reverse" in find("#voyage-skills").inner_text() and
          "Heavy salvo" in find("#voyage-skills").inner_text(), "Opening skill guide did not match Tern")
    resized_capture("05b-embed-pilot", 960, 540)
    resized_capture("05c-window-pilot", 1246, 975)
    check(find("#helm-lead").is_visible(), "Missing first-salvo lead indicator")
    check(find("#voyage-banks em").count() == 4 and "770 m" in find("#voyage-banks").inner_text()
          and find("#voyage-banks .loaded").count() ==
          js("ironChoir.world.ships[0].parts.filter(p=>p.primary&&!p.cooldown).length"),
          "Tern did not report the reach and readiness of all four rails")
    key("t")
    check("Rustjack" in find("#helm-target").inner_text(), "Selected contact has no name")
    key("p")
    check(js("ironChoir.app.view.hero") == "b1" and not find("#helm-return").is_visible(),
          "Pilot escaped to fleet command")
    key("c")
    check(find("#helm-assisted").get_attribute("aria-pressed") == "true", "Screen steering did not engage")
    key("c")
    check(find("#helm-inertial").get_attribute("aria-pressed") == "true", "Ship steering did not engage")
    key("2")
    key("1")
    check(js("""() => {
        const w=ironChoir.world,s=w.ships[0];
        return w.tick===0 && s.abilityReady.reverse>0 && s.abilityReady.salvo>0 &&
            w.projectiles.some(p=>p.source===s.id && p.salvo);
    }"""), "Tern failed to activate both skills at pause")
    check(find("#voyage-banks .loading").count() == 4, "Auxiliary recoil not reflected in ordinary reloads")
    key("Space")
    advance(160)
    check(js("ironChoir.world.ships[0].vx") < 0, "Crash reverse did not move Tern astern")
    page.keyboard.down("Shift")
    advance(180)
    page.keyboard.up("Shift")
    page.keyboard.down("w")
    advance(780)
    page.keyboard.down("d")
    advance(192)
    page.keyboard.up("d")
    page.keyboard.up("w")
    flight = js("""() => {
        const w=ironChoir.world,s=w.ships[0];
        return {tick:w.tick,vx:s.vx,angle:s.angle,manual:s.intents.some(i=>i.actor==='player'&&i.manual)};
    }""")
    log["manualFlight"] = flight
    check(flight["vx"] > 0 and abs(flight["angle"]) > .001 and flight["manual"], f"No helm response {flight}")
    key("Escape")
    tick = js("ironChoir.world.tick")
    capture("06-pause")
    check(find(".ic-pause-page").is_visible() and js("ironChoir.world.paused && ironChoir.world.tick") == tick,
          "Escape did not freeze the fight")
    action("resume")
    advance(96)
    check(js("ironChoir.world.tick") > tick, "Resume did not restore running time")
    # Controlled damage before abandoning this copy of the battle. The ordinary
    # structure pass handles the split. Neither this nor the yard fixture below
    # contributes to natural outcomes in the separate replay and live tests.
    key("Space")
    log["splitHelm"] = js("""() => {
        const {app,world:w}=ironChoir, main=w.ships[0];
        const cd=main.abilityReady.salvo;
        for(const part of main.parts)if(part.x===0)part.hp=0;
        main.dirty=true;
        ironChoir.step(1);
        const first=app.view.hero;
        for(const part of main.parts)if(part.kind==='engine')part.hp=0;
        main.dirty=true;
        ironChoir.step(2);
        const ship=w.ships.find(s=>s.id===app.view.hero);
        return {first,hero:ship?.id,root:ship?.root,retained:ship?.abilityReady?.salvo===cd,
                direct:ship?.intents.some(i=>i.actor==='player'&&i.manual)};
    }""")
    split = log["splitHelm"]
    check(split["first"] == split["root"] == "b1" and split["hero"] != "b1"
          and split["direct"] and split["retained"], f"Lost helm after split {split}")
    capture("06b-assisted-split")
    reload_menu()
    action("continue:pilot")
    check(deployment() == first, "Continue changed the deployed encounter")
    # No skill input on this attempt. Fly straight and wait for a real mount
    # to fire using the regular simulation's manual lease and automatic guns.
    page.keyboard.down("w")
    key("Space")
    automatic = js("""() => {
        const w=ironChoir.world,s=w.ships[0];
        while (!w.ended && w.tick<210 && !s.lastFired) ironChoir.step(5);
        return {tick:w.tick,fired:s.lastFired,shots:s.combat?.shots,skills:!!s.abilityReady};
    }""")
    page.keyboard.up("w")
    key("Space")
    log["automaticFire"] = automatic
    check(automatic.get("fired", 0)>0 and automatic.get("shots", 0)>0 and not automatic["skills"],
          f"No automatic fire {automatic}")
    capture("07-automatic-fire")
    assisted_result(0, "08-assisted-aftermath")
    capture("09-assisted-salvage")
    resized_capture("09c-upgrades-compact", 960, 540)
    resized_capture("09d-upgrades-window", 1390, 976)
    resized_capture("09f-upgrades-wide", 1600, 900)
    resized_capture("09g-upgrades-laptop", 1280, 800)
    resized_capture("09h-upgrades-desktop", 1920, 1080)
    card = find(".ic-card").first.get_attribute("data-action")
    before_preview = profile()
    check(card=="take:mod-caliber-1", "First reward is missing the battery upgrade")
    check(find('.ic-baseline').is_visible() and "770 m" in find('.ic-baseline').inner_text() and
          "Heavy salvo" in find('.ic-baseline').inner_text(), "Missing current battery or skill")
    check(find('[data-pick="mod-relay-1"]').is_visible() and
          find('.ic-offer:not(.ic-mod)').count()==1, "No mixed refit and skill choice")
    for lane in ("mixed", "upgrade", "refit"):
        action("lane:"+lane)
        picks = find(".ic-card").evaluate_all("xs=>xs.map(x=>x.dataset.action)")
        check(len(picks)==3 and find(".ic-inspect .ic-trial").count()==3, "Incomplete salvage previews")
        for n, expected in enumerate(picks, 1):
            action("inspect:"+str(n))
            check(find(".ic-plans .ic-main").get_attribute("data-action")==expected, "Wrong card selected")
            key("Escape")
            check(profile()==before_preview, "Browsing a card wrote to the profile")
    action("lane:upgrade")
    action("plans")
    capture("09b-compare")
    check(find(".ic-plans .ic-main").get_attribute("data-action") == card, "Preview does not match draft")
    key("ArrowUp")
    check(not find(".ic-plans .ic-main").count(), "Current fitting offered for sale")
    key("ArrowDown")
    check(profile() == before_preview, "Browsing potential refits spent the reward")
    action(card)
    check(profile()["runs"]["pilot"]["orders"][-1] == {"type":"draft", "id":card.split(":")[1]},
          "Selected salvage was not recorded")
    check("Heavy bore" in find(".ic-fitted").inner_text() and "104" in find(".ic-fitted").inner_text(),
          "Chart lost the measured benefit of the first upgrade")
    capture("09e-equipped")
    action("launch")
    check(js("ironChoir.world.ships[0].initial.mods[0]==='caliber'") and
          "1,002 m" in find("#voyage-banks").inner_text().replace("1002 m", "1,002 m"),
          "The promised longer range was not deployed")
    assisted_result(0)
    capture("10-assisted-signal")
    action("listen")
    check("Roundelay" in find(".ic-signal-receipt").inner_text(), "Signal did not name its reward")
    check("choir" in profile()["patterns"], "Signal did not unlock a pattern")
    check("Extra bow mount" in find('[data-pick="mod-vector-1"]').inner_text(),
          "No follow-up for a Heavy bore build")
    check("PAIR READY" in find('.ic-combo .ic-card-cap').inner_text().upper() and
          find('.ic-combo [data-pair="main"]').count() == 1,
          "The new bow mount was lost among ordinary offers")
    capture("10a-pair-offered")
    action("take:mod-vector-1")
    check("Extra bow mount" in find(".ic-fitted").inner_text(), "Combination missing from installation receipt")
    capture("10aa-pair-online")
    action("plans")
    check("SINCE LAUNCH" in find(".ic-ship-log").inner_text().upper() and
          "Main mounts" in find(".ic-ship-log .ic-growth").inner_text(),
          "Ship plans lost the accumulated change")
    capture("10ab-since-launch")
    key("Escape")
    action("yard")
    capture("10b-assisted-second-pick")
    resized_capture("10c-second-pick-compact", 960, 540)
    check(find('[data-action="lane:upgrade"]').is_disabled(), "A second upgrade was sold at the same wreck")
    options = find(".ic-card").evaluate_all("cards=>cards.map(c=>c.dataset.action)")
    click('#ic .ic-spares .ic-foot [data-action="back"]')
    action("yard")
    check(options == find(".ic-card").evaluate_all("cards=>cards.map(c=>c.dataset.action)"),
          "Back changed the remaining stock")
    action("plans")
    check(find(".ic-plans .ic-main").get_attribute("data-action") == options[0],
          "Preview does not match paid salvage")
    action(options[0])
    check(profile()["runs"]["pilot"]["orders"][-1]["type"] == "buy" and not find(".ic-yard").count(),
          "Paid pick did not exhaust this wreck")
    action("home")
    action("settings")
    action("motion")
    find("#ic-music").press("Home")
    check(find("#ic-music-value").inner_text() == "0%", "Volume change was not displayed")
    capture("11-settings")
    saved = profile()
    with page.expect_download() as download:
        action("export")
    archive = Path(download.value.path()).read_bytes()
    check(json.loads(archive) == saved, "Downloaded archive did not match current voyages")
    reload_menu()
    check(js("document.body.classList.contains('ic-still')"), "Motion preference lost on reload")
    action("settings")
    check(find("#ic-music").input_value() == "0", "Volume preference lost on reload")
    key("Escape")

    page.set_viewport_size({"width":1100, "height":680})
    capture("12-compact-title")
    action("modes")
    action("hangar:admiral")
    action("berth:watch")
    find("#ic-seed").fill("42", force=True)
    capture("13-compact-hangar")
    action("start")
    action("formation:line")
    capture("14-compact-chart")
    fleet_before = profile()
    action("plans")
    action("plan:1")
    capture("14b-compact-crew")
    check("Pip" in find(".ic-plan h3").inner_text() and profile() == fleet_before,
          "Inspecting an escort promoted the wrong captain")
    action("lead:1")
    check("Pip" in find(".ic-crew .ic-flag").first.inner_text() and
          find('[data-action="formation:line"]').get_attribute("aria-pressed") == "true",
          "Promotion did not preserve formation")
    action("lead:1")
    action("launch")
    check(profile()["runs"]["pilot"] == saved["runs"]["pilot"], "Admiral overwrote Pilot")
    check(not js("!!ironChoir.app.view.hero") and find("#voyage-roster").is_visible(),
          "Admiral did not start in fleet command")
    check("2 of 3" in find("#voyage-objective").inner_text() and
          "0 / 2 disabled" in find("#voyage-progress").inner_text(),
          "The patrol objective must match its live quota")
    check(find("#voyage-map").get_attribute("aria-pressed") == "false",
          "Camera follow ignored reduced motion")
    key("1")
    check(js("ironChoir.app.selected().length") == 3, "Fleet selection missed a ship")
    key("h")
    check(js("""ironChoir.app.selected().every(s=>s.intents.some(i=>i.actor==='player'&&i.mission?.kind==='hold'))"""),
          "Hold order did not reach the fleet")
    capture("15-compact-admiral")
    resized_capture("15b-embed-admiral", 960, 540)
    resized_capture("15c-window-admiral", 1246, 975)
    check("Clear movement" in find("#clear-plan").inner_text(), "Ambiguous pause order control")
    click("#clear-plan")
    check(js("""ironChoir.app.selected().length===3 && ironChoir.app.selected().every(s=>
              !s.intents.some(i=>i.actor==='player'&&i.mission?.kind==='hold'))"""),
          "Clearing the maneuver lost selection or left a stale Hold")
    assisted_result(1)
    capture("16-assisted-defeat")
    check(profile()["defeats"] == 1, "Defeat was not recorded")
    action("retry")
    check(find(".ic-route").is_visible() and not profile()["runs"]["admiral"]["orders"],
          "Retry did not create a fresh route")
    # The high-risk opening pays two scrap. Seed one damaged escort in this
    # assisted UI fixture so a repair can use up the budget in the yard.
    click('#ic .ic-fork[data-fork="1"]')
    action("launch")
    js("""() => {
        const d=ironChoir.app.tour.active.voyage;
        const escort=d.world.ships.find(s=>s.root===d.roots[1]);
        for (const part of escort.parts) if (part.kind==='armor') part.hp*=.7;
    }""")
    assisted_result(0)
    before_crew = profile()
    check(find(".ic-fleet-job").count() >= 1, "Admiral did not open with a group upgrade")
    capture("16d-salvage-flagship")
    action("inspect:1")
    check(find(".ic-rollout>div").count()>=2, "No per-ship fleet preview")
    key("Escape")
    action("fitship:1")
    check("Pip" in find(".ic-summary strong").inner_text() and profile()==before_crew,
          "Inspecting the escort changed command")
    action("lane:fleet")
    click(".ic-draft-crew .ic-manage")
    capture("16e-salvage-crew")
    check(find('[data-action="lead:1"]').is_visible() and profile() == before_crew,
          "Opening the fleet hid the escort or committed a fitting")
    action("lead:1")
    check("Pip" in find(".ic-rewards .ic-summary strong").inner_text() and
          not find(".ic-draft-crew .ic-crew").is_visible(), "Salvage did not switch to the new flagship")
    find(".ic-draft-crew summary").focus()
    key("Enter")
    action("lead:1")
    check("Tern" in find(".ic-rewards .ic-summary strong").inner_text(), "Could not restore the flagship")
    action("fitship:1")
    action(find(".ic-card").first.get_attribute("data-action"))
    check(profile()["runs"]["admiral"]["orders"][-1].get("index")==1 and
          "Tern" in find(".ic-crew .ic-flag").first.inner_text(), "Fitting an escort changed command")
    action("yard")
    check(find(".ic-card").first.is_enabled(), "Affordable second pick missing")
    click(".ic-draft-crew .ic-manage")
    action("repair:1")
    after_repair = profile()
    crew = find('.ic-card:enabled')
    check(crew.count()==1 and 'Recruit' in crew.inner_text() and '1 scrap' in crew.inner_text(),
          "The paired crew offer did not survive a repair")
    hire = crew.get_attribute("data-action")
    click('.ic-offer:has(.ic-card:disabled) .ic-inspect >> nth=0')
    capture("16b-assisted-yard-repair")
    check(find(".ic-plans .ic-main").is_disabled(), "Comparison can buy with insufficient scrap")
    key("Enter")
    key("Escape")
    key("Escape")
    check(profile() == after_repair and find(".ic-yard").is_enabled(), "Preview overspent scrap")
    action("yard")
    action(hire)
    check(find(".ic-yard").count()==0 and profile()["runs"]["admiral"]["orders"][-1]["id"]==hire.split(":")[1],
          "Recruiting a survivor was not the final pick at this wreck")
    capture("16c-crew-and-upgrade")
    action("home")
    action("archive")
    action("tab:log")
    check("Night Watch" in find(".ic-records").inner_text(), "Archive lost the Admiral result")
    capture("17-archive")
    action("home")
    action("settings")
    before = profile()
    with page.expect_file_chooser() as chooser:
        action("import")
    chooser.value.set_files({"name":"archive.json", "mimeType":"application/json", "buffer":archive})
    find('[data-action="restore"]').wait_for(state="attached")
    check(profile() == before, "Import preview changed the profile before confirmation")
    action("restore")
    reload_menu()
    check(profile() == saved, "Export/import round trip changed the profile")
    action("continue:pilot")
    action("launch")
    capture("18-compact-pilot")
    check("Extra bow mount" in find("#voyage-new").inner_text() and "5 mounts" in find("#helm-actions").inner_text(),
          "New bow mount absent from the deployed skill after restoring the voyage")
    check(find("#voyage-new b").evaluate("e=>e.getBoundingClientRect().height <= 19") and
          find("#voyage-new strong").evaluate("e=>e.getBoundingClientRect().height <= 20"),
          "New equipment label or pair split across several lines")
    for jump in range(3, 10):
        if jump > 3:
            action("launch")
        assisted_result(0)
        if jump in (4, 7):
            action("listen")
        if jump < 9:
            next_pick = find('[data-action^="take:mod-"]').first.get_attribute("data-action")
            action(next_pick)
    capture("19-assisted-final-choice")
    action("ending:open")
    capture("20-assisted-ending")
    check("8 upgrades" in find(".ic-final").inner_text() and "Extra bow mount" in find(".ic-final").inner_text(),
          "Full-run fitting missing from end screen")
    resized_capture("20b-assisted-ending", 960, 540)
    final = profile()
    check(final["victories"] == 1 and final["records"][0]["ending"] == "open" and final["cleared"] == 9,
          "Ending did not record the completed route")
    check("votive" in final["patterns"] and "vigil" not in final["patterns"], "Wrong carrier unlock")
    action("hangar:pilot")
    action("berth:votive")
    capture("21-assisted-carrier")
    action("home")
    action("sandbox")
    check(find("#sandbox-title").is_visible() and find("[data-scenario]").count() > 1, "Sandbox missing")
    click("#sandbox-title")
    check(find(".ic-title-page").is_visible() and profile() == final, "Sandbox changed the archive")
    log["legacyPreserved"] = js("""entries=>Object.entries(entries).every(
        ([key,value])=>localStorage.getItem(key)===value)""", stored)
    check(log["legacyPreserved"], "Voyages or backup restore replaced training progress")
    # A synthetic, v1.0-compatible pending ticket. No production storage is used.
    pending = json.loads((ROOT / "tests/v100-salvage.json").read_text())
    js("p=>localStorage.setItem('iron-choir.profile.v1',JSON.stringify(p))", pending)
    reload_menu()
    action("continue:pilot")
    action("lane:refit")
    resized_capture("22-refits", 1390, 976)
    resized_capture("22b-refits", 960, 540)
    offer=find('[data-pick="flak"]')
    for name in ("Shields", "Repair fabricators"):
        check(name in offer.locator(".ic-loss").inner_text(), f"Fire curtain hid {name}")
    click('[data-pick="flak"] .ic-inspect')
    check(find(".ic-removal [data-field=shield]").count()==1 and
          find(".ic-proposal [data-field=shield]").count()==0, "Wrong shield schematic")
    check("Shields" in find(".ic-removal").inner_text() and
          "Flak screen" in find(".ic-proposal").inner_text(), "Missing prominent side-by-side changes")
    resized_capture("23-fire-curtain", 1390, 976)
    resized_capture("23b-fire-curtain", 960, 540)
    resized_capture("23c-fire-curtain", 1100, 680)
    key("Escape")
    check(profile()==pending, "Pending reward changed during inspection")
    action("take:flak")
    action("yard")
    check(find('.ic-mod').count()>0, "Refitting hid the remaining workshop jobs")
    jobs=find(".ic-card").evaluate_all("xs=>xs.map(x=>x.dataset.action)")
    before=profile()
    action("inspect:1")
    check(profile()==before, "Inspecting an upgrade in the yard spent scrap")
    action(jobs[0])
    check(len(profile()["runs"]["pilot"]["orders"])==len(before["runs"]["pilot"]["orders"])+1,
          "Paid upgrade did not save exactly one order")
    action("launch")
    check(js("ironChoir.world.ships[0].initial.defense==='flak' && ironChoir.world.ships[0].initial.mods.length===1"),
          "Actual launch differed from purchased gear")
    # Synthetic approach. Only placement and starting motion are set. Tracking,
    # evasion and disappearance of the warning use the ordinary pilot inputs.
    js("""() => {
        const {world:w}=ironChoir, s=w.ships[0], r=w.ships.find(b=>b.id==='r1');
        Object.assign(s,{angle:0,vx:190,vy:0});
        Object.assign(r,{x:s.x+480,y:s.y,vx:0,vy:0,angle:Math.PI});
        ironChoir.step(6);
    }""")
    advance(80)
    check(find("#voyage-hazard").is_visible() and "Crash reverse" in find("#voyage-evade").inner_text(),
          "No usable warning about a closing hostile")
    log["assistedWarning"] = find("#voyage-hazard").inner_text()
    check(find("#helm-danger").is_visible() and "≈" in log["assistedWarning"],
          "Collision risk needs a directional cue on the ship and an estimated time")
    capture("24-assisted-closure")
    key("1")
    check("Reversing" in find("#voyage-evade").inner_text(), "Avoidance cue ignored the active burn")
    js("ironChoir.step(24)")
    advance(80)
    check(js("ironChoir.world.ships[0].vx<0") and find("#voyage-hazard").is_hidden() and find("#helm-danger").is_hidden(),
          "Reverse failed to open the gap and clear the alert")
    # A heavy ship still moving in reverse can run into a rock behind it.
    js("""() => {
        const w=ironChoir.world,s=w.ships[0];
        const rock=w.terrain.find(t=>t.kind==='asteroid'&&t.radius>=24&&!t.rim);
        Object.assign(rock,{x:s.x-975,y:s.y,vx:0,vy:0});
        ironChoir.step(2);
    }""")
    advance(80)
    check("Asteroid" in find("#voyage-obstacle").inner_text() and "Shift" in find("#voyage-evade").inner_text(),
          "Backing toward a charted rock should offer the brake")
    capture("24a-assisted-rock")
    page.keyboard.down("Shift")
    js("ironChoir.step(68)")
    page.keyboard.up("Shift")
    advance(80)
    check(js("Math.abs(ironChoir.world.ships[0].vx)<100") and find("#voyage-hazard").is_hidden(),
          "The brake failed to cut the burn and clear the rock warning")
    # Stage a clear short shot. No HP or outcome flags change outside combat.
    reload_menu()
    action("continue:pilot")
    check(deployment()["site"]=="iron", "Expected to resume at Old Iron")
    js("""() => {
        const w=ironChoir.world,s=w.ships[0],e=w.ships.find(b=>b.id==='r1');
        Object.assign(s,{angle:0,vx:45,vy:0});
        Object.assign(e,{x:s.x+s.radius+e.radius+243,y:s.y,angle:Math.PI,vx:-45,vy:0});
    }""")
    key("2")
    check(js("ironChoir.world.projectiles.filter(p=>p.salvo).length") == 4, "Flak fired with the rail salvo")
    js("ironChoir.step(24)")
    advance(96)
    check(find("#see-debrief").is_visible() and "Heavy salvo" in find("#outcome-volley").inner_text()
          and "hull" in find("#outcome-volley").inner_text() and "Vector jets" in find("#outcome-fit").inner_text(),
          "Battle result did not credit the actual shot and loadout")
    capture("24b-assisted-hit")
    # Use the same journey with Rook's much thinner sides. Only the starting
    # poses and velocities are staged. The physics, chain reaction, loss,
    # ordering of the damage report and profile round trip are all real.
    pending["runs"]["pilot"]["starter"]="rook"
    js("p=>localStorage.setItem('iron-choir.profile.v1',JSON.stringify(p))", pending)
    reload_menu()
    action("continue:pilot")
    action("take:scrap")
    action("launch")
    check("Drive burst" in find("#voyage-skills").inner_text() and
          "Pulse fan" in find("#voyage-skills").inner_text(), "Rook did not show its own pilot kit")
    page.keyboard.down("q")
    key("1")
    page.keyboard.up("q")
    js("ironChoir.step(9)")
    check(js("ironChoir.world.ships[0].boostSide==='port' && ironChoir.world.ships[0].vy < -180"),
          "Tapping Q with 1 did not commit the dodge")
    capture("24c-rook-dodge")
    reload_menu()
    action("continue:pilot")
    impact = js("""() => {
        const w=ironChoir.world,s=w.ships[0],e=w.ships.find(b=>b.id==='r1');
        Object.assign(s,{angle:1.57,vx:350,vy:0});
        Object.assign(e,{x:s.x+s.radius+e.radius+16,y:s.y,angle:Math.PI,vx:-350,vy:0});
        ironChoir.step(24);
        return {tick:w.tick,ended:w.ended,winner:w.winner};
    }""")
    advance(120)
    check(impact["ended"] and impact["winner"]==1 and find("#see-debrief").is_visible(),
          f"Expected physical loss in the staged crossing {impact}")
    capture("25-assisted-impact")
    click("#see-debrief")
    lines = find(".ic-blackbox").inner_text()
    log["assistedCollision"] = {**impact, "lines":lines}
    check(0<=lines.find("Hull collision")<lines.find("Nearby reactor blast")<lines.find("Own reactor breached"),
          f"Collision and reactor blast were conflated {lines}")
    last = profile()["runs"]["pilot"]["orders"][-1]
    check(last["cause"]=="adrift" and [r["kind"] for r in last["log"]["rows"]][:3]==
          ["impact","nearby-reactor","own-reactor"], "Damage record differs from the saved outcome")
    resized_capture("26-assisted-loss",1390,976)
    resized_capture("26b-assisted-loss",960,540)
    reload_menu()
    check(profile()["runs"]["pilot"]["orders"][-1]==last, "Damage record was lost on reload")
    clean()


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    log = {"passed":False, "artifactSha256":hashlib.sha256(ARTIFACT.read_bytes()).hexdigest(),
           "screens":{}, "network":[], "errors":[], "syntheticOutcomes":[]}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, executable_path=os.getenv("CHROMIUM"),
                                     args=["--disable-dev-shm-usage"])
        log["chromium"] = browser.version
        page = browser.new_page(viewport={"width":1366,"height":768}, reduced_motion="no-preference")
        page.context.set_offline(True)
        page.on("request", lambda r: log["network"].append(r.url) if r.url.startswith(("http:", "https:")) else None)
        page.on("websocket", lambda ws: log["network"].append(ws.url))
        page.on("pageerror", lambda e: log["errors"].append(str(e)))
        page.on("console", lambda m: log["errors"].append(m.text) if m.type == "error" else None)
        page.set_default_timeout(5000)
        page.clock.install(time=STAMP-timedelta(days=1))
        page.clock.pause_at(STAMP)
        try:
            run(page, log)
            log["passed"] = True
            print("PASS offline Voyage browser flow, synthetic outcomes", flush=True)
        except Exception as exc:
            log["failure"] = str(exc)
            print("Voyage errors", log["errors"], flush=True)
            page.screenshot(path=OUT/"failure.png", animations="disabled")
            raise
        finally:
            (OUT/"report.json").write_text(json.dumps(log, indent=2)+"\n")
            browser.close()


if __name__ == "__main__":
    main()
