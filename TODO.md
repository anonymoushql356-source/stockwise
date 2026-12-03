# Silicon CEO foundation TODO

## Deliver the hybrid game shell and loading/title flow

- Show the game as **Silicon CEO** rather than the inherited starter title.
- Preserve the browser loading flow with real progress, a game-specific title, and a game-specific visual identity.
- Provide a title screen that starts the company run, opens settings, and explains the core CEO premise.

## Deliver the first playable CEO decision loop

- Let the player operate as CEO of a major computer-chip manufacturing company.
- Show a factory overview, company telemetry, stage progression, rival pressure, resource state, and a readable event feed.
- Let the player choose a strategic plan, preview its tradeoffs, and commit a quarter.
- Update cash, valuation, reputation, research, factory capacity, quality, supply resilience, market share, momentum, and rival pressure from the decision.
- Keep the simulation deterministic and transparent enough for later balance work.

## Deliver the 32-quarter campaign and post-campaign modes

- Present multiple semiconductor industry stages with a clear current stage and next-stage target.
- Advance the stage when the company reaches the required market and research thresholds.
- Increase pressure and update the factory presentation as the company progresses.
- Run the campaign for at least 32 quarters: eight years with four quarters per year.
- Keep bankruptcy or severe collapse as an early-loss condition, but do not end the campaign merely because the Frontier threshold is reached before Q32.
- At Q32, show a campaign score and let the player choose Free Play or Mastery Mode.
- Let Free Play continue indefinitely after campaign completion.
- Let Mastery Mode require one specialization branch per run: GPU, CPU, motherboard, or AI processor.

## Deliver weighted quarterly events and product mastery

- Mix contracts, supply shortages, rival attacks, research breakthroughs, equipment failures, geopolitical events, pricing wars, product launches, customer demands, factory expansion choices, and employee/research decisions through a deterministic roulette system.
- Give the most beneficial and most harmful event outcomes the lowest probability; make ordinary operational events more likely.
- Provide medium-depth product design with architecture, memory, power, cooling, process node, and packaging choices plus compatibility, cost, heat, yield, and performance tradeoffs.

## Deliver the 3D/2D hybrid presentation

- Render a minimalist 3D fabrication floor with machinery, conveyors, wafers, cleanroom structure, operational lighting, and slow industrial motion.
- Keep all management interactions in HTML/CSS so metrics, decision cards, charts, and buttons are crisp and accessible.
- Use the approved fast 3D asset route for the single hero wafer-inspection module, then register it through the existing Three.js asset lifecycle.
- Make the fab floor visually populated and readable, operationally informative, and partially interactive for inspecting machines, lines, wafers, and equipment.
- Remove the persistent board log from the visible HUD so it does not obstruct the game view.

## Preserve runtime and project quality

- Keep the active Three.js engine, existing fonts, Tweak bridge, localization checks, build scripts, and smoke harness intact.
- Serve `public/manus-routes.json` with the single-page route declaration.
- Keep the game offline with server/database disabled and no unrequested account or online systems.
- Leave the foundation intentionally open for follow-up design decisions about full stages, rivals, products, markets, and campaign content.

## Redesign outcomes implemented in this pass
- Keep the core loop obvious within 10 seconds with a focus strip, one-to-three decision cards, a single commit action, and consequence reasons.
- Apply diminishing returns to repeated precision, volume, and resilience strategies so one-stat spamming stops scaling.
- Pause every three quarters for a costly event choice with three tradeoff responses; preserve bankruptcy if a response exhausts cash.
- Show stage-specific challenges, visible rival launches/undercutting, and a live rival-fab market-share board.
- Add a three-step guided first turn with step-specific localized copy and highlighted focus, decision, and commit controls.
- Add compact animated resource deltas, reason chips, game-over cause/retry flow, milestone notices, and mobile-safe 44px controls.
- Persist and resume active campaigns from localStorage with malformed snapshot guards.

## Remaining delivery blockers
- Full human visual playtest on a managed browser remains unavailable in this sandbox; automated tests, typecheck, localization parity, and production build are clean.

## Attached redesign specification outcomes
- The campaign now displays year and quarter telemetry and progresses through exactly 32 quarters unless bankruptcy occurs.
- The five stages are paced across Q1–Q6, Q7–Q13, Q14–Q20, Q21–Q27, and Q28–Q32; a deterministic full-run simulation reaches Q32 with all five stages.
- The main HUD no longer contains the roadmap rail. A dedicated Roadmap screen shows all 32 quarters, completion/current/upcoming status, stage colors, and Q4/Q8/Q12… chip challenge markers.
- Every fourth quarter pauses for a mandatory client chip brief. The 3D design bay uses a Three.js rotatable die with tap-to-place component blocks, live performance/GHz/power/heat/cost/area/yield metrics, limit warnings, pass/fail feedback, and company consequences.
- CPU, GPU, AI, cache, memory, I/O, power delivery, cooling, and overclock components have real cost, area, power, heat, performance, frequency, and yield tradeoffs. Ordinary quarters retain 2D product-direction controls.
- The final Q32 chip challenge resolves before campaign score/completion appears. Quarterly event choices remain separate and can follow a chip challenge when both systems trigger.

