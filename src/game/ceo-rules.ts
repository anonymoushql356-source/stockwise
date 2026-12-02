export type DecisionId = 'precision' | 'volume' | 'resilience' | 'partnership' | 'automation' | 'premium'
export type FabActionId = 'calibrate' | 'reroute' | 'expedite'
export type CompanyPhase = 'active' | 'won' | 'lost' | 'complete'
export type CampaignMode = 'campaign' | 'freeplay' | 'mastery'
export type MasteryBranch = 'gpu' | 'cpu' | 'motherboard' | 'ai'
export type ProductDesignPart = 'architecture' | 'memory' | 'power' | 'cooling' | 'node' | 'packaging'
export type ProductDesign = Record<ProductDesignPart, string>
export type EventChoiceId = 'choice-a' | 'choice-b' | 'choice-c'
export type PendingEvent = { key: string; choices: EventChoiceId[] }
export type ChipComponentKind = 'cpu' | 'gpu' | 'ai' | 'cache' | 'memory' | 'io' | 'power' | 'cooling' | 'overclock'
export type ChipComponent = { kind: ChipComponentKind; id: number }
export type ChipChallenge = {
  key: string
  briefKey: string
  quarter: number
  budget: number
  areaLimit: number
  powerLimit: number
  heatLimit: number
  ghzTarget: number
  components: ChipComponent[]
}
export type ChipMetrics = { performance: number; ghz: number; power: number; heat: number; cost: number; area: number; yield: number }

export type Stage = {
  id: string
  nameKey: string
  node: string
  targetShare: number
  targetResearch: number
  pressure: number
  accent: string
  challengeKey: string
  startQuarter: number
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
  lastDecision?: DecisionId
  rivalMove: string
  reasons: string[]
  fabActionUsed: boolean
  pendingEvent?: PendingEvent
  pendingDesign?: ChipChallenge
  chipScore: number
  lastChipResult?: string
}

export const CAMPAIGN_QUARTERS = 32
export const EMERGENCY_CREDIT_LIMIT = -3000

export type Achievement = { id: string; key: string; unlocked: boolean; value: string }

export const STAGES: Stage[] = [
  { id: 'silicon', nameKey: 'stage.silicon', node: '180 nm', targetShare: 20, targetResearch: 30, pressure: 3, accent: '#F2B84B', challengeKey: 'stage.silicon.challenge', startQuarter: 1 },
  { id: 'mobile', nameKey: 'stage.mobile', node: '65 nm', targetShare: 30, targetResearch: 42, pressure: 5, accent: '#4ED8D0', challengeKey: 'stage.mobile.challenge', startQuarter: 7 },
  { id: 'cloud', nameKey: 'stage.cloud', node: '14 nm', targetShare: 43, targetResearch: 56, pressure: 7, accent: '#82A9FF', challengeKey: 'stage.cloud.challenge', startQuarter: 14 },
  { id: 'ai', nameKey: 'stage.ai', node: '5 nm', targetShare: 58, targetResearch: 70, pressure: 10, accent: '#D58CFF', challengeKey: 'stage.ai.challenge', startQuarter: 21 },
  { id: 'frontier', nameKey: 'stage.frontier', node: '1.4 nm', targetShare: 76, targetResearch: 86, pressure: 13, accent: '#FF8A5B', challengeKey: 'stage.frontier.challenge', startQuarter: 28 },
]

const DECISION_EVENT_KEYS: Record<DecisionId, string> = {
  precision: 'event.precision',
  volume: 'event.volume',
  resilience: 'event.resilience',
  partnership: 'event.partnership',
  automation: 'event.automation',
  premium: 'event.premium',
}

const DECISION_CHAINS: Record<DecisionId, DecisionId[]> = {
  precision: ['automation', 'premium', 'resilience', 'partnership'],
  volume: ['partnership', 'automation', 'premium', 'precision'],
  resilience: ['precision', 'partnership', 'automation', 'volume'],
  partnership: ['volume', 'automation', 'premium', 'resilience'],
  automation: ['precision', 'premium', 'volume', 'resilience'],
  premium: ['volume', 'automation', 'precision', 'partnership'],
}

