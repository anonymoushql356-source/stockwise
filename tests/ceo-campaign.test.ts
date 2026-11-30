import { describe, expect, it } from 'vitest'
import { CAMPAIGN_QUARTERS, commitQuarter, createCompany, decisionPreview, resolveChipChallenge, resolveEvent } from '../src/game/ceo-rules'

describe('Silicon CEO campaign transitions', () => {
  it('can fail through bankruptcy before reaching Q32', () => {
    const starting = { ...createCompany(), cash: 0 }
    const result = commitQuarter(starting, 'precision')

    expect(result.state.quarter).toBe(2)
    expect(result.state.phase).toBe('lost')
    expect(result.state.cash).toBe(0)
    expect(result.eventKey).toBe('event.bankrupt')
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
})
