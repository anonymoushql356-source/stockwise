import { describe, expect, it } from 'vitest'
import { CAMPAIGN_QUARTERS, EMERGENCY_CREDIT_LIMIT, achievements, applyFabAction, availableDecisions, commitQuarter, createCompany, decisionPreview, resolveChipChallenge, resolveEvent } from '../src/game/ceo-rules'

describe('Silicon CEO campaign transitions', () => {
  it('can fail through bankruptcy before reaching Q32', () => {
    const starting = { ...createCompany(), cash: EMERGENCY_CREDIT_LIMIT }
    const result = applyFabAction(starting, 'calibrate')

    expect(result.phase).toBe('lost')
    expect(result.cash).toBe(EMERGENCY_CREDIT_LIMIT)
    expect(result.lastEvent).toBe('event.bankrupt')
  })

  it('allows a company to use short-term debt without immediate bankruptcy', () => {
    const starting = { ...createCompany(), cash: 0 }
    const result = applyFabAction(starting, 'reroute')

    expect(result.phase).toBe('active')
    expect(result.cash).toBe(-120)
    expect(result.cash).toBeGreaterThan(EMERGENCY_CREDIT_LIMIT)
  })

  it('completes exactly at Q32 and calculates a campaign score', () => {
    let state = createCompany()
    while (state.quarter < CAMPAIGN_QUARTERS) {
      state = commitQuarter(state, 'volume').state
      if (state.pendingEvent) state = resolveEvent(state, 'choice-a')
      if (state.pendingDesign) state = resolveChipChallenge(state)
      expect(state.quarter).toBeLessThanOrEqual(CAMPAIGN_QUARTERS)
    }

    expect(state.quarter).toBe(CAMPAIGN_QUARTERS)
    expect(state.phase).toBe('complete')
    expect(state.campaignMode).toBe('campaign')
    expect(state.campaignScore).toBeGreaterThan(0)
    expect(state.lastEvent).toBe('event.campaignComplete')
  })

  it('does not advance after campaign completion', () => {
    let state = createCompany()
    while (state.quarter < CAMPAIGN_QUARTERS) {
      state = commitQuarter(state, 'volume').state
      if (state.pendingEvent) state = resolveEvent(state, 'choice-a')
      if (state.pendingDesign) state = resolveChipChallenge(state)
    }
    const result = commitQuarter(state, 'precision')

    expect(result.state).toBe(state)
    expect(result.state.quarter).toBe(CAMPAIGN_QUARTERS)
  })

  it('exposes the same strategic tradeoffs used by the quarterly loop', () => {
    const state = createCompany()
    const precision = decisionPreview(state, 'precision')
    const volume = decisionPreview(state, 'volume')
    const resilience = decisionPreview(state, 'resilience')

    expect(precision.research).toBeGreaterThan(volume.research)
    expect(volume.cash).toBeGreaterThan(precision.cash)
    expect(volume.quality).toBeLessThan(precision.quality)
    expect(resilience.supply).toBeGreaterThan(precision.supply)
    expect(precision.risk).toBe('cash')
    expect(volume.risk).toBe('quality')
    expect(resilience.risk).toBe('supply')
  })

  it('offers diversified strategy lanes with distinct operating previews', () => {
    const state = createCompany()
    const partnership = decisionPreview(state, 'partnership')
    const automation = decisionPreview(state, 'automation')
    const premium = decisionPreview(state, 'premium')

    expect(partnership.share).toBeGreaterThan(resilienceShare(state))
    expect(automation.cash).toBeLessThan(partnership.cash)
    expect(automation.quality).toBeGreaterThan(0)
    expect(premium.share).toBeGreaterThan(automation.share)
    expect(premium.risk).toBe('quality')
  })

  it('allows one real fab intervention per quarter and blocks duplicates', () => {
    const state = createCompany()
    const rerouted = applyFabAction(state, 'reroute')
    expect(rerouted.fabActionUsed).toBe(true)
    expect(rerouted.supply).toBeGreaterThan(state.supply)
    expect(applyFabAction(rerouted, 'calibrate')).toBe(rerouted)

    const nextQuarter = commitQuarter(rerouted, 'resilience').state
    expect(nextQuarter.fabActionUsed).toBe(false)
    expect(applyFabAction(nextQuarter, 'calibrate').quality).toBeGreaterThan(nextQuarter.quality)
  })

  it('offers four choices that change from the preceding choice', () => {
    const opening = createCompany()
    const firstChoices = availableDecisions(opening)
    expect(firstChoices).toHaveLength(4)
    expect(new Set(firstChoices).size).toBe(4)

    const next = commitQuarter(opening, firstChoices[0]).state
    const nextChoices = availableDecisions(next)
    expect(nextChoices).toHaveLength(4)
    expect(new Set(nextChoices).size).toBe(4)
    expect(next.lastDecision).toBe(firstChoices[0])
    expect(next.pendingDesign).toBeUndefined()
  })

  it('surfaces meaningful milestones as achievements', () => {
    const state = { ...createCompany(), quarter: 2, marketShare: 31, research: 61 }
    const unlocked = achievements(state).filter(item => item.unlocked).map(item => item.id)
    expect(unlocked).toEqual(expect.arrayContaining(['first-quarter', 'market-maker', 'research-frontier']))
  })
})

function resilienceShare(state: ReturnType<typeof createCompany>): number {
  return decisionPreview(state, 'resilience').share
}
