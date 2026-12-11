# MCP, External Agents, and Security

## Architectural decision

MCP is an adapter over the game’s transport-neutral actor, observation, simulation, and command APIs. It is not the internal game protocol and must not become a Claude-specific code path.

```text
Game simulation and command service
              ↑
      Internal typed API
       ↙      ↓       ↘
Web UI   Captain runtime   MCP adapter
                              ↑
                   Claude Code / other MCP clients
```

This keeps the game usable by:

- built-in AI,
- Claude Code,
- other MCP-capable agents,
- direct SDK clients,
- future protocols,
- local scripts and tournament infrastructure.

## Desired Claude Code experience

The graphical game is open in a browser or desktop window. The player opens Claude Code and says:

> “Connect to my current battle. Take command of Blue and Gold wings. Keep the carrier safe, but use Gold to find and disable their artillery. Tell me before you commit either wing beyond the asteroid belt.”

Claude Code:

1. Inspects the active session and available scopes.
2. Requests or uses granted authority.
3. Reads authorized contact and fleet summaries.
4. Issues persistent intents.
5. Watches scoped events and reports exceptions.
6. The player sees the actions occur in the graphical battle.
7. The player can manually intervene without disconnecting the agent.

## MCP resources

Resources are useful for inspectable state that should not require an action.

Illustrative URIs:

```text
game://session/current
game://battle/current/summary
game://battle/current/objectives
game://battle/current/events?since=<cursor>
game://actor/self/grants
game://fleet/player/summary
game://group/<id>
game://ship/<id>/telemetry
game://track/<id>
game://captains
game://blueprints
game://simulation/benchmarks
game://audit?since=<cursor>
```

Every resource response is filtered for the requesting actor.

## MCP tools

Keep the tool set semantic and compact.

### Observation and analysis

- `observe_battle`
- `inspect_group`
- `inspect_ship`
- `inspect_track`
- `inspect_active_intents`
- `inspect_damage_timeline`
- `get_available_actions`

### Command

- `issue_intent`
- `revise_intent`
- `cancel_intent`
- `set_tactical_command`
- `set_power_posture`
- `request_control_lease`
- `release_control_lease`

### Delegation

- `list_grants`
- `propose_grant`
- `create_subgrant` when authorized
- `revoke_subgrant`

### Design and testing

- `inspect_blueprint`
- `create_blueprint_variant`
- `update_doctrine`
- `update_captain_package`
- `run_simulation`
- `compare_simulation_runs`

### Session management

- `list_active_sessions`
- `connect_to_session`
- `subscribe_events` or cursor-based observation
- `get_audit_log`

Do not expose a tool for every tiny UI button.

## Local and remote connection modes

### Browser/cloud session

```text
Claude Code
    ↕ authenticated remote MCP over HTTP
Game service / session authority
    ↕ WebSocket or internal protocol
Browser renderer
```

The browser and agent connect to the same authoritative session.

### Desktop/local session

```text
Claude Code
    ↕ local MCP server or sidecar
Tauri desktop app / local session service
    ↕
Renderer + local simulation
```

The desktop distribution can ship a local bridge. The exact transport follows current MCP client support and should be verified during implementation.

### Mobile

A mobile client can view and command a cloud session while an external agent runs on a laptop or server. The phone does not need to host Claude Code.

## Multiple external agents

Each external agent receives a distinct actor/session identity and token. Do not share one omnipotent MCP credential across all agents.

The player can create grants such as:

- Agent A: exclusive movement/engagement for Blue Wing.
- Agent B: advisory intelligence across the fleet.
- Agent C: shared targeting for artillery ships.
- Agent D: design access outside battle, no combat authority.

High-level agents may create sub-grants only when delegated that capability.

## Authentication and pairing

Recommended flow:

1. User selects “Connect external agent.”
2. Game displays a short-lived pairing code or local connection command.
3. Agent authenticates and registers a requested identity.
4. Game shows requested observation and command capabilities.
5. User grants a scope; default is read-only.
6. Game issues a scoped, revocable session token.

Tokens should be:

- short-lived or refreshable,
- bound to actor/session,
- revocable immediately,
- limited to explicit scopes,
- stored using platform security where available.

## Human approval policy

The player can configure:

- auto-approve commands within existing grants,
- require approval for grant changes,
- require approval above risk or resource thresholds,
- require approval for destructive actions,
- allow immediate emergency/manual override.

MCP tool approval and in-game permission are separate gates. Passing one does not bypass the other.

## Idempotency

Network retries must not duplicate commands.

Every mutating request should include:

- client request ID,
- actor ID,
- session version or expected revision when relevant,
- desired command/intent ID.

The server returns the existing result for a repeated request ID.

## Event delivery

Agents should consume compact deltas:

```json
{
  "cursor": "evt_9021",
  "events": [
    {
      "type": "capability.changed",
      "subject": "ship:resolute",
      "capability": "forward_acceleration",
      "from": 1.0,
      "to": 0.08,
      "cause": "damage"
    },
    {
      "type": "intent.at_risk",
      "intent": "intent:screen_carrier",
      "reason": "group_separation"
    }
  ]
}
```

Agents can request more detail when needed.

## Prompt-injection threat model

A game connected to an external coding agent is exposed to hostile or accidental text from:

- player names,
- ship names,
- chat,
- Workshop descriptions,
- imported blueprint metadata,
- scenario text,
- other agents’ messages.

Mitigations:

- Treat community text as untrusted data fields, not tool instructions.
- Keep MCP tool descriptions static and server-owned.
- Separate trusted system metadata from untrusted strings.
- Use stable IDs and structured enums for operational decisions.
- Allow the user to disable or sanitize untrusted text for agent sessions.
- Do not automatically execute links, shell commands, or code found in game content.
- Require explicit approval before enabling imported executable captain packages.
- Preserve provenance in every observation.

## Untrusted code threat model

Captain code and mods can attempt:

- infinite loops,
- memory exhaustion,
- data exfiltration,
- network access,
- filesystem access,
- nondeterminism,
- simulation abuse,
- hidden collaboration in competitive modes.

Mitigations:

- isolated runtime,
- no ambient host capabilities,
- deterministic SDK,
- memory and instruction limits,
- signed/content-addressed packages,
- server validation,
- explicit trust boundary between data-only blueprints and executable behavior.

## Privacy and model-provider boundaries

The game should show what data leaves the local machine or hosted session.

Possible policies:

- local-only stock AI and captains,
- built-in cloud agent with disclosed provider,
- external MCP agent chosen by the user,
- redaction of private blueprint or campaign information,
- per-agent observation grants,
- no transmission of hidden opponent data beyond what the actor can observe.

The game never needs to hold a user’s unrelated coding-agent credentials if the agent connects as an MCP client.

## Competitive integrity

For multiplayer or tournaments:

- authoritative server validates all commands,
- captains run in server-approved sandbox or upload a deterministic package,
- observation data is generated server-side,
- command rate and compute budgets are enforced,
- external strategic agents may be prohibited, separated into their own leagues, or explicitly supported by ruleset,
- all content and protocol versions are pinned.

## MCP references

- Model Context Protocol introduction: https://modelcontextprotocol.io/docs/2026-07-28/getting-started/intro
- MCP tools specification: https://modelcontextprotocol.io/specification/2026-07-28/server/tools
- MCP Inspector: https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector
- Claude Code MCP documentation: https://docs.anthropic.com/en/docs/claude-code/mcp

The protocol evolves. Verify current transports, authentication guidance, and client behavior at implementation time.
