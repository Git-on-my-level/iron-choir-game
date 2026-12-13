"""Cut a short store preview from two unmodified, input-driven offline runs.

The browser renders the selected spans one simulation tick per video frame.
A victory within a cut can continue into the game's normal aftermath.
The soundtrack uses the shipping synthesizer with a separate offline clock.
Requires the study traces, Playwright Chromium and imageio-ffmpeg.
"""
from base64 import b64decode
from hashlib import sha256
import json
import os
from pathlib import Path
from subprocess import run
import sys
from tempfile import TemporaryDirectory
import wave

import imageio_ffmpeg
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tests"))
from voyage_replay import ARTIFACT, BUILD, DRIVE, OUT, check, play  # noqa: E402

FPS = 30
RATE = 44100
DEST = ROOT / "test-results" / "preview"
MOVIE = DEST / "IRON-CHOIR-preview.mp4"
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()

# Files refer to actual views of the game. Motion cuts are inclusive of the
# first tick. A region also has a score scene and an optional downbeat sound.
EDITS = [
    ("pilot-01", 92, 99, "battle", "burst"),
    ("pilot-title", 0, 90, "title", "jump"),
    ("pilot-seats", 0, 66, "title", "select"),
    ("pilot-hangar", 0, 64, "title", "order"),
    ("pilot-03", 1, 91, "battle", "jump"),
    ("pilot-04-{site}-chart", 0, 78, "map", "order"),
    ("pilot-04", 66, 152, "battle", "scramble"),
    ("pilot-04-{site}-signal", 0, 89, "map", "unlock"),
    ("admiral-hangar", 0, 58, "map", "select"),
    ("admiral-01", 122, 102, "battle", "order"),
    ("admiral-02-{site}-salvage", 0, 84, "battle", "draft"),
    ("admiral-03", 67, 125, "guardian", "jump"),
    ("admiral-07", 117, 104, "guardian", "order"),
    ("admiral-09", 150, 100, "guardian", "salvo"),
    ("closing", 0, 99, "victory", "unlock"),
]
SPANS = {name: range(start, start + length) for name, start, length, *_ in EDITS if start}
TOTAL = sum(e[2] for e in EDITS)


def resolve_edits(report):
    # A new chart can change the location at a given jump. Only accept stills
    # captured by this replay, even when older images remain in the folder.
    edits = []
    for name, *cut in EDITS:
        if "{site}" in name:
            seat, jump, _ = name.split("-", 2)
            replay = report[seat]
            name = name.format(site=replay["battles"][int(jump)-1]["site"])
            check(replay["verified"] and name+".png" in replay["screens"], f"Missing replay still {name}")
        edits.append((name, *cut))
    return edits


class Capture:
    def __init__(self, tmp):
        self.tmp = tmp
        self.cues = {k: [] for k in SPANS}
        self.last = {}
        self.endings = {}

    def aftermath(self, page, key, tick, span):
        # The outcome and simulation are already committed. Let the game's
        # real presentation clock show the impact, with the debrief untouched.
        tail = span.stop - tick - 1
        check(0 <= tail <= 2 * FPS, f"Re-cut {key}. Only {tick} live ticks available")
        self.endings[key] = {"terminalTick": tick, "aftermathFrames": tail}
        self.cues[key].append([tick - span.start, "unlock"])
        for i in range(1, tail + 1):
            page.clock.run_for(round(i * 1000 / FPS) - round((i - 1) * 1000 / FPS))
            page.screenshot(path=self.tmp / f"{key}-{tick + i}.jpg", type="jpeg", quality=96)
        check(page.locator("#see-debrief").is_visible() and
              page.evaluate("ironChoir.world.ended && ironChoir.world.tick") == tick,
              f"{key} advanced past the last impact")

    def batch(self, page, mode, jump, last, stop, inputs):
        key = f"{mode}-{jump:02d}"
        span = SPANS.get(key)
        if not span or stop < span.start or last >= span.stop:
            return page.evaluate(DRIVE, {"orders": inputs, "stop": stop})
        actual, count = None, 0
        points = set(range(max(last + 1, span.start), min(stop + 1, span.stop)))
        points.add(stop)
        for tick in sorted(points):
            orders = [o for o in inputs if last <= o["tick"] < tick]
            actual = page.evaluate(DRIVE, {"orders": orders, "stop": tick})
            count += actual["orders"]
            if tick in span:
                check(actual["tick"] == tick, f"Cut {key} exceeds live play")
                # No added heads-up display, HUD removal or camera changes.
                page.screenshot(path=self.tmp / f"{key}-{tick}.jpg", type="jpeg", quality=96)
                previous = self.last.get(key, actual)
                for counter, cue in [("shots", "fire"), ("collisions", "hit")]:
                    if actual[counter] > previous[counter]:
                        self.cues[key].append([tick - span.start, cue])
                for order in orders:
                    if order["type"] == "ability":
                        ability = order["ability"]
                        self.cues[key].append([tick - span.start, "burst" if ability == "boost" else ability])
                self.last[key] = actual
            if actual["ended"]:
                if tick in span:
                    self.aftermath(page, key, tick, span)
                break
            last = tick
        actual["orders"] = count
        return actual


