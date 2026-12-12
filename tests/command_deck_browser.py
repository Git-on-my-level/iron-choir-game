"""Offline Command Deck flow. Natural battles, controlled clock, UI and headless stepping."""
from datetime import datetime, timedelta, timezone
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "test-results" / "command-deck"


def run(page, errors):
    find, js, advance = page.locator, page.evaluate, page.clock.run_for
    def shot(name):
        advance(48)
        assert not errors and not js("ironChoir.app.runtimeErrors"), errors
        page.screenshot(path=OUT / f"{name}.png", animations="disabled")

    def click(selector):
        b = find(selector)
        assert b.is_visible() and b.is_enabled(), selector
        b.click(force=True)
        advance(64)

    def press(key):
        page.keyboard.press(key)
        advance(48)

    page.goto((ROOT / "PLAY.html").as_uri()+"#training")
    advance(96)
    old = js("""() => ['iron-choir.first-command.v1','iron-choir.blackwake.v1'].map(k=>localStorage.getItem(k))""")
    click("#fc-trials")
    shot("01-deck")
    click("[data-trial=ram]")
    assert js("ironChoir.world.commandLog.at(-1).order.mission.kind==='ram'")
    assert "Intercept the marked ship" in find("#pause-detail").inner_text()
    shot("02-ram")
    click("#break-away")
    assert find("#break-away").get_attribute("aria-pressed")=="true"
    click("#tactic-toggle")
    click("[data-order=retreat]")
    assert find("#break-away").get_attribute("aria-pressed")=="false"
    assert find("[data-order=retreat]").get_attribute("aria-pressed")=="true"
    click("#resume-captain")
    click("[data-order=ram]")
    assert find("#ram-prompt").is_visible()
    press("Escape")
    assert not find("#ram-prompt").is_visible()
    assert js("ironChoir.app.selected().length===1")
    click("[data-order=ram]")
    point = js("""() => {const c=ironChoir.world.contacts[0].get('r1');return ironChoir.app.renderer.toScreen(c.x,c.y)}""")
    find("#space").click(position=point, force=True)
    advance(48)
    assert js("ironChoir.world.commandLog.at(-1).order.mission?.target==='r1'")
    click("[data-compare=ram]")
    press("Space")
    advance(5400)
    result=js("""() => {const w=ironChoir.world;return {tick:w.tick,paused:w.paused,impacts:w.metrics.collisions}}""")
    assert result["tick"]==150 and result["paused"] and result["impacts"]>0, result
    click("[data-compare=engage]")
    js("ironChoir.step(150)")
    advance(64)
    assert js("ironChoir.world.metrics.collisions===0 && ironChoir.world.paused")
    click("#tactic-toggle")
    shot("03-tactics")
    click("[data-order=broadside]")
    assert "Broadside" in find("#pause-plan").inner_text()
    click("#tactic-toggle")
    click("#layout-switch")
    assert find("[data-order=orbit]").is_visible()
    click("#tactic-toggle")
    assert not find("[data-order=orbit]").is_visible()
    click("#btn-trials")
    assert find(".trial-reads b").count()==2
    assert "° off bow" in find(".trial-reads").inner_text()
    click("[data-trial=fighter]")
    for name in ("fighter", "heavy", "carrier"):
        if name != "fighter":
            click(f"[data-compare={name}]")
        assert js("!!ironChoir.app.view.hero")
        assert find("#helm-skill-2").get_attribute("data-state")=="ready"
        assert find("#helm-skill-2").get_attribute("data-skill")==("scramble" if name=="carrier" else "salvo")
        assert find("#helm-inertial").get_attribute("aria-pressed")=="true"
        assert find("#helm-guide").is_visible() and not find("[data-order=ram]").is_visible()
        assert js("""() => document.querySelector('#helm-actions').getBoundingClientRect().bottom <
            document.querySelector('#helm-guide').getBoundingClientRect().top""")
        click("#helm-view")
        assert find(".view-controls").is_visible()
        click("#helm-view")
        shot("04-"+name)
        press("c")
        assert find("#helm-assisted").get_attribute("aria-pressed")=="true"
        press("c")
        if name=="fighter":
            page.keyboard.down("w")
            press("Space")
            advance(320)
            assert find("[data-drive=w]").evaluate("k=>k.classList.contains('down')")
            page.keyboard.up("w")
            advance(32)
            drift=js("ironChoir.world.ships[0].vx")
            assert drift>15 and abs(js("ironChoir.world.ships[0].vy"))<1e-6
            page.keyboard.down("d")
            advance(350)
            page.keyboard.up("d")
            advance(150)
            assert js("ironChoir.world.ships[0].angle")>.015
            assert js("ironChoir.world.ships[0].vx")==drift
            assert find("#helm-state").inner_text()=="Coasting"
            shot("04-drift")
            page.keyboard.down("Shift")
            advance(420)
            assert js("ironChoir.world.ships[0].vx")<drift*.5
            page.keyboard.up("Shift")
            press("Space")
            click("[data-compare=fighter]")
        press("t")
        press("2")
        press("1")
        assert js("ironChoir.world.commandLog.filter(e=>e.order.type==='ability').length===2")
        press("2")
        assert js("ironChoir.world.commandLog.filter(e=>e.order.type==='ability').length===2")
        assert js("ironChoir.world.tick===0")
        page.keyboard.down("w")
        press("Space")
        advance(310)
        page.keyboard.up("w")
        press("Space")
        assert js("ironChoir.world.tick>3 && ironChoir.world.paused")
        if name=="fighter":
            shot("05-volley")
        if name=="carrier":
            js("ironChoir.step(120)")
            assert js("ironChoir.world.metrics.craftLaunched>0")
        press("p")
        assert not js("!!ironChoir.app.view.hero") and not find("#helm-actions").count()
    click("#btn-trials")
    click("#trial-notes")
    click("[data-vote='0']:first-of-type")
    find("#taste-notes").fill("Prefer the flank.")
    click("#trial-back")
    click("#trial-passage")
    for i, pick in enumerate(["railgun","broadside","torpedo"]):
        click("#passage-"+pick)
        shot(f"06-port-{i}")
        click("#passage-deploy")
        assert js("ironChoir.world.paused && ironChoir.app.tour.active.passage")
        js("ironChoir.step(3600)")
        advance(64)
        assert js("ironChoir.world.ended && ironChoir.world.winner===0")
        assert js("ironChoir.app.tour.passage.state.index")==i+1
        assert find("#see-debrief").is_visible()
        click("#see-debrief")
        click("#passage-next")
        if i==0:
            page.reload()
            advance(96)
            click("#fc-trials")
            click("#trial-passage")
            assert find("#passage-broadside").is_visible()
            click("#passage-new")
            click("#passage-beam")
            click("#passage-resume")
            assert find("#passage-broadside").is_visible()
    shot("07-record")
    assert find("#passage-new").is_visible()
    checkpoint=js("localStorage.getItem('iron-choir.passage.v1')")
    click("#passage-new")
    click("#passage-beam")
    click("#passage-deploy")
    click("#restart")
    press("b")
    assert find("#passage-beam").get_attribute("aria-pressed")=="true"
    click("#passage-deploy")
    assert js("ironChoir.app.tour.passage.start.choice==='beam'")
    assert js("ironChoir.app.tour.passage.state.index===3")
    assert js("localStorage.getItem('iron-choir.passage.v1')")==checkpoint
    click("#btn-trials")
    click("#trial-passage")
    assert find("#passage-new").is_visible() and "PASSAGE COMPLETE" in find(".passage").inner_text()
    click("#passage-new")
    click("#passage-beam")
    click("#passage-deploy")
    js("ironChoir.step(3600)")
    advance(64)
    assert js("JSON.parse(localStorage.getItem('iron-choir.passage.v1')).choices.join(',')==='beam'")
    click("#see-debrief")
    click("#passage-retry")
    assert js("ironChoir.app.tour.passage.state.index===1")
    click("#btn-trials")
    click("#trial-passage")
    assert find("#passage-broadside").is_visible()
    assert js("""() => ['iron-choir.first-command.v1','iron-choir.blackwake.v1'].map(k=>localStorage.getItem(k))""")==old
    click("#passage-home")
    click("#trial-notes")
    assert find("#taste-notes").input_value()=="Prefer the flank."
    assert not errors and not js("ironChoir.app.runtimeErrors"),errors
    print("Command Deck offline browser PASS",json.dumps(result),flush=True)


if __name__=="__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    errors=[]
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,executable_path=os.getenv("CHROMIUM"))
        page=browser.new_page(viewport={"width":1280,"height":800},device_scale_factor=1)
        page.set_default_timeout(5000)
        page.on("pageerror",lambda error:errors.append(str(error)))
        page.on("console",lambda m:errors.append(m.text) if m.type=="error" else None)
        epoch=datetime(2026,1,1,tzinfo=timezone.utc)
        page.clock.install(time=epoch-timedelta(days=1))
        page.clock.pause_at(epoch)
        try:
            run(page,errors)
        except Exception:
            print("Errors",errors,flush=True)
            page.screenshot(path=OUT / "failure.png")
            raise
        finally:
            browser.close()
