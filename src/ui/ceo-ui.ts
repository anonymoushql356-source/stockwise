import type { I18n } from '../engine/i18n'
import type { Input } from '../engine/input'
import type { SaveData, SaveStore } from '../engine/save'
import { achievements, availableDecisions, chipMetrics, currentStage, decisionPreview, formatMoney, STAGES, type ChipComponentKind, type CompanyState, type DecisionId, type EventChoiceId, type FabActionId, type MasteryBranch, type ProductDesignPart } from '../game/ceo-rules'
import type { CeoMode } from '../game/ceo-game'

function formatSigned(value: number): string {
  return value > 0 ? `+${value}` : value < 0 ? String(value) : '—'
}

function formatMoneyDelta(value: number): string {
  return value > 0 ? `+${formatMoney(value)}` : value < 0 ? `−${formatMoney(Math.abs(value))}` : '—'
}

type MetricTween = { from: number; to: number; elapsed: number; duration: number; format: (value: number) => string; el: HTMLElement }

export type CeoUiActions = {
  play(): void
  pause(): void
  resume(): void
  quit(): void
  reset(): void
  resumeRun(): void
  commit(): void
  continueFreePlay(): void
  startMastery(branch: MasteryBranch): void
  setProductDesign(part: ProductDesignPart, value: string): void
  resolveEvent(choice: EventChoiceId): void
  addChipComponent(kind: ChipComponentKind): void
  removeChipComponent(): void
  resolveChipChallenge(): void
  fabAction(action: FabActionId): void
  selectDecision(decision: DecisionId): void
  settings(patch: Partial<SaveData>): void
}

export type CeoScreen = 'boot' | 'title' | 'hud' | 'roadmap' | 'design' | 'pause' | 'settings' | 'completion' | 'gameover' | 'event' | 'recap' | 'confirm'

const DECISIONS: Array<{ id: DecisionId; titleKey: string; copyKey: string; color: string }> = [
  { id: 'precision', titleKey: 'decision.precision', copyKey: 'decision.precision.copy', color: '#82A9FF' },
  { id: 'volume', titleKey: 'decision.volume', copyKey: 'decision.volume.copy', color: '#F2B84B' },
  { id: 'resilience', titleKey: 'decision.resilience', copyKey: 'decision.resilience.copy', color: '#4ED8D0' },
  { id: 'partnership', titleKey: 'decision.partnership', copyKey: 'decision.partnership.copy', color: '#C18CFF' },
  { id: 'automation', titleKey: 'decision.automation', copyKey: 'decision.automation.copy', color: '#62E3A5' },
  { id: 'premium', titleKey: 'decision.premium', copyKey: 'decision.premium.copy', color: '#FF8A5B' },
]

const DECISION_BEST_FOR: Record<DecisionId, string> = {
  precision: 'decision.bestForResearch',
  volume: 'decision.bestForCashShare',
  resilience: 'decision.bestForSupply',
  partnership: 'decision.bestForAccess',
  automation: 'decision.bestForCapacity',
  premium: 'decision.bestForPerformance',
}

const EVENT_DELTAS: Record<EventChoiceId, string> = {
  'choice-a': 'event.choiceA.detail',
  'choice-b': 'event.choiceB.detail',
  'choice-c': 'event.choiceC.detail',
}

export class CeoUi {
  screen: CeoScreen = 'boot'
  private readonly root: HTMLElement
  private currentState?: CompanyState
  private currentMode: CeoMode = 'attract'
  private renderedState?: CompanyState
  private renderedDecision: DecisionId = 'precision'
  private previousScreen: CeoScreen = 'pause'
  private noticeTimer = 0
  private hudPage = 0
  private swipeStartX = 0
  private tutorialStep = 0
  private fabConsoleKey = ''
  private readonly metricTweens = new Map<string, MetricTween>()
  private lastDecisionSignature = ''

  constructor(
    private readonly i18n: I18n,
    private readonly save: SaveStore,
    private readonly input: Input,
    private readonly actions: CeoUiActions,
  ) {
    this.root = document.getElementById('ui')!
    this.root.innerHTML = this.template()
    const resume = this.root.querySelector<HTMLElement>('[data-action="resume-run"]')
    if (resume) resume.hidden = !Boolean(save.data.ceoState)
    this.root.addEventListener('click', event => this.onClick(event))
    this.root.addEventListener('input', event => this.onInput(event))
    this.root.addEventListener('pointerdown', event => this.onPointerDown(event))
    this.root.addEventListener('pointerup', event => this.onPointerUp(event))
    window.addEventListener('keydown', event => this.onKey(event))
    i18n.onChange(() => this.translate())
    this.refreshSettings()
    this.translate()
  }

  show(screen: CeoScreen): void {
    this.screen = screen
    this.root.dataset.activeScreen = screen
    this.root.dataset.tutorialStep = String(this.tutorialStep + 1)
    for (const section of this.root.querySelectorAll<HTMLElement>('[data-screen]')) {
      const active = section.dataset.screen === screen || (screen === 'pause' && section.dataset.screen === 'hud')
      section.classList.toggle('is-active', active)
      section.setAttribute('aria-hidden', String(!active))
    }
    if (screen === 'title') this.root.querySelector<HTMLElement>('.title-stage')!.textContent = this.i18n.t('title.stage')
    const onboarding = this.root.querySelector<HTMLElement>('.onboarding')
    onboarding?.classList.toggle('is-visible', screen === 'hud' && !this.save.data.tutorialDone && this.tutorialStep < 3)
    if (screen === 'hud' && !this.save.data.tutorialDone) this.renderTutorialCopy()
    requestAnimationFrame(() => {
      const first = this.root.querySelector<HTMLElement>(`[data-screen="${screen}"] [data-nav]:not(.is-hidden)`)
      if (first && this.input.method !== 'touch') first.focus({ preventScroll: true })
    })
  }

  setBootProgress(value: number): void {
    const bar = this.root.querySelector<HTMLElement>('.boot-bar i')
    if (bar) bar.style.transform = `scaleX(${Math.max(0.05, Math.min(1, value))})`
  }

  update(state: CompanyState, mode: CeoMode, selectedDecision: DecisionId): void {
    this.currentState = state
    this.currentMode = mode
    if (state !== this.renderedState || selectedDecision !== this.renderedDecision) {
      const previous = this.renderedState
      this.renderedState = state
      this.renderedDecision = selectedDecision
      this.renderState(state, selectedDecision, previous)
    }
  }