const DECISION_DESIGN_PRESETS: Record<DecisionId, Partial<ProductDesign>> = {
  precision: { node: 'leading', cooling: 'advanced', power: 'efficient' },
  volume: { node: 'mature', packaging: 'organic', memory: 'ddr' },
  resilience: { node: 'mature', cooling: 'liquid', power: 'efficient' },
  partnership: { architecture: 'chiplet', packaging: '2.5d', memory: 'unified' },
  automation: { architecture: 'balanced', power: 'efficient', packaging: 'organic' },
  premium: { architecture: 'chiplet', memory: 'hbm', cooling: 'advanced', packaging: '3d' },
}

export function availableDecisions(state: CompanyState): DecisionId[] {
  if (!state.lastDecision) {
    const opening: DecisionId[] = ['precision', 'volume', 'resilience', 'partnership']
    const offset = (state.quarter - 1) % opening.length
    return opening.map((_, index) => opening[(index + offset) % opening.length])
  }
  const chain = DECISION_CHAINS[state.lastDecision]
  const offset = (state.quarter + state.research + state.marketShare) % chain.length
  return chain.map((_, index) => chain[(index + offset) % chain.length])
}

export function achievements(state: CompanyState): Achievement[] {
  return [
    { id: 'first-quarter', key: 'achievement.firstQuarter', unlocked: state.quarter > 1, value: 'Q1' },
    { id: 'market-maker', key: 'achievement.marketMaker', unlocked: state.marketShare >= 30, value: '30%' },
    { id: 'research-frontier', key: 'achievement.researchFrontier', unlocked: state.research >= 60, value: '60%' },
    { id: 'clean-line', key: 'achievement.cleanLine', unlocked: state.quality >= 85 && state.supply >= 70, value: '85/70' },
    { id: 'rival-breaker', key: 'achievement.rivalBreaker', unlocked: state.rivalLead <= 4, value: '≤4 pts' },
    { id: 'eight-year-run', key: 'achievement.eightYearRun', unlocked: state.quarter >= CAMPAIGN_QUARTERS, value: 'Q32' },
  ]
}

const clamp = (value: number, min = 0, max = 100): number => Math.min(max, Math.max(min, value))

function applyBankruptcyRule(state: CompanyState): void {
  if (state.cash > EMERGENCY_CREDIT_LIMIT) return
  state.cash = EMERGENCY_CREDIT_LIMIT
  state.phase = 'lost'
  state.lastEvent = 'event.bankrupt'
}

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

const CHOICE_EVENTS = ['event.supplyChoice', 'event.customerChoice', 'event.engineerChoice', 'event.rivalChoice'] as const

const COMPONENT_EFFECTS: Record<ChipComponentKind, { performance: number; ghz: number; power: number; heat: number; cost: number; area: number; yield: number }> = {
  cpu: { performance: 11, ghz: 0.35, power: 2, heat: 5, cost: 260, area: 10, yield: -1 },
  gpu: { performance: 15, ghz: 0.1, power: 7, heat: 9, cost: 420, area: 14, yield: -2 },
  ai: { performance: 19, ghz: 0.05, power: 9, heat: 12, cost: 520, area: 12, yield: -3 },
  cache: { performance: 6, ghz: 0.12, power: 1, heat: 2, cost: 180, area: 8, yield: 0 },
  memory: { performance: 8, ghz: 0, power: 2, heat: 3, cost: 220, area: 9, yield: -1 },
  io: { performance: 5, ghz: 0, power: 1, heat: 1, cost: 120, area: 6, yield: 1 },
  power: { performance: 0, ghz: 0, power: -4, heat: -3, cost: 240, area: 7, yield: 1 },
  cooling: { performance: 2, ghz: 0.05, power: 1, heat: -10, cost: 300, area: 8, yield: 1 },
  overclock: { performance: 16, ghz: 0.65, power: 5, heat: 16, cost: 180, area: 2, yield: -7 },
}

