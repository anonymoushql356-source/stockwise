import type { Quality } from '../engine/save'
import type { Renderer } from '../engine/renderer'
import { commitQuarter, createCompany, currentStage, resolveEvent, setProductDesign, type CompanyState, type DecisionId, type EventChoiceId, type MasteryBranch, type ProductDesignPart } from './ceo-rules'
import { CeoWorld } from './ceo-world'

export type CeoGameHooks = {
  changed(state: CompanyState): void
  notice(key: string): void
}

export type CeoMode = 'attract' | 'playing' | 'paused' | 'ended'

export class CeoGame {
  mode: CeoMode = 'attract'
  state: CompanyState = createCompany()
  selectedDecision: DecisionId = 'precision'
  reducedMotion = false
  private readonly world: CeoWorld
  private time = 0

  constructor(
    private readonly renderer: Renderer,
    private readonly hooks: CeoGameHooks,
  ) {
    this.world = new CeoWorld()
    this.world.setStage(this.state.stageIndex, currentStage(this.state).accent)
    this.renderer.canvas.addEventListener('click', event => {
      if (this.mode !== 'playing') return
      const key = this.world.inspect(event.clientX, event.clientY, this.renderer.canvas.getBoundingClientRect())
      if (key) this.hooks.notice(key)
    })
  }

  start(): void {
    this.state = createCompany()
    this.selectedDecision = 'precision'
    this.mode = 'playing'
    this.world.setStage(0, currentStage(this.state).accent)
    this.hooks.changed(this.state)
    this.hooks.notice('event.opening')
  }

  resumeSaved(raw: string): void {
    try {
      const parsed = JSON.parse(raw) as CompanyState
      const numericKeys: Array<keyof CompanyState> = ['quarter', 'stageIndex', 'cash', 'valuation', 'reputation', 'research', 'capacity', 'quality', 'supply', 'marketShare', 'momentum', 'rivalLead']
      const validNumbers = numericKeys.every(key => typeof parsed?.[key] === 'number' && Number.isFinite(parsed[key] as number))
      const validDesign = !!parsed?.productDesign && ['architecture', 'memory', 'power', 'cooling', 'node', 'packaging'].every(key => typeof parsed.productDesign[key as keyof typeof parsed.productDesign] === 'string')
      const validEvent = !parsed?.pendingEvent || (typeof parsed.pendingEvent.key === 'string' && Array.isArray(parsed.pendingEvent.choices) && parsed.pendingEvent.choices.length > 0)
      if (!parsed || parsed.phase !== 'active' || !validNumbers || !validDesign || !validEvent || !Array.isArray(parsed.rivals) || !Array.isArray(parsed.logs) || !Array.isArray(parsed.history) || parsed.stageIndex < 0 || parsed.stageIndex >= 5 || parsed.quarter < 1) return
      this.state = structuredClone(parsed)
      this.mode = 'playing'
      this.selectedDecision = 'precision'
      this.world.setStage(this.state.stageIndex, currentStage(this.state).accent)
      this.hooks.changed(this.state)
      this.hooks.notice('event.resume')
    } catch {
      // Corrupt resume data is ignored; a fresh company remains available.
    }
  }

  pause(): void {
    if (this.mode === 'playing') this.mode = 'paused'
  }

  resume(): void {
    if (this.mode === 'paused') this.mode = 'playing'
  }

  toTitle(): void {
    this.mode = 'attract'
  }

  setQuality(quality: Quality): void {
    this.renderer.applyQuality(quality)
  }

  selectDecision(decision: DecisionId): void {
    if (this.mode !== 'playing') return
    this.selectedDecision = decision
    this.hooks.changed(this.state)
  }

  commit(): void {
    if (this.mode !== 'playing') return
    const result = commitQuarter(this.state, this.selectedDecision)
    this.state = result.state
    this.world.setStage(this.state.stageIndex, currentStage(this.state).accent)
    if (result.stageAdvanced) this.hooks.notice(result.eventKey)
    else this.hooks.notice(result.eventKey)
    if (this.state.phase !== 'active') this.mode = 'ended'
    this.hooks.changed(this.state)
  }

  continueFreePlay(): void {
    if (this.state.phase !== 'complete') return
    this.state = { ...this.state, phase: 'active', campaignMode: 'freeplay' }
    this.mode = 'playing'
    this.hooks.changed(this.state)
    this.hooks.notice('event.freeplay')
  }

  startMastery(branch: MasteryBranch): void {
    if (this.state.phase !== 'complete') return
    this.state = { ...this.state, phase: 'active', campaignMode: 'mastery', masteryBranch: branch }
    this.mode = 'playing'
    this.hooks.changed(this.state)
    this.hooks.notice(`event.mastery.${branch}`)
  }

  setProductDesign(part: ProductDesignPart, value: string): void {
    if (this.mode !== 'playing' || this.state.campaignMode !== 'mastery') return
    this.state = setProductDesign(this.state, part, value)
    this.hooks.changed(this.state)
  }

  resolveEvent(choice: EventChoiceId): void {
    if (this.mode !== 'playing') return
    this.state = resolveEvent(this.state, choice)
    if (this.state.phase !== 'active') this.mode = 'ended'
    this.hooks.changed(this.state)
    this.hooks.notice(this.state.lastEvent)
  }

  step(dt: number): void {
    if (this.mode === 'playing') this.time += dt
    this.world.update(dt, this.mode === 'attract', this.state.momentum / 4)
  }

  render(_alpha: number, _frameSeconds: number): void {
    this.renderer.render(this.world.scene, this.world.camera)
  }

  get activity(): number {
    return this.time
  }
}
