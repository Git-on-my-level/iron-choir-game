# Verification — IRON CHOIR v0.12: Counterpoint

The final release passed **561/561 checks**, including **89/89 real Chromium checks**, **51/51 expansion checks** and **44/44 existing unit-AI checks**. Strict TypeScript compilation and SDK/example type checks passed. The combined mechanics, integration and rendering run took **300.08 seconds**. Independent exhaustive content construction and six completed integration battles also passed.

**Transport exception remains explicit:** `gate:false`, `mechanicsAndRenderingVerified:true`, `browserMode:managed`. Direct file and localhost HTTP navigation were each attempted with this final artifact and both rejected with `net::ERR_BLOCKED_BY_ADMINISTRATOR`. Chromium exercised the exact HTML bytes through managed blank-page injection, including real Canvas rendering, input and positive/negative pixel controls. This is not normal file/HTTP launch certification. The normal pre-push hook still rejects managed mode and requires both real transports.

## Exact release identity

- Version: `0.12.0`
- Runtime source SHA-256: `a76cc96c85f75a900ec5116b588306b2ac5497f7bcf4ed81932fa57afc268925`
- Standalone SHA-256: `7e577b9cec768616c494aeca8f9838529fa0302e7764a844c0e85c557eb289ba`
- Node: `v22.16.0`; vendored TypeScript: `5.8.3`; Chromium: `144.0.7559.96`.

`PLAY.html` and `dist/index.html` are byte-identical. An independent clean source-only build, without copied emitted modules or HTML, reproduced **all 50 dist files** and the standalone file byte for byte. `test-results/release-rebuild.json` records the file list. The runtime fingerprint covers source/public/server and the build script. `MANIFEST.json` separately fingerprints the complete packaged tree, including tests and documentation, except the manifest itself.

## Regression suites

| Suite | Passed / total |
|---|---:|
| core | 35 / 35 |
| polish | 29 / 29 |
| foundations | 70 / 70 |
| scale | 37 / 37 |
| capitals | 27 / 27 |
| alien | 30 / 30 |
| assault | 37 / 37 |
| endurance | 35 / 35 |
| tactics | 32 / 32 |
| living | 30 / 30 |
| unit-ai | 44 / 44 |
| expansion | 51 / 51 |
| mcp | 15 / 15 |
| rendering | 89 / 89 |

The 51 new checks cover six connected mobile hulls and editable presets; real powered windup and interruption; actual lance fire and independent fan projectiles; local shield/charge behavior; island-local aids and loss of those aids; PD cooling; relay versus sensor range; finite allied HP work and zero-stock/unpowered negatives; enemy, neutral, distance, asteroid, third-hull and dead-brain exclusion; no missing-part, magazine or capacitor restoration; concurrent stock conservation; distributed assignments; disarmed service continuity; explicit command precedence; hidden-enemy state independence; committed angles and physical stations; bounded siege cycles; detached observation/fragment state; declarative deployment and deterministic replay.

All earlier collision, geometry, living regrowth, Myriarch engagement, carrier transit, actor permissions, scoped observations, finite budgets, shield residual, MCP and rendering invariants remain in the gate. Registry-count assertions now enumerate the actual catalog; they no longer mistake additional valid content for a regression. The main menu stays capped at twelve scenes, with the rest in Laboratories.

## Fitting matrix

The fast gate constructs **480 fittings** with checked complete coverage of all hull×weapon, hull×utility and weapon×utility pairs. This is explicitly not exhaustive triple coverage.

A separate release audit constructed **all 5,280 hull×weapon×utility triples** and passed **70/70 audit checks** in 145.09 seconds. It uses the same strict validation, real construction, finite data, physical connectivity and power assertions, not a metadata-only list. Its separate `content-exhaustive.json` report does not overwrite the fast suite. Full three-way construction is not an exhaustive combat-state proof or an assurance that every combination is tactically effective.

## Six actual mixed-fleet battles

