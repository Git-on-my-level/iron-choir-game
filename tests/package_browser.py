"""Exercise the actual store ZIP in an iframe and the offline ZIP from disk."""
from contextlib import contextmanager
from hashlib import sha256
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
import json
import os
from pathlib import Path
import re
from tempfile import TemporaryDirectory
from threading import Thread
from zipfile import ZipFile

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
RELEASE = ROOT / "release"
OUT = ROOT / "test-results/package-browser"
VERSION = json.loads((ROOT / "package.json").read_bytes())["version"]
GAME = f"/uploads/iron-choir/{VERSION}/index.html"


def check(condition, reason):
    if not condition:
        raise AssertionError(reason)


def packages(directory):
    receipt = json.loads((RELEASE / "receipt.json").read_bytes())
    build = json.loads((ROOT / "dist/build.json").read_bytes())
    html = (ROOT / "PLAY.html").read_bytes()
    check(build["version"] == VERSION and all(receipt[k] == build[k] for k in
          ("version", "sourceHash", "artifactHash")), "Release identity mismatch")
    check(html == (ROOT / "dist/index.html").read_bytes() and
          sha256(html).hexdigest() == build["artifactHash"], "Build HTML mismatch")
    for kind, names in [("web", ["index.html"]), ("offline", ["PLAY.html", "HOW-TO-PLAY.txt"])]:
        name = f"IRON-CHOIR-{kind}.zip"
        data = (RELEASE / name).read_bytes()
        check(receipt["archives"][name] == {"bytes": len(data), "sha256": sha256(data).hexdigest()},
              f"Archive does not match receipt: {name}")
        with ZipFile(BytesIO(data)) as archive:
            check(archive.namelist() == names, f"Unexpected archive layout: {name}")
            # Write only the fixed, expected filenames, never an archive-provided path.
            for member in names:
                (directory / member).write_bytes(archive.read(member))
            check((directory / names[0]).read_bytes() == html, f"Wrong HTML in {name}")
    return receipt


@contextmanager
def serve(path, payload):
    """One resource per origin. Neither server can expose the working tree."""
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path != path:
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)

        def log_message(self, *args):
            pass

    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        thread = Thread(target=server.serve_forever, args=(0.05,), daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}{path}"
        finally:
            server.shutdown()
            thread.join(timeout=2)
            check(not thread.is_alive(), "Loopback server failed to stop")


ART = r"""async names => {
    const style = getComputedStyle(document.documentElement);
    const result = {};
    for (const name of names) {
        const value = style.getPropertyValue('--art-' + name).trim();
        const match = /^url\(["']?(data:image\/webp;base64,[a-zA-Z0-9+/=]+)["']?\)$/.exec(value);
        if (!match) throw Error('Missing inline artwork: ' + name);
        const image = new Image();
        image.src = match[1];
        await image.decode();
        if (!image.naturalWidth || !image.naturalHeight) throw Error('Empty image: ' + name);
        result[name] = [image.naturalWidth, image.naturalHeight];
    }
    return result;
}"""


