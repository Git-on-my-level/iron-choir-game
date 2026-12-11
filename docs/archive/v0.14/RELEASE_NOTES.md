# IRON CHOIR v0.14 — Keystone

Final core-foundation pass before playtesting, polish and content expansion. The v0.13 roster and tuning definitions are retained; this is not a competitive-balance verdict.

## Correctness

- Reject malformed release channels, null/array mission payloads, invalid targets/coordinates and invalid grant flags before command mutation. Canonical accepted input is detached and includes only supported fields.
- Construct fragments from an explicit lifecycle allowlist, rather than copying mutable parent captain state. Real parts transfer ownership; root morphology remains intentionally shared.
- Enforce capacitor discharge per physical source. An empty high-rate bank cannot lend throughput to a charged low-rate neighbor. Neural eligibility uses the same source allowance.
- Make each regenerative phase budget consumable only once; invalid time cannot create healing or reserve work.
- Re-evaluate live neural eligibility in allied maintenance instead of caching it behind a health-only revision.
- Keep invalid public tick counts and malformed scenario inputs from mutating the simulation.

## Extensibility and handoff

- Typed map keys and operation-derived scenario IDs; build-time range/reference/fleet validation across the current catalog.
- Optional committed-state audits and canonical same-build/runtime witnesses.
- Bounded recorded natural/fault-injected soaks with completion flags and repeat checks.
- Clean staged builds, stale emitted-module removal, and preserved published output after compilation/validation/input-drift failure.
- Source-only reproduction and a disposable new-operation authoring proof.
- Executable launch/hook archive metadata; hook installation repairs lost executable flags and is exercised through actual Git invocation.
- Package-derived version metadata in browser, diagnostics, bridge and MCP.
- Shared report filtering for normal and after-action exports: no hidden live global counters or opposing order payloads; scoped report histories do not leak parent/sibling command payloads.
- Consolidated AGENTS, implementation map, extension cookbook, playtest plan and ready-to-use next-agent handoff. Prior instructions/design/reports retained as labeled history.

## Compatibility and limits

Existing valid blueprint/command shapes and scenario IDs remain supported. Malformed values previously coerced, ignored or admitted can now reject. Unknown extra transport fields are dropped, not granted meaning. Fragment children begin autonomous reassessment rather than sharing parent state; existing root/fragment scope rules remain.

Per-source discharge correction can affect already depleted or damaged ships. No class-based compensating buffs were added. Content is typed source, not an untrusted runtime mod loader. Diagnostics are not a complete replay or save format. Normal file/localhost browser launch, competitive balance, cross-browser/hardware support, actual model-client sessions and sustained large-battle 10× are not certified by this managed-runner package.

Read `docs/VERIFICATION.md` for exact current results and identities. Do not reuse historical counts from older releases.
