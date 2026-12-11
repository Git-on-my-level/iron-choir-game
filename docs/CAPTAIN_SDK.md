# v0.13 contract addition

Own-ship views include a detached `regeneration` status with phase, reason, intrinsic/burst/recharge rates, current/capacity charge, delay and actual work receipts. The `Power` contract accepts `regeneration: 'auto' | 'hold' | 'burst'`. It uses normal power authority; agents receive no new privileged world mutation or exact enemy reserve. The fixed-tick captain cadence applies commands; a paused world may display a pending order before effective state changes. See [BALANCE_V0_13.md](BALANCE_V0_13.md) for resource meanings and examples.

# Captain SDK v0.9 (captain package format remains v1)

A captain exports `decide(context)` and returns a JSON-serializable decision.
Use `import type { CaptainContext, CaptainDecision } from '../src/agents/sdk'` in repository examples.

```ts
export function decide(ctx: CaptainContext): CaptainDecision {
  const target = ctx.contacts.find(c => ctx.time - c.seen < 3);
  return {
    mission: target ? {kind: 'orbit', target: target.id, range: 400} : {kind: 'engage'},
    power: {engines: 0.4, weapons: 0.45, shields: 0.15},
    focus: 'engines'
  };
}
```

Observations contain own capabilities, imperfect contact tracks, the currently resolved mission, and serializable private memory. They do not contain hidden enemy module health. Units: metres, seconds, radians, MW, MJ; hull damage uses provisional game damage units.

Mission kinds: `engage`, `move`, `hold`, `orbit`, `escort`, `retreat`, `flank`, `ram`, `broadside`, `strike`. A move needs `point: {x,y}`. Escort needs a friendly `target` ID. Optional fields include `range`, `leash`, `side` (-1 or 1), and `facing` (radians). `point` + `leash` constrains an engagement around a spatial anchor. Target preferences are `center`, `engines`, `weapons`, or `reactors`; they bias aim against observable geometry, not hidden module coordinates.

Power allocations are nonnegative fractions for `engines`, `weapons`, `shields`; the runtime normalizes their sum. Systems still cannot consume nonexistent power. Basic utilities have a bounded automatic reserve.

A decision may include `memory` (8 KB limit) and an optional short `trace`. Traces are authored telemetry, not a model's private reasoning. Omit trace for every-tick policies to avoid log noise.

A captain executes at approximately 2 Hz in an isolated browser worker hosted by an opaque-origin sandboxed iframe. A 100 ms wall-time watchdog terminates unresponsive code. Decisions are capped at 24 KB. Network requests are blocked by the sandbox CSP. This is not a hardened hostile-code or multiplayer security boundary; only install code you trust. No runtime imports, filesystem, or game-world mutation APIs are provided. Seeded `Math.random` is available per decision; system time is intentionally removed. Cross-platform bit-identical code execution is not guaranteed.

Compilation: `node scripts/compile-captain.cjs captains/kite.ts`. Import the resulting `.captain.json` through Agents → TypeScript captains. Live MCP installation needs explicit trusted-code deployment AND doctrine permission. Runtime imports are rejected by the compiler. The compiler transpiles and checks syntax; full semantic checking is done by the source project build.

Custom outputs pass through the normal permission and intent resolver. Human orders (priority 100) win. A custom executor normally uses priority 12; external actors default to 35. Release human overrides to let lower-priority policies take control. On timeout, invalid output, revocation, or lost output, the short-lived custom intents expire and stock control continues.

MCP is an adapter, not the simulation protocol. An external actor issues `issue_order({order:{type:'mission',ships:['b1'],mission:{kind:'flank',target:'r1',side:-1},duration:30}})` and receives an execution-validation receipt. Observe before commanding. The `actor` identity is bound to the MCP token and cannot be supplied in the order.

## Additive navigation telemetry in v0.2

Own ship observations include `navigation: NavigationStatus`: a descriptive phase, observed `range`, requested `desiredRange`, `closingSpeed`, `brakingDistance`, and optional `avoiding` description. Distances are metres, speeds metres/second. `brakingDistance` is `null` when current drive capability cannot stop the present motion; it is zero when already stationary. Missing range means no suitable contact, not a zero-range target. These values summarize the approximate controller and do not reveal hidden opponents.

Explicit `engage` now keeps range without tangential orbit injection. Use `orbit` and `side` for intentional circulation. Use `retreat` with a fixed `point` to break contact; automatic weapons and other channels continue unless separately ordered. The UI's Break away button produces that ordinary mission. It is not a new privileged SDK action.

The local MCP tool names, permission model, package format `iron-choir/captain-v1`, and observation protocol version remain compatible. Recompile against the updated declarations to use the new type export. Reset the local game/bridge after replacing files; there is no saved mid-battle migration.

## v0.4 additive policy and power fields

`OrderRequest.targetPolicy` (on a targeting order) and `CaptainDecision.targetPolicy` accept `threat`, `nearest`, or `finish`. Threat is the default; Finish deliberately values removing damaged remnants, and a valid explicit target still wins. Neutral sectors are excluded from automatic hostile selection. Contacts expose approximate assessment/observed threat, never hidden enemy module health.

`Power.mode` accepts `normal`, `charge`, or `burst`. It is part of the same power-channel permission and command as allocation weights. Charge suppresses capacitor discharge and sacrifices present allocation to refill finite reserves. Burst increases demand ceilings but never supplies nonexistent energy. Own capabilities include stored energy, actual discharge, tracking and shield perimeter radius.