# Offline rendering uses real Web Audio oscillators, envelopes, filters and
# stereo panning. Suspension points let the existing lookahead run in order.
AUDIO = """async ({length,rate,scenes,cues})=>{
    const ctx=new OfflineAudioContext(2,length,rate);
    const clock=new Proxy(ctx,{get:(o,key)=>{
        if(key==='state')return 'running';
        if(key==='resume')return ()=>Promise.resolve();
        const v=o[key];return typeof v==='function'?v.bind(o):v;
    }});
    const Real=window.AudioContext;
    const score=new ironChoir.app.score.constructor();
    try {
        window.AudioContext=function(){return clock};
        score.enable(true);
    } finally { window.AudioContext=Real; }
    if(!score.enabled)throw Error('Preview score could not start');
    score.setMix(.84,.61);
    let scene=0,cue=0;
    function schedule(t){
        while(scene<scenes.length&&scenes[scene][0]<=t+.001)
            score.scene(scenes[scene++][1]);
        while(cue<cues.length&&cues[cue][0]<=t+.001)
            score.cue(cues[cue++][1]);
        score.frame(t);
    }
    schedule(0);
    const jobs=[];
    for(let frame=2;frame/30<length/rate-.06;frame+=2){
        const t=frame/30;
        jobs.push(ctx.suspend(t).then(async()=>{schedule(t);await ctx.resume();}));
    }
    const buf=await ctx.startRendering();
    await Promise.all(jobs);
    const samples=new Int16Array(length*2);
    let peak=0,sum=0;
    for(let channel=0;channel<2;channel++){
        const stream=buf.getChannelData(channel);
        for(let i=0;i<length;i++){
            const n=stream[i]*Math.min(1,(length-i)/(rate*.8),i/(rate*.08));
            peak=Math.max(peak,Math.abs(n));sum+=n*n;
            samples[2*i+channel]=Math.round(Math.max(-1,Math.min(1,n))*32767);
        }
    }
    const bytes=new Uint8Array(samples.buffer),chunks=[];
    for(let i=0;i<bytes.length;i+=24576)
        chunks.push(btoa(String.fromCharCode(...bytes.subarray(i,i+24576))));
    return {peak,rms:Math.sqrt(sum/(length*2)),chunks};
}"""


def soundtrack(browser, capture, edits):
    page = browser.new_page(viewport={"width": 1600, "height": 900})
    try:
        page.context.set_offline(True)
        page.goto(ARTIFACT.as_uri())
        page.locator(".ic-word").wait_for()
        scenes, cues, n = [], [], 0
        for name, _, count, scene, cue in edits:
            scenes.append([n / FPS, scene])
            cues.append([n / FPS, cue])
            cues.extend([[(n + i) / FPS, key] for i, key in capture.cues.get(name, [])])
            n += count
        score = page.evaluate(AUDIO, {"length": TOTAL * RATE // FPS, "rate": RATE,
                                      "scenes": scenes, "cues": sorted(cues)})
        check(.001 < score["rms"] < .3 and score["peak"] < .99, f"Audio level {score['peak']}")
        with wave.open(str(capture.tmp / "music.wav"), "wb") as wav:
            wav.setparams((2, 2, RATE, 0, "NONE", "NONE"))
            for chunk in score.pop("chunks"):
                wav.writeframesraw(b64decode(chunk))
        word = page.locator(".ic-word").evaluate("e=>e.outerHTML")
        page.set_content(f"""<!doctype html><style>
            body{{margin:0;background:radial-gradient(ellipse at 50% 45%,#132c3e,#060e19 58%,#02060a);
              display:grid;place-content:center;height:100vh;color:#fff1d6;text-align:center}}
            div{{display:grid;gap:48px;place-items:center}} svg{{width:676px;fill:currentColor}}
            b,span{{letter-spacing:.32em;font:500 24px monospace;letter-spacing:.32em;color:#efc381}}
            span{{color:#b0c5cd;font-size:20px;letter-spacing:.18em}}</style>
            <div><b>THE RETURNING CALL</b>{word}<span>PILOT　 ·　 ADMIRAL　 ·　 SANDBOX</span></div>""")
        page.screenshot(path=capture.tmp / "closing.png")
        return score
    finally:
        page.context.close()


