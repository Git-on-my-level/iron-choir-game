# Verification — IRON CHOIR v0.14: Keystone

The final combined run passed **682/682 checks**, including **101/101 real Chromium checks** and **62/62 new core-contract checks**. All existing mechanics, unit-AI, expansion and balance suites remain enabled. Strict TypeScript, generated SDK, five example captains and compile-only extension restrictions passed. The final combined run took **242.48 seconds** on this shared runner.

Separate release studies passed **7/7 source-only publication probes**, **4/4 actual Git-hook installation/invocation probes**, and an exhaustive **5,280-fitting construction sweep**. Four ordinary 60-second battles and four explicitly fault-injected/repeated runs completed with **316 committed-state audits** and no invariant failures. These studies are separate from the 682-check aggregate; overlapping construction fixtures are not counted as new unique checks.

## Exact release identity

Version: `0.14.0`. Runtime/build-input SHA-256: `6fb0eee556933621891a4d61c8ce8fdc7d15aee75e0d059d2a02e552b4543b10`. Standalone SHA-256: `38c6dac851f507387fff2d0e0cb03be65c2c89749752c91d2641ecb1774f1ee0`.

Node `v22.16.0`; vendored TypeScript `5.8.3`; Chromium `144.0.7559.96`. The release contains 53 strict TypeScript source modules, 32 hulls, 32 fittings, 15 weapons, 11 utilities, 17 doctrines and 35 authored scenarios plus custom battles. No new roster or v0.13 balance constants were introduced in this pass.

`PLAY.html` and `dist/index.html` are byte-identical. A source-only temporary tree reproduced **all 58 emitted dist files plus PLAY.html** byte for byte. The runtime fingerprint covers src/public/server/vendor and package/tsconfig/build/fingerprint inputs. Test/tool/doc bytes outside that scope are covered by `MANIFEST.json`; standalone checks and soak/rebuild harnesses also record their relevant identity. Do not interpret the runtime hash alone as the entire package hash.

## Browser acceptance exception

**`gate:false`, `mechanicsAndRenderingVerified:true`, `browserMode:managed`.** Actual file and localhost HTTP navigation both returned `net::ERR_BLOCKED_BY_ADMINISTRATOR` for this exact artifact. The HTML was exercised in real Chromium through explicit blank-page injection, including Canvas pixel assertions, controls, negative rendering controls and error checks. This is not normal file/HTTP launch certification. The ordinary gate and installed pre-push hook still require normal navigation and reject managed mode. The next agent must certify those launch paths on an unrestricted local browser.

A repeated run exposed a test-harness clock installation/pause race **before gameplay loaded**, failing with `Clock.pause_at: Cannot fast-forward to the past`. That failed run remains under `test-results/v014-clock-race/`. The harness now installs its clock before the shared fixture epoch, pauses at the epoch, and verifies the exact time before loading the game. A standalone 101-check browser repeat and the subsequent full 682-check run passed. No gameplay assertion was removed or relaxed to address the clock failure.

## Combined regression suites

| Suite | Passed / total |
|---|---:|
| polish | 29 / 29 |
| core | 35 / 35 |
| mcp | 15 / 15 |
| foundations | 72 / 72 |
| scale | 37 / 37 |
| capitals | 27 / 27 |
| alien | 30 / 30 |
| assault | 37 / 37 |
| endurance | 35 / 35 |
| tactics | 32 / 32 |
| living | 30 / 30 |
| unit-ai | 44 / 44 |
| expansion | 51 / 51 |
| balance | 45 / 45 |
| contracts | 62 / 62 |
| rendering | 101 / 101 |

The gate rebuilt the source and verified its runtime/build fingerprint and standalone hash did not change during verification. The 62 new contract fixtures include 256 generated bank-allocation cases internally; these are not reported as 256 additional tests.

## Concrete fault reproduction and fixes

The retained v0.13 baseline probe (`test-results/v014-baseline/v014-baseline-probes.json`) demonstrates an exception from malformed release channels, acceptance of a null waypoint, seven mutable parent/fragment aliases, a stale neural repair-eligibility cache, and a charged 1 MW capacitor supplying **101 MW** by borrowing the rating of an empty 100 MW bank. The current tests require canonical nonthrowing command rejection, detached mutable child state, live neural eligibility and **1 MW** from that source configuration.

