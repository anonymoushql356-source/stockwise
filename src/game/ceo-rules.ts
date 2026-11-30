export type DecisionId = 'precision' | 'volume' | 'resilience'
export type CompanyPhase = 'active' | 'won' | 'lost' | 'complete'
export type CampaignMode = 'campaign' | 'freeplay' | 'mastery'
export type MasteryBranch = 'gpu' | 'cpu' | 'motherboard' | 'ai'
export type ProductDesignPart = 'architecture' | 'memory' | 'power' | 'cooling' | 'node' | 'packaging'
export type ProductDesign = Record<ProductDesignPart, string>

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
  campaignMode: CampaignMode
  masteryBranch?: MasteryBranch
  campaignScore: number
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
  rouletteSeed: number
  productDesign: ProductDesign
}

export const CAMPAIGN_QUARTERS = 32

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

export const DEFAULT_PRODUCT_DESIGN: ProductDesign = { architecture: 'balanced', memory: 'ddr', power: 'balanced', cooling: 'air', node: 'leading', packaging: 'organic' }

const DESIGN_EFFECTS: Record<ProductDesignPart, Record<string, { cost: number; heat: number; yield: number; compatibility: number; performance: number }>> = {
  architecture: { balanced: { cost: 0, heat: 0, yield: 0, compatibility: 5, performance: 2 }, wide: { cost: 220, heat: 4, yield: -2, compatibility: 2, performance: 7 }, chiplet: { cost: 420, heat: 2, yield: 3, compatibility: -4, performance: 8 } },
  memory: { ddr: { cost: 0, heat: 0, yield: 0, compatibility: 6, performance: 1 }, hbm: { cost: 480, heat: 5, yield: -2, compatibility: 1, performance: 8 }, unified: { cost: 260, heat: 2, yield: 1, compatibility: 3, performance: 5 } },
  power: { efficient: { cost: 80, heat: -5, yield: 2, compatibility: 4, performance: -1 }, balanced: { cost: 0, heat: 0, yield: 0, compatibility: 3, performance: 2 }, extreme: { cost: 180, heat: 8, yield: -3, compatibility: -1, performance: 9 } },
  cooling: { air: { cost: 0, heat: 3, yield: 0, compatibility: 5, performance: 0 }, liquid: { cost: 180, heat: -3, yield: 1, compatibility: 2, performance: 3 }, advanced: { cost: 360, heat: -7, yield: 0, compatibility: -2, performance: 6 } },
  node: { mature: { cost: -100, heat: -2, yield: 6, compatibility: 7, performance: -2 }, leading: { cost: 220, heat: 2, yield: 0, compatibility: 3, performance: 5 }, bleeding: { cost: 520, heat: 5, yield: -7, compatibility: -3, performance: 11 } },
  packaging: { organic: { cost: 0, heat: 2, yield: 2, compatibility: 6, performance: 0 }, '2.5d': { cost: 280, heat: -1, yield: -1, compatibility: 2, performance: 6 }, '3d': { cost: 560, heat: -5, yield: -5, compatibility: -4, performance: 10 } },
}

export function productDesignEffects(design: ProductDesign) {
  return (Object.keys(design) as ProductDesignPart[]).reduce((total, part) => {
    const effect = DESIGN_EFFECTS[part][design[part]]
    return { cost: total.cost + effect.cost, heat: total.heat + effect.heat, yield: total.yield + effect.yield, compatibility: total.compatibility + effect.compatibility, performance: total.performance + effect.performance }
  }, { cost: 0, heat: 0, yield: 0, compatibility: 0, performance: 0 })
}

type RouletteEvent = {
  key: string
  weight: number
  apply(state: CompanyState, stage: Stage): void
}

const ROULETTE_EVENTS: RouletteEvent[] = [
  { key: 'event.contract', weight: 12, apply: state => { state.cash += 850; state.marketShare += 1; state.reputation += 2 } },
  { key: 'event.customer', weight: 12, apply: state => { state.marketShare += 2; state.capacity -= 2; state.reputation += 1 } },
  { key: 'event.employee', weight: 11, apply: state => { state.research += 4; state.reputation += 2; state.cash -= 220 } },
  { key: 'event.expansion', weight: 10, apply: state => { state.cash -= 700; state.capacity += 5; state.valuation += 700 } },
  { key: 'event.pricing', weight: 10, apply: state => { state.cash -= 450; state.marketShare += 2; state.reputation -= 2; state.rivalLead += 1 } },
  { key: 'event.supply', weight: 10, apply: state => { state.supply -= 7; state.cash -= 280 } },
  { key: 'event.rival', weight: 10, apply: state => { state.rivalLead += 3; state.marketShare -= 1; state.momentum = -2 } },
  { key: 'event.geopolitics', weight: 9, apply: state => { state.supply -= 10; state.reputation -= 1; state.cash -= 180 } },
  { key: 'event.equipment', weight: 8, apply: state => { state.cash -= 900; state.capacity -= 5; state.quality -= 2 } },
  { key: 'event.launch', weight: 6, apply: state => { state.marketShare += 3; state.valuation += 1600; state.quality -= 2 } },
  { key: 'event.breakthrough', weight: 1, apply: state => { state.research += 12; state.quality += 5; state.valuation += 2600 } },
  { key: 'event.shutdown', weight: 1, apply: state => { state.cash -= 1800; state.capacity -= 12; state.quality -= 8; state.reputation -= 5 } },
]

