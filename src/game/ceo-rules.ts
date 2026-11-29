export type DecisionId = 'precision' | 'volume' | 'resilience'
export type CompanyPhase = 'active' | 'won' | 'lost'

export type Stage = {
  id: string
  nameKey: string
  node: string
  targetShare: number
  targetResearch: number
  pressure: number
  accent: string
}

export type Rival = { name: string; share: number; trend: number }

export type CompanyState = {
  phase: CompanyPhase
  quarter: number
  stageIndex: number
  cash: number
  valuation: number
  reputation: number
  research: number
  capacity: number
  quality: number
  supply: number
  marketShare: number
  momentum: number
  rivalLead: number
  selectedNode: string
  lastEvent: string
  logs: string[]
  history: number[]
  rivals: Rival[]
}

export const STAGES: Stage[] = [
  { id: 'silicon', nameKey: 'stage.silicon', node: '180 nm', targetShare: 20, targetResearch: 30, pressure: 3, accent: '#F2B84B' },
  { id: 'mobile', nameKey: 'stage.mobile', node: '65 nm', targetShare: 30, targetResearch: 42, pressure: 5, accent: '#4ED8D0' },
  { id: 'cloud', nameKey: 'stage.cloud', node: '14 nm', targetShare: 43, targetResearch: 56, pressure: 7, accent: '#82A9FF' },
  { id: 'ai', nameKey: 'stage.ai', node: '5 nm', targetShare: 58, targetResearch: 70, pressure: 10, accent: '#D58CFF' },
  { id: 'frontier', nameKey: 'stage.frontier', node: '1.4 nm', targetShare: 76, targetResearch: 86, pressure: 13, accent: '#FF8A5B' },
]

const DECISION_EVENT_KEYS: Record<DecisionId, string> = {
  precision: 'event.precision',
  volume: 'event.volume',
  resilience: 'event.resilience',
}

const clamp = (value: number, min = 0, max = 100): number => Math.min(max, Math.max(min, value))

export function createCompany(): CompanyState {
  return {
    phase: 'active',
    quarter: 1,
    stageIndex: 0,
    cash: 12400,
    valuation: 38200,
    reputation: 62,
    research: 26,
    capacity: 58,
    quality: 71,
    supply: 64,
    marketShare: 14,
    momentum: 0,
    rivalLead: 8,
    selectedNode: STAGES[0].node,
    lastEvent: 'event.opening',
    logs: ['event.opening'],
    history: [9, 11, 12, 14],
    rivals: [
      { name: 'AURORA', share: 18, trend: 2 },
      { name: 'NEXUS', share: 16, trend: 1 },
      { name: 'QUANTUM', share: 11, trend: -1 },
    ],
  }
}

export type QuarterResult = { state: CompanyState; eventKey: string; stageAdvanced: boolean }

export function commitQuarter(current: CompanyState, decision: DecisionId): QuarterResult {
  if (current.phase !== 'active') return { state: current, eventKey: current.lastEvent, stageAdvanced: false }

  const stage = STAGES[current.stageIndex]
  const next: CompanyState = structuredClone(current)
  next.quarter += 1
  next.momentum = 0
  next.lastEvent = DECISION_EVENT_KEYS[decision]

  if (decision === 'precision') {
    next.cash -= 1100 + stage.pressure * 55
    next.valuation += 1750 + next.research * 6
    next.research += 8
    next.quality += 5
    next.capacity -= 2
    next.supply -= 3
    next.reputation += 4
    next.marketShare += 2 + (next.quality >= 75 ? 1 : 0)
    next.momentum = 2
  } else if (decision === 'volume') {
    next.cash += 1500 + next.capacity * 10
    next.valuation += 2100
    next.research -= 2
    next.quality -= 4
    next.capacity += 9
    next.supply -= 8 + stage.pressure * 0.3
    next.reputation -= 2
    next.marketShare += 4 + (next.capacity >= 65 ? 1 : 0)
    next.momentum = 4
  } else {
    next.cash -= 420 + stage.pressure * 45
    next.valuation += 900
    next.research += 3
    next.quality += 1
    next.capacity += 3
    next.supply += 12
    next.reputation += 2
    next.marketShare += 1
    next.momentum = 2
  }

  const rivalPressure = stage.pressure + Math.max(0, next.quarter - 4) * 0.45
  next.rivalLead = Math.round(clamp(next.rivalLead + rivalPressure * 0.35 - next.momentum * 0.6, 1, 30))
  next.rivals = next.rivals.map((rival, index) => ({
    ...rival,
    share: Math.round(clamp(rival.share + rival.trend + stage.pressure * 0.15 - next.momentum * 0.15 + (index === 0 ? 0.2 : 0), 5, 40)),
    trend: index === 2 && next.supply > 70 ? 0 : rival.trend,
  }))

  next.cash = Math.round(next.cash)
  next.valuation = Math.round(next.valuation)
  next.reputation = Math.round(clamp(next.reputation))
  next.research = Math.round(clamp(next.research))
  next.capacity = Math.round(clamp(next.capacity))
  next.quality = Math.round(clamp(next.quality))
  next.supply = Math.round(clamp(next.supply))
  next.marketShare = Math.round(clamp(next.marketShare))
  next.history = [...next.history.slice(-11), next.marketShare]

  let stageAdvanced = false
  const currentStage = STAGES[next.stageIndex]
  if (next.marketShare >= currentStage.targetShare && next.research >= currentStage.targetResearch && next.stageIndex < STAGES.length - 1) {
    next.stageIndex += 1
    next.selectedNode = STAGES[next.stageIndex].node
    next.reputation = clamp(next.reputation + 5)
    next.valuation += 4200
    next.logs = [`stage.${STAGES[next.stageIndex].id}`, ...next.logs].slice(0, 5)
    stageAdvanced = true
  }

  if (next.cash <= 0) {
    next.cash = 0
    next.phase = 'lost'
    next.logs = ['event.bankrupt', ...next.logs].slice(0, 5)
  } else if (next.stageIndex === STAGES.length - 1 && next.marketShare >= STAGES[next.stageIndex].targetShare && next.research >= STAGES[next.stageIndex].targetResearch) {
    next.phase = 'won'
    next.logs = ['event.frontier', ...next.logs].slice(0, 5)
  } else {
    next.logs = [next.lastEvent, ...next.logs].slice(0, 5)
  }

  return { state: next, eventKey: stageAdvanced ? `stage.${STAGES[next.stageIndex].id}` : next.lastEvent, stageAdvanced }
}

export function currentStage(state: CompanyState): Stage {
  return STAGES[state.stageIndex]
}

export function formatMoney(value: number): string {
  return `$${Math.round(value).toLocaleString('en-US')}`
}
