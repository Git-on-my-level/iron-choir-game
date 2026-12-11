# MCP setup and multi-agent play

## Local workflow

Run `node server/bridge.cjs` in the project directory. The default address is loopback port 19777. `PORT` may override it. Node prints a private graphical-host URL with a random host token in its fragment. Open that exact URL; the game removes the fragment from the address bar after reading it. The server remains in the terminal until stopped.

Select ships in the visual client and open **Agents → Delegation**. Create an **External agent / MCP** actor. Choose unit scope, observation permission, channels, priority and optional subdelegation. Only enable **May deploy trusted TypeScript captains** when code installation is intended. An observer can have zero channels.

Click **Get MCP connection**. Paste the generated command into the terminal where you configure Claude Code. It has this form, with actual values supplied by the game:

```sh
claude mcp add --transport stdio \
  --env IRON_CHOIR_URL=http://127.0.0.1:19777 \
  --env IRON_CHOIR_TOKEN=YOUR_SCOPED_ACTOR_TOKEN \
  iron-wing -- node "/absolute/path/iron_choir/server/mcp.cjs"
```

Use the game-generated command rather than copying a placeholder token. In Claude Code, check `/mcp` and approve the server/tools as appropriate. Separate actors produce separate tokens and server names; use separate agent sessions/configurations when you intend independent command authority. Do not accidentally give every session all actors' credentials.

The graphical window remains the simulation host. Start/resume the battle there after configuring actors. Ask the agent to observe first, then issue a small initial order. The tools report validation receipts, not magical completion.

> Observe the battle and describe your granted units and control channels. You are responsible for this wing's movement only. Preserve a useful firing range and avoid overextending beyond support. Issue one clear maneuver, inspect its receipt, then reassess periodically. Do not attempt to alter power, deploy code, spend resources, or command ships outside your grant. I will handle the flagship.

No automatic recurring/background model execution is provided by the game. Your agent/client must actually continue invoking tools. Connecting an idle chat session does not create an independently running officer. Keep tool polling at commander timescale rather than asking for every frame.

## Generic stdio client configuration

For a client that accepts the common `mcpServers` configuration shape:

```json
{
  "mcpServers": {
    "iron-wing": {
      "command": "node",
      "args": ["/absolute/path/iron_choir/server/mcp.cjs"],
      "env": {
        "IRON_CHOIR_URL": "http://127.0.0.1:19777",
        "IRON_CHOIR_TOKEN": "YOUR_SCOPED_ACTOR_TOKEN"
      }
    }
  }
}
```

Do not commit real configurations/tokens. The included adapter is local stdio; there is no public HTTP MCP endpoint in this prototype. The adapter uses an internal HTTP relay to reach the browser host. Those are two separate protocol layers.

## Tools and semantics

| Tool | What it actually does |
|---|---|
| `observe_battle` | Bounded actor-scoped ships, historical contacts, recent events and cursor |
| `inspect_ship` | One authorized friendly view or already observed enemy contact; no enemy internals |
| `issue_order` | Submit a semantic order; await the game's validation receipt |
| `delegate_actor` | Create a narrower grant; return a child connection when authorized |
| `compile_captain` | Transpile TypeScript, without executing it or full semantic checking |
| `install_captain` | Deploy reviewed compiled code, requiring explicit code and doctrine rights |
| `get_captain_sdk` | Read versioned authoring guidance and contracts |
| `run_design_trial` | Separate bounded 1v1 stock-doctrine trials, 1–3 seeds and 5–60 simulated seconds |

Read-only resources: `iron-choir://observation` and `iron-choir://captain-sdk`.

Example order:

```json
{
  "order": {
    "type": "mission",
    "ships": ["b1", "b2"],
    "mission": {"kind": "flank", "target": "r3", "range": 550, "side": -1},
    "duration": 30,
    "note": "Left-flank attack; reassess in 30 simulated seconds"
  }
}
```

Ship IDs must come from observations. Actor identity comes from the credential, not an argument. Distances are metres, angles radians, durations simulated seconds. Use `power` with engine/weapon/shield weights, `target` with `focus`, and `release` with channels as defined in `src/core/types.ts`.

Higher-priority player orders can suspend accepted delegated orders. Ask the human to release their override; do not escalate your own priority. On lost connectivity the ship's last valid intent continues until expiry, with stock control underneath. A “pending” receipt is not proof an order executed.

## Connection and security notes

Tokens are actor-bound and expire after 12 wall-clock hours or earlier when grants expire/revoke/reset. A new scenario invalidates prior session tokens. Recreate actors/pair them and update client configuration after reset. One host browser per server is supported. Host state older than six seconds is rejected as unavailable.

The server binds to 127.0.0.1, checks Host and Origin, uses bearer authentication, bounds payload/queue sizes, and scopes receipts to the actor that created the request. The host token can publish game state and mint tokens; never give it to an ordinary officer. The local host is trusted, not protected against its owner reading game memory. Do not expose the relay to a network or treat it as a production authorization service.

The MCP adapter has been tested with actual stdio JSON-RPC and HTTP subprocess boundaries, including state-changing orders and rejection cases. **A real Claude Code client/model session is still an integration acceptance task.** CLI and protocol references used for setup are the primary documentation below, checked 21 September 2026:

