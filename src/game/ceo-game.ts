import type { Quality } from '../engine/save'
import type { Renderer } from '../engine/renderer'
import { addChipComponent, applyFabAction, availableDecisions, commitQuarter, createCompany, currentStage, removeLastChipComponent, resolveChipChallenge, resolveEvent, setProductDesign, type ChipComponentKind, type CompanyState, type DecisionId, type EventChoiceId, type FabActionId, type MasteryBranch, type ProductDesignPart } from './ceo-rules'
import { CeoWorld } from './ceo-world'

export type CeoGameHooks = {
  changed(state: CompanyState): void
  notice(key: string): void
  inspected?(key: string): void
}

export type CeoMode = 'attract' | 'playing' | 'paused' | 'ended'

export class CeoGame {
  mode: CeoMode = 'attract'
  state: CompanyState = createCompany()
  selectedDecision: DecisionId = 'precision'
  reducedMotion = false
  private readonly world: CeoWorld
  private time = 0
  private designPointerX?: number

  constructor(
    private readonly renderer: Renderer,
    private readonly hooks: CeoGameHooks,
  ) {
    this.world = new CeoWorld()
    this.world.setStage(this.state.stageIndex, currentStage(this.state).accent)
    this.renderer.canvas.addEventListener('click', event => {
      if (this.mode !== 'playing') return
      const key = this.world.inspect(event.clientX, event.clientY, this.renderer.canvas.getBoundingClientRect())
      if (key) {
        this.world.triggerPulse(0.45)
        this.hooks.inspected?.(key)
        this.hooks.notice(key)
      }
    })
    this.renderer.canvas.addEventListener('pointerdown', event => {
      if (this.state.pendingDesign) this.designPointerX = event.clientX
    })
    this.renderer.canvas.addEventListener('pointermove', event => {
      if (this.state.pendingDesign && this.designPointerX !== undefined) {
        this.world.rotateDesign(event.clientX - this.designPointerX)
        this.designPointerX = event.clientX
      }
    })
    this.renderer.canvas.addEventListener('pointerup', () => { this.designPointerX = undefined })
    this.renderer.canvas.addEventListener('pointercancel', () => { this.designPointerX = undefined })
  }

  start(): void {
    this.state = createCompany()
    this.selectedDecision = 'precision'
    this.mode = 'playing'
    this.world.setStage(0, currentStage(this.state).accent)
    this.world.triggerPulse(0.9)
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
      const validChallenge = !parsed?.pendingDesign || (typeof parsed.pendingDesign.key === 'string' && typeof parsed.pendingDesign.briefKey === 'string' && [parsed.pendingDesign.quarter, parsed.pendingDesign.budget, parsed.pendingDesign.areaLimit, parsed.pendingDesign.powerLimit, parsed.pendingDesign.heatLimit, parsed.pendingDesign.ghzTarget].every(value => typeof value === 'number' && Number.isFinite(value)) && Array.isArray(parsed.pendingDesign.components))
      if (!parsed || parsed.phase !== 'active' || !validNumbers || !validDesign || !validEvent || !validChallenge || !Array.isArray(parsed.rivals) || !Array.isArray(parsed.logs) || !Array.isArray(parsed.history) || parsed.stageIndex < 0 || parsed.stageIndex >= 5 || parsed.quarter < 1) return
      this.state = { ...structuredClone(parsed), pendingDesign: undefined, chipScore: typeof parsed.chipScore === 'number' && Number.isFinite(parsed.chipScore) ? parsed.chipScore : 0, fabActionUsed: parsed.fabActionUsed === true }
      this.mode = 'playing'
      this.selectedDecision = 'precision'
      this.world.setStage(this.state.stageIndex, currentStage(this.state).accent)
      this.world.setDesignBay(Boolean(this.state.pendingDesign))
      if (this.state.pendingDesign) this.world.setDesignBayComponents(this.state.pendingDesign.components)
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

  fabAction(action: FabActionId): void {
    if (this.mode !== 'playing') return
    const next = applyFabAction(this.state, action)
    if (next === this.state) return
    this.state = next
    this.world.triggerPulse(0.75)
    if (this.state.phase !== 'active') this.mode = 'ended'
    this.hooks.changed(this.state)
    this.hooks.notice(this.state.lastEvent)
  }

  commit(): void {
    if (this.mode !== 'playing') return
    const result = commitQuarter(this.state, this.selectedDecision)
    this.state = result.state
    this.selectedDecision = availableDecisions(this.state)[0] ?? 'precision'
    this.world.setStage(this.state.stageIndex, currentStage(this.state).accent)
    this.world.triggerPulse(1, result.stageAdvanced)
    if (this.state.pendingDesign) {
      this.world.setDesignBay(true)
      this.world.setDesignBayComponents(this.state.pendingDesign.components)
    }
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
    if (this.mode !== 'playing') return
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

  addChipComponent(kind: ChipComponentKind): void {
    if (this.mode !== 'playing' || !this.state.pendingDesign) return
    this.state = addChipComponent(this.state, kind)
    this.world.setDesignBayComponents(this.state.pendingDesign!.components)
    this.hooks.changed(this.state)
  }

  removeChipComponent(): void {
    if (this.mode !== 'playing' || !this.state.pendingDesign) return
    this.state = removeLastChipComponent(this.state)
    this.world.setDesignBayComponents(this.state.pendingDesign!.components)
    this.hooks.changed(this.state)
  }

  resolveChipChallenge(): void {
    if (this.mode !== 'playing' || !this.state.pendingDesign) return
    this.state = resolveChipChallenge(this.state)
    this.world.setDesignBay(false)
    if (this.state.phase !== 'active') this.mode = 'ended'
    this.hooks.changed(this.state)
    this.hooks.notice(this.state.lastEvent)
  }

  step(dt: number): void {
    if (this.mode === 'playing') this.time += dt
    this.world.update(dt, this.mode === 'attract', this.state.momentum / 4, this.reducedMotion)
  }

  render(_alpha: number, _frameSeconds: number): void {
    this.renderer.render(this.world.scene, this.world.camera)
  }

  get activity(): number {
    return this.time
  }
}
