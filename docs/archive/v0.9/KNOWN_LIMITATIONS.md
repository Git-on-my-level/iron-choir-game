# Known limitations — v0.9

The current release evidence is [VERIFICATION.md](VERIFICATION.md). Historical measurements elsewhere are labeled by version.

- No equal-cost economy or competitive balance certification. Wind Through Gold should fight rather than silently flee; a lighter open-frame hull is not guaranteed to beat a deeper armored battleship.
- Remote salvage is heuristic, not a global optimizer or trajectory solver with perfect information. It depends on fresh observations and available clearance. Tugs can take damage while coupling; changing cargo spin or a moving target can spoil a shot. Cooperation and crowded salvage are still imperfect.
- Core armor is physical and the offset aperture remains deliberately exploitable. Difficulty depends on approach and local defenses; no timer grants invulnerability or guarantees eventual overrun.
- Fortress stores hold 288 interceptors or 192 bombers, with limited concurrent deployment. No docking, manufacture, repair/resupply or infinite regeneration is implemented. Congestion can delay physical launches.
- Close-defense heat/tracking creates openings, but coefficients remain provisional. Projectiles use simplified game-scale armor and shield-energy units, not fully realistic material science.
- The long-fight fragmentation bottleneck remains. High body counts can fall below real time; 10× is best-effort. No invisible deletion of large wrecks or offscreen combat simplification was added to hide that cost.
- Real Chromium pixels/input/lifecycle and local MCP relay integration are tested. This managed environment blocks actual file and HTTP navigation; the normal pre-push gate still requires those paths. Safari, Firefox, physical mobile hardware and an actual Claude Code model session remain unverified.
- Custom TypeScript isolation is for trusted user authoring, not a claim of exhaustive hostile-code security. No hosted agent is required or included. External agents must keep issuing observations/orders; connecting an idle client does not create a continuous officer.
- No complete campaign, save/resume/replay-file system, multiplayer authority server, public mod marketplace, native package, dynamic diplomacy or per-section mixed allegiance exists yet.

The broader implementation boundaries are in [IMPLEMENTATION.md](IMPLEMENTATION.md). Earlier detailed v0.8 limits are retained in `archive/v0.8/KNOWN_LIMITATIONS.md` for provenance, not current verification.