export function applyFabAction(current: CompanyState, action: FabActionId): CompanyState {
  if (current.phase !== 'active' || current.fabActionUsed) return current
  const next = structuredClone(current)
  next.fabActionUsed = true
  if (action === 'calibrate') {
    next.cash -= 260
    next.quality += 4
    next.research += 1
  } else if (action === 'reroute') {
    next.cash -= 120
    next.capacity -= 1
    next.supply += 7
    next.reputation += 1
  } else {
    next.cash -= 380
    next.capacity -= 2
    next.marketShare += 1
    next.valuation += 650
  }
  next.cash = Math.round(next.cash)
  next.quality = Math.round(clamp(next.quality))
  next.research = Math.round(clamp(next.research))
  next.capacity = Math.round(clamp(next.capacity))
  next.supply = Math.round(clamp(next.supply))
  next.marketShare = Math.round(clamp(next.marketShare))
  next.reputation = Math.round(clamp(next.reputation))
  next.reasons = [`reason.fab.${action}`, ...next.reasons].slice(0, 4)
  applyBankruptcyRule(next)
  return next
}

export function createChipChallenge(quarter: number): ChipChallenge {
  const tier = quarter >= 28 ? 'board' : quarter >= 16 ? 'ai' : quarter >= 8 ? 'gpu' : 'cpu'
  return {
    key: `chip.${tier}`,
    briefKey: `chip.${tier}.brief`,
    quarter,
    budget: 950 + quarter * 28,
    areaLimit: 38 + Math.floor(quarter / 4) * 2,
    powerLimit: tier === 'cpu' ? 15 : tier === 'gpu' ? 42 : tier === 'ai' ? 65 : 92,
    heatLimit: tier === 'cpu' ? 62 : tier === 'gpu' ? 72 : tier === 'ai' ? 78 : 84,
    ghzTarget: tier === 'cpu' ? 3.5 : tier === 'gpu' ? 2.8 : tier === 'ai' ? 2.4 : 2.2,
    components: [],
  }
}

export function chipMetrics(challenge: ChipChallenge): ChipMetrics {
  const totals = challenge.components.reduce((total, component) => {
    const effect = COMPONENT_EFFECTS[component.kind]
    return {
      performance: total.performance + effect.performance,
      ghz: total.ghz + effect.ghz,
      power: total.power + effect.power,
      heat: total.heat + effect.heat,
      cost: total.cost + effect.cost,
      area: total.area + effect.area,
      yield: total.yield + effect.yield,
    }
  }, { performance: 0, ghz: 0, power: 0, heat: 0, cost: 0, area: 0, yield: 0 })
  const thermalThrottle = Math.max(0, totals.heat - challenge.heatLimit) * 0.035
  return {
    performance: Math.max(0, Math.round(50 + totals.performance - thermalThrottle * 25)),
    ghz: Math.max(0, Number((2.4 + totals.ghz - thermalThrottle).toFixed(2))),
    power: Math.max(0, Math.round(8 + totals.power)),
    heat: Math.max(0, Math.round(35 + totals.heat)),
    cost: Math.round(totals.cost),
    area: Math.round(totals.area),
    yield: Math.round(clamp(96 + totals.yield - Math.max(0, totals.heat - challenge.heatLimit) * 0.6)),
  }
}

export function addChipComponent(current: CompanyState, kind: ChipComponentKind): CompanyState {
  if (!current.pendingDesign || !COMPONENT_EFFECTS[kind]) return current
  const next = structuredClone(current)
  const design = next.pendingDesign!
  design.components.push({ kind, id: design.components.length + 1 })
  return next
}

export function removeLastChipComponent(current: CompanyState): CompanyState {
  if (!current.pendingDesign || current.pendingDesign.components.length === 0) return current
  const next = structuredClone(current)
  const design = next.pendingDesign!
  design.components.pop()
  return next
}

