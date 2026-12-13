"""Offline, unassisted practice. Drive only with real keyboard and button input."""
import hashlib
import json
from pathlib import Path

from playwright.sync_api import sync_playwright
from voyage_browser import check

root = Path(__file__).resolve().parents[1]
out = root / "test-results/living-practice"
out.mkdir(exist_ok=True, parents=True)
with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    tab = browser.new_page(viewport={"width": 1192, "height": 912})
    tab.context.set_offline(True)
    tab.set_default_timeout(8000)
    faults = []
    tab.on("pageerror", lambda e: faults.append(str(e)))
    tab.add_init_script("""
        for(const k of ['iron-choir.profile.v1','iron-choir.voyage-log.v1.0'])
            if(window.localStorage.getItem(k)===null)window.localStorage.setItem(k,'preserve');
    """)
    tab.goto((root / "release/LIVING.html").as_uri())

    def opening(name, hull):
        tab.wait_for_function("window.ironChoir?.app.view.hero === 'b1'")
        check(tab.locator("#helm-name").inner_text().strip().lower() == name.lower(), name)
        check(tab.evaluate("""hull=>{
            const {app,world:w}=ironChoir, [s,t]=w.ships;
            return w.mode==='custom' && w.seed===42 && w.paused && !w.tick && !w.ended &&
              app.view.hero===s.id && s.hull===hull && !s.abilityReady?.pounce && !s.abilityReady?.pivot &&
              t.team===1 && t.x-s.x>s.radius+t.radius && !app.modalOpen &&
              document.querySelector('#trial-strip [aria-pressed=true]').dataset.hull===hull;
        }""", hull), name+" opening")
        check(tab.evaluate("""()=>{
            const buttons=[...document.querySelectorAll('#trial-strip button')];
            return buttons.length===5 && buttons.every(b=>{
                const r=b.getBoundingClientRect();
                return r.left>=0 && r.right<=innerWidth && b.contains(document.elementFromPoint(
                  r.x+r.width/2,r.y+r.height/2));
            });
        }"""), "hidden practice switch")

    def capture(name):
        tab.screenshot(path=out / (name+".jpg"), type="jpeg", quality=91)

    def fly(skill, key=None):
        if key:
            tab.keyboard.down(key)
        tab.keyboard.press("1")
        if key:
            tab.keyboard.up(key)
        check(tab.evaluate("id=>ironChoir.world.ships[0].abilityReady?.[id]>0", skill), skill)
        tab.keyboard.press("Space")
        tab.wait_for_function("ironChoir.world.tick>=12")
        tab.keyboard.press("Space")
        check(tab.evaluate("ironChoir.world.paused"), "pause")

    opening("Thorn", "gnath")
    check("Close " in tab.locator("#helm-skill-2").inner_text(), "missing live bite distance")
    check(tab.is_visible("#helm-leap") and "Forward" in tab.inner_text("#helm-skill-1"), "forward path")
    check(not tab.locator("#toasts").inner_text().strip(), "unexpected practice notice")
    capture("thorn")
    fly("pounce")
    check(tab.evaluate("ironChoir.world.ships[0].vx>0"), "forward leap")
    check(tab.evaluate("ironChoir.world.ships[1].vx<0"), "opponent did not close")
    capture("leap")
    tab.keyboard.press("Space")
    tab.wait_for_selector("#helm-skill-1.spring")
    tab.keyboard.press("Space")
    check("Spring back" in tab.inner_text("#helm-skill-1") and tab.is_visible("#helm-leap.return"), "retreat cue")
    capture("spring")
    before = tab.evaluate("ironChoir.world.ships[0].x")
    tab.keyboard.press("1")
    check(tab.evaluate("ironChoir.world.ships[0].driveBurn.returning"), "retreat accepted")
    tab.keyboard.press("Space")
    tab.wait_for_function("x=>ironChoir.world.ships[0].x<x-120", arg=before)
    tab.keyboard.press("Space")
    check(tab.evaluate("ironChoir.world.metrics.collisionDamage===0"), "impact during the practice retreat")
    tab.locator("#practice-reset").click()
    opening("Thorn", "gnath")
    tab.keyboard.press("1")
    tab.keyboard.press("Space")
    tab.wait_for_selector("#helm-skill-1.spring")
    tab.keyboard.press("2")
    tab.keyboard.down("w")
    tab.wait_for_function("document.querySelector('#helm-skill-2').innerText.includes('3× bite')")
    tab.wait_for_function("ironChoir.world.ships[0].navigation.phase==='Matching bite range'")
    capture("frenzy")
    tab.wait_for_function("ironChoir.world.tick>=ironChoir.world.ships[0].barrageUntil")
    tab.keyboard.up("w")
    tab.keyboard.press("Space")
    check(tab.evaluate("""()=>{
        const w=ironChoir.world;
        return w.ships[0].cap.acceleration>0 && w.metrics.meleeHits>0 && w.ships[0].cap.brains>0;
    }"""), "Thorn lost control or never bit during Frenzy")
    for key, sign in [("q", -1), ("e", 1)]:
        tab.locator("#practice-reset").click()
        opening("Thorn", "gnath")
        fly("pounce", key)
        check(tab.evaluate("sign=>ironChoir.world.ships[0].vy*sign>0", sign), key+" sidestep")
    for name, hull in [("Fathom", "cormorant"), ("Myriarch", "myriarch"), ("Vesper", "vesper")]:
        tab.locator(f'#trial-strip [data-hull="{hull}"]').click()
        opening(name, hull)
        if name == "Fathom":
            check("loaded" in tab.locator("#helm-help").inner_text(), "missing live bank comparison")
        capture(hull)
        fly("pivot" if name=="Fathom" else "pounce")
        if name == "Fathom":
            check(tab.evaluate("Math.abs(ironChoir.world.ships[0].angle)>0.001"), "no turn")
        else:
            check(tab.evaluate("ironChoir.world.ships[0].vx>0"), name+" leap")
        tab.locator("#restart").click()
        opening(name, hull)
    check(not tab.evaluate("ironChoir.app.runtimeErrors.length"), "practice runtime error")
    tab.set_viewport_size({"width": 900, "height": 700})
    tab.reload()
    opening("Thorn", "gnath")
    capture("compact")
    check(tab.evaluate("""['iron-choir.profile.v1','iron-choir.voyage-log.v1.0'].every(
        k=>window.localStorage.getItem(k)==='preserve' && localStorage.getItem(k)===null)"""),
        "practice storage leaked")
    check(not faults and not tab.evaluate("ironChoir.app.runtimeErrors.length"), faults)
    (out/"report.json").write_text(json.dumps(dict(passed=True, seed=42, errors=faults,
        artifactSha256=hashlib.sha256((root / "release/LIVING.html").read_bytes()).hexdigest(),
        ships=["Thorn", "Fathom", "Myriarch", "Vesper"], build=tab.evaluate("ironChoir.version"))))
    browser.close()
    print("PASS offline living practice, helm switches, Pounce, Snap turn, resets and storage")