Additional current fixtures cover one-use regeneration work allowances, invalid time and step inputs, canonical data projection, actor authority, detached/scoped/fog-limited reports, typed authored operation IDs, catalog path errors, committed-state negative controls and deterministic state witnesses. The audit checked suspected regrowth cache invalidation and found the existing material revision already correct; it was not rewritten merely to enlarge this pass.

## Source-only publication and extension proof

`test-results/release-rebuild.json` records seven executed probes: clean byte-for-byte reproduction; stale emitted-module removal; invalid-content refusal; TypeScript-error refusal; input mutation during compilation/validation refusal; a temporary new declarative operation; and cleanup/recovery after failure. Failed builds retained the prior emitted artifact.

The extension probe added a map-backed, three-ship encounter, compiled its derived scenario type, built it, advanced it and audited it **without editing the simulation or a separate scenario union**. Removing the probe reproduced the original artifact exactly. This proves that particular declarative extension seam; it does not make new physical module categories arbitrary runtime plugins.

`test-results/handoff-tools.json` records execute-bit repair, actual Git invocation, managed-mode rejection, preservation of a custom hook path and explicit failure outside a repository. The source archive preserves executable permissions for `.githooks/pre-push` and `Start.command`.

## Ordinary integration battles

The recorder used stock captains, seed 42 and unchanged authored operations. There were no sandbox damage/repair/orders or scripted outcomes. All four reached 60 simulated seconds; none had ended at that point.

| Operation | Seed | Completed simulation | Audits | Interventions |
|---|---:|---:|---:|---|
| ebbandrend | 42 | 60 s | 61 | None |
| counterpoint | 42 | 60 s | 61 | None |
| carrier | 42 | 60 s | 61 | None |
| glassandiron | 42 | 60 s | 61 | None |

Each was audited at initial state and once per simulated second. Full records include checkpoint hashes, observed metrics, wall time, options, CPU/runtime and harness/build identity in `test-results/v014-soak-natural.json`. Recorded wall times were collected on a shared runner with other work; they are **not a controlled performance comparison** and establish neither rendering FPS nor 10× simulation speed.

## Fault injection and deterministic batching

`test-results/v014-soak-faults.json` contains two matched pairs at seed 42, once with 30-tick host batches and once with 3-tick batches. **Duel ended normally at 14 seconds** after its 10-second disarm intervention; no nonexistent 15-second cut is claimed. **Ebb and Rend reached 20 seconds**, with recorded tissue excision at 5 seconds, weapon destruction at 10 and an enemy structural cut at 15. Both pairs matched checkpoint witnesses and intervention traces exactly.

These are same-build/runtime stock-captain determinism checks. They do not certify portable replay, asynchronous external-agent scheduling, save/restore or a complete replay reconstructed from the bounded recent command log.

## Construction coverage

`test-results/content-exhaustive.json` records 72/72 construction/contract fixtures and all **32 × 15 × 11 = 5,280** hull/weapon/utility triples. It uses a separate report from the ordinary gate. Coverage establishes successful, finite physical construction and the listed invariants, not tactical quality or competitive balance for all combinations.

## Evidence and scope

Current proof is the exact set indexed in `test-results/release-summary.json` and named above. Pilots, the clock failure and v0.13 baseline are labeled separately. Older battle studies moved under `test-results/archive/`; they are not evidence of current behavior. Root screenshots are refreshed shipping-build regression scenes; old version prefixes in their filenames identify scene history, not a prior tested artifact.

Remaining acceptance work is deliberate: human/agent playtesting, difficult melee and Myriarch matchups, hollow-versus-solid fitted-cost balance, support/carrier traffic, control clarity, level pacing and large-battle profiling. Audits sample committed boundaries rather than every instruction; their pass is not a proof of complete conservation, ideal tactics, correct hidden information everywhere or all collision fidelity. No CI run in the user's repository, normal browser launch, final balance, perfect traffic or universal 10× throughput is claimed.