def play(browser, report, url, embedded=None):
    kind, mode = ("web", "pilot") if embedded else ("offline", "admiral")
    errors = []
    log = report[kind] = {"mode": mode, "errors": errors}
    # WebKit can refuse even a local file under Playwright's global offline
    # emulation. Deny and record all network loads for the disk run in every
    # engine. Chromium and Firefox additionally get browser offline emulation.
    emulate_offline = not embedded and report["engine"] != "webkit"
    log["offlineEmulation"] = emulate_offline
    context = browser.new_context(viewport={"width": 1280, "height": 720}, service_workers="block",
                                  offline=emulate_offline)

    def restrict(route):
        if embedded and route.request.url in (url, embedded) and route.request.resource_type == "document":
            route.continue_()
        else:
            errors.append("Unexpected request " + route.request.url[:160])
            route.abort()

    def block_socket(socket):
        errors.append("Unexpected socket " + socket.url[:160])
        socket.close()

    context.route(re.compile("^https?://"), restrict)
    context.route_web_socket("**/*", block_socket)
    page = context.new_page()
    page.set_default_timeout(6000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)

    def capture(label):
        page.screenshot(path=OUT / f"{kind}-{label}.png", animations="disabled")
        faults = frame.evaluate("ironChoir.app.runtimeErrors")
        check(not errors and not faults, f"{kind} browser errors {errors}, game errors {faults}")

    def click(action):
        frame.locator(f'#ic [data-action="{action}"]').click()

    try:
        page.goto(url, wait_until="load")
        frame = page.frame(name="store-game") if embedded else page.main_frame
        check(frame and frame.url == (embedded or url), f"{kind} did not load the packaged page")
        frame.locator("#ic.ic-title-page").wait_for()
        check(frame.evaluate("ironChoir.version") == report["receipt"]["version"], "Wrong running build")
        names = sorted(p.stem for p in (ROOT / "public/paintings").glob("*.webp"))
        check({"cover", "pilot", "admiral", "wake", "glass", "throat"} <= set(names), "Missing art sources")
        log["paintings"] = frame.evaluate(ART, names)
        capture("title")
        click("modes")
        for seat in ("pilot", "admiral"):
            card = frame.locator(f".ic-{seat} .ic-role-art")
            card.wait_for()
            check(card.evaluate("""(el, name) => getComputedStyle(el, '::before').backgroundImage ===
                getComputedStyle(el).getPropertyValue('--art-' + name).trim()""", seat),
                  f"Missing {seat} card art")
        capture("modes")
        click("hangar:" + mode)
        click("berth:tern" if embedded else "berth:watch")
        frame.locator("#ic-seed").fill("42")
        click("start")
        click("cast-off")
        click("launch")
        frame.locator("#voyage-vitals" if embedded else "#voyage-roster").wait_for()
        check(frame.evaluate("""() => !!ironChoir.app.tour.active?.voyage &&
              ironChoir.world.paused && ironChoir.world.tick === 0"""), "Expected paused deployment")
        # Do not focus the frame artificially. The preceding launch click should transfer focus.
        if embedded:
            page.keyboard.press("c")
            frame.locator('#helm-assisted[aria-pressed="true"]').wait_for(state="attached")
        else:
            page.keyboard.press("1")
            frame.wait_for_function("ironChoir.app.selected().length === 3")
        page.keyboard.press("Space")
        frame.wait_for_function("!ironChoir.world.paused && ironChoir.world.tick >= 3")
        page.keyboard.press("Space")
        frame.wait_for_function("ironChoir.world.paused && !ironChoir.world.ended")
        log["pausedAtTick"] = frame.evaluate("ironChoir.world.tick")
        capture("battle")
    finally:
        context.close()


def main():
    OUT.mkdir(exist_ok=True, parents=True)
    engine = os.getenv("IC_PACKAGE_ENGINE", "chromium")
    check(engine in ("chromium", "firefox", "webkit"), "Unknown package browser")
    report = {"passed": False, "engine": engine}
    try:
        with TemporaryDirectory(dir=OUT) as temp, sync_playwright() as pw:
            directory = Path(temp)
            report["receipt"] = packages(directory)
            browser = (pw.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=["--disable-dev-shm-usage"])
                       if engine == "chromium" else getattr(pw, engine).launch())
            report[engine] = browser.version
            try:
                with serve(GAME, (directory / "index.html").read_bytes()) as game:
                    wrapper = f"""<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,">
                        <style>body{{margin:0}} iframe{{display:block;border:0;width:100vw;height:100vh}}</style>
                        <iframe name="store-game" src="{game}" allowfullscreen></iframe>"""
                    with serve("/store", wrapper.encode("utf-8")) as store:
                        play(browser, report, store, game)
                play(browser, report, (directory / "PLAY.html").as_uri())
            finally:
                browser.close()
        report["passed"] = True
        print("PASS packaged web Pilot and offline Admiral")
    except Exception as exc:
        report["failure"] = str(exc)
        raise
    finally:
        (OUT / "report.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
