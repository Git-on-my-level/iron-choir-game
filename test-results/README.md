# Historical evidence

The tracked files here are preserved from the starter. See [v0.15 verification](../docs/VERIFICATION.md) for release-specific evidence. Running the test scripts writes new output to this directory.

# Release evidence — v0.14

Read `../docs/archive/v0.14/VERIFICATION.md` for the exact scope, failures and remaining acceptance gap. `check.json` is the final 682-check managed gate, including 101 Chromium and 62 core-contract checks. `gate:false` remains intentional: `navigation-acceptance.json` records real denied file/HTTP launches. `rendering.json` and root screenshots belong to this shipping artifact. The normal pre-push gate still requires those launch paths.

`release-rebuild.json` records seven clean-publication/extension probes. `handoff-tools.json` records four actual Git-dependent hook checks. `content-exhaustive.json` records the 5,280 construction combinations separately from the normal foundations report. `v014-soak-natural.json` contains four unmodified 60-second operations. `v014-soak-faults.json` contains two paired mutation studies (Duel ends at 14 seconds; Ebb and Rend reaches 20).

`v014-baseline/` contains earlier-engine probes; `v014-pilot/` contains superseded pilots; `v014-clock-race/` retains the failed browser-clock run. `archive/` holds prior release studies, not current proof. `browser-repeat.log` is the successful independent repeat after the clock fix. `release-summary.json` indexes evidence; it is not another independent suite.