export function createCompany(): CompanyState {
  return {
    phase: 'active',
    campaignMode: 'campaign',
    campaignScore: 0,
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
    rouletteSeed: 17,
    productDesign: { ...DEFAULT_PRODUCT_DESIGN },
  }
}

export type QuarterResult = { state: CompanyState; eventKey: string; stageAdvanced: boolean }

function pickRouletteEvent(seed: number): RouletteEvent {
  const total = ROULETTE_EVENTS.reduce((sum, event) => sum + event.weight, 0)
  const roll = ((seed * 9301 + 49297) % 233280) / 233280 * total
  let cursor = 0
  for (const event of ROULETTE_EVENTS) {
    cursor += event.weight
    if (roll < cursor) return event
  }
  return ROULETTE_EVENTS[0]
}

export function commitQuarter(current: CompanyState, decision: DecisionId): QuarterResult {
  if (current.phase !== 'active') return { state: current, eventKey: current.lastEvent, stageAdvanced: false }

  const stage = STAGES[current.stageIndex]
  const next: CompanyState = structuredClone(current)
  next.quarter += 1
  next.momentum = 0
  next.lastEvent = DECISION_EVENT_KEYS[decision]

  if (next.campaignMode === 'mastery') {
    const design = productDesignEffects(next.productDesign)
    next.cash -= design.cost
    next.cash += design.performance * 45 - design.heat * 25
    next.quality += design.yield
    next.research += Math.max(0, Math.round(design.compatibility / 3))
    next.marketShare += Math.max(-2, Math.round((design.performance + design.compatibility - design.heat) / 12))
    next.valuation += design.performance * 180 + design.compatibility * 100
  }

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

  next.rouletteSeed += 1
  const rouletteEvent = pickRouletteEvent(next.rouletteSeed + next.quarter * 31 + decision.charCodeAt(0))
  rouletteEvent.apply(next, stage)
  next.lastEvent = rouletteEvent.key

  next.cash = Math.round(next.cash)
  next.valuation = Math.round(next.valuation)
  next.reputation = Math.round(clamp(next.reputation))
  next.research = Math.round(clamp(next.research))
  next.capacity = Math.round(clamp(next.capacity))
  next.quality = Math.round(clamp(next.quality))
  next.supply = Math.round(clamp(next.supply))
  next.marketShare = Math.round(clamp(next.marketShare))
  next.rivalLead = Math.round(clamp(next.rivalLead, 1, 30))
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
    next.lastEvent = 'event.bankrupt'
    next.logs = ['event.bankrupt', ...next.logs].slice(0, 5)
  } else if (next.campaignMode === 'campaign' && next.quarter >= CAMPAIGN_QUARTERS) {
    next.campaignScore = Math.max(0, Math.round(next.valuation / 1000 + next.marketShare * 10 + next.research * 3 + next.reputation * 2 - next.rivalLead * 5))
    next.phase = 'complete'
    next.lastEvent = 'event.campaignComplete'
    next.logs = ['event.campaignComplete', ...next.logs].slice(0, 5)
  } else {
    next.logs = [stageAdvanced ? `stage.${STAGES[next.stageIndex].id}` : next.lastEvent, ...next.logs].slice(0, 5)
  }

  const eventKey = next.phase === 'complete' || next.phase === 'lost' ? next.lastEvent : stageAdvanced ? `stage.${STAGES[next.stageIndex].id}` : next.lastEvent
  return { state: next, eventKey, stageAdvanced }
}

export function currentStage(state: CompanyState): Stage {
  return STAGES[state.stageIndex]
}

export function setProductDesign(current: CompanyState, part: ProductDesignPart, value: string): CompanyState {
  if (!DESIGN_EFFECTS[part]?.[value]) return current
  return { ...current, productDesign: { ...current.productDesign, [part]: value } }
}

export function formatMoney(value: number): string {
  return `$${Math.round(value).toLocaleString('en-US')}`
}