`ram` is an explicit movement mission used in the collision lab; it must still obey actor scope, target visibility and physical thrust. It does not confer collision damage bonuses or cancel reciprocal damage.

Example return: `{ mission: { kind: 'engage' }, targetPolicy: 'threat', power: { engines: 0.15, weapons: 0.7, shields: 0.15, mode: 'burst' } }`.

Public operation bounds and latest known contacts are sufficient to request bounded searches. The controller never gives scripts a raw hidden target as an aiming convenience.

## Capital-combat extension (0.5)

Generated contracts include `BatteryLayout`, `VisibilityMode`, `NavigationChart`, `ChartedStructure`, the `bomb` weapon, the `orison` hull, and broadside/strike missions. Public survey data is separate from imperfect live contacts. The compiler exports these types from the same core definition; do not fork another set of enum strings in an agent adapter. UI and MCP use the same `OrderRequest` contract.

Heavy batteries have physical orientation, traverse and recharge/cooldown constraints. Mission `side` is a requested firing bank, not a damage buff. Natural-language/code agents can select stock broadside or bomber doctrine, replace those behaviors through ordinary missions, or retain automatic captain control. No external model is required for these stock behaviors.


## Flight-deck extension (0.6)

`CaptainDecision.flightMode` accepts `'auto' | 'hold' | 'recall' | 'defend' | 'assault'`. It requires targeting authority. `context.self.flight` exposes copied `{bays,stock,active,available,mode,progress,reason,phase,sorties,mustering}`; it is absent on ordinary ships. Own-ship `capabilities` add `hangars`, `reserveCraft`, `launchReady`, `openness`, and `shieldCoupling`. A sortie may expose its own `{carrierRoot,bayId,serial,home}` provenance. Enemy contacts expose at most a confidence-dependent carrier estimate, not exact reserves.

```typescript
return { flightMode: 'recall', trace: 'Regroup the surviving wing; no repairs or replacement.' };
```

`captains/wing-marshal.ts` is a strictly checked targeting/power specialist. Run the normal compiler to make a `.captain.json` for offline import. Recall is not movement authority over another actor's explicit order: the wing captain treats it as default intent when no individual movement override exists.

## v0.7 tactical guidance

A `strike` mission invokes gap-aware stock handling when usable observed material exists. `focus:'reactors'` requests reachable observed reactors, not hidden coordinates or a forced hit. Explicit movement overrides wing coordination. `flightMode:'defend'` keeps stock wing missions near their home; `assault` commits offensive groups. Newly launched craft normally wait at muster points until a sortie is committed. Own flight `phase` and `sorties` are telemetry, not writable stock/physics fields. The game-speed selector is sandbox administration, not ordinary captain authority.


## v0.8: pushing, battery contribution, and siege context

`mission.kind: "push"` accepts optional observed `target` and optional world `point`. Without them, a stock-compatible pusher finds an observed unarmed movable wreck and a hostile destination. Explicitly specifying a target is intent, not permission to move anchors or bypass reach/power/material checks. It is a movement-channel command. Install the `pusher` doctrine only with doctrine authority; a Move/manual override suspends coupling.

Authorized own-ship views expose detached `combat` and `push` summaries. Combat fields include primary/secondary shot counts, actual shield and structural work, and capacitor energy drained. Enemy assessment remains coarse/observed; new fields do not provide exact hidden internals. Optional `siege` reports public wave/arrival context, never free command rights over arrivals.

The fifth sample, `captains/wreck-marshal.ts`, demonstrates a bounded stock-compatible push and power policy. All five shipped examples pass strict authoring checks. The in-game compiler is still a transpiler for trusted code, not a full strict checker or hostile-code sandbox certification.

Explicit target focus governs primary weapons. Independent secondaries retain close defense, rather than abandoning a nearby intruder to pursue a distant prime target. A captain can still change overall power, range or maneuver; it cannot force a gun through its own hull.


## v0.9 tactical observations

The existing movement, targeting and power permissions are unchanged. Authorized own-ship `push` summaries can now include `plannedSpeed`, `runway`, `flightTime` and `miss`; values are plan estimates, not guarantees. `combat` reports close-defense acquisition/cooling counts and existing contribution counters. Returned data is detached from simulation state. Read the current generated `dist/captain-sdk.d.ts` instead of hard-coding every optional field.

Stock push missions without `target` or `point` can choose distant observed cargo using the new retrieval/runway policy. An explicit point remains a point: the controller does not silently substitute a different enemy which happens to intersect the shot. Manual movement cancels current coupling through the normal channel lease.

Broadside missions use real mounted bank reach unless the player supplies an explicit preferred range. Target commitment applies to default threat choice, not to a direct target order. No captain gains world-truth observations or a direct force/weapon-fire API.


## v0.11 decision diagnostics

The generated SDK includes `TacticalRole`, `TacticalOption`, `TacticalPlan` and `GrowthStatus`. `OwnShipView.tactical` exposes the current role, reason, alternatives, commitment and progress; `OwnShipView.growth` describes finite mending/budding/blockage and regrown section count. These are detached observations, not mutators. External/captain commands still use the same separately scoped movement, targeting, power and doctrine channels. Morphology templates and live opponent graphs are not part of the agent API.
