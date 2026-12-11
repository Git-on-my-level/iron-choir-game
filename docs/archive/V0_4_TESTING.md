# Testing and pre-push — v0.4

## One-time setup, then a warm offline gate

Node 20+ is sufficient for game/build/core work. TypeScript 5.8.3 is vendored. Browser tests use Python and pinned Playwright 1.57.0:

```sh
python3 -m pip install -r requirements-test.txt
python3 -m playwright install chromium
npm run check
```

On Linux, the browser may need OS libraries; Playwright's `install --with-deps chromium` is an explicit one-time setup, not part of the push gate. `CHROMIUM=/path/to/chromium` selects an existing compatible executable; `PYTHON` selects the interpreter. No LLM, credentials, external game server, GPU service or paid API is needed.

`npm run hooks:install` installs the hook via repository-local `core.hooksPath` and refuses to overwrite a different existing hooks path. The hook runs the full check and disallows managed-mode exceptions. The GitHub workflow is an included template that sets up dependencies before the gate, caches the browser, runs checks and uploads evidence. It has not been executed in this user's repository.

## What the gate does

Build strict TypeScript and both identical standalone artifacts. Strict-check all three SDK examples. Run at most two CPU-heavy mechanics test processes concurrently, then the scale suite, then a shipping-artifact browser session. Each child is bounded to 90 seconds. Failed evidence is not reused as a pass: suite reports are cleared at the beginning. Core-only diagnostics are explicitly marked as not a full gate.

Current suites: core (35), polish (29), foundations/content (44), scale (37), local MCP (15), rendering (42): **202 assertions/check cases in managed evidence; 203 in the normal navigation gate**, which adds the actual localhost-served case. These are regression contracts over selected states, not a mathematical proof over all possible battles.

### Render invariants that catch the original black-screen regression

The main probe compares actual Canvas pixels with ship drawing present and suppressed. Another independently checks enemy-contact pixels. A background, FPS counter, HUD or nonzero canvas alone is not a pass. Deliberately disabling vessel drawing, contact drawing, or painting the canvas black must fail the same positive probes. Minimap content is also sampled independently.

Lifecycle checks initialize the game at zero container dimensions, reveal it without window resize, require actual movement and frames, pause/resume, resize/hide/reveal, inject a drawing failure, exercise the context-loss event path, and recover visibly. The synthetic context-loss event does not establish real GPU-driver recovery. Pixel probes use the same real presentation timestamp throughout and restore methods without accidentally invoking unbound callbacks.

The suite draws every scenario and every preset fitting, loads the new large hulls, checks compact UI and power/target-policy commands, and exports build-linked diagnostics. The default path tests actual `file://` and localhost navigation. External asset requests or unexpected page errors fail the appropriate checks. Screenshots are supplemental evidence; exact whole-screen golden matching is deliberately avoided.

### Physics, information and permission invariants

Conserved part IDs, material mass and capacitor energy through packing/splitting; multi-edge adjacency and wedge hits; armor layouts and finite repairs; local bus supply; finite charge and discharge; single accounting of capacitor failure; bounded nonrecursive blast budgets; shield crossing versus under-shield shots; predictive intercept mathematics; threat policy and neutral exclusion; near-surface sensing; immutable historical fragment geometry; agent observation filtering; bounded lost-track search; anchoring and its loss; mixed-allegiance districts; equal-hardware ramming fixtures; public bounds; seeded repeatability; kinetic threat after gun loss; and swept friendly turning clearance.

MCP checks use real local subprocesses/stdio JSON-RPC/HTTP boundaries, receipts and authorization rejection. They are not a Claude Code client/model test. Scope, channel, priority and code-installation rights remain separate.

Some earlier tests assumed a 12-second memory TTL; the current documented rule is 40 seconds. Their expiry checks were updated to the new rule, not deleted. Positive contact continuity and hidden-state exclusion are both retained.

## Restricted build-runner exception

This package was verified with `IC_BROWSER_MODE=managed CHROMIUM=/usr/bin/chromium`. The runner blocks direct file and HTTP navigation by policy. Managed mode injects the exact packaged HTML into a fresh real Chromium page and still checks pixels, scripts and lifecycle. There is **no automatic fallback**. The report intentionally says `gate:false` and records the unverified transports. The developer pre-push hook rejects this mode.

This is a remaining acceptance task on an unrestricted developer machine, not a reason to relabel the evidence as a complete shipping-browser gate.

## Cost and performance studies

See [VERIFICATION.md](VERIFICATION.md) for the measured warm duration and build fingerprint. Normal check runs do not install packages, perform inference or run long balance searches.

`npm run bench:scale` is separate: warmed fixed-step distributions for six scenes, breach spikes, and matched 90-second ram/bomber trials across three seeds. `python3 scripts/benchmark-browser.py` separately measures short real-wall-clock browser samples with rendering, rAF interval and simulation progress. Both write build-linked JSON. Neither manufactures display FPS from a headless physics average. Keep these studies out of the cheap pre-push path.