  notify(key: string): void {
    const text = this.i18n.t(key)
    const banner = this.root.querySelector<HTMLElement>('.notice')!
    banner.textContent = text
    banner.classList.remove('show')
    void banner.offsetWidth
    banner.classList.add('show')
    const live = this.root.querySelector<HTMLElement>('.live-event')
    if (live) live.textContent = text
    this.noticeTimer = 4
  }

  showFabConsole(key: string): void {
    if (this.screen !== 'hud') return
    this.tutorialStep = Math.max(this.tutorialStep, 2)
    this.root.dataset.tutorialStep = String(this.tutorialStep + 1)
    if (!this.save.data.tutorialDone) this.renderTutorialCopy()
    this.fabConsoleKey = key
    if (window.matchMedia('(max-width: 800px)').matches) this.setHudPage(1)
    const console = this.root.querySelector<HTMLElement>('.fab-console')
    if (!console) return
    console.classList.add('is-visible')
    console.setAttribute('aria-hidden', 'false')
    this.root.querySelector<HTMLButtonElement>('[data-action="fab-toggle"]')?.setAttribute('aria-expanded', 'true')
  }

  hideFabConsole(): void {
    const console = this.root.querySelector<HTMLElement>('.fab-console')
    console?.classList.remove('is-visible')
    console?.setAttribute('aria-hidden', 'true')
    this.root.querySelector<HTMLButtonElement>('[data-action="fab-toggle"]')?.setAttribute('aria-expanded', 'false')
  }

  toggleFabConsole(): void {
    const console = this.root.querySelector<HTMLElement>('.fab-console')
    if (console?.classList.contains('is-visible')) this.hideFabConsole()
    else this.showFabConsole(this.fabConsoleKey || 'fab.machine')
  }

