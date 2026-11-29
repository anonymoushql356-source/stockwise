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

## Deliver staged semiconductor progression

- Present multiple semiconductor industry stages with a clear current stage and next-stage target.
- Advance the stage when the company reaches the required market and research thresholds.
- Increase pressure and update the factory presentation as the company progresses.
- End the run on bankruptcy and provide a victory state for reaching the final stage target.

## Deliver the 3D/2D hybrid presentation

- Render a minimalist 3D fabrication floor with machinery, conveyors, wafers, cleanroom structure, operational lighting, and slow industrial motion.
- Keep all management interactions in HTML/CSS so metrics, decision cards, charts, and buttons are crisp and accessible.
- Use the approved fast 3D asset route for the single hero wafer-inspection module, then register it through the existing Three.js asset lifecycle.

## Preserve runtime and project quality

- Keep the active Three.js engine, existing fonts, Tweak bridge, localization checks, build scripts, and smoke harness intact.
- Serve `public/manus-routes.json` with the single-page route declaration.
- Keep the game offline with server/database disabled and no unrequested account or online systems.
- Leave the foundation intentionally open for follow-up design decisions about full stages, rivals, products, markets, and campaign content.