## Premium refinement outcomes
- Preserve all existing CEO mechanics while making the command layer explain its actual simulation: decision cards now show rules-grounded cash, share, research, and dominant-risk previews before commitment.
- Keep the five-stage structure visible in the live HUD through the existing stage rail, and add separate market-share and research headroom bars for the current stage gate.
- Make board events inspectable before selection by showing each existing choice’s quantified cash, supply, research, reputation, share, quality, and capacity consequences.
- Make the 3D Design Bay’s real tradeoffs legible by listing placed modules and showing remaining power, thermal, budget, and die-area headroom with over-limit states.
- Honor the persisted Reduce Motion setting in the Three.js world by suppressing ambient prop, camera, and design-bay motion without disabling direct chip rotation.
- Maintain English/Simplified Chinese key parity and validate the refined build with typecheck, 87 tests, localization parity, and the production build.

The implementation is validated by typecheck, production build, the complete existing 87-test suite, and a dedicated full-run simulation. Browser smoke coverage now exercises desktop and mobile interaction paths, including Live Fab station controls and popup dismissal.

## Interaction expansion outcomes
- Add partnership, automation, and premium-platform lanes with distinct previews and quarterly economics, bringing the command layer to six strategic alternatives.
- Add persisted one-per-quarter Live Fab interventions with direct UI action handling and simulation effects.
- Make fab inspection actionable through a compact console rather than a passive notice.
- Differentiate Q4/Q8/Q12… package geometry with procedural Three.js components for AI, cooling, power, and general package families.
- Keep fab/challenge trays compact and dismissible/collapsible after information is shown.
- Validate the interaction expansion with typecheck, 87 tests, localization parity, production build, desktop/mobile smoke, and `git diff --check`.
- Add a −$3,000 emergency credit buffer so short-term negative cash is recoverable while genuine insolvency remains a possible loss condition.
- Validate both recoverable debt and bankruptcy beyond the credit limit across the authoritative rules paths; current suite: 87 tests.

## Chained-choice and progression outcomes
- Replace the six simultaneously visible lanes with exactly four deterministic options per quarter.
- Derive each succeeding option set from the preceding strategic choice and persist the previous choice in saves.
- Apply concrete chip hardware presets through strategy selection, with inline node/power/cooling/memory/packaging tradeoffs and pros/cons.
- Remove the active chip-design lab screen and migrate old saved pending designs safely into the new flow.
- Make the Live Fab directly usable through station buttons and raycast inspection; dismiss the console after action or page changes.
- Add six visible milestone achievements with animated unlock feedback.
- Simplify the SC logo into a circuit-style tech mark and validate the desktop/mobile smoke flow; current suite: 87 tests.

## Post-quarter recap outcome
- Add a transient board readout after every committed quarter before the next decision or pending event.
- Show exact cash, line-yield/quality, and market-share deltas with before → after values, color-coded for gains and losses.
- Keep the recap handoff compatible with quarter events, Q32 completion, bankruptcy, mobile layouts, and both localization catalogs.
- Validate recap visibility and continuation in browser smoke; localization catalogs now contain 278 matching keys.

## Live Fab toggle correction
- Keep the intervention console hidden by default so it never covers the fabrication floor persistently.
- Add a compact left-edge FAB toggle with touch-safe sizing; station taps and the toggle both open the same console, while the toggle or close control collapses it.
- Place the expanded console beside the left toggle and verify desktop/mobile smoke behavior.

## Motion and transition pass
- Adapt the supplied AI Studio motion patch rather than replacing existing gameplay, Fab, recap, responsive, or Three.js behavior.
- Add reduced-motion-aware pulse feedback for inspections, game start, Fab actions, quarter commits, and stage changes.
- Add eased metric count-ups, directional metric pulses, decision-card cascades, modal/recap/event entrances, chart/meter transitions, stage-beacon motion, and reticle feedback.
- Synchronize `data-reduced-motion` with the saved setting so CSS transitions and world animation are disabled together.
- Validation complete: typecheck passed; full suite passed (87/87); production build passed; browser smoke passed; desktop and phone screenshots inspected; `git diff --check` passed.
