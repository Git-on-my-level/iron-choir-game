#!/usr/bin/env python3
"""Prepare the storefront materials from a verified pair of browser playthroughs."""
import argparse
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import re
import struct
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
KIT = "IRON-CHOIR-store-kit.zip"
MOVIE = "IRON-CHOIR-preview.mp4"
SHOTS = (
    ("01-pilot", r"pilot-04-[a-z]+-[0-9]{4}"),
    ("02-admiral", r"admiral-03-[a-z]+-[0-9]{4}"),
    ("03-commands", "pilot-seats"),
    ("04-chart", "pilot-04-[a-z]+-chart"),
    ("05-salvage", "admiral-02-[a-z]+-salvage"),
    ("06-transmission", "pilot-04-[a-z]+-signal"),
)


def digest(data):
    return sha256(data).hexdigest()


def require(ok, message):
    if not ok:
        raise ValueError(message)


def editions(root, build):
    release = root / "release"
    html = (root / "PLAY.html").read_bytes()
    require(digest(html) == build["artifactHash"] and html == (root / "dist/index.html").read_bytes(),
            "Game build changed. Run the package checks again.")
    data = (release / "receipt.json").read_bytes()
    receipt = json.loads(data)
    require(all(receipt[k] == v for k, v in build.items()), "Stale release receipt")
    files = {"PLAY.html": html, "receipt.json": data}
    for edition, contents in (("web", ["index.html"]), ("offline", ["PLAY.html", "HOW-TO-PLAY.txt"])):
        name = f"IRON-CHOIR-{edition}.zip"
        data = files[name] = (release / name).read_bytes()
        require(receipt["archives"][name] == {"bytes": len(data), "sha256": digest(data)},
                f"Archive differs from receipt: {name}")
        with ZipFile(BytesIO(data)) as game:
            require(game.namelist() == contents and game.testzip() is None and game.read(contents[0]) == html,
                    f"Wrong game content: {name}")
    return files


def gallery(captures, build):
    report = json.loads((captures / "report.json").read_text(encoding="utf8"))
    require(report["passed"] and report["build"] == build and not report["errors"] and not report["requests"],
            "Use the successful offline replay for this exact game build")
    for seat in ("pilot", "admiral"):
        a, b = report[seat], report[seat + "-repeat"]
        require(a["verified"] and b["verified"] and len(a["battles"]) == 9 and a["battles"] == b["battles"]
                and all(row["winner"] == 0 for row in a["battles"]), f"Incomplete {seat} replay")

    def png(name, dimensions):
        data = (captures / name).read_bytes()
        require(digest(data) == report["captures"].get(name), "Stale or altered capture: " + name)
        require(data[:8] == b"\x89PNG\r\n\x1a\n" and data[12:16] == b"IHDR" and
                struct.unpack(">II", data[16:24]) == dimensions, "Wrong image size or type: " + name)
        return data

    files = {"cover.png": png("cover.png", (1260, 1000))}
    sources = {}
    for label, expression in SHOTS:
        seat = expression.split("-")[0]
        matches = sorted(n for n in report[seat]["screens"] if re.fullmatch(expression + r"\.png", n))
        require(matches, f"Choose a new authentic screenshot for {label}")
        path = f"screenshots/{label}.png"
        files[path] = png(matches[0], (1600, 900))
        sources[path] = matches[0]
    return files, sources


def kit(entries):
    out = BytesIO()
    with ZipFile(out, "w") as archive:
        for name, payload in sorted(entries.items()):
            info = ZipInfo(name, (1980, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, payload)
    with ZipFile(out) as archive:
        require(archive.namelist() == sorted(entries) and all(archive.read(k) == v for k, v in entries.items()),
                "Store ZIP verification failed")
    return out.getvalue()


def preview(directory, build):
    report = json.loads((directory / "report.json").read_text(encoding="utf8"))
    require(report["passed"] and report["build"] == build and not report["requests"] and not report["errors"]
            and all(report[seat]["verified"] and len(report[seat]["battles"]) == 9
                    for seat in ("pilot", "admiral")), "Use the verified preview for this exact game build")
    movie = (directory / MOVIE).read_bytes()
    require(report["video"]["frames"] > 0 and movie[4:8] == b"ftyp"
            and digest(movie) == report["video"]["sha256"], "Stale or altered preview")
    return movie


def package(root, captures, film=None):
    release = root / "release"
    build = json.loads((root / "dist/build.json").read_bytes())
    assets = editions(root, build)
    entries, sources = gallery(captures, build)
    for filename in ("STORE_PAGE.md", "STORE_UPLOAD.txt"):
        entries[filename] = (root / "docs" / filename).read_bytes()
    provenance = {"build": build, "screenshots": sources,
                  "sha256": {k: digest(data) for k, data in sorted(entries.items())}}
    entries["credits-and-hashes.json"] = (json.dumps(provenance, indent=2) + "\n").encode()
    assets[KIT] = kit(entries)
    if film is not None:
        assets[MOVIE] = preview(film, build)
    sums = "".join(f"{digest(data)}  {name}\n" for name, data in sorted(assets.items()))
    outputs = [KIT, "PLAY.html"]
    if film is not None:
        outputs.append(MOVIE)
    with TemporaryDirectory(dir=release) as tmp:
        stage = Path(tmp)
        for name in outputs:
            (stage / name).write_bytes(assets[name])
        (stage / "SHA256SUMS").write_bytes(sums.encode())
        for name in outputs + ["SHA256SUMS"]:
            (stage / name).replace(release / name)
    return sums


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("captures", type=Path, help="Extracted natural-voyage-replays artifact")
    parser.add_argument("--preview", type=Path, help="Extracted game-preview artifact for this build")
    args = parser.parse_args()
    print(package(ROOT, args.captures, args.preview), end="")