  frame(dt: number): void {
    if (this.noticeTimer > 0) {
      this.noticeTimer -= dt
      if (this.noticeTimer <= 0) this.root.querySelector('.notice')?.classList.remove('show')
    }
    for (const [key, tween] of this.metricTweens.entries()) {
      tween.elapsed += dt
      const progress = Math.min(1, tween.elapsed / tween.duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      tween.el.textContent = tween.format(tween.from + (tween.to - tween.from) * eased)
      if (progress >= 1) {
        tween.el.textContent = tween.format(tween.to)
        this.metricTweens.delete(key)
      }
    }
    if (this.currentState && this.currentMode === 'ended') this.root.querySelector('.run-state')!.textContent = this.i18n.t(this.currentState.phase === 'complete' ? 'results.complete' : this.currentState.phase === 'won' ? 'results.won' : 'results.lost')
  }

  private tweenMetric(slot: string, cardSelector: string, from: number | undefined, to: number, format: (value: number) => string, invertPulse = false): void {
    const el = this.root.querySelector<HTMLElement>(`[data-slot="${slot}"]`)
    if (!el) return
    const card = this.root.querySelector<HTMLElement>(cardSelector)
    if (card && from !== undefined && from !== to && !this.save.data.reducedMotion) {
      const gained = invertPulse ? to < from : to > from
      card.classList.remove('is-pulse-up', 'is-pulse-down')
      void card.offsetWidth
      card.classList.add(gained ? 'is-pulse-up' : 'is-pulse-down')
    }
    if (from === undefined || from === to || this.save.data.reducedMotion) {
      this.metricTweens.delete(slot)
      el.textContent = format(to)
      return
    }
    this.metricTweens.set(slot, { from, to, elapsed: 0, duration: 0.42, format, el })
  }

  private renderState(state: CompanyState, selected: DecisionId, previous?: CompanyState): void {
    const stage = currentStage(state)
    this.setText('[data-slot="quarter"]', `Q${state.quarter}`)
    this.setText('[data-slot="year-quarter"]', `Y${Math.ceil(state.quarter / 4)} · Q${((state.quarter - 1) % 4) + 1}`)
    this.setText('[data-slot="stage"]', this.i18n.t(stage.nameKey))
    this.setText('[data-slot="node"]', stage.node)
    this.tweenMetric('cash', '.cash-card', previous?.cash, state.cash, formatMoney)
    this.tweenMetric('valuation', '.metric-grid .metric-card:nth-child(2)', previous?.valuation, state.valuation, formatMoney)
    this.tweenMetric('share', '.metric-grid .metric-card:nth-child(3)', previous?.marketShare, state.marketShare, value => `${Math.round(value)}%`)
    this.tweenMetric('rival', '.rival-card', previous?.rivalLead, state.rivalLead, value => `${Math.round(value)} pts`, true)
    this.setText('[data-slot="research"]', `${state.research}%`)
    this.setText('[data-slot="capacity"]', `${state.capacity}%`)
    this.setText('[data-slot="quality"]', `${state.quality}%`)
    this.setText('[data-slot="supply"]', `${state.supply}%`)
    this.setText('[data-slot="reputation"]', `${state.reputation}%`)
    this.setText('[data-slot="momentum"]', state.momentum > 0 ? `+${state.momentum}` : '—')
    this.setText('[data-slot="target"]', `${stage.targetShare}% / ${stage.targetResearch}%`)
    this.setText('[data-slot="focus"]', this.i18n.t(stage.challengeKey))
    this.setText('[data-slot="rival-move"]', this.i18n.t(state.rivalMove))
    this.setText('[data-slot="event-title"]', state.pendingEvent ? this.i18n.t(state.pendingEvent.key) : '')
    this.setText('[data-slot="target-share"]', `${state.marketShare}% / ${stage.targetShare}%`)
    this.setText('[data-slot="target-research"]', `${state.research}% / ${stage.targetResearch}%`)
    this.root.querySelector<HTMLElement>('[data-slot="target-share-bar"]')?.style.setProperty('--value', `${Math.min(100, state.marketShare / stage.targetShare * 100)}%`)
    this.root.querySelector<HTMLElement>('[data-slot="target-research-bar"]')?.style.setProperty('--value', `${Math.min(100, state.research / stage.targetResearch * 100)}%`)
    this.renderObjective(state, stage)
    if (state.pendingDesign) {
      const metrics = chipMetrics(state.pendingDesign)
      this.setText('[data-slot="chip-brief"]', this.i18n.t(state.pendingDesign.briefKey))
      for (const [key, value] of Object.entries(metrics)) this.setText(`[data-slot="chip-${key}"]`, String(value))
      this.root.querySelector<HTMLElement>('.chip-warnings')!.textContent = [metrics.power > state.pendingDesign.powerLimit ? this.i18n.t('chip.warning.power') : '', metrics.heat > state.pendingDesign.heatLimit ? this.i18n.t('chip.warning.heat') : '', metrics.cost > state.pendingDesign.budget ? this.i18n.t('chip.warning.cost') : '', metrics.area > state.pendingDesign.areaLimit ? this.i18n.t('chip.warning.area') : ''].filter(Boolean).join(' · ')
      this.root.querySelector<HTMLElement>('.chip-result')!.textContent = metrics.ghz >= state.pendingDesign.ghzTarget && metrics.power <= state.pendingDesign.powerLimit && metrics.heat <= state.pendingDesign.heatLimit && metrics.cost <= state.pendingDesign.budget && metrics.area <= state.pendingDesign.areaLimit ? this.i18n.t('chip.pass') : this.i18n.t('chip.fail')
      this.setText('[data-slot="chip-components"]', state.pendingDesign.components.length > 0 ? state.pendingDesign.components.map(component => this.i18n.t(`chip.component.${component.kind}`)).join(' · ') : this.i18n.t('chip.none'))
      this.renderChipHeadroom(metrics.power, state.pendingDesign.powerLimit, 'power')
      this.renderChipHeadroom(metrics.heat, state.pendingDesign.heatLimit, 'heat')
      this.renderChipHeadroom(metrics.cost, state.pendingDesign.budget, 'cost')
      this.renderChipHeadroom(metrics.area, state.pendingDesign.areaLimit, 'area')
    }
    const healthValues = [state.research, state.capacity, state.quality, state.supply, state.reputation]
    for (const [index, value] of healthValues.entries()) this.root.querySelector<HTMLElement>(`.health-list > div:nth-child(${index + 1}) i`)?.style.setProperty('--value', `${value}%`)
    this.root.querySelector<HTMLElement>('.cash-card')?.classList.toggle('is-danger', state.cash < 3000)
    this.root.querySelector<HTMLElement>('.rival-card')?.classList.toggle('is-danger', state.rivalLead >= 18)
    this.renderStageRail(state)
    this.renderRoadmap(state)
    this.renderChart(state)
    this.renderLogs(state)
    const reasons = this.root.querySelector<HTMLElement>('.reason-list')
    if (reasons) reasons.innerHTML = state.reasons.slice(0, 4).map(reason => `<li>${this.i18n.t(reason)}</li>`).join('')
    const deltas = this.root.querySelector<HTMLElement>('.delta-list')
    if (deltas && previous) {
      const changes = ([['CASH', state.cash - previous.cash], ['SHARE', state.marketShare - previous.marketShare], ['R&D', state.research - previous.research], ['SUPPLY', state.supply - previous.supply]] as const)
        .filter(([, value]) => value !== 0)
        .map(([label, value]) => `<span class="${value > 0 ? 'is-up' : 'is-down'}">${label} ${value > 0 ? '+' : ''}${Math.round(value)}</span>`)
      deltas.innerHTML = changes.join('')
      deltas.classList.remove('is-live')
      void deltas.offsetWidth
      deltas.classList.toggle('is-live', changes.length > 0)
    }
    const rivals = this.root.querySelector<HTMLElement>('.rival-list')
    if (rivals) rivals.innerHTML = [{ name: 'NORTHSTAR', share: state.marketShare, trend: state.momentum }, ...state.rivals].sort((a, b) => b.share - a.share).map(rival => `<li class="${rival.name === 'NORTHSTAR' ? 'is-player' : ''}"><span>${rival.name}</span><i><b style="width:${Math.min(100, rival.share * 2)}%"></b></i><strong>${rival.share}%</strong></li>`).join('')
    const design = this.root.querySelector<HTMLElement>('.mastery-design')
    design?.classList.add('is-visible')
    for (const select of this.root.querySelectorAll<HTMLSelectElement>('[data-product-part]')) select.value = state.productDesign[select.dataset.productPart as ProductDesignPart]
    this.renderDecisionCards(state, selected)
    this.renderAchievements(state, previous)
    for (const [choice, key] of Object.entries(EVENT_DELTAS) as Array<[EventChoiceId, string]>) this.setText(`[data-slot="event-delta-${choice}"]`, this.i18n.t(key))
    const commit = this.root.querySelector<HTMLButtonElement>('[data-action="commit"]')!
    commit.disabled = state.phase !== 'active'
    commit.textContent = this.i18n.t(state.phase === 'active' ? 'hud.commit' : state.phase === 'complete' ? 'results.complete' : state.phase === 'won' ? 'results.won' : 'results.lost')
    for (const button of this.root.querySelectorAll<HTMLButtonElement>('[data-fab-action]')) button.disabled = state.phase !== 'active' || state.fabActionUsed
    this.setText('[data-slot="fab-target"]', this.fabConsoleKey ? this.i18n.t(this.fabConsoleKey) : this.i18n.t('fab.selectStation'))
    this.setText('[data-slot="fab-status"]', state.fabActionUsed ? this.i18n.t('fab.used') : this.i18n.t('fab.ready'))
    this.root.querySelector<HTMLElement>('.run-state')!.textContent = this.i18n.t(state.phase === 'active' ? 'hud.live' : state.phase === 'complete' ? 'results.complete' : state.phase === 'won' ? 'results.won' : 'results.lost')
    if (previous && state.quarter > previous.quarter && this.screen === 'hud') {
      if (!this.save.data.tutorialDone) {
        this.actions.settings({ tutorialDone: true })
        this.root.querySelector<HTMLElement>('.onboarding')?.classList.remove('is-visible')
      }
      this.renderRecap(state, previous)
      this.show('recap')
      return
    }
    if (state.phase === 'complete' && this.screen !== 'completion') {
      this.setText('[data-slot="campaign-score"]', String(state.campaignScore))
      this.show('completion')
    }
    if (state.phase === 'lost' && this.screen !== 'gameover') {
      this.setText('[data-slot="loss-reason"]', this.i18n.t(state.lastEvent))
      this.show('gameover')
    }
    if (state.pendingEvent && this.screen !== 'event') this.show('event')
    if (!state.pendingEvent && state.phase === 'active' && this.screen === 'event') this.show('hud')
  }

  private renderRecap(state: CompanyState, previous: CompanyState): void {
    const impacts = [
      { key: 'cash', label: this.i18n.t('recap.cash'), value: state.cash - previous.cash, format: formatMoneyDelta },
      { key: 'yield', label: this.i18n.t('recap.yield'), value: state.quality - previous.quality, format: (value: number) => `${formatSigned(value)}%` },
      { key: 'share', label: this.i18n.t('recap.share'), value: state.marketShare - previous.marketShare, format: (value: number) => `${formatSigned(value)}%` },
    ]
    for (const impact of impacts) {
      this.setText(`[data-slot="recap-${impact.key}-delta"]`, impact.format(impact.value))
      this.setText(`[data-slot="recap-${impact.key}-from"]`, `${Math.round(impact.key === 'cash' ? previous.cash : impact.key === 'yield' ? previous.quality : previous.marketShare)}${impact.key === 'cash' ? '' : '%'}`)
      this.setText(`[data-slot="recap-${impact.key}-to"]`, `${Math.round(impact.key === 'cash' ? state.cash : impact.key === 'yield' ? state.quality : state.marketShare)}${impact.key === 'cash' ? '' : '%'}`)
      this.root.querySelector<HTMLElement>(`[data-slot="recap-${impact.key}"]`)?.classList.toggle('is-down', impact.value < 0)
      this.root.querySelector<HTMLElement>(`[data-slot="recap-${impact.key}"]`)?.classList.toggle('is-up', impact.value > 0)
    }
    this.setText('[data-slot="recap-quarter"]', `Q${previous.quarter} → Q${state.quarter}`)
    this.setText('[data-slot="recap-event"]', this.i18n.t(state.lastEvent))
  }

  private renderCommitPreview(): void {
    if (!this.currentState) return
    const preview = decisionPreview(this.currentState, this.renderedDecision)
    const values: Array<[string, string]> = [
      ['cash', formatMoneyDelta(preview.cash)],
      ['share', formatSigned(preview.share) + '%'],
      ['research', formatSigned(preview.research) + '%'],
      ['yield', formatSigned(preview.quality) + '%'],
    ]
    for (const [key, value] of values) this.setText(`[data-slot="commit-${key}"]`, value)
    const riskKey = preview.risk === 'cash' ? 'hud.risk.cash' : preview.risk === 'quality' ? 'hud.risk.quality' : 'hud.risk.supply'
    this.setText('[data-slot="commit-risk"]', this.i18n.t(riskKey))
  }

  private renderObjective(state: CompanyState, stage: ReturnType<typeof currentStage>): void {
    const shareProgress = Math.min(1, state.marketShare / stage.targetShare)
    const researchProgress = Math.min(1, state.research / stage.targetResearch)
    const progress = Math.round(Math.min(shareProgress, researchProgress) * 100)
    const leadMetric = researchProgress <= shareProgress ? this.i18n.t('metric.research') : this.i18n.t('metric.share')
    const leadTarget = researchProgress <= shareProgress ? stage.targetResearch : stage.targetShare
    const recommendation = researchProgress <= shareProgress
      ? (state.cash < 4500 ? 'hud.recommendResearchCash' : 'hud.recommendResearch')
      : state.supply < 45
        ? 'hud.recommendSupply'
        : 'hud.recommendShare'
    this.setText('[data-slot="objective-title"]', `${this.i18n.t('hud.objectiveReach')} ${leadTarget}% ${leadMetric} ${this.i18n.t('hud.objectiveUnlock')} ${stage.node}`)
    this.setText('[data-slot="objective-recommendation"]', this.i18n.t(recommendation))
    this.setText('[data-slot="objective-progress"]', `${progress}%`)
    this.setText('[data-slot="objective-metrics"]', `${this.i18n.t('metric.share')} ${state.marketShare}% / ${stage.targetShare}% · ${this.i18n.t('metric.research')} ${state.research}% / ${stage.targetResearch}%`)
    this.root.querySelector<HTMLElement>('[data-slot="objective-bar"]')?.style.setProperty('--value', `${progress}%`)
  }

  private renderDecisionCards(state: CompanyState, selected: DecisionId): void {
    const rail = this.root.querySelector<HTMLElement>('.decision-cards')
    if (!rail) return
    const options = availableDecisions(state)
    const active = options.includes(selected) ? selected : options[0]
    this.renderedDecision = active
    const signature = `${state.quarter}:${options.join(',')}:${state.phase}`
    const entering = signature !== this.lastDecisionSignature
    this.lastDecisionSignature = signature
    rail.innerHTML = options.map((id, index) => {
      const decision = DECISIONS.find(item => item.id === id)!
      const preview = decisionPreview(state, id)
      const pro = preview.cash >= 0 ? `${this.i18n.t('hud.previewCash')} ${formatMoneyDelta(preview.cash)}` : `${this.i18n.t('hud.previewShare')} ${formatSigned(preview.share)}%`
      const con = preview.risk === 'cash' ? this.i18n.t('hud.risk.cash') : preview.risk === 'quality' ? this.i18n.t('hud.risk.quality') : this.i18n.t('hud.risk.supply')
      return `<button data-nav class="decision-card ${id === active ? 'is-selected' : ''} ${entering ? 'is-entering' : ''}" data-decision="${id}" aria-pressed="${id === active}" style="--decision-accent:${decision.color};--card-index:${index}"><span class="decision-index">0${index + 1}</span><strong>${this.i18n.t(decision.titleKey)}</strong><small>${this.i18n.t(decision.copyKey)}</small><div class="decision-best-for"><span>${this.i18n.t('hud.bestFor')}</span><b>${this.i18n.t(DECISION_BEST_FOR[id])}</b></div><div class="decision-design">${this.i18n.t(`decision.${id}.design`)}</div><div class="decision-preview"><span>${this.i18n.t('hud.previewCash')} ${formatMoneyDelta(preview.cash)}</span><span>${this.i18n.t('hud.previewShare')} ${formatSigned(preview.share)}%</span><span>${this.i18n.t('hud.previewResearch')} ${formatSigned(preview.research)}%</span></div><div class="decision-tradeoff"><b>${this.i18n.t('hud.pro')} ${pro}</b><em>${this.i18n.t('hud.con')} ${con}</em></div><i></i></button>`
    }).join('')
  }

  private renderAchievements(state: CompanyState, previous?: CompanyState): void {
    const node = this.root.querySelector<HTMLElement>('[data-slot="achievements"]')
    if (!node) return
    const before = new Set((previous ? achievements(previous) : []).filter(item => item.unlocked).map(item => item.id))
    node.innerHTML = achievements(state).map(item => `<span class="achievement ${item.unlocked ? 'is-unlocked' : ''} ${item.unlocked && !before.has(item.id) ? 'is-new' : ''}" title="${this.i18n.t(item.key)}"><b>${item.value}</b><small>${this.i18n.t(item.key)}</small></span>`).join('')
  }

  private renderStageRail(state: CompanyState): void {
    const rail = this.root.querySelector<HTMLElement>('.stage-rail')
    if (!rail) return
    rail.innerHTML = STAGES.map((stage, index) => `<div class="stage-node ${index < state.stageIndex ? 'is-done' : ''} ${index === state.stageIndex ? 'is-current' : ''}" style="--accent:${stage.accent}"><span>${index + 1}</span><b>${this.i18n.t(stage.nameKey)}</b><small>${stage.node}</small></div>`).join('')
  }

  private renderRoadmap(state: CompanyState): void {
    const timeline = this.root.querySelector<HTMLElement>('.roadmap-timeline')
    if (!timeline) return
    timeline.innerHTML = Array.from({ length: 32 }, (_, index) => {
      const quarter = index + 1
      const stageIndex = Math.max(0, STAGES.findIndex((_, candidateIndex) => quarter < (STAGES[candidateIndex + 1]?.startQuarter ?? 33)))
      const stage = STAGES[stageIndex]
      const marker = quarter % 4 === 0 ? `<b>${this.i18n.t('roadmap.challenge')}</b>` : ''
      return `<div class="roadmap-quarter ${quarter < state.quarter ? 'is-done' : quarter === state.quarter ? 'is-current' : ''}" style="--accent:${stage.accent}"><span>Q${quarter}</span>${marker}<small>${this.i18n.t(stage.nameKey)}</small></div>`
    }).join('')
  }

  private renderTutorialCopy(): void {
    const step = this.tutorialStep + 1
    this.setText('[data-slot="tutorial-step"]', this.i18n.t(`tutorial.step${step}`))
    this.setText('[data-slot="tutorial-title"]', this.i18n.t(`tutorial.title${step}`))
    this.setText('[data-slot="tutorial-copy"]', this.i18n.t(`tutorial.copy${step}`))
    this.setText('[data-slot="tutorial-next"]', this.i18n.t('tutorial.next'))
  }

  private renderChart(state: CompanyState): void {
    const chart = this.root.querySelector<HTMLElement>('.share-chart')!
    const max = Math.max(20, ...state.history)
    chart.innerHTML = state.history.map((value, index) => `<i style="height:${Math.max(10, (value / max) * 100)}%;opacity:${0.35 + index / state.history.length * 0.65}" title="${value}%"></i>`).join('')
  }

  private renderLogs(state: CompanyState): void {
    const log = this.root.querySelector<HTMLElement>('.event-log')
    if (!log) return
    log.innerHTML = state.logs.map((key, index) => `<li class="${index === 0 ? 'is-new' : ''}"><span>${String(index + 1).padStart(2, '0')}</span><p>${this.i18n.t(key)}</p></li>`).join('')
  }

  private renderChipHeadroom(value: number, limit: number, key: string): void {
    const remaining = limit - value
    const node = this.root.querySelector<HTMLElement>(`[data-slot="chip-headroom-${key}"]`)
    if (!node) return
    node.textContent = `${remaining >= 0 ? '+' : ''}${Math.round(remaining)} / ${Math.round(limit)}`
    node.classList.toggle('is-over', remaining < 0)
  }

  private onClick(event: MouseEvent): void {
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-action], [data-decision], [data-value], [data-setting], [data-page], [data-chip-kind], [data-fab-action], [data-fab-station]')
    if (!target) return
    if (target.dataset.fabStation) {
      this.fabConsoleKey = target.dataset.fabStation
      this.tutorialStep = Math.max(this.tutorialStep, 2)
      this.root.dataset.tutorialStep = String(this.tutorialStep + 1)
      if (!this.save.data.tutorialDone) this.renderTutorialCopy()
      if (window.matchMedia('(max-width: 800px)').matches) {
        this.setHudPage(1)
        this.hideFabConsole()
      } else {
        this.showFabConsole(target.dataset.fabStation)
      }
      return
    }
    if (target.dataset.page) {
      this.setHudPage(Number(target.dataset.page))
      return
    }
    const decision = target.dataset.decision as DecisionId | undefined
    if (decision) {
      this.tutorialStep = Math.max(this.tutorialStep, 1)
      this.root.dataset.tutorialStep = String(this.tutorialStep + 1)
      if (!this.save.data.tutorialDone) this.renderTutorialCopy()
      this.actions.selectDecision(decision)
      return
    }
    const value = target.dataset.value
    const setting = target.dataset.setting ?? target.parentElement?.dataset.setting
    if (value && (setting === 'quality' || setting === 'locale')) {
      this.actions.settings({ [setting]: value } as Partial<SaveData>)
      return
    }
    if (setting === 'reducedMotion') {
      this.actions.settings({ reducedMotion: !this.save.data.reducedMotion })
      return
    }
    const fabAction = target.dataset.fabAction as FabActionId | undefined
    if (fabAction) {
      this.actions.fabAction(fabAction)
      this.hideFabConsole()
      return
    }
    if (target.dataset.action === 'fab-dismiss') {
      this.hideFabConsole()
      return
    }
    if (target.dataset.action === 'chip-collapse') {
      this.root.querySelector<HTMLElement>('.design-bay-copy')?.classList.toggle('is-collapsed')
      return
    }
    const chipKind = target.dataset.chipKind as ChipComponentKind | undefined
    if (chipKind) {
      this.actions.addChipComponent(chipKind)
      return
    }
    const action = target.dataset.action
    if (action === 'play') { this.actions.play(); this.show('hud') }
    else if (action === 'fab-toggle') this.toggleFabConsole()
    else if (action === 'tutorial-next') {
      this.tutorialStep = Math.min(2, this.tutorialStep + 1)
      this.show('hud')
    }
    else if (action === 'resume-run') this.actions.resumeRun()
    else if (action === 'event-choice' && target.dataset.choice) this.actions.resolveEvent(target.dataset.choice as EventChoiceId)
    else if (action === 'chip-remove') this.actions.removeChipComponent()
    else if (action === 'chip-submit') this.actions.resolveChipChallenge()
    else if (action === 'roadmap') this.show('roadmap')
    else if (action === 'back-hud') this.show('hud')
    else if (action === 'pause') { this.actions.pause(); this.show('pause') }
    else if (action === 'resume') { this.actions.resume(); this.show('hud') }
    else if (action === 'commit') {
      this.renderCommitPreview()
      this.show('confirm')
    }
    else if (action === 'confirm-commit') {
      this.show('hud')
      this.actions.commit()
    }
    else if (action === 'cancel-commit') this.show('hud')
    else if (action === 'continue-recap') {
      if (!this.currentState) return
      if (this.currentState.phase === 'complete') this.show('completion')
      else if (this.currentState.phase === 'lost') this.show('gameover')
      else if (this.currentState.pendingEvent) this.show('event')
      else this.show('hud')
    }
    else if (action === 'freeplay') this.actions.continueFreePlay()
    else if (action === 'mastery' && target.dataset.branch) this.actions.startMastery(target.dataset.branch as MasteryBranch)
    else if (action === 'quit') { this.actions.quit(); this.show('title') }
    else if (action === 'reset' || action === 'retry') { this.actions.reset(); this.show('hud') }
    else if (action === 'settings') { this.previousScreen = this.screen; this.show('settings') }
    else if (action === 'back') this.show(this.previousScreen)
  }

