# Actors, Permissions, Delegation, and Multi-Agent Play

## Foundation

There are no hard-coded roles such as `Admiral`, `General`, `SquadLeader`, or `Captain` in the authority system.

There are only **actors** with:

- identity,
- observation access,
- command grants,
- command-channel modes,
- budgets and limits,
- delegation rights,
- active sessions and leases.

A fictional role is a preset bundle of these properties plus optional presentation, prompt, or personality.

## Actor types

The protocol should treat these uniformly:

- local human player,
- remote human player,
- stock deterministic AI,
- TypeScript captain,
- built-in LLM agent,
- external Claude Code session,
- another external agent or model,
- server scenario controller,
- tournament submission.

Not every actor can use every interface, but authority validation is shared.

## Permission grant dimensions

A grant answers six questions.

### 1. Who?

The grantee actor.

### 2. What subjects?

Examples:

- explicit ship IDs,
- a saved group,
- all ships currently assigned to a fleet,
- all fighters within a region,
- units satisfying a capability query,
- future units added to a named group.

Scopes must declare whether they are:

- **snapshot:** membership is frozen when granted,
- **live:** membership updates as the query or group changes.

### 3. Which channels?

Movement, engagement, targeting, power, weapons, sensors, formation, mission, delegation, design, economy, and so on.

### 4. What control mode?

Advisory, shared, or exclusive.

### 5. What limits?

Examples:

- maximum command priority,
- maximum number of subjects,
- expiration tick/time,
- action rate,
- missile or resource budget,
- permitted regions,
- permitted target classes,
- no self-destruct or scuttle,
- no retreat beyond a line,
- require approval for orders above a risk threshold.

### 6. May the actor delegate?

Delegation can be forbidden or allowed within a subset of the parent grant.

## The no-amplification rule

An actor cannot delegate authority, information, duration, priority, or scope it does not possess.

A sub-grant must be a strict subset of the effective parent grants. Revoking or expiring the parent grant invalidates dependent sub-grants unless explicitly re-parented by an authorized actor.

This allows creative agent hierarchies without creating uncontrolled privilege escalation.

## Delegation graph

Authority forms a provenance graph rather than a fixed tree.

Examples:

- Player grants Agent A movement and mission control over all fighters.
- Agent A grants Agent B exclusive movement control over Blue Wing.
- Player separately grants Agent C shared targeting control over all ships.
- Player retains power control for the flagship.

The UI can display this as an organizational map, but the underlying structure is a set of grants and dependencies.

Cycles in grant dependency should be rejected. Shared control can overlap; authority provenance cannot depend cyclically on itself.

## Zero, one, or hundreds of agents

The game protocol must not assume an agent count.

### Zero agents

- Human uses UI, text/voice interpreter, stock captains, and manual micro.
- Stock deterministic behavior provides competent execution.

### One agent

- The agent may act as broad fleet commander, design assistant, advisor, or specialized controller.

### Many agents

Possible divisions:

- one per wing,
- one per ship,
- one for movement and one for targeting,
- one strategic planner delegating to tactical agents,
- one sensor/intelligence analyst,
- one logistics/design agent outside battle,
- adversarial agents competing for tournament control.

Hundreds of agents should not each receive the whole world state. Observation streams are filtered and summarized by scope.

## Authority patterns

### Traditional hierarchy preset

```text
Player
  ├─ Fleet agent: mission and formation
  │    ├─ Wing A agent: movement and engagement
  │    └─ Wing B agent: movement and engagement
  └─ Player retains flagship micro
```

This is a preset, not a special code path.

### Specialist staff

```text
Agent Sensor: advisory intel analysis across fleet
Agent Targeting: shared targeting for artillery ships
Agent Escort: exclusive movement/engagement for escorts
Player: mission, power, and manual override
```

### Swarm of local captains

Every ship runs a different player-authored TypeScript captain. No external high-level agent is present.

