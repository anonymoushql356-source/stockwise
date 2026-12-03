import './styles/main.css'
import { I18n, resolveLocale } from './engine/i18n'
import { Input } from './engine/input'
import { GameLoop } from './engine/loop'
import { SaveStore } from './engine/save'
import { CeoGame } from './game/ceo-game'
import { CeoUi } from './ui/ceo-ui'

async function boot(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>('#game')!
  const save = new SaveStore()
  const i18n = new I18n(resolveLocale(save.data.locale, navigator.languages))
  const input = new Input(canvas)
  let game: CeoGame | undefined
  let ui: CeoUi | undefined

  ui = new CeoUi(i18n, save, input, {
    play: () => { game?.start(); loop.paused = false },
    pause: () => { game?.pause(); loop.paused = true },
    resume: () => { game?.resume(); loop.paused = false; loop.resetAccumulator() },
    quit: () => { game?.toTitle(); loop.paused = false },
    reset: () => { game?.start() },
    resumeRun: () => { if (save.data.ceoState) { game?.resumeSaved(save.data.ceoState); ui?.show('hud'); loop.paused = false; loop.resetAccumulator() } },
    commit: () => game?.commit(),
    fabAction: action => game?.fabAction(action),
    continueFreePlay: () => { game?.continueFreePlay(); ui?.show('hud'); loop.paused = false; loop.resetAccumulator() },
    startMastery: branch => { game?.startMastery(branch); ui?.show('hud'); loop.paused = false; loop.resetAccumulator() },
    setProductDesign: (part, value) => game?.setProductDesign(part, value),
    resolveEvent: choice => { game?.resolveEvent(choice); if (game?.state.pendingDesign) ui?.show('design'); else ui?.show('hud'); loop.paused = false; loop.resetAccumulator() },
    addChipComponent: kind => game?.addChipComponent(kind),
    removeChipComponent: () => game?.removeChipComponent(),
    resolveChipChallenge: () => {
      game?.resolveChipChallenge()
      if (game?.state.phase === 'complete') ui?.show('completion')
      else if (game?.state.phase === 'lost') ui?.show('gameover')
      else if (game?.state.pendingEvent) ui?.show('event')
      else ui?.show('hud')
      loop.paused = false
      loop.resetAccumulator()
    },
    selectDecision: decision => game?.selectDecision(decision),
    settings: patch => {
      save.update(patch)
      if (patch.locale) i18n.set(patch.locale)
      if (patch.quality) game?.setQuality(patch.quality)
      if (patch.reducedMotion !== undefined && game) game.reducedMotion = patch.reducedMotion
      ui?.refreshSettings()
    },
  })
  ui.show('boot')
  let loaded = 0
  const track = <T>(promise: Promise<T>): Promise<T> => promise.then(value => { loaded += 1; ui?.setBootProgress(0.18 + loaded * 0.2); return value })
  const [{ Renderer, suggestQuality }] = await Promise.all([
    track(import('./engine/renderer')),
    track(document.fonts.ready),
  ])
  if (save.data.quality === 'high' && loaded === 2) save.update({ quality: suggestQuality() })
  const renderer = new Renderer(canvas, save.data.quality)
  game = new CeoGame(renderer, {
      changed: state => { save.update({ ceoState: JSON.stringify(state) }); ui?.update(state, game?.mode ?? 'attract', game?.selectedDecision ?? 'precision') },
    notice: key => ui?.notify(key),
    inspected: key => ui?.showFabConsole(key),
  })
  game.reducedMotion = save.data.reducedMotion
  ui.update(game.state, game.mode, game.selectedDecision)

  const loop = new GameLoop({
    beforeFrame: frameSeconds => input.update(frameSeconds),
    step: dt => game?.step(dt),
    render: (alpha, frameSeconds) => {
      if (input.consume('pause') && game) {
        if (game.mode === 'playing') { game.pause(); loop.paused = true; ui?.show('pause') }
        else if (game.mode === 'paused') { game.resume(); loop.paused = false; loop.resetAccumulator(); ui?.show('hud') }
      }
      ui?.frame(frameSeconds)
      if (game) {
        game.render(alpha, frameSeconds)
        ui?.update(game.state, game.mode, game.selectedDecision)
      }
    },
  })
  loop.start()
  ;(window as unknown as { __game: unknown }).__game = { game, ui, save }
  window.setTimeout(() => ui?.show('title'), 400)
}

boot().catch(error => {
  console.error(error)
  const root = document.getElementById('ui')
  if (root) root.innerHTML = `<div class="fatal">${String((error as Error)?.message ?? error).replace(/[<>&]/g, '')}</div>`
})