export function resolveChipChallenge(current: CompanyState): CompanyState {
  if (!current.pendingDesign) return current
  const challenge = current.pendingDesign
  const next = structuredClone(current)
  const metrics = chipMetrics(challenge)
  const passed = metrics.ghz >= challenge.ghzTarget && metrics.power <= challenge.powerLimit && metrics.heat <= challenge.heatLimit && metrics.cost <= challenge.budget && metrics.area <= challenge.areaLimit
  const score = Math.max(0, Math.round(metrics.performance + metrics.yield * 0.5 - Math.max(0, metrics.cost - challenge.budget) / 20 - Math.max(0, metrics.heat - challenge.heatLimit) * 2))
  next.pendingDesign = undefined
  next.chipScore = score
  next.lastChipResult = passed ? 'chip.pass' : 'chip.fail'
  next.reasons = [passed ? 'reason.chipPass' : 'reason.chipFail', `reason.chipScore.${Math.min(5, Math.floor(score / 25))}`]
  if (passed) {
    next.cash += 900 + score * 8
    next.valuation += 1800 + score * 14
    next.reputation += 5
    next.marketShare += 2
    next.quality += Math.round(metrics.yield / 30)
    next.rivalLead = Math.max(1, next.rivalLead - 2)
  } else {
    next.cash -= 650
    next.valuation -= 900
    next.reputation -= 4
    next.rivalLead += 3
    next.quality -= 3
  }
  next.cash = Math.round(next.cash)
  next.valuation = Math.round(next.valuation)
  next.reputation = Math.round(clamp(next.reputation))
  next.marketShare = Math.round(clamp(next.marketShare))
  next.quality = Math.round(clamp(next.quality))
  next.rivalLead = Math.round(clamp(next.rivalLead, 1, 30))
  next.lastEvent = next.lastChipResult
  next.logs = [next.lastEvent, ...next.logs].slice(0, 5)
  applyBankruptcyRule(next)
  if (next.phase === 'active' && next.campaignMode === 'campaign' && next.quarter >= CAMPAIGN_QUARTERS) {
    next.campaignScore = Math.max(0, Math.round(next.valuation / 1000 + next.marketShare * 10 + next.research * 3 + next.reputation * 2 - next.rivalLead * 5 + next.chipScore))
    next.phase = 'complete'
    next.lastEvent = 'event.campaignComplete'
  }
  return next
}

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
    lastDecision: undefined,
    rivalMove: 'rival.quiet',
    reasons: [],
    fabActionUsed: false,
    chipScore: 0,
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
  if (current.pendingEvent) return { state: current, eventKey: current.pendingEvent.key, stageAdvanced: false }

  const stage = STAGES[current.stageIndex]
  const next: CompanyState = structuredClone(current)
  next.quarter += 1
  next.momentum = 0
  next.reasons = []
  next.fabActionUsed = false
  next.lastDecision = decision
  next.productDesign = { ...next.productDesign, ...DECISION_DESIGN_PRESETS[decision] }
  next.lastEvent = DECISION_EVENT_KEYS[decision]

  if (next.campaignMode === 'campaign' || next.campaignMode === 'freeplay' || next.campaignMode === 'mastery') {
    const design = productDesignEffects(next.productDesign)
    next.cash -= design.cost
    next.cash += design.performance * 45 - design.heat * 25
    next.quality += design.yield
    next.research += Math.max(0, Math.round(design.compatibility / 3))
    next.marketShare += Math.max(-2, Math.round((design.performance + design.compatibility - design.heat) / 12))
    next.valuation += design.performance * 180 + design.compatibility * 100
    next.reasons.push(`design.${design.performance >= 30 ? 'performance' : 'balanced'}`)
  }

  if (decision === 'precision') {
    next.cash -= 1100 + stage.pressure * 55
    next.valuation += 1750 + next.research * 6
    const researchGain = Math.max(2, 8 - Math.floor(next.research / 25))
    next.research += researchGain
    next.quality += 5
    next.capacity -= 2
    next.supply -= 3
    next.reputation += 4
    next.marketShare += Math.max(1, 2 - Math.floor(next.marketShare / 35)) + (next.quality >= 75 ? 1 : 0)
    next.momentum = 2
    next.reasons.push(`reason.precision.${researchGain}`)
  } else if (decision === 'volume') {
    next.cash += 1500 + next.capacity * 10
    next.valuation += 2100
    next.research -= 2
    next.quality -= 4
    next.capacity += 9
    next.supply -= 8 + stage.pressure * 0.3
    next.reputation -= 2
    const shareGain = Math.max(1, 4 - Math.floor(next.marketShare / 25)) + (next.capacity >= 65 ? 1 : 0)
    next.marketShare += shareGain
    next.momentum = 4
    next.reasons.push(`reason.volume.${shareGain}`)
  } else if (decision === 'resilience') {
    next.cash -= 420 + stage.pressure * 45
    next.valuation += 900
    next.research += 3
    next.quality += 1
    next.capacity += 3
    const supplyGain = Math.max(3, 12 - Math.floor(next.supply / 20))
    next.supply += supplyGain
    next.reputation += 2
    next.marketShare += 1
    next.momentum = 2
    next.reasons.push(`reason.resilience.${supplyGain}`)
  } else if (decision === 'partnership') {
    next.cash += 520
    next.valuation += 1250
    next.research += 2
    next.marketShare += 2
    next.reputation += 3
    next.supply -= 3
    next.momentum = 2
    next.reasons.push('reason.partnership')
  } else if (decision === 'automation') {
    next.cash -= 760
    next.valuation += 1500
    next.research += 2
    next.quality += 3
    next.capacity += 11
    next.supply -= 2
    next.momentum = 3
    next.reasons.push('reason.automation')
  } else {
    next.cash -= 900
    next.valuation += 2700
    next.research += 1
    next.quality += 6
    next.capacity -= 2
    next.marketShare += 3
    next.reputation += 1
    next.momentum = 3
    next.reasons.push('reason.premium')
  }

  const rivalPressure = stage.pressure + Math.max(0, next.quarter - 4) * 0.45
  next.rivalLead = Math.round(clamp(next.rivalLead + rivalPressure * 0.35 - next.momentum * 0.6, 1, 30))
  next.rivals = next.rivals.map((rival, index) => ({
    ...rival,
    share: Math.round(clamp(rival.share + rival.trend + stage.pressure * 0.15 - next.momentum * 0.15 + (index === 0 ? 0.2 : 0), 5, 40)),
    trend: index === 2 && next.supply > 70 ? 0 : rival.trend,
  }))
  const rivalIndex = (next.rouletteSeed + next.quarter) % next.rivals.length
  const rival = next.rivals[rivalIndex]
  if (next.marketShare > rival.share) {
    next.rivalMove = `rival.${rival.name.toLowerCase()}.undercut`
    next.rivalLead += 1
  } else {
    next.rivalMove = `rival.${rival.name.toLowerCase()}.launch`
    next.rivalLead += 2
  }
  next.reasons.push(next.rivalMove)

  next.rouletteSeed += 1
  const rouletteEvent = pickRouletteEvent(next.rouletteSeed + next.quarter * 31 + decision.charCodeAt(0))
  rouletteEvent.apply(next, stage)
  next.lastEvent = rouletteEvent.key
  if (next.quarter % 3 === 0 && next.quarter < CAMPAIGN_QUARTERS) next.pendingEvent = { key: CHOICE_EVENTS[next.rouletteSeed % CHOICE_EVENTS.length], choices: ['choice-a', 'choice-b', 'choice-c'] }
  // Product architecture is expressed through the four chained strategy cards.
  // The old mandatory chip-design modal is intentionally no longer inserted here.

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
  if (next.stageIndex < STAGES.length - 1 && next.quarter >= STAGES[next.stageIndex + 1].startQuarter) {
    next.stageIndex += 1
    next.selectedNode = STAGES[next.stageIndex].node
    next.reputation = clamp(next.reputation + 5)
    next.valuation += 4200
    next.logs = [`stage.${STAGES[next.stageIndex].id}`, ...next.logs].slice(0, 5)
    stageAdvanced = true
  }

  if (next.cash <= EMERGENCY_CREDIT_LIMIT) {
    applyBankruptcyRule(next)
    next.logs = ['event.bankrupt', ...next.logs].slice(0, 5)
  } else if (next.campaignMode === 'campaign' && next.quarter >= CAMPAIGN_QUARTERS && !next.pendingDesign) {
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

export function resolveEvent(current: CompanyState, choice: EventChoiceId): CompanyState {
  if (!current.pendingEvent) return current
  const next = structuredClone(current)
  next.pendingEvent = undefined
  next.reasons = []
  if (choice === 'choice-a') { next.cash -= 500; next.supply += 8; next.reasons.push('reason.choice.a') }
  else if (choice === 'choice-b') { next.research += 5; next.reputation -= 2; next.cash -= 250; next.reasons.push('reason.choice.b') }
  else { next.marketShare += 2; next.quality -= 4; next.capacity -= 3; next.reasons.push('reason.choice.c') }
  next.cash = Math.round(next.cash)
  next.research = Math.round(clamp(next.research))
  next.supply = Math.round(clamp(next.supply))
  next.reputation = Math.round(clamp(next.reputation))
  next.marketShare = Math.round(clamp(next.marketShare))
  next.quality = Math.round(clamp(next.quality))
  next.capacity = Math.round(clamp(next.capacity))
  next.lastEvent = `event.resolved.${choice.slice(-1)}`
  applyBankruptcyRule(next)
  next.logs = [next.lastEvent, ...next.logs].slice(0, 5)
  return next
}

export function currentStage(state: CompanyState): Stage {
  return STAGES[state.stageIndex]
}

export type DecisionPreview = {
  cash: number
  share: number
  research: number
  quality: number
  supply: number
  risk: 'cash' | 'quality' | 'supply'
}

export function decisionPreview(current: CompanyState, decision: DecisionId): DecisionPreview {
  const stage = currentStage(current)
  const design = productDesignEffects({ ...current.productDesign, ...DECISION_DESIGN_PRESETS[decision] })
  const preview: DecisionPreview = {
    cash: -design.cost + design.performance * 45 - design.heat * 25,
    share: Math.max(-2, Math.round((design.performance + design.compatibility - design.heat) / 12)),
    research: Math.max(0, Math.round(design.compatibility / 3)),
    quality: design.yield,
    supply: 0,
    risk: 'cash',
  }
  if (decision === 'precision') {
    preview.cash -= 1100 + stage.pressure * 55
    preview.research += Math.max(2, 8 - Math.floor(current.research / 25))
    preview.quality += 5
    preview.share += Math.max(1, 2 - Math.floor(current.marketShare / 35)) + (current.quality >= 75 ? 1 : 0)
    preview.supply -= 3
    preview.risk = 'cash'
  } else if (decision === 'volume') {
    preview.cash += 1500 + current.capacity * 10
    preview.research -= 2
    preview.quality -= 4
    preview.supply -= 8 + stage.pressure * 0.3
    preview.share += Math.max(1, 4 - Math.floor(current.marketShare / 25)) + (current.capacity >= 65 ? 1 : 0)
    preview.risk = 'quality'
  } else if (decision === 'resilience') {
    preview.cash -= 420 + stage.pressure * 45
    preview.research += 3
    preview.quality += 1
    preview.supply += Math.max(3, 12 - Math.floor(current.supply / 20))
    preview.share += 1
    preview.risk = 'supply'
  } else if (decision === 'partnership') {
    preview.cash += 520
    preview.share += 2
    preview.research += 2
    preview.quality += 1
    preview.supply -= 3
    preview.risk = 'supply'
  } else if (decision === 'automation') {
    preview.cash -= 760
    preview.share += 1
    preview.research += 2
    preview.quality += 3
    preview.supply -= 2
    preview.risk = 'cash'
  } else {
    preview.cash -= 900
    preview.share += 3
    preview.research += 1
    preview.quality += 6
    preview.risk = 'quality'
  }
  return {
    ...preview,
    cash: Math.round(preview.cash),
    share: Math.round(preview.share),
    research: Math.round(preview.research),
    quality: Math.round(preview.quality),
    supply: Math.round(preview.supply),
  }
}

export function setProductDesign(current: CompanyState, part: ProductDesignPart, value: string): CompanyState {
  if (!DESIGN_EFFECTS[part]?.[value]) return current
  return { ...current, productDesign: { ...current.productDesign, [part]: value } }
}

export function formatMoney(value: number): string {
  return `$${Math.round(value).toLocaleString('en-US')}`
}
