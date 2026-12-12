# IRON CHOIR · desktop browser release

## Build the game archives

Use Node 20+ and Python 3. The packager uses only the standard library. Set
`PYTHON` to the interpreter path if needed. From the repository root, follow
the [release checks](../AGENTS.md#workflow-and-acceptance) for the intended
revision, including a clean build, then run these commands.

```sh
node tests/packaging.cjs
node scripts/package-game.cjs
```

Packaging checks version 1.1.0, the current source fingerprint, the HTML's
embedded build identity, the artifact SHA-256 in `dist/build.json`, and
byte equality between `PLAY.html` and `dist/index.html`. A mismatch calls
for a fresh build and verification. Packaging itself runs no browser tests.

| File under `release/` | Use |
| --- | --- |
| `IRON-CHOIR-web.zip` | Upload for browser play. Contains only the standalone game as `index.html` at the archive root. |
| `IRON-CHOIR-offline.zip` | Offer as a separate download. Extract it and open `PLAY.html` alongside the included `HOW-TO-PLAY.txt` guide. |
| `receipt.json` | Keep with release evidence. Records version, source and HTML hashes, ZIP sizes and SHA-256 hashes. |

The packager reads back both archives before replacing those three outputs.
ZIP entries use fixed dates, order, permissions and no compression for
reproducibility. The receipt describes the exact pair to distribute.

## Assemble the listing and trailer

Use the `natural-voyage-replays` and `game-preview` artifacts for the **same build**. Extract them to separate folders, called `replays` and `film` below. To make the replays yourself, use [the two featured routes](TESTING.md#reproduce-two-full-voyages). The [preview workflow](../.github/workflows/preview.yml) shows the corresponding input, Playwright and FFmpeg setup.

```sh
python3 tests/store_kit.py replays
python3 scripts/store-kit.py replays --preview film
(cd release && shasum -a 256 -c SHA256SUMS)
```

The first command checks both playthroughs, builds the listing kit twice and rejects mismatched captures, builds and video. The second also verifies the preview report and MP4 digest, then stages the complete set in `release/`. Use the exact files named in `SHA256SUMS`, plus that checksum file. Omitting `--preview` leaves the movie off the list.

| Additional file | Purpose |
| --- | --- |
| `PLAY.html` | Same game as both archives. Give this to players who prefer a single file. |
| `IRON-CHOIR-store-kit.zip` | Unzip for a 1260 × 1000 cover, six 1600 × 900 captures, store copy, upload notes and checksums for the individual materials. |
| `IRON-CHOIR-preview.mp4` | 1600 × 900, 30 fps, H.264 and stereo AAC. Footage from both seats with the game's synthesized score. Use as a separate preview. |
| `SHA256SUMS` | Hashes of both games, standalone HTML, receipt, store kit and any verified movie. |

To re-cut the preview, adjust the shots in `scripts/store-preview.py`. Run `python3 scripts/store-preview.py test-results/featured` after recording the featured runs. Each combat shot has one simulation tick per frame at normal speed. If the fight ends during a cut, the game can show up to two seconds of aftermath. The preview report records those frames and checks that combat stays at the terminal tick. The terminal check decodes both streams and counts every frame. The preview report, contact sheet and listening copy are in `test-results/preview/`. If a change ends the fight earlier, select a new span from actual play.

## Configure an itch.io draft

1. Set **Kind of Game** to **HTML Game**. Mark the web ZIP as playable in
   the browser. Leave the offline ZIP as a download only.
2. Choose **Click to launch in fullscreen**. Keep scrollbars and mobile
   support off. Describe the desktop keyboard and mouse requirement.
   Recommend a current Chromium browser with right-click and wheel input.
3. Preview the draft before publication. Click inside the game to focus it.
   Try Pilot and Admiral, unpause with Space, and check steering, right-click
   orders, audio after interaction, and the HUD after resizing. Check a
   new run and reload after earning progress.
4. Extract the offline ZIP separately. Disconnect, open `PLAY.html` and
   repeat the first battle. Browser storage can be restricted in embeds or
   local files. Progress stays with the browser profile and location and
   does not sync between editions.

Use [the upload checklist](STORE_UPLOAD.txt) and [page copy](STORE_PAGE.md). Complete the storefront's disclosure for generated illustrations and assisted development. Check the [itch.io HTML5 guide](https://itch.io/docs/creators/html5) and [quality guidelines](https://itch.io/docs/creators/quality-guidelines) before publishing. The packaging commands only create local files.