  private onPointerDown(event: PointerEvent): void {
    if (this.screen === 'hud') this.swipeStartX = event.clientX
  }

  private onPointerUp(event: PointerEvent): void {
    if (!this.swipeStartX || this.screen !== 'hud') return
    const delta = event.clientX - this.swipeStartX
    this.swipeStartX = 0
    if (Math.abs(delta) < 48) return
    this.setHudPage(this.hudPage + (delta < 0 ? 1 : -1))
  }

  private setHudPage(page: number): void {
    this.hudPage = Math.max(0, Math.min(2, page))
    if (this.hudPage !== 1) this.hideFabConsole()
    const pages = this.root.querySelector<HTMLElement>('.command-pages')
    if (pages) {
      pages.dataset.page = String(this.hudPage)
      pages.style.transform = window.matchMedia('(max-width: 800px)').matches ? `translateX(-${this.hudPage * 33.333333}%)` : ''
    }
    for (const button of this.root.querySelectorAll<HTMLButtonElement>('[data-page]')) button.setAttribute('aria-pressed', String(Number(button.dataset.page) === this.hudPage))
  }

  private onInput(event: Event): void {
    const input = event.target as HTMLInputElement
    const product = event.target instanceof HTMLSelectElement ? event.target : undefined
    if (product?.dataset.productPart) { this.actions.setProductDesign(product.dataset.productPart as ProductDesignPart, product.value); return }
    if (input.type === 'range') this.actions.settings({ [input.name]: Number(input.value) } as Partial<SaveData>)
  }

