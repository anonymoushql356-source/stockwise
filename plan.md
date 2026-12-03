# Silicon CEO — foundation plan

## Product scope

Silicon CEO is an offline single-player browser strategy game about leading a major semiconductor manufacturer. The first foundation slice replaces the inherited traversal demo with a playable quarterly decision loop: inspect the fab, choose a strategic operating plan, commit the quarter, read the consequences, and progress through semiconductor eras while rival pressure changes the board.

The presentation is a 3D/2D hybrid. Three.js renders a restrained, atmospheric fabrication floor in the background; an HTML command layer carries the actual management interaction so the game remains readable, fast, and extensible.

## Architecture

- `src/main.ts`: boot, renderer, fixed loop, pause flow, and wiring between game state and command UI.
- `src/game/ceo-rules.ts`: pure company simulation, stage progression, rival pressure, quarterly decisions, and win/loss outcomes.
- `src/game/ceo-world.ts`: procedural fab-floor scene, camera orbit, animated conveyors/wafer props, lighting, and stage accent changes.
- `src/game/ceo-game.ts`: authoritative runtime owner that connects rules, world, renderer, input pause behavior, and UI hooks.
- `src/ui/ceo-ui.ts`: HTML/CSS command center, title screen, HUD, strategy cards, timeline, pause/settings overlays, and event feed.
- `src/styles/main.css`: visual system for the dark industrial command-center interface and responsive desktop layout.
- `src/i18n/*.json`: all player-facing copy in English and Simplified Chinese with matching keys.
- `public/manus-routes.json`: the browser route manifest for the single-page game.
- `assets/models/`: approved lightweight hero factory prop, registered through the Three.js asset lifecycle once generation completes.

The existing engine modules, fonts, test harness, and Tweak bridge remain intact. Legacy starter game modules remain available for their existing unit coverage but are no longer the active runtime path.

## Campaign and mastery direction

The first campaign runs for at least 32 quarters: eight years with four quarters per year. Bankruptcy or severe collapse can still end the campaign early, but reaching the Frontier threshold alone never ends the run before Q32. At Q32, the player receives a campaign score and chooses Free Play or Mastery Mode. Free Play continues indefinitely; Mastery Mode asks the player to commit to one specialization branch: GPU, CPU, motherboard, or AI processor.

The company begins in the Silicon Era with a cash reserve, market share, research capability, factory capacity, quality, supply resilience, reputation, and an evolving rival lead. Each quarter presents three readable plans:

1. **Precision Node** — invest in research and quality at the cost of short-term cash and throughput.
2. **Yield Push** — ship aggressively for share and cash while increasing quality and supply-chain risk.
3. **Supply Shield** — spend to stabilize inputs and protect reputation, with steadier growth.

The game shows a five-stage timeline from Silicon Era to AI Frontier. Reaching the current stage target advances the company, changes the factory accent, and increases rival pressure. A weighted event roulette mixes contracts, supply shortages, rival attacks, research breakthroughs, equipment failures, geopolitical events, pricing wars, product launches, customer demands, factory expansion choices, and employee/research decisions. The most beneficial and most harmful outcomes have the lowest probabilities; ordinary events are more common. Values remain deterministic from the campaign seed for replays and balance work.

Mastery Mode uses medium-depth product design: the player chooses a specialization, architecture, memory, power, cooling, process node, and packaging, with compatibility, cost, heat, yield, and performance tradeoffs. The 3D fab floor is simultaneously a visual backdrop, an operational readout, and a partially interactive space: machines, lines, wafers, and equipment can be inspected, while the 2D layer remains the primary management surface.

## Design direction

Three sampled directions:

- **Narrowband Industrial Minimalism** — 0.06 probability.
- **Executive Glass Terminal** — 0.04 probability.
- **Retro-Futurist Foundry** — 0.08 probability.

Chosen direction: **Narrowband Industrial Minimalism**.

### Design movement

Austere industrial control rooms, semiconductor cleanrooms, and modern operations dashboards: dark graphite surfaces, thin measurement lines, precise amber/cyan signals, and generous negative space.

### Core principles

- Every number should explain a tradeoff.
- The 3D scene creates atmosphere; the 2D layer owns clarity and decisions.
- Motion is slow, mechanical, and purposeful rather than decorative.
- Status colors are reserved for operational meaning: cyan for capability, amber for attention, red for threat.

### Color philosophy

Graphite and deep navy make the fab feel quiet and expensive. Warm amber marks executive focus and committed decisions. Cyan marks active systems and measurable capability. A muted red is reserved for rival pressure, supply risk, and failure so it carries weight.

### Layout paradigm

Use a command-rail composition instead of a centered dashboard: a slim top telemetry strip, an offset left decision rail, a wide central factory view, and a narrow right-side market pulse. The layout should feel like a CEO's glass wall over a live plant, not a spreadsheet grid.

### Signature elements

- A thin stage-progress rail with node markers and a moving current-stage indicator.
- Small monospaced data labels paired with oversized decision values.
- Slow conveyor/light-strip motion in the factory, echoed by animated chart bars in the HUD.

### Interaction philosophy

Choosing a plan should feel like authorizing a board decision: cards expose upside and risk before commitment, selection is obvious, and the commit action is a single deliberate step. The game never hides why a metric moved.

### Animation

Use short rise/fade transitions for panels, 150–250ms hover/selection responses, and slow 10–20 second factory cycles. Avoid constant camera shake or noisy particles. Respect reduced-motion settings.

### Typography system

Use bundled ManusCC0 for all UI, with bold display treatment for stage names and compact uppercase labels for telemetry. Use tabular numerals for metrics and generous letter spacing for section labels.

