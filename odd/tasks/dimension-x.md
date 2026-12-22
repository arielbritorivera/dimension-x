# DIMENSION X
Objective: original sci-fi run & gun (Phaser 3 + strict TypeScript + Vite), finishable in the browser, solo or two-player co-op.
Branch: feat/game. Delivery: ask-on-risk; push and hosting are the user's decision. Tests: `npm test` (Vitest), `npm run test:e2e` (Playwright).

## Specs
The user's brief is quoted verbatim in `docs/BRIEF.md`; these entries only index it.
- S1 Stack: "Phaser 3", "TypeScript estricto", "Vite", "Web Audio API", "Vitest y Playwright", "GitHub Actions y GitHub Pages".
- S2 Art: "Evita una estética infantil, genérica o excesivamente simplista"; modern pixel art, dynamic lighting, particles, parallax, simulated volumetrics, cinematic transitions, professional arcade UI.
- S3 Heroes: AXEL (energy shield), NOVA (double jump and dash), TITAN (shockwave): "una experiencia de juego realmente diferente, no limitarse a un cambio de color".
- S4 Campaign: ten dimensions with own enemies, obstacles, mechanic, music, setting and boss; final boss with at least three phases.
- S5 Functional: solo and local co-op, keyboard and gamepads, crouch, multi-directional fire, five weapons, speed/protection/life power-ups, 8+ enemies, 3 lives, checkpoints, invulnerability, menu, character select, interactive tutorial, HUD, pause, game over, victory, local ranking, volume control.
- S6 Extras: destructible scenery, secrets, achievements, narrative cinematics, Konami code with an original surprise, 60 FPS target.
- S7 Method: GAME_DESIGN.md, architecture and roadmap, vertical slice first, automated and real browser tests, decisions/tests/tools/time recorded, code readable for a 16-year-old learner.
- S8 (assumption, from playtest feedback) Phones: comfortable touch controls and audible sound on iPhone.

## Tasks
- [x] T1 Vertical slice: simulation, art forge, renderer, UI, audio, level 1 and its boss (S1-S5, S8) - inline
- [x] T2 Campaign: levels 2-10, hidden dimension, enemies, bosses, songs, story (S4, S6) - inline
- [x] T3 Verification, docs, CI and deploy preparation (S1, S7) - inline

## Log
- L1 Original request: verbatim in `docs/BRIEF.md`, preceded by "Vamos a hacer esto mejor".
- Route: inline; every module depends on the same simulation contract, so there are no independent units to hand out.
- Evidence: 94 unit tests and 11 browser tests pass; bots of every hero and a co-op pair finish all levels. Commits b22346b..HEAD on feat/game.
- Fixed during verification: co-op screen edge pushed players into walls; menu ignored keys after the secret scene.
- Pending human decision: publish to GitHub + Pages. Not verified: physical gamepads, real iPhone, sound by ear, human balance.
