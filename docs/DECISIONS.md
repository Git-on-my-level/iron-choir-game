# Decision log

Earlier decisions are in the [design record](foundation/14_DECISIONS_AND_OPEN_QUESTIONS.md) and [project history](project-history/DECISION_INDEX.md).

## 2026-12-11 · Preserve Keystone as the comparison point

The tag `v0.14.0` is the original 544-file repository tree. Its 541 manifest entries passed size, mode and SHA-256 checks. The other files are the manifest itself and two transfer notes. A separate build reproduced all 58 files under `dist/` and the standalone game. Strict type checking and 62 contract checks passed.

Keep the simulation, content, generated game and historical evidence unchanged during setup. Record [paired command outcomes](playtests/2026-12-11-orders.md) separately so future balance changes can be evaluated without making today's winners a permanent test requirement. The next design proposals remain open for playtesting.

## 2026-12-11 · Pin the browser test environment

The [original CI run](https://github.com/Git-on-my-level/iron-choir-game/actions/runs/48868025840) stopped during dependency setup. Playwright 1.57.0 rejected the Ubuntu 26.04 image selected by `ubuntu-latest`. Pin Ubuntu 24.04 to retain the existing test dependency, real file and HTTP navigation, and all gameplay assertions. Revisit when updating Playwright. The original managed results stay under `test-results/`. Use the [workflow for the revision being evaluated](https://github.com/Git-on-my-level/iron-choir-game/actions/workflows/check.yml) for subsequent acceptance evidence.