### One omnipotent agent

The player delegates all battle channels across the fleet and watches, intervening only when desired.

### Hero mode

Agents operate the fleet. The player holds an exclusive possession lease over one fighter’s movement, target, and power channels.

## Observation access is separate

A grant to command a ship does not grant:

- hidden enemy state,
- exact positions of undetected contacts,
- allied information not shared over the simulated network,
- unrelated campaign data,
- other agents’ private working context.

An actor’s effective observation is the intersection of:

1. information physically available to its side or assigned units,
2. observation permissions granted by the player/scenario,
3. security filters for the external interface.

## Leases and liveness

External and manual control should use leases.

A lease contains:

- actor,
- subjects and channels,
- start and expiration,
- renewal policy,
- fallback behavior,
- whether commands remain active after disconnect.

If an external agent disappears:

- persistent mission intent remains unless canceled,
- stock captain behavior continues execution,
- exclusive channel lease expires after its configured grace period,
- the player receives a concise notification,
- no ship freezes waiting for the model.

## Recommendations versus commands

Agents may operate in advisory mode:

- propose a maneuver,
- suggest a power posture,
- identify a weakness,
- prepare a delegation plan,
- request temporary authority.

The player can accept, modify, or reject the proposal. This provides safe onboarding for external agents and high-risk actions.

## Approval gates

A permission can require approval for specific action classes:

- scuttle or self-destruct,
- abandon an objective,
- retreat a flagship,
- spend scarce campaign resources,
- edit another actor’s grant,
- upload or enable executable captain code,
- reveal information to a remote service.

Approval gates are policy, not hard-coded role restrictions.

## Agent registration

An external agent session should register:

- stable or ephemeral actor ID,
- display name,
- client type and version,
- requested capabilities,
- transport/session metadata,
- optional parent actor/delegation source.

The game shows the requested grant and defaults to read-only observation.

## Audit trail

Every authoritative action records:

- issuer actor,
- grant used,
- original request,
- normalized command,
- subjects and channels affected,
- acceptance/rejection reason,
- superseded commands,
- simulation tick applied,
- resulting high-level events when known.

Example:

```text
14:32.10  Player delegated movement+engagement for Blue Wing to Agent Meridian.
14:32.14  Meridian issued LEFT_FLANK intent against contact group K-4.
14:32.14  Intent accepted for 8/10 ships; 2 lacked required acceleration.
14:47.03  Player possessed Fighter B-07; movement lease suspended Meridian for B-07.
14:55.22  Player released B-07; Meridian control resumed under existing flank intent.
```

The audit trail is simultaneously:

- a trust feature,
- a debugging tool,
- a replay feature,
- a source of battle narrative.

## Agent-to-agent communication

Do not require free-form agent chat for coordination. The game already provides:

- intents,
- requests,
- acknowledgements,
- status events,
- delegation tools,
- shared observations when authorized.

Free-form messages may add flavor or negotiation, but operational coordination should use structured protocol so it remains auditable and model-agnostic.

## Scaling to many agents

Use:

- event subscriptions scoped to responsibilities,
- delta observations rather than full snapshots,
- summaries at configurable detail,
- per-actor rate and context budgets,
- group-level tools for high-level agents,
- ship-level telemetry only when requested or delegated,
- server-side filtering before data reaches MCP or another adapter.

The game should not send 50 MB of raw state to each agent every second.

## Failure cases to design for

- Two agents issue incompatible movement intents.
- A parent agent revokes a child while the child holds an exclusive lease.
- A live group scope unexpectedly acquires newly built units.
- An agent becomes unresponsive mid-retreat.
- An external tool retries a non-idempotent command.
- An agent attempts to delegate higher priority than it owns.
- The human manually intervenes while a command is being planned.
- A commander loses simulated communications with its units.
- One agent intentionally or accidentally floods commands.

The permission and command systems must make each outcome deterministic and visible.
