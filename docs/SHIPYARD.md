# Shipyard · Build a ship from JSON

Use Node in the repository root. Shipyard reads the compiled game under `dist/` and needs no server, browser, account or model key. Run `npm run build` after changing game source. Reports identify the build they used.

## Try two designs

[Courier](../examples/shipyard/courier.json) and [Warden](../examples/shipyard/warden.json) start on the same Cormorant hull. Courier trades armor for acceleration and sensor reach. Warden carries a second layer of forward armor and a repair fabricator. See how much acceleration that costs, then watch the captains fight.

```sh
node scripts/shipyard.cjs compare examples/shipyard/courier.json examples/shipyard/warden.json
node scripts/shipyard.cjs trial examples/shipyard/courier.json examples/shipyard/warden.json 300 42
node scripts/shipyard.cjs scenario examples/shipyard/courier.json examples/shipyard/warden.json 42 > duel.json
```

Open [PLAY.html](../PLAY.html), choose **Sandbox → Import**, and select `duel.json`. The battle opens paused at the start. Press Space to watch, or take command. The trial uses the same starting configuration and leaves both captains autonomous.

## Design one change at a time

On Talon, Sundog and Saros, compare the original tip guns with a protected pair at the back of the fork. In Foundry select **Recessed / fork guns**, or run this comparison.

```sh
echo '{"hull":"talon","name":"Kingfisher","batteryLayout":"recessed"}' | node scripts/shipyard.cjs compare talon -
```

The two inner guns can survive a broken tip. At an angle the surviving spars can block them. A fork carrying a flight deck puts both remaining forward guns inside. Solid hulls and rings reject this layout. The ordinary axial pattern remains available.

Start with a hull ID. Save a short JSON recipe such as this one, or pipe it to `-` on standard input.

```json
{"hull":"cormorant","name":"Beacon","utility":"lookout"}
```

```sh
node scripts/shipyard.cjs catalog > catalog.json
node scripts/shipyard.cjs inspect cormorant
echo '{"hull":"cormorant","name":"Beacon","utility":"lookout"}' | node scripts/shipyard.cjs blueprint - > beacon.json
node scripts/shipyard.cjs compare cormorant beacon.json
```

Load `beacon.json` with **Foundry → Import blueprint**. Look for the scanner and relay in the candidate's `parts` and compare sensor range, power demand and cost. A relay needs an ally to share reports with. A solo duel cannot test that benefit.

Only `hull` is required. A recipe uses the same flat keys as a full game blueprint. Omitted fields use the game's construction defaults, including hull-specific choices. In the catalog, `choices` lists valid IDs, `bounds` lists inclusive numeric ranges and `details.hull.<id>.stock` gives the complete starting fit. Use a full blueprint to keep every other field fixed when changing a value that affects defaults. Living hulls require `defense` to be omitted or set to `none`. Unknown keys, invalid types and out-of-range values fail before construction.

## Command contract

Every FIT, BASE, CANDIDATE, BLUE or RED accepts a stock hull ID, a JSON file path, or `-` once per invocation. Inputs are data only, up to 100,000 bytes each. Commands write one JSON value to stdout. On input errors they exit nonzero and write a JSON error to stderr. For the npm shortcut use `npm run --silent shipyard -- inspect petrel`. Keep `--silent` when piping npm output.

| Command | Output |
| --- | --- |
| `help` | Usage, argument order and limits |
| `catalog` | Available fields, parts packages, hulls, weapon profiles, doctrines and presets |
| `blueprint FIT` | Validated, complete Blueprint for Foundry or the existing trial API |
| `inspect FIT` | Blueprint, installed part counts, numeric stats, per-mount supply and warnings |
| `compare BASE CANDIDATE` | Both inspections and signed `delta` values, candidate minus base |
| `scenario BLUE RED [seed]` | Raw custom ScenarioConfig for Sandbox import or the core's `createWorld(config)` |
| `trial BLUE RED [ticks] [seed]` | Starting scenario, build, actual tick, outcome, world metrics and original hull summaries |

Seeds are unsigned integers from 0 through 4294967295, default 42. Trials run for 1–1800 ticks at 30 ticks per simulated second, default 300, stopping at the first result. Each side starts with one ship, sensors only and no terrain. A carrier can launch craft. `tick-limit` means the fight was unfinished. A completed battle reports `blue`, `red` or `draw`. Trial metrics cover the world. Individual summaries follow only the starting bodies and become null if removed. A captain's reason is its most recent decision. For further analysis, save the report and rerun the same build and seed.

## Read the measurements

- Shipyard constructs the real ship at tick zero. `cost` is the game's reference price, including carried stock. `armorHP` totals installed armor plates. It cannot tell you which approach exposes a weak spot.
- `generationMW`, full installed `demandMW` and actual `allocatedMW` describe initial power. `storedMJ` is finite energy. The inspection draws no capacitor energy. Power islands, priority, changing orders and damage can all alter delivery during flight.
- `installedWeapons` counts mounts. `usableWeapons` requires connection and control. `suppliedWeapons` counts mounts receiving any power. Inspect `supplyFraction` for partial supply. Range, facing, charge time, contact quality and obstruction still affect firing.
- Reports round numeric measurements to four decimal places. Compare the signed changes before drawing conclusions from a single encounter. A short trial measures behavior on one opening and seed. It cannot establish balance across fleets.