- Claude Code MCP: https://code.claude.com/docs/en/mcp
- Pinned MCP stdio transport contract: https://modelcontextprotocol.io/specification/2025-11-25/basic/transports
- Pinned MCP lifecycle: https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle
- Pinned MCP tools: https://modelcontextprotocol.io/specification/2025-11-25/server/tools

The implementation negotiates 2025-11-25, 2025-06-18, or 2024-11-05. It is not presented as an exhaustive protocol-conformance implementation.

## v0.4 command additions

Orders retain the same authorization boundary. A targeting order can include `targetPolicy: "threat" | "nearest" | "finish"`. A power order can include `power.mode: "normal" | "charge" | "burst"`. Missions additionally support explicit `ram`. Read current declarations through `get_captain_sdk` rather than assuming a class grants authority. Contact assessment is approximate; neutral districts are not automatic hostile targets.

The v0.4 subprocess/relay checks do not constitute a new verification of third-party client commands or the current upstream specification. The links above are inherited reference material.

The local relay retains its older `version: "0.1.0"` health/SDK envelope marker for compatibility; the graphical build and MCP server identify as 0.9.0. The returned SDK text/declarations are the updated files, not a v0.1 type snapshot.

## v0.5 additions

The `issue_order` schema accepts `mission.kind = "broadside" | "strike"` in addition to existing missions. `side: -1` means port; `side: 1` means starboard. Stock doctrines now include `broadside` and `bomber`. These orders retain the same scoped authority and do not grant ownership of neutral habitats.

`observe_battle` reports the active `visibility` rule and compact public `survey` metadata. Set `includeChart: true` on a call to retrieve the complete immutable navigation survey, then cache it for that scenario. Ordinary calls omit bulky wall arrays. Live enemy information still arrives only through permitted contacts. Full visibility is a shared sandbox rule chosen by the graphical player; there is no ordinary agent tool that secretly grants itself omniscience.

Example order payload:

```json
{"order":{"type":"mission","ships":["b1"],"mission":{"kind":"broadside","side":1},"duration":120}}
```

For a wing of bombers, issue `{"kind":"strike"}` as the mission. Weapons remain automated; the stock close-pass behavior requires an observed hull silhouette. A designated target can be included when present in the actor's authorized reports.


## v0.6 finite wings

`issue_order` accepts `{type:"flight", ships:["b1"], flightMode:"auto"}` and the `hold` / `recall` / `defend` / `assault` alternatives. This is targeting-channel authority. The existing observation tools include authorized own-ship flight status. Existing scoped ownership follows a carrier's spawned material descendants without changing allowed channels, expiry or delegation ancestry. Individual craft remain ordinary selectable/inspectable ships.

The default doctrine enum includes `carrier`. The captain SDK advertises `FlightMode`, `FlightStatus`, `WingKind`, and optional decision fields. `get_captain_sdk` continues to return the current generated declarations. No new proprietary transport, privileged spawn tool or hosted model dependency is introduced.

## v0.7 additions

Load `reactorrun` for the finite-wave core assault. Ordinary orders can use `mission:{kind:"strike",target:"<observed-id>"}` plus targeting `focus:"reactors"`. These request observed gap/weak-point behavior; they do not authorize omniscient aiming. `flightMode:"assault"` and `"defend"` use targeting authority. Flight observations include muster/attack/recovery phase and sortie count. Existing explicit ship orders retain precedence. Scheduling at 10× does not speed up a network/model client or turn an idle client into a continuous commander.


## v0.8 additive commands

Use the existing `issue_order` tool, not a privileged towing endpoint:

```json
{"order":{"type":"mission","ships":["b1"],"mission":{"kind":"push","target":"observed-wreck-id","point":{"x":5000,"y":0}},"duration":90,"note":"Build momentum toward the specified region; review progress."}}
```

IDs and coordinates must come from the current authorized observation. The actor needs movement authority over the tug. Omitting `target`/`point` permits stock salvage planning. No API lets an agent directly apply grapple force, create a wreck, change mass, or bypass fog. Physical coupling is still validated every tick. A newer manual movement order can interrupt the task without erasing its persistent mission.

The same bounded observation exposes authorized ship `combat`/`push` status and public `siege` progress. Do not infer that a received mission receipt proves contact, acceleration, or impact. Observe the phase and subsequent actual events. Station launch inventory remains finite; waves are external scenario arrivals, not an agent-accessible free-spawn capability.

The actual local MCP subprocess suite was rerun for this release. Third-party client documentation above is inherited reference material, not a fresh online verification of CLI syntax; an actual Claude Code client/model connection remains an acceptance task.


## v0.9 continuity

There are no new privileged tools. Remote salvage and local-defense telemetry use existing observed ship records and commands. Physical response and launch clearance remain in the deterministic simulator. The normal captain package format remains v1; generated SDK declarations are current to this source release. A completed MCP receipt acknowledges an accepted command, not that the tug has acquired its load or that a battery can fire. Inspect subsequent observations.

## v0.10 content additions

The existing permission-checked order schema now exposes `mauler`, `stalker` and `broodguard` doctrines from the content registry. Target orders accept `focus: "brain"`; this uses an observed ganglion aim point when sufficient intelligence exists, not privileged access to live anatomy or damage. Ordinary hull/module capability reports expose derived brain/control/repair facts on friendly ships. Detailed enemy renderer snapshots remain stripped. No new token privilege or administrative damage tool is granted to agents.
