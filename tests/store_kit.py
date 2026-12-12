"""Run after the paired natural replays and the release packager."""
from hashlib import sha256
from pathlib import Path
from runpy import run_path
import json
import sys
import tempfile
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
API = run_path(str(ROOT / "scripts/store-kit.py"))
OUT = ROOT / "release"


def main(folder):
    package = API["package"]
    first = package(ROOT, folder)
    second = package(ROOT, folder)
    if first != second:
        raise AssertionError("Packaging the same material changed the checksums")
    for line in (OUT / "SHA256SUMS").read_text().splitlines():
        digest, name = line.split("  ")
        path = OUT / name
        if digest != sha256(path.read_bytes()).hexdigest():
            raise AssertionError("Wrong checksum for " + name)
    with ZipFile(OUT / API["KIT"]) as archive:
        names = archive.namelist()
        if len([n for n in names if n.startswith("screenshots/")]) != 6 or "cover.png" not in names:
            raise AssertionError("Missing the cover or one of six screenshots")
        if any(n.endswith((".zip", ".html")) for n in names):
            raise AssertionError("Do not put the game in the listing kit")
        for name, digest in json.loads(archive.read("credits-and-hashes.json"))["sha256"].items():
            if sha256(archive.read(name)).hexdigest() != digest:
                raise AssertionError("Listing hash mismatch")
    with tempfile.TemporaryDirectory() as tmp:
        probe = Path(tmp)
        build = json.loads((ROOT / "dist/build.json").read_bytes())
        film = json.loads((folder / "report.json").read_bytes())
        film["video"] = {"frames": 42, "sha256": "0" * 64}
        (probe / API["MOVIE"]).write_bytes(b"\x00\x00\x00\x18ftyp")
        for fault, expected in (("movie", "altered preview"), ("build", "exact game")):
            if fault == "build":
                film["build"]["artifactHash"] = "0" * 64
            (probe / "report.json").write_text(json.dumps(film))
            try:
                API["preview"](probe, build)
            except ValueError as err:
                if expected not in str(err):
                    raise
            else:
                raise AssertionError("Accepted stale preview " + fault)
        for fault, expected in (("repeat", "Incomplete"), ("build", "exact game"), ("image", "altered")):
            report = json.loads((folder / "report.json").read_bytes())
            if fault == "repeat":
                report["pilot-repeat"]["battles"][0]["tick"] += 1
            elif fault == "build":
                report["build"]["artifactHash"] = "0" * 64
            else:
                (probe / "cover.png").write_bytes(b"other build")
            (probe / "report.json").write_text(json.dumps(report))
            try:
                package(ROOT, probe)
            except ValueError as err:
                if expected not in str(err):
                    raise
            else:
                raise AssertionError("Accepted stale " + fault)
    if first != (OUT / "SHA256SUMS").read_text():
        raise AssertionError("An invalid gallery displaced valid files")
    print("PASS store artwork, source hashes, reproducibility and stale build checks")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