  private onKey(event: KeyboardEvent): void {
    if (event.code !== 'Escape' || this.screen === 'title' || this.screen === 'boot') return
    if (this.screen === 'settings') { this.input.consume('pause'); this.show(this.previousScreen); return }
    if (this.screen === 'confirm') { this.show('hud'); return }
    if (this.screen === 'pause') { this.actions.resume(); this.show('hud') }
  }

  refreshSettings(): void {
    const d = this.save.data
    for (const name of ['musicVolume', 'sfxVolume', 'sensitivity']) {
      const input = this.root.querySelector<HTMLInputElement>(`[name="${name}"]`)
      if (input) input.value = String(d[name as keyof SaveData])
    }
    for (const button of this.root.querySelectorAll<HTMLButtonElement>('.seg button')) {
      const key = button.parentElement?.dataset.setting as 'quality' | 'locale'
      button.setAttribute('aria-pressed', String(button.dataset.value === (key === 'quality' ? d.quality : this.i18n.locale)))
    }
    const reduced = this.root.querySelector<HTMLButtonElement>('[data-setting="reducedMotion"]')
    reduced?.setAttribute('aria-pressed', String(d.reducedMotion))
    this.root.dataset.reducedMotion = String(d.reducedMotion)
  }

  private translate(): void {
    for (const element of this.root.querySelectorAll<HTMLElement>('[data-i18n]')) element.textContent = this.i18n.t(element.dataset.i18n!)
    document.title = this.i18n.t('game.title')
    this.refreshSettings()
    if (this.currentState) this.renderState(this.currentState, this.renderedDecision)
  }

