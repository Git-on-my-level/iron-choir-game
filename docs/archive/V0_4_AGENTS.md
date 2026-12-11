# IRON CHOIR — implementation handoff, v0.4

Start with [README.md](README.md), [current implementation](docs/IMPLEMENTATION.md), [v0.4 findings](docs/SCALE_AND_POWER_V0_4.md), [limitations](docs/KNOWN_LIMITATIONS.md), then [verification](docs/VERIFICATION.md). The archived foundation pack is design intent, not a checklist of implemented features. This release supersedes old prototype labels and old verification counts.

## Protect the foundations

Ships are physical parts connected into structural and power graphs. Capabilities are derived quantities, not `DISABLED` or class-specific damage-state enums. The UI may summarize facts. Ship labels confer no hidden combat bonuses. Loss of thrust does not imply loss of weapons. Losing guns does not make an intentionally ramming, still-moving craft harmless.

Actors are permission-scoped, with independent movement, targeting, power and doctrine authority. Overlapping grants are allowed. Subdelegation cannot amplify authority. This implementation uses one provenance parent per actor; do not claim arbitrary multi-parent unions. Zero external agents is a complete way to play.

Persistent missions and short manual leases are different. Releasing the player's control must not delete an agent's mission. All ordinary controls use the same validated `issue()` pathway. Lab/refit mutations are explicitly sandbox administration, not privileges smuggled into the captain SDK.

External agents and captain workers receive `Observation` / `CaptainContext`, never raw `World`. Contact snapshots are renderer data and are stripped from agent output. Search, aiming and avoidance may not read hidden enemy live coordinates or module health. Public operation geometry is not secret intelligence.

The TypeScript core uses fixed ticks and a seeded generator. LLMs author/command; they do not run physics. MCP is an adapter to the game's protocol. Browser authority and the local bridge are not a production multiplayer security architecture.

## Physical scale and caches

`tiles.ts` owns mixed-size footprints, packing, spatial occupancy and edge adjacency. `geometry.ts` owns whole-body convex envelopes. They are different: projectile precision is not proof of exact concave rigid-body contacts. A merged piece carries conserved material/HP but has coarser failure granularity.

Hardware remains individually meaningful. Do not merge reactors, buses or weapons merely because their sprites match. Destroyed pieces must invalidate power and geometry caches. Each surviving part ID and capacitor charge belongs to one child body after a split. A fog fragment must use that child's actual surviving geometry; never key ship imagery by blueprint alone.

Rendering detail may change with zoom; physical results may not. The renderer uses bounded raster caches; it does not yet have a full damage-chunk renderer. Avoid claims that millions of cells can run because a headless empty scene is fast.

Sensors must evaluate distance to a giant target's near surface, not only its center. Fine tracking is separate from knowing something exists. Under-shield fire originates inside a perimeter; it is not an unearned small-ship damage bonus. Anchoring is a surviving module capability, not a hull-class state.

Breach processing is a finite damage budget with a bounded iterative queue. Never recursively duplicate stored energy or apply the full blast reservoir independently to every victim. Charge/burst must conserve MJ, obey MW throughput and stay local to connected power islands.

## Commands and build

```sh
npm run build
npm run typecheck
npm run check
```

Browser setup is once: `python3 -m pip install -r requirements-test.txt` and `python3 -m playwright install chromium`. The pinned compiler is vendored. No dependency download or paid inference belongs in pre-push. `npm run test:core` is diagnostic only, not a substitute for rendering checks.

The shipping artifact is `PLAY.html`; `dist/index.html` must have identical bytes. `dist/build.json` links artifact and source hashes. Change source, rebuild, rerun. Do not patch only bundled HTML or leave the source behind. Deliver a complete source ZIP with every playable release.

The fast suite covers pure mechanics, polish, content, scale, MCP and browser invariants. Rendering tests include positive pixels and negative controls for blank canvases / missing friendly and enemy ships. Do not weaken these to DOM checks. `IC_BROWSER_MODE=managed` is an explicit constrained-runner exception; it must leave `gate:false` and is forbidden by pre-push.

Optional performance scripts measure actual fixed-step tails and live browser work. Keep them outside the fast gate. Report sample window, hardware, pixel dimensions and exclusions. 120-ship fragmentation remains a stress failure, not a supported promise.

## Current high-value next work

Human dogfooding of target priorities, coarse-vs-fine sensing, shield entry, slow-capital commitment and charge/burst windows. Run cost-matched ram/bomber trials longer and across several defenses before balance conclusions. Profile fragment/contact/renderer tails before adding another order of magnitude of ships. Add real file/HTTP browser evidence on an unrestricted local machine, followed by an actual Claude Code session.

Do not expand into a campaign, native wrappers, simulated crew, inventory economies, generic physics plugins or a new DSL until the current combat loop has been tested by the player.
