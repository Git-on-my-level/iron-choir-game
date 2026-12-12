# IRON CHOIR · desktop browser release

## Build the two downloads

Use Node 20+ and Python 3. The packager uses only the standard library. Set
`PYTHON` to the interpreter path if needed. From the repository root, follow
the [release checks](../AGENTS.md#workflow-and-acceptance) for the intended
revision, including a clean build, then run these commands.

```sh
node tests/packaging.cjs
node scripts/package-game.cjs
```

Packaging checks version 1.0.0, the current source fingerprint, the HTML's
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

See the [itch.io HTML5 upload and embed guide](https://itch.io/docs/creators/html5)
for platform settings. The commands above only create local files.