  private setText(selector: string, value: string): void {
    const element = this.root.querySelector<HTMLElement>(selector)
    if (element && element.textContent !== value) element.textContent = value
  }

  private template(): string {
    return /* html */ `
<section class="screen screen-boot is-active" data-screen="boot"><div class="boot-mark">SC</div><div class="boot-logo" data-i18n="game.title"></div><div class="boot-bar"><i></i></div><div class="boot-label" data-i18n="boot.loading"></div></section>
<section class="screen screen-title" data-screen="title"><div class="title-grid"></div><div class="title-block"><div class="brand-lockup"><span class="brand-mark">SC</span><div><h1 data-i18n="game.title"></h1><small data-i18n="game.kicker"></small></div></div><p class="tagline" data-i18n="game.tagline"></p><p class="title-stage"></p><nav class="menu"><button data-nav class="btn btn-primary" data-action="play" data-i18n="menu.start"></button><button data-nav class="btn" data-action="resume-run" data-i18n="menu.resumeRun"></button><button data-nav class="btn" data-action="settings" data-i18n="menu.settings"></button></nav></div><div class="title-note" data-i18n="title.note"></div><footer class="bottom-bar"><span data-i18n="title.footer"></span><span>v0.1 / COMMAND BUILD</span></footer></section>
<section class="screen screen-hud" data-screen="hud"><div class="onboarding"><span class="eyebrow" data-slot="tutorial-step"></span><h3 data-slot="tutorial-title"></h3><p data-slot="tutorial-copy"></p><button data-nav class="btn btn-primary" data-action="tutorial-next" data-slot="tutorial-next"></button></div><div class="telemetry"><div class="telemetry-brand"><span class="brand-mark small">SC</span><div><b data-i18n="game.title"></b><small data-i18n="hud.command"></small></div></div><div class="telemetry-item"><span data-i18n="hud.quarter"></span><b data-slot="year-quarter"></b></div><div class="telemetry-item"><span data-i18n="hud.stage"></span><b data-slot="stage"></b></div><div class="telemetry-item"><span data-i18n="hud.node"></span><b data-slot="node"></b></div><button class="icon-btn" data-action="roadmap" data-i18n="hud.roadmap"></button><button class="icon-btn" data-action="pause" data-i18n="menu.pause"></button></div><main class="command-layout"><nav class="page-tabs" aria-label="HUD pages"><button data-nav data-page="0" aria-pressed="true"><span class="tab-icon" aria-hidden="true">◇</span><span data-i18n="hud.choose"></span></button><button data-nav data-page="1" aria-pressed="false"><span class="tab-icon" aria-hidden="true">▥</span><span data-i18n="hud.liveFabrication"></span></button><button data-nav data-page="2" aria-pressed="false"><span class="tab-icon" aria-hidden="true">▤</span><span data-i18n="hud.operatingProfile"></span></button></nav><div class="command-pages" data-page="0"><div class="hud-page" data-hud-page="0"><aside class="decision-rail"><div class="eyebrow" data-i18n="hud.nextDecision"></div><h2 data-i18n="hud.choose"></h2><p class="rail-copy" data-i18n="hud.chooseCopy"></p><div class="decision-cards" aria-label="Quarterly strategy options"></div><button data-nav class="btn btn-commit" data-action="commit"></button><div class="selection-help" data-i18n="hud.selectionHelp"></div></aside></div><div class="hud-page" data-hud-page="1"><section class="factory-view"><div class="view-label"><span class="signal-dot"></span><span data-i18n="hud.liveFabrication"></span><b data-slot="node"></b></div><div class="factory-crosshair"></div><div class="notice"></div><button class="fab-toggle" data-action="fab-toggle" aria-expanded="false" data-i18n="fab.toggle">FAB</button><nav class="fab-stations" aria-label="Fab stations"><button class="fab-station" data-fab-station="fab.machine" aria-label="Inspect CELL 01"><i class="fab-hotspot" aria-hidden="true"></i><span>CELL 01</span></button><button class="fab-station" data-fab-station="fab.wafer" aria-label="Inspect WAFER GATE"><i class="fab-hotspot" aria-hidden="true"></i><span>WAFER GATE</span></button><button class="fab-station" data-fab-station="fab.conveyor" aria-label="Inspect LINE CONTROL"><i class="fab-hotspot" aria-hidden="true"></i><span>LINE CONTROL</span></button></nav><div class="fab-console" aria-hidden="true"><div><span class="eyebrow" data-i18n="fab.console"></span><b data-slot="fab-target"></b><small data-slot="fab-status"></small></div><button data-action="fab-dismiss" aria-label="Close">×</button><nav><button data-fab-action="calibrate" data-i18n="fab.calibrate"></button><button data-fab-action="reroute" data-i18n="fab.reroute"></button><button data-fab-action="expedite" data-i18n="fab.expedite"></button></nav></div><div class="factory-caption"><span data-i18n="hud.floor"></span><b data-i18n="hud.floorName"></b><small data-i18n="hud.floorStatus"></small></div></section></div><div class="hud-page" data-hud-page="2"><aside class="market-rail"><div class="panel rival-panel"><div class="panel-head"><div><span class="eyebrow" data-i18n="hud.competition"></span><b data-i18n="hud.marketShareBoard"></b></div></div><ul class="rival-list"></ul></div><div class="metric-grid"><div class="metric-card cash-card"><span data-i18n="metric.cash"></span><strong data-slot="cash"></strong><small data-i18n="metric.cashSub"></small></div><div class="metric-card"><span data-i18n="metric.valuation"></span><strong data-slot="valuation"></strong><small data-i18n="metric.valuationSub"></small></div><div class="metric-card"><span data-i18n="metric.share"></span><strong data-slot="share"></strong><small data-i18n="metric.shareSub"></small></div><div class="metric-card rival-card"><span data-i18n="metric.rival"></span><strong data-slot="rival"></strong><small data-i18n="metric.rivalSub"></small></div></div><div class="panel chart-panel"><div class="panel-head"><div><span class="eyebrow" data-i18n="hud.marketPulse"></span><b data-i18n="hud.shareHistory"></b></div><span data-slot="momentum"></span></div><div class="share-chart"></div><div class="chart-foot"><span data-i18n="chart.past"></span><span data-i18n="chart.now"></span></div></div><div class="panel operation-panel"><div class="panel-head"><div><span class="eyebrow" data-i18n="hud.operatingProfile"></span><b data-i18n="hud.lineHealth"></b></div><span class="target-label"><span data-i18n="hud.nextTarget"></span> <b data-slot="target"></b></span></div><div class="health-list"><div><span data-i18n="metric.research"></span><i><b data-slot="research"></b></i></div><div><span data-i18n="metric.capacity"></span><i><b data-slot="capacity"></b></i></div><div><span data-i18n="metric.quality"></span><i><b data-slot="quality"></b></i></div><div><span data-i18n="metric.supply"></span><i><b data-slot="supply"></b></i></div><div><span data-i18n="metric.reputation"></span><i><b data-slot="reputation"></b></i></div></div></div></aside></div></div></main><section class="bottom-command"><div class="objective-strip" aria-live="polite"><div class="objective-copy"><span class="eyebrow" data-i18n="hud.objective"></span><strong data-slot="objective-title"></strong><small data-slot="objective-recommendation"></small></div><div class="objective-progress"><div><span data-i18n="hud.objectiveProgress"></span><b data-slot="objective-progress"></b></div><i><b data-slot="objective-bar"></b></i><small data-slot="objective-metrics"></small></div></div><div class="focus-strip"><span class="eyebrow" data-i18n="hud.focus"></span><b data-slot="focus"></b><small><span data-i18n="hud.rivalMove"></span> <em data-slot="rival-move"></em></small><ul class="reason-list"></ul><div class="delta-list" aria-live="polite"></div><div class="target-progress"><div><span data-i18n="metric.share"></span><b data-slot="target-share"></b><i data-slot="target-share-bar"></i></div><div><span data-i18n="metric.research"></span><b data-slot="target-research"></b><i data-slot="target-research-bar"></i></div></div><div class="achievement-strip" data-slot="achievements" aria-label="Achievements"></div><div class="stage-progress"><span class="eyebrow" data-i18n="hud.stageProgress"></span><div class="stage-rail"></div></div></div><div class="run-state"></div></section></section>
<section class="screen screen-roadmap screen-modal" data-screen="roadmap"><div class="modal modal-wide roadmap-modal"><span class="eyebrow" data-i18n="roadmap.eyebrow"></span><h2 data-i18n="roadmap.title"></h2><p data-i18n="roadmap.copy"></p><div class="roadmap-timeline"></div><button data-nav class="btn" data-action="back-hud" data-i18n="menu.back"></button></div></section>
<section class="screen screen-event" data-screen="event"><div class="modal event-modal"><span class="eyebrow" data-i18n="event.eyebrow"></span><h2 data-slot="event-title"></h2><p data-i18n="event.copy"></p><nav class="menu"><button data-nav class="btn" data-action="event-choice" data-choice="choice-a"><span data-i18n="event.choiceA"></span><small data-slot="event-delta-choice-a"></small></button><button data-nav class="btn" data-action="event-choice" data-choice="choice-b"><span data-i18n="event.choiceB"></span><small data-slot="event-delta-choice-b"></small></button><button data-nav class="btn" data-action="event-choice" data-choice="choice-c"><span data-i18n="event.choiceC"></span><small data-slot="event-delta-choice-c"></small></button></nav></div></section>
<section class="screen screen-recap screen-modal" data-screen="recap"><div class="modal modal-wide recap-modal"><span class="eyebrow" data-i18n="recap.eyebrow"></span><h2 data-i18n="recap.title"></h2><p><span data-i18n="recap.quarterLabel"></span> <b data-slot="recap-quarter"></b></p><div class="recap-impact-grid"><article data-slot="recap-cash"><span data-i18n="recap.cash"></span><strong data-slot="recap-cash-delta">—</strong><small><b data-slot="recap-cash-from"></b> → <b data-slot="recap-cash-to"></b></small></article><article data-slot="recap-yield"><span data-i18n="recap.yield"></span><strong data-slot="recap-yield-delta">—</strong><small><b data-slot="recap-yield-from"></b> → <b data-slot="recap-yield-to"></b></small></article><article data-slot="recap-share"><span data-i18n="recap.share"></span><strong data-slot="recap-share-delta">—</strong><small><b data-slot="recap-share-from"></b> → <b data-slot="recap-share-to"></b></small></article></div><div class="recap-event"><span class="eyebrow" data-i18n="recap.event"></span><b data-slot="recap-event"></b></div><button data-nav class="btn btn-primary" data-action="continue-recap" data-i18n="recap.continue"></button></div></section>
<section class="screen screen-confirm screen-modal" data-screen="confirm"><div class="modal modal-wide commit-preview-modal"><span class="eyebrow" data-i18n="commitPreview.eyebrow"></span><h2 data-i18n="commitPreview.title"></h2><p data-i18n="commitPreview.copy"></p><div class="commit-preview-grid"><article><span data-i18n="commitPreview.cash"></span><strong data-slot="commit-cash">—</strong></article><article><span data-i18n="commitPreview.share"></span><strong data-slot="commit-share">—</strong></article><article><span data-i18n="commitPreview.research"></span><strong data-slot="commit-research">—</strong></article><article><span data-i18n="commitPreview.yield"></span><strong data-slot="commit-yield">—</strong></article></div><div class="commit-preview-risk"><span data-i18n="commitPreview.risk"></span><b data-slot="commit-risk">—</b></div><nav class="menu"><button data-nav class="btn btn-primary" data-action="confirm-commit" data-i18n="commitPreview.confirm"></button><button data-nav class="btn" data-action="cancel-commit" data-i18n="commitPreview.cancel"></button></nav></div></section>
<section class="screen screen-completion screen-modal" data-screen="completion"><div class="modal modal-wide completion-modal"><span class="eyebrow" data-i18n="results.eyebrow"></span><h2 data-i18n="results.complete"></h2><p data-i18n="results.completeCopy"></p><div class="campaign-score"><span data-i18n="results.score"></span><strong data-slot="campaign-score">0</strong></div><nav class="menu"><button data-nav class="btn btn-primary" data-action="freeplay" data-i18n="results.freeplay"></button><button data-nav class="btn" data-action="mastery" data-branch="gpu" data-i18n="mastery.gpu"></button><button data-nav class="btn" data-action="mastery" data-branch="cpu" data-i18n="mastery.cpu"></button><button data-nav class="btn" data-action="mastery" data-branch="motherboard" data-i18n="mastery.motherboard"></button><button data-nav class="btn" data-action="mastery" data-branch="ai" data-i18n="mastery.ai"></button></nav></div></section>
<section class="screen screen-gameover screen-modal" data-screen="gameover"><div class="modal"><span class="eyebrow" data-i18n="results.eyebrow"></span><h2 data-i18n="results.lost"></h2><p data-i18n="results.lossCopy"></p><div class="loss-reason"><span data-i18n="results.killedBy"></span><strong data-slot="loss-reason"></strong></div><nav class="menu"><button data-nav class="btn btn-primary" data-action="retry" data-i18n="results.retry"></button><button data-nav class="btn" data-action="quit" data-i18n="menu.quit"></button></nav></div></section>
<section class="screen screen-pause screen-modal" data-screen="pause"><div class="modal"><span class="eyebrow" data-i18n="hud.command"></span><h2 data-i18n="pause.title"></h2><p data-i18n="pause.copy"></p><nav class="menu"><button data-nav class="btn btn-primary" data-action="resume" data-i18n="menu.resume"></button><button data-nav class="btn" data-action="settings" data-i18n="menu.settings"></button><button data-nav class="btn" data-action="quit" data-i18n="menu.quit"></button></nav></div></section>
<section class="screen screen-settings screen-modal" data-screen="settings"><div class="modal modal-wide"><span class="eyebrow" data-i18n="settings.eyebrow"></span><h2 data-i18n="settings.title"></h2><div class="settings-grid"><label><span data-i18n="settings.music"></span><input data-nav type="range" name="musicVolume" min="0" max="1" step="0.05"></label><label><span data-i18n="settings.sfx"></span><input data-nav type="range" name="sfxVolume" min="0" max="1" step="0.05"></label><label><span data-i18n="settings.quality"></span><div class="seg" data-setting="quality"><button data-nav data-value="low" data-i18n="settings.low"></button><button data-nav data-value="medium" data-i18n="settings.medium"></button><button data-nav data-value="high" data-i18n="settings.high"></button></div></label><label><span data-i18n="settings.motion"></span><button data-nav class="toggle" data-setting="reducedMotion" aria-pressed="false"><i></i></button></label><label><span data-i18n="settings.language"></span><div class="seg" data-setting="locale"><button data-nav data-value="en">EN</button><button data-nav data-value="zh-CN">中文</button></div></label></div><button data-nav class="btn" data-action="back" data-i18n="menu.back"></button></div></section>`
  }
}