Each run uses the ordinary declarative operation, default fitted captains and seeded simulation. No weapons are removed, positions forced, hulls healed by a script or successful outcomes injected. Every run completed 60 simulation seconds without truncation; no battle had ended at that point. The recorder checks finite states, bounded stores and exact equality between maintenance HP restored and charges spent.

| Operation | Seed | Completed | Allied maintenance | Siege relocations initiated |
|---|---:|---:|---:|---:|
| counterpoint | 42 | 60 s | 5,354.5 HP | 10 |
| counterpoint | 17 | 60 s | 5,738.9 HP | 12 |
| manyhands | 42 | 60 s | 4,012.7 HP | 3 |
| manyhands | 17 | 60 s | 5,154.0 HP | 3 |
| oblique | 42 | 60 s | 0.0 HP | 7 |
| oblique | 17 | 60 s | 0.0 HP | 3 |

All six new hull types fired in the Counterpoint runs. Saros/Moraine registered real primary fire and maneuver-cycle transitions. The tenders delivered useful repairs from finite stores while remaining armed. Veilfin contributed in both open and sensor-limited encounters. These observations establish participation, not win rate, competitive balance or optimal stationing. Primary-shot counts count individual pellets for fan weapons, not mount volleys; service-seconds count per-module work, not unique wall seconds. The `siegeCycles` metric counts entry into relocation, not proof of a successfully reached relocation point.

Raw per-hull contribution, decision states, coordinates, damage, reserves and ten-second samples are in `test-results/expansion-rollouts.json`. Runs preserve completed/truncated flags and exact source/artifact identity. Optional audits overlap the gate on this shared runner; do not use these wall times as comparative performance benchmarks.

## Browser evidence

Every authored scenario and every starting fitting is exercised from built registries. Additional tests use the actual Counterpoint card, specialist Foundry options and doctrine controls, live allied service and its reserve accounting, a real power-cut negative, continuous lance charging before first fire, and a live mixed battle. The service power-cut also verifies that a forced telemetry refresh keeps the selected captain diagnostics expanded.

Positive and negative rendering controls remain: shipless rendering must fail material detection; blank-canvas drawing must fail; a dead-brain creature loses its pulse while retaining visible material; regrowth changes actual anatomy; removing service effects removes the delivery-beam pixels; clearing lance warmup removes charging pixels. No unhandled page errors or required external service/model requests were recorded.

New screenshots:

- `test-results/v012-counterpoint.png`
- `test-results/v012-counterpoint-live.png`
- `test-results/v012-allied-service.png`
- `test-results/v012-foundry.png`
- `test-results/v012-lance.png`

All numerical pixel, regrowth, carrier-waypoint and repair measurements are in `test-results/rendering.json`. Screenshots are illustrations; the pass criteria include actual Canvas pixel differences and causal negative controls rather than golden-image matching.

## Reproduce

```sh
npm run build
npm run typecheck
npm run check
npm run test:content:exhaustive
npm run bench:expansion
```

Normal browser acceptance needs the pinned Playwright requirements and installed Chromium (or `CHROMIUM` pointing to one). The explicit constrained-runner diagnostic uses `IC_BROWSER_MODE=managed`; it is deliberately not accepted by pre-push. The exhaustive audit is wall-bounded at ten minutes; rollout jobs are individually bounded at three minutes by default and record truncation instead of claiming completion.

## Gaps and limits

Direct file/HTTP launch, Safari/Firefox, physical phones and a real external model/client session remain unverified here. Tactical behavior is heuristic; support can be obstructed or congested; siphons do not transfer energy; service does not resurrect missing parts; sabots are not currently PD-interceptable; no new sound design or campaign economy was added. Long-duration outcomes, balance across all mixed fittings and large-battle 10× are not certified. This expansion adds work and does not claim a performance improvement over v0.11.

Earlier v0.11 documents and benchmark evidence are preserved under `docs/archive/v0.11/`, with their original build identity. They are historical evidence, not measurements for this release.
