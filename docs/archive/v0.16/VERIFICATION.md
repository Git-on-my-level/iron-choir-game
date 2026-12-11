# Verification · v0.16.0

The [build](../dist/build.json) records the source and standalone SHA-256 digests. The [campaign](playtests/2026-12-11-blackwake.json), [maneuver](playtests/2026-12-11-helm.json) and [training](playtests/2026-12-11-v016-tour.json) reports identify that same build. See the [trial notes](playtests/2026-12-11-blackwake.md) for methods and limits.

- The strict build covers 62 TypeScript modules, five example captains and extension contracts.
- `npm run check` includes the new helm, order preview and Blackwake tests, the withdrawal regressions and the prior mechanics and rendering gates. Normal browser mode requires real file and HTTP navigation, visible ship and contact pixels and negative controls.
- `python3 tests/first_command_browser.py` exercises the offline game in Chromium. It checks paused orders, the aftermath, a complete training route, campaign deployment, control transfer, a win, a loss and preservation of the completed tour. It uses fixed steps, selected UI actions, direct selection helpers and separate synthetic transition fixtures. It cannot establish how quickly a person understands the controls.
- The [workflow](https://github.com/Git-on-my-level/iron-choir-game/actions/workflows/check.yml) runs the three studies, source-only reproduction checks and a comparison of committed generated files. See the matching revision's `validation-evidence` artifact for `check.json`, `rendering.json`, `release-rebuild.json`, studies and screenshots.

Files tracked under `test-results/` are historical. Verify job success and build hashes before citing CI evidence. Earlier reports cover [Keystone](archive/v0.14/VERIFICATION.md) and [The First Command](archive/v0.15/VERIFICATION.md).