### Brand essence

A calm, high-stakes semiconductor command center for players who want to win through compounding strategic decisions rather than twitch reflexes. Personality: exacting, ambitious, composed.

### Brand voice

Headlines are concise and declarative. CTAs sound like executive actions, not generic game prompts.

- “COMMIT THE QUARTER”
- “The line is ready. The market is watching.”

### Wordmark & logo

A compact “SC” wafer mark: two offset concentric rings cut by a clean vertical trace, paired with the SILICON CEO wordmark. In the foundation, the mark is rendered as a CSS/inline SVG monogram so it stays sharp at every size.

### Signature brand color

`#F2B84B` — Foundry Amber, used only for decisions, stage focus, and earned momentum.

## Material and runtime constraints

- Three.js remains the active engine; do not reinitialize or switch to Godot.
- Keep server, database, login, multiplayer, leaderboards, and payments off.
- Use the approved fast text-to-3D route for the single hero inspection module; keep the surrounding environment procedural and light.
- Keep all visible copy localized through the existing English/Chinese dictionaries.
- Preserve the existing build, smoke, font, Tweak, and asset-sync infrastructure.
- Preserve the approved user direction: early failure remains possible, campaign completion happens at Q32, one mastery branch is chosen per run, medium-depth product design is used, all event families participate in a weighted roulette, and the fab floor supports visual, operational, and partially interactive use.

## Attached redesign specification decisions
The second redesign keeps management in the existing 2D command HUD and makes the quarterly strategy cards the product-construction surface. Quarter state is authoritative: Q1 begins the run, each commit advances one quarter, stages are fixed to the five requested campaign windows, and Q32 completes after the final strategic brief is resolved. The Roadmap is intentionally a separate screen rather than a persistent HUD rail. Each quarter presents exactly four options whose order and contents are determined by the preceding choice; each option includes a concrete node, power, cooling, memory, or packaging direction plus quantified pros and cons. The former mandatory chip-design modal is no longer inserted into the campaign loop.

## Premium refinement pass

The existing hybrid foundation remains authoritative. Refinements stay inside the current rules, runtime, UI, localization, and Three.js world modules rather than introducing a duplicate management system. The command layer exposes rules-grounded preview values, hardware-direction tradeoffs, event consequences, and the existing five-stage progress rail. The in-game reduced-motion setting still suppresses ambient fab/camera motion. These changes preserve event resolution, persistence, stage pacing, and campaign completion while making each decision directly shape the next product economics.

## Interaction expansion pass

The quarterly command layer now offers six strategic lanes rather than three: precision, yield, supply, partnership, automation, and premium platform. Each lane has rules-grounded previews and distinct economics, preserving meaningful diversification without changing the five-stage or 32-quarter campaign structure. The Live Fab is an operational interaction surface: inspecting a machine, wafer, or conveyor opens a compact console with one authoritative intervention per quarter—calibrate metrology, reroute a lot, or expedite packaging. The intervention is persisted, affects the simulation, and resets only when the quarter is committed.

The Design Bay now differentiates every package visually in Three.js, including AI hex cores, cooling fins, power coils, and varied pin fields/dimensions for other package families. Fab and challenge information uses compact, dismissible/collapsible trays so it can communicate state without permanently taking over the game view. Desktop smoke coverage exercises the connected fab action directly, while the mobile path continues to validate page navigation and touch-safe layout.

The cash-flow model now includes a bounded emergency credit facility: temporary negative cash is recoverable, but exceeding the −$3,000 limit still triggers bankruptcy consistently across quarterly operations, fab interventions, chip challenges, and board events. This reduces unlucky early wipes without removing the need to manage liquidity.

## Chained choices and progression pass

The Live Fab now has explicit station controls in addition to 3D raycast inspection, and its intervention console dismisses after an action or when leaving the fab page. Onboarding dismisses as soon as the player makes a meaningful interaction. The previous chip lab is removed from the active flow; strategy cards apply hardware presets and explain their design direction inline. Six milestone achievements are visible in the HUD, with a motion unlock treatment for newly earned milestones. The SC mark is now a minimal circuit-style badge rather than a rotated tile.

Each committed quarter now pauses on a compact board recap before the next decision, event, or end-state screen. The recap computes before/after deltas from authoritative state and shows cash, line yield/quality, and market-share impacts, including exact values on both sides of the change. The readout is localized, responsive, and covered by browser smoke checks.

The Live Fab console is now hidden by default and controlled by a compact left-edge FAB toggle sized for touch. Tapping the toggle or a station opens the intervention panel beside it; tapping the toggle, close control, changing HUD pages, or completing an intervention hides the panel again, keeping the factory view unobstructed.

## Adapted motion and transition pass

The supplied AI Studio motion ideas were adapted into the existing runtime without replacing the authoritative game or Three.js world. Meaningful inspections, game start, Fab interventions, quarter commits, and stage changes now produce restrained 3D pulse/flash feedback; camera blending uses reusable targets and respects reduced motion. HUD metrics ease toward new values with directional card feedback, quarterly cards cascade only when their option set changes, and title, modal, recap, event, chart, stage-beacon, and reticle transitions use short industrial timing. The root UI synchronizes the persisted reduced-motion setting so CSS and Three.js behavior stay aligned.

Validation for this pass: `pnpm typecheck`, `pnpm test` (87 tests), `pnpm build`, `pnpm smoke`, and `git diff --check` all pass. Desktop and phone smoke captures were inspected for layout stability, readable transitions, and the left-side Live Fab control.
