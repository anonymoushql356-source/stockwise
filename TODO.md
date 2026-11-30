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
