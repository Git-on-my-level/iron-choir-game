# Keystone: final core-foundation pass

This release fixes verified cross-cutting bugs and makes existing abstractions safer to extend. It does not replace the physical engine, retune v0.13 content constants, or promise final balance. Correct resource enforcement can nevertheless change depleted/damaged-ship behavior.

## Verified faults and changed contracts

| Fault reproduced in v0.13 | v0.14 contract |
|---|---|
| A string `release.channels` throws; a null move waypoint can be admitted. | `validateOrder()` canonicalizes supported fields and rejects invalid shapes/ranges before command mutation. `issue()` returns a rejected receipt; authority/target failures remain separately checked. |
| Fragmentation shares mutable parent power, mission, provenance/plan objects through broad object copying. | `fragmentBody()` explicitly creates the child. Physical parts transfer; root morphology intentionally shares. Mutable controllers, grants/leases, caches and service state do not accidentally inherit. |
| One 1 MW charged bank plus a 100 MW empty bank supplies 101 MW in a one-second fixture. | Available power is `Σ min(charge_i, dischargeRate_i × dt) / dt`. Each actual withdrawal obeys the same bank-local ceiling. Empty or zero-rated banks add no throughput. |
| A repair-need cache still offers tissue after a power-only brain shutdown. | Health revision caches wound ordering; live control eligibility is filtered on each use. Restoring supply can make the same wounds eligible again without manufacturing a new damage event. |
| A regenerative budget closure can be reused to overcount already-allocated work. | A per-call remaining allowance is consumed once across callers. Invalid/nonpositive time never recharges or heals. |
| Incremental output collection can include deleted emitted modules. | Build starts from fresh staged output. Validation and compilation precede publication. Failed builds preserve the previously emitted release. |
| Reports can export hidden global live counters and opposing command payloads. | Both report paths use `reportFacts()`. Fog-limited live counters are withheld; fleet reports retain own-team orders; scoped reports retain only the caller's admitted orders for authorized current subjects. |

The baseline probe JSON is retained under `test-results/v014-baseline/`. New contract fixtures deliberately trigger invalid states and prove the validators/auditors detect them. Full scenario and older regression suites remain enabled.

## Resource semantics

Distances are metres, time seconds, angles radians, reactor/discharge ratings MW, stored electrical charge MJ. A capacitor's nameplate rating is not a fleet pool. The supply calculation and draw ledger use `resources.ts`; neural power eligibility uses the same allowance. Explicit one-time launch payments and hostile drains remain separate transactions, not free time-integrated generation.

Organic mending, surge work, biomass mass, mechanical repair stock, shield charge and craft inventory are deliberately different resources. There is no universal resource abstraction hiding their conservation rules. `prepareRegeneration()` returns one bounded work allowance. Reconstruction additionally consumes real mass; new stores are empty. Mechanical nanoforges retain one stock unit per restored HP. Shield support remains physical interception, not invisible HP credit.

## Lifecycle ownership table

| State | On creation/separation |
|---|---|
| Physical parts, charges, per-mount state | Single material owner; transfer surviving objects, never duplicate inventories |
| Root morphology and ID allocation | Shared intentionally by pieces of that root; anatomy slot is not a reusable physical ID |
| Initial fitting, power request, home, push provenance | Detached small value objects when retained |
| Actor grants | Existing root/fragment scope rules; no implicit authority escalation |
| Issued intents / manual leases | New child starts fresh; main surviving body retains identity |
| Tactical/attack/service/maneuver memory | Reassess on the new body's actual capability; no parent-memory alias |
| Material/grid/graph/spatial caches | Rebuild or invalidate through existing helpers |
| Brain-dependent active systems | Derive from surviving electrical supply and neural reachability |
| Root loss or dead tissue | Inert material, not magical disappearance or a second brain |

Adding a `Ship` field requires an explicit choice in this table. Optional fields are not permission to copy the entire parent. The allowlist makes omissions safe by default, but a genuinely persistent new physical field still needs constructor/fragment tests.

## Mutation and cache boundaries

| Mutation | Required owner / consequences |
|---|---|
| Partial damage or repair | Use health/receipt paths; health revision changes, wounds/appearance/capability refresh appropriately |
| Part death, addition, position/footprint change | Commit topology and rebuild grid/hull/material revision; invalidate static and electrical group derivation |
| Electrical link changes | Invalidate/rederive electrical connectivity; do not confuse a structural neighbor with a wire |
| Brain supply changes without structural damage | Re-evaluate source eligibility; cached reachability includes source IDs and material revision |
| Healing without new geometry | Do not force every material query to rebuild; update health-dependent views |
| Movement within a phase | Use conservative phase indices and narrow-phase truth; discard phase indices on exit |
| Enemy damage while unobserved | Do not refresh a historical contact from hidden live state |

This audit did **not** establish a missing material-revision bump in regrowth: `rebuildGrid()` already reaches the material revision. That suspicion was checked, not turned into an unnecessary refactor.

## Content and extension contract

TypeScript catches authored shapes; `catalog-validation.ts` catches finite/ranged values and cross-table references. Build failure messages identify paths such as `weapons.lance.cooldown` or `packs.<id>.map`. Current hulls, parts, weapons, doctrines, utilities, maps, operation fleets, fittings and legacy authored fleets are covered. This is not validation of every imaginable runtime mutation or a supported untrusted mod format.

`MapId` and declarative operation IDs derive from their registries. `ScenarioConfig.mode` includes the operation keys; adding one no longer requires synchronizing a separate manual scenario list. Existing specialist objective modes remain explicit. The isolated release audit builds and simulates a temporary three-ship operation as an authoring proof, then removes it and verifies the original build is reproduced exactly.

## Diagnostics and their limits

`auditWorld()` checks committed finite state, unique body/root-part ownership, inventory/capacity bounds, live electrical reciprocity, grid ownership, brain-gated supply, shield bounds, projectiles, tick/time consistency, and collision receipt partitions. It is read-only and bounded. It is **not** a proof of correct tactics, complete conservation of a dust-producing model, all collision fidelity, or every derived cache's semantic accuracy.

`diagnosticState()` and canonical checkpoints are developer witnesses, not public observation data or save files. Repeated fixed-seed runs can detect divergence on this build/runtime. Asynchronous external decisions must be recorded with accepted ticks to reproduce them; sandbox operations need an explicit trace. A recent bounded command log alone is not a replay product.

Ordinary player reports remain build-linked and credential-free. Their scenario setup is known player configuration; the new visibility guarantee concerns live global counters and opposing command payloads. The sandbox host can still inspect raw world state by design. No production hostile-client security certification is implied.

## Explicit non-goals

No rebalance of fleet costs, new hulls, synchronized fleet-wave AI, soft-body mesh deformation, dynamic mod loading, campaign/economy, networking authority rewrite, native wrapper, audio pass, or guaranteed 10× performance. These omissions keep the handoff focused on playtesting and content rather than another foundation rewrite.
