# Project conversation record

Scope: AI Space Game / IRON CHOIR only. This is a curated record, not a complete ChatGPT transcript export. User quotations below are verbatim from available project context; early discussions and assistant responses are summarized where full transcripts were unavailable. The archived design decisions and release documents provide additional detail. No unrelated account history is included.

## September 21, 2026 — Game Prior Art References (recovered summary)

The project began with modular top-down space combat, destructible ships and subsystems, fleets/autobattler, single-ship control, power, maneuvering and eventual campaign play. Accepted foundations: flexible permission-scoped agents, fog of war, tutorial and sandbox proof of concept, emergent capabilities instead of rigid ship states or roles, no individual crew simulation, TypeScript/web-first, MCP and Claude Code integration, physical ships, universal observation and command contracts. See `../foundation/14_DECISIONS_AND_OPEN_QUESTIONS.md` and `../foundation/16_PRIOR_ART_AND_REFERENCES.md` for the contemporary detailed record. Long-term ambitions are not claims of implemented features.

### User feedback (available excerpts)

> Also ship AIs just need to be touched up in general, like in Architect of War for example the wind through gold big ship just runs away

> I want to do a meta-review pass now. Look at all the past things I've caught and nit picked and look for systems level or architecture level improvements. We're laying the final foundations on the core game engine now before we spend more time building ships, tweaking balance, making more interesting AIs, etc... so we need the foundation to be super solid and extensible
>
> Also here's a few more nits:
>
> - Let's improve game performance a bit, right now on large scale battles like "Iron Choir" the game lags quite a bit once the action really gets going, and 10x does not move at 10x
> - Crashing ships at each other still feels underwhelming. there's no like "crumple" effect where 2 large mass objects hit each other, they kind of bounce which feels off
> - There's too much of a tendency for friendly fighters to swarm its own carrier and hit it, causing damage
>
> Don't over-index on these nits, focus on the foundational improvements and polish

> please send me the new foundation zip again with all contents we've worked on and recorded

September 21 separate conversation, Create Flat Markdown File:

> Give me a single flat markdown file concat all the game description and mechanics

September 22: v0.9 foundation bundle delivered; retained in historical release materials.

## v0.10 — The First Hunger

### User

> Go ahead and make the foundation improvements suggested, then dogfood the new foundation by adding a few more of each thing (e.g. ship, map, ship behavior, etc...). The culmination of the foundation improvement can be a new scenario with a new race of Zerg-like "living ships" that don't employ shields and instead have different advantages like self healing, melee, etc... but also have the downside of not being able to operate once cut off from the "brain" of the vessel. Make sure the new race of ships feels "alive"
>
> Our foundation should make this expansion feel easy and natural

### Response summary

Material-local collision and crushing; separate structure, power and neural control; passive wrecks; spatial queries and stable carrier/escort traffic slots. Threnody roster Gnath, Vespermaw, Bastionleaf, Myriarch; shieldless living anatomy, finite repair, mandibles, interceptable spores, individual brains and visible tissue animation. Scenarios First Hunger, A Thought Severed, Where the Spores Sleep. At this stage repair could not regrow missing material (subsequently superseded). Reported 444/444 checks; Iron Choir headless wall time 23% lower, 10× unresolved.

## v0.11 — Second Nature

### User

> The Myriarch feels useless, it basically does nothing but run away most fights. Also their biomass repair doesn't seem very powerful, they should be able to regrow chunks and not just repair existing ones
>
> The carrier also feels kind of useless once its launched its fleet. Carriers shouldn't be like destroyers but they should at least hold their own a bit. Also the carriers either don't have engines or are very slow? I couldn't move them in the "twelve little suns" scenario
>
> Let's focus this foundational pass on improving unit AI foundations. Make sure our primatives are solid and we can build cool emergent behaviors like for example when a ship has lost all its weapons it can choose to ram itself at full speed towards a high value enemy target, or try to max shields and help shield an ally, or something like that

### Response summary

Capability-driven captain pipeline, commitment and progress; actual shield interposition and physical ramming; installed versus usable versus powered weapons distinguished; explicit orders prevail. Myriarch commits to reachable mandibles; stronger physical drives; brain-connected reconstruction with finite biomass. Carrier transit power, two supporting guns and advance after wing commitment. Second Nature lab exposes damage responses. Reported 494/494 checks; loaded carrier moved 527 m in 20 simulated seconds; 20 sections regrown in 18 seconds in a test.

## v0.12 — Counterpoint

### User

> Our foundation feels quite good now! Let's work on expanding to more ship types, more AI types, more weapon and module types, and use this as an opportunity to dogfood our strong foundation. If you find more opportunities to improve the foundaiton while working please do so

### Response summary

Saros lance destroyer, Moraine siege arsenal, Hospice repair tender, Bellwether electronic picket, Censer interception escort, Veilfin living flank predator. Focused lance, sabot driver, flechette fan, suppressor siphon; nanoforge, fire-control computer, heat exchanger, relay; triage, picket, crossfire, siege. Shared weapon properties and constrained support execution, independent terminal wiring, fragment state isolation. Counterpoint, Many Hands, Oblique Hunger. Reported 561/561 checks and 5,280 fitting combinations.

## v0.13 — Ebb and Rend

### User

> I feel like the living ships should always have some baseline passive regen, and their burst regen is kind of like how shields can be built up and torn down, so that it feels more balanced and unique, this also creates opportunities for attack and retreat wave strategies. Also the living melee attackers don't feel very good, like not effective at all with their melee attacks
>
> The hollow shield ships also feel underpowered to their solid counterparts
>
> Let's focus this next round on balance, mechanics polish, and further foundational improvements

### Response summary

Intrinsic healing independent of biomass; rechargeable surge work reserve; finite fabrication material only for missing anatomy. Individual retreat/recovery/return policy, not synchronized fleet waves. Reachable-material melee approaches, bounded three-ray shared damage sweep, progress based on actual results. Wiring preserves structural backing; geometry-based shield coupling with real power and mass costs. Ebb and Rend and near-equal-cost Glass and Iron comparison. Reported 615/615 checks. Myriarch still failed to bite in one documented trial; no universal balance or 10× guarantee.

## v0.14 — Keystone (October 21, 2026, recovered date)

### User

> Let's do one last foundational pass on the core mechanics, extensibility, abstractions, etc... before I hand this off to another agent to play test and polish and build more levels/ships

### Response summary

Per-bank discharge ceilings, explicit fragment state ownership, one-use repair allowance and live neural eligibility, canonical command/grant validation, fog-safe reporting, typed registries and content validation, staged builds, deterministic diagnostic witnesses and invariant audits. Temporary operation extension exercised without engine edits. Retained v0.13 roster/tuning; corrected capacitor over-discharge can affect actual behavior. Reported 682/682 checks and source-only reproducibility; normal file/localhost browser gate not certified in prior environment. See current HANDOFF, AGENTS, verification and playtest documents for authoritative details.

## Repository transfer — December 11, 2026

### User

> Can I get a zip file of all the source code and docs and stuff so another agent can turn this into a repo to continue working on it?

> Please include past decisions and discussions we had as well and my conversations

The transfer package preserves the current source unchanged and collects available history. It is not an actual remote repository or a complete conversation export.
