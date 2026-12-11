# Manifest

**Pack version:** 0.1  
**Pack date:** 2026-09-21  
**Hash algorithm:** SHA-256  
**Note:** `MANIFEST.md` excludes its own hash.

## Inventory

| File | Lines | Bytes | SHA-256 | Purpose |
|---|---:|---:|---|---|
| `01_PRODUCT_VISION_AND_PILLARS.md` | 188 | 7830 | `95ed9e332bf15cf656a6bda11dc8ad880e8aaf90a808efd2a1d759c25f0d0f55` | Audience, fantasy, pillars, anti-pillars, and product identity. |
| `02_GAMEPLAY_MODES_AND_CORE_LOOPS.md` | 192 | 6208 | `b3fa4e8f1916ba8543d75dec080435a74ea02877d57f4e7d31235d512631e3e4` | Battle, design, tutorial, sandbox, and future campaign loops. |
| `03_SHIP_SIMULATION_AND_DAMAGE.md` | 275 | 9932 | `165cf20aadc3cb09b64d8e2353dfd2520d12d81211425030016638a830e76ce3` | Physical ship model, power, damage, modules, and emergent capabilities. |
| `04_SHIP_DESIGN_CONSTRUCTION_AND_BALANCE.md` | 313 | 8913 | `edc162bd82281b2a1da8d5580761bb395cb6e5891e762af5a7950492e09d8584` | Accessible construction, parametric expansion, tradeoffs, and size balance. |
| `05_COMMAND_INTENT_AND_CONTROL.md` | 303 | 10682 | `7415c22b7ab7810553e7c6a20199167d16091ee962bf3954a2cdb227fdcba432` | Universal order semantics, intent lifecycle, arbitration, micro, and possession. |
| `06_ACTORS_PERMISSIONS_DELEGATION_AND_MULTI_AGENT.md` | 317 | 9124 | `34baa97adba19bff1882d66915154cc49de5d9c85ef0f9ec4da66a7c5141c701` | Flexible authority, scopes, leases, delegation, and zero-to-hundreds of agents. |
| `07_FOG_OF_WAR_SENSORS_COMMS_AND_INFORMATION.md` | 239 | 7583 | `c96185be7ce4aadd56afadb8adfae172797054af0832d23829dc734c7499bdaa` | Perception, uncertainty, intel sharing, jamming, and communication isolation. |
| `08_CAPTAIN_SDK_DOCTRINE_AND_AI_EXECUTION.md` | 315 | 8434 | `f88e024948f492b5293eaee73a68535b2e669fd8399890d2a47ee3bc5526e0eb` | TypeScript SDK, doctrine, sandboxing, execution layers, and testing. |
| `09_MCP_EXTERNAL_AGENT_AND_SECURITY.md` | 308 | 8602 | `0ca4b4c5af9e02ce3a916c35efbeca739e026e108092db556cb28d5c2364aac4` | Claude Code/MCP workflows, sessions, permissions, and threat model. |
| `10_WEB_FIRST_TECHNICAL_ARCHITECTURE.md` | 297 | 9711 | `fb12016491b2d357d3aec9c80f8955d653cc27c17337a21e8947777d4a315bfa` | Monorepo, deterministic sim, rendering, replay, and desktop/mobile path. |
| `11_UI_UX_GRAND_SPACE_OPERA_AND_ART_DIRECTION.md` | 537 | 15587 | `8fcd9fc7a76430d7ae9e801fd0184099c7fc62c3be8b455a4f4d0cafa23f95da` | Continuous zoom, command UX, spectacle, legibility, and art/audio direction. |
| `12_TUTORIAL_SANDBOX_AND_POC_SCOPE.md` | 404 | 12317 | `eebf8e53f512a151cde700708190c6daa76eaa6efa9bb4a75a3984c85e004458` | Initial playable scope, tutorial sequence, and acceptance criteria. |
| `13_PROTOTYPE_EXPERIMENTS_AND_METRICS.md` | 528 | 15177 | `d9dfc66ec28ee9cd18d72994a2ba726a5c1be8d1383b6b6a041606a10d16d74a` | Risk-driven experiments, benchmarks, evidence, and milestone gates. |
| `14_DECISIONS_AND_OPEN_QUESTIONS.md` | 540 | 18563 | `b8d6e1d0970661205a985724ed7e020f955dafef75b856a03227b55f6c3be760` | Foundations, provisional choices, experiments, and decision-change process. |
| `15_CANONICAL_TYPESCRIPT_CONTRACTS.md` | 1486 | 42185 | `710fac7af4e32c05206368d025d2c47d0675ad3c018a67b95ef56278595fa05e` | Illustrative typed contracts for actors, observations, intents, ships, events, and captains. |
| `16_PRIOR_ART_AND_REFERENCES.md` | 486 | 16122 | `6eefc8a327e7952e915c295e5f616b6cdc2d6eb91c6eb27d7ededbd98ea7e75a` | Game and technical references with lessons, departures, and research guardrails. |
| `17_GLOSSARY.md` | 295 | 13783 | `8a87fe77c095765c5fb0885595d2b0639011e814389147efe466ca86c83425db` | Shared project vocabulary. |
| `18_AGENT_HANDOFF_PROMPTS.md` | 611 | 17073 | `2e5223516c1224bdcaa1453a53a1e5870b846a818c36deae8e876a5d268103ec` | Reusable prompts for future design, implementation, research, and review agents. |
| `AGENTS.md` | 73 | 5574 | `af8e303b2ee0e6ab7177a6e0f70fc898054a7fb807444eb886be043988fd9d55` | Compact entry point and non-negotiable rules for future agents. |
| `README.md` | 108 | 6573 | `2201c068dd058bb80e30e9181961775d5bf8e819252fb103add23d9e73a8239f` | Pack overview, document map, and settled foundations. |

## Validation performed

- All Markdown code fences are balanced.
- All internal Markdown filename references resolve to files in this pack.
- TypeScript blocks extracted from `15_CANONICAL_TYPESCRIPT_CONTRACTS.md` compile with TypeScript 5.8.3 under `--strict --noEmit --target ES2022`.
- The final ZIP is tested with `unzip -t` after creation.
- The prior-art appendix uses official or primary pages where available and dates the research snapshot.

## Intended entry point

Future agents should begin with `AGENTS.md`, then `README.md`, then follow the task-specific reading order.
