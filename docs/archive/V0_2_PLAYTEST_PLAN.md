# Focused v0.2 playtest

Start with the matched frigate duel. Compare Engage with Orbit; use Reverse orbit, Stand off, then Break away / R. Check whether the actual/requested range and stopping estimate explain what you see. Break-away should remove involuntary circulation without magically beating a faster pursuer or changing your power allocation.

Use **Veil of Ash** for sensor boundaries and occlusion. Toggle the nominal sensor field with G. Follow a contact out of detection: its outline should become dated and uncertain rather than vanish or secretly track its true location. Watch the minimap as well.

Use **When Titans Collide** to isolate a capital collision. It begins with safed weapons and disabled drives. Watch the contact patch, velocity change, rotation, localized loss and impact receipt, then restart. Sound is optional. Repeat normal battles to judge whether gentle fleet traffic stays forgiving and high-speed impacts feel consequential.

Use **The Iron Line** for mixed-size group movement and traffic. Test nearby waypoints rather than sending every ship through the same bottleneck. The 120-ship preset remains a stress experiment. Record whether an incident came from bad routing, intentional manual risk, insufficient available thrust, or an unclear cue.

The most useful report includes scenario/seed, ship and command, expected motion or information, actual outcome, and a screenshot/telemetry export. Mechanical tests are not a substitute for whether these changes feel better.

---

# First playtest — questions worth answering

Start from the executable prototype rather than trying to review all source first. Keep the same seed when comparing a single change. Automated tests establish mechanics, not whether those mechanics produce satisfying decisions.

## 1. One ship: command feel (3 minutes)

Open **The First Exchange**. Compare hold, orbit and approach orders; change power between weapons, shields and engines. Possess with P, maneuver, then release with P. Does the ship respond clearly enough to predict the result? Does returning control preserve the plan? Is the difference between an accepted order and an achievable maneuver legible?

## 2. Damage: degraded, not simply dead (3 minutes)

Open **Dead in the Water**, select the friendly ship and inspect its actual capabilities. Open the physical systems/damage lab. Compare lost engines, lost buses, and lost reactors. Cut a hull, then inspect both fragments. Does each consequence make intuitive sense? Which loss creates a new tactical decision, and which only creates waiting?

## 3. Engineering: change one variable (5 minutes)

In the Foundry, compare armor density, propulsion and reactor density on the same hull, then launch a test duel. Keep other settings constant. Armor currently has a clear mass/acceleration tradeoff; unconstrained reactor upgrades are not yet properly constrained by economy. Identify dominating choices before requesting more module types. Reference prices are not an enforced budget.

## 4. Fleet: intervention versus delegation (5 minutes)

Open **The Iron Line** (36 ships). Give fighters a maneuver, keep heavy ships on a separate task, and possess one ship mid-battle. Add a movement-only local actor and a power-only actor with overlapping unit scope. Issue a player override, then release it. Is authority visible? Do you feel in command, or spend your time repairing AI misunderstandings?

## 5. External officer (optional; Node and an MCP client)

Follow `MCP.md`. Give an actual agent one wing and movement permission, not broad root access. Ask it to observe its grant and issue one maneuver, checking the returned receipt. Then ask it to reassess on commander timescales while you control a different ship. Note actual response delay, token/context volume and unintended conflicts. Merely registering MCP is not a running autonomous loop.

## Capture useful feedback

For each surprise, retain the scenario name/seed, selected ship, current grant/order, expected result and actual result. Export telemetry and the initial scenario; include a screenshot. The export is diagnostic evidence, not a complete resumable replay. Distinguish a bug, missing feedback, balance issue and intentional approximation. The highest-value first feedback is: “I gave this understandable command, expected this physical behavior, and saw this instead.”