def encode(tmp, audio, edits):
    # Encode each contiguous cut. Menu captures stay on screen long enough
    # to read without inventing extra simulation ticks or moving the artwork.
    parts = []
    for i, (name, start, count, _, _) in enumerate(edits):
        if start:
            src = ["-framerate", str(FPS), "-start_number", str(start), "-i", str(tmp / f"{name}-%d.jpg")]
            check(all((tmp / f"{name}-{tick}.jpg").is_file() for tick in SPANS[name]), f"Missing frames for {name}")
        else:
            still = (tmp if name == "closing" else OUT) / (name + ".png")
            src = ["-loop", "1", "-framerate", str(FPS), "-i", str(still)]
        part = tmp / f"cut-{i:02d}.mp4"
        parts.append("file '" + part.name + "'")
        run([FFMPEG, "-loglevel", "error", *src, "-frames:v", str(count), "-an", "-c:v", "libx264",
             "-threads", "3", "-preset", "fast", "-crf", "16", "-pix_fmt", "yuv420p",
             "-vf", "setsar=1", "-video_track_timescale", "90000", str(part)], check=True, timeout=120)
    (tmp / "cuts.txt").write_text("\n".join(parts) + "\n")
    # Leave ample headroom after the music and effects mix has been measured.
    gain = min(.76 / audio["peak"], .089 / audio["rms"])
    run([FFMPEG, "-loglevel", "error", "-y", "-f", "concat", "-safe", "1", "-i", str(tmp / "cuts.txt"),
         "-i", str(tmp / "music.wav"), "-c:v", "copy", "-af", f"volume={gain:.5f}",
         "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(MOVIE)], check=True, timeout=90)
    result = run([FFMPEG, "-loglevel", "error", "-xerror", "-i", str(MOVIE), "-map", "0:v", "-map", "0:a",
                  "-progress", "pipe:1", "-f", "null", "-"], check=True, capture_output=True, timeout=90)
    decoded = dict(line.split("=", 1) for line in result.stdout.decode().splitlines() if "=" in line)
    check(int(decoded["frame"]) == TOTAL, "Missing frames in trailer")
    run([FFMPEG, "-loglevel", "error", "-y", "-i", str(MOVIE), "-vf", "fps=1/2,scale=384:216,tile=4x6",
         "-frames:v", "1", str(DEST / "overview.jpg")], check=True, timeout=45)
    run([FFMPEG, "-loglevel", "error", "-y", "-i", str(MOVIE), "-vn", "-ar", "24000",
         "-ac", "1", str(DEST / "listening.wav")], check=True, timeout=30)
    return {"frames": TOTAL, "fps": FPS, "seconds": TOTAL / FPS, "gain": gain,
            "sha256": sha256(MOVIE.read_bytes()).hexdigest()}


def main(evidence):
    DEST.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    report = {"build": BUILD, "requests": [], "errors": [], "edits": EDITS, "passed": False}
    check(sha256(ARTIFACT.read_bytes()).hexdigest() == BUILD["artifactHash"], "Wrong build")
    try:
        with TemporaryDirectory() as folder, sync_playwright() as pw:
            capture = Capture(Path(folder))
            browser = pw.chromium.launch(headless=True, executable_path=os.getenv("CHROMIUM"))
            try:
                for seat in ("pilot", "admiral"):
                    play(browser, evidence, seat, report, capture_batch=capture.batch)
                report["edits"] = resolve_edits(report)
                report["aftermath"] = capture.endings
                report["score"] = soundtrack(browser, capture, report["edits"])
            finally:
                browser.close()
            report["video"] = encode(capture.tmp, report["score"], report["edits"])
            report["passed"] = True
            print(report["video"])
    finally:
        (DEST / "report.json").write_text(json.dumps(report, indent=2) + "\n")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
