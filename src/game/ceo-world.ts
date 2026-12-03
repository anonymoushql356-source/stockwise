import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { ChipComponent, ChipComponentKind } from './ceo-rules'

const COLORS = {
  void: new THREE.Color('#071018'),
  floor: new THREE.Color('#111C25'),
  steel: new THREE.Color('#1D2A33'),
  steelLight: new THREE.Color('#30424B'),
  glass: new THREE.Color('#183742'),
  amber: new THREE.Color('#F2B84B'),
  cyan: new THREE.Color('#4ED8D0'),
  blue: new THREE.Color('#82A9FF'),
  white: new THREE.Color('#DDE8E8'),
}

export class CeoWorld {
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(48, 1, 0.1, 180)
  private readonly factory = new THREE.Group()
  private readonly designBay = new THREE.Group()
  private readonly chipAssembly = new THREE.Group()
  private readonly animated: THREE.Object3D[] = []
  private readonly belts: THREE.Mesh[] = []
  private readonly stageLights: THREE.Mesh[] = []
  private readonly raycaster = new THREE.Raycaster()
  private readonly pointer = new THREE.Vector2()
  private readonly heroFallback: THREE.Group
  private elapsed = 0
  private pulse = 0
  private stageFlash = 0
  private readonly camTarget = new THREE.Vector3()
  private readonly lookTarget = new THREE.Vector3(0, 3.4, 0)
  private targetAccent = COLORS.amber.clone()
  private currentAccent = COLORS.amber.clone()
  private designRotation = 0

  constructor() {
    this.scene.background = COLORS.void.clone()
    this.scene.fog = new THREE.Fog(COLORS.void, 42, 140)
    this.scene.add(new THREE.HemisphereLight('#B7D9E0', '#10222B', 2.15))
    const key = new THREE.DirectionalLight('#E8F5FF', 4.6)
    key.position.set(-8, 18, 12)
    key.castShadow = true
    key.shadow.mapSize.set(1024, 1024)
    key.shadow.camera.left = -24
    key.shadow.camera.right = 24
    key.shadow.camera.top = 24
    key.shadow.camera.bottom = -24
    this.scene.add(key)
    const fill = new THREE.PointLight('#4ED8D0', 18, 42, 2)
    fill.position.set(0, 8, 5)
    this.scene.add(fill)
    const warmFill = new THREE.PointLight('#F2B84B', 12, 34, 2)
    warmFill.position.set(-13, 5, -4)
    this.scene.add(warmFill)
    this.scene.add(this.factory)
    this.scene.add(this.designBay)
    this.heroFallback = this.addHeroMachine()
    this.loadGeneratedHero()
    this.buildHall()
    this.buildProductionCells()
    this.buildStageBeacon()
    this.buildDesignBay()
    this.designBay.visible = false
    this.camera.position.set(18, 12, 20)
    this.camera.lookAt(0, 3.5, 0)
  }

  setStage(stageIndex: number, accent: string): void {
    this.targetAccent.set(accent)
    for (const [i, light] of this.stageLights.entries()) light.visible = i <= stageIndex
  }

  triggerPulse(strength = 1, stageChanged = false): void {
    this.pulse = Math.min(1.6, this.pulse + strength)
    if (stageChanged) this.stageFlash = 1
  }

  setDesignBay(active: boolean): void {
    this.designBay.visible = active
    this.factory.visible = !active
    if (active) {
      this.camera.position.set(0, 5.5, 15)
      this.camera.lookAt(0, 1.2, 0)
    }
  }

  setDesignBayComponents(components: ChipComponent[]): void {
    while (this.chipAssembly.children.length > 2) this.chipAssembly.remove(this.chipAssembly.children[this.chipAssembly.children.length - 1])
    components.forEach((component, index) => {
      const kind = component.kind as ChipComponentKind
      const accent = kind === 'ai' ? COLORS.blue : kind === 'gpu' ? COLORS.amber : kind === 'cooling' ? COLORS.white : COLORS.cyan
      const block = this.buildPackage(kind, accent)
      const angle = index * 2.399
      const radius = Math.min(2.25, 0.7 + index * 0.18)
      block.position.set(Math.cos(angle) * radius, 0.35 + (index % 3) * 0.08, Math.sin(angle) * radius)
      block.userData.kind = kind
      block.traverse(object => { object.userData.kind = kind; object.castShadow = true })
      this.chipAssembly.add(block)
    })
  }

  private buildPackage(kind: ChipComponentKind, accent: THREE.Color): THREE.Group {
    const group = new THREE.Group()
    const wide = kind === 'gpu' || kind === 'memory' || kind === 'io'
    const size = kind === 'cpu' || kind === 'ai' ? 1.2 : wide ? 1.35 : 0.82
    const body = new THREE.Mesh(new THREE.BoxGeometry(size, 0.18, size), material(accent, 0.38, 0.28))
    group.add(body)
    if (kind === 'ai') {
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.16, 6), glow(COLORS.blue, 1.2))
      core.position.y = 0.15
      group.add(core)
    } else if (kind === 'cooling') {
      for (let i = -2; i <= 2; i += 1) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, size), material(COLORS.white, 0.55, 0.72))
        fin.position.set(i * 0.16, 0.15, 0)
        group.add(fin)
      }
    } else if (kind === 'power') {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.06, 8, 18), glow(COLORS.amber, 0.8))
      coil.rotation.x = Math.PI / 2
      coil.position.y = 0.16
      group.add(coil)
    } else {
      const pinMaterial = material(COLORS.white, 0.45, 0.62)
      for (let i = -2; i <= 2; i += 1) {
        const pinA = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.18), pinMaterial)
        pinA.position.set(i * 0.16, 0.12, size * 0.5 + 0.05)
        const pinB = pinA.clone()
        pinB.position.z = -size * 0.5 - 0.05
        group.add(pinA, pinB)
      }
    }
    return group
  }

  rotateDesign(deltaX: number): void {
    this.designRotation += deltaX * 0.008
    this.chipAssembly.rotation.y = this.designRotation
  }

  update(dt: number, attract: boolean, activity = 0, reducedMotion = false): void {
    const motionDt = reducedMotion ? 0 : dt
    this.pulse = Math.max(0, this.pulse - dt * 0.85)
    this.stageFlash = Math.max(0, this.stageFlash - dt * 0.65)
    this.elapsed += motionDt
    this.currentAccent.lerp(this.targetAccent, Math.min(1, dt * 2.2))
    for (const belt of this.belts) belt.position.z = Math.sin(this.elapsed * 1.8 + belt.userData.phase) * 0.06
    for (const item of this.animated) {
      item.rotation.y += motionDt * (0.25 + activity * 0.35)
      item.position.y += Math.sin(this.elapsed * 1.5 + item.userData.phase) * motionDt * 0.02
    }
    this.heroFallback.rotation.y = Math.sin(this.elapsed * 0.18) * 0.04
    if (this.designBay.visible) this.chipAssembly.rotation.y += motionDt * 0.08
    this.stageLights.forEach((light, i) => {
      const material = light.material as THREE.MeshStandardMaterial
      material.color.copy(this.currentAccent)
      material.emissive.copy(this.currentAccent)
      material.emissiveIntensity = (i < 3 ? 1.5 : 0.7) + this.stageFlash * 1.8 + this.pulse * 0.45
    })
    const t = attract ? this.elapsed * 0.055 : this.elapsed * 0.018
    const radius = attract ? 28 : 24
    const height = attract ? 13.5 : 11.5
    this.camTarget.set(Math.sin(t) * radius, height + (reducedMotion ? 0 : Math.sin(this.elapsed * 0.19) * 0.45), Math.cos(t) * radius)
    if (!reducedMotion) this.camera.position.lerp(this.camTarget, Math.min(1, dt * 1.8))
    else this.camera.position.copy(this.camTarget)
    this.camera.lookAt(this.lookTarget)
  }

  private buildHall(): void {
    const floor = new THREE.Mesh(new THREE.BoxGeometry(48, 0.5, 34), material(COLORS.floor, 0.82, 0.12))
    floor.position.y = -0.25
    floor.receiveShadow = true
    this.factory.add(floor)
    const grid = new THREE.GridHelper(46, 23, '#2F4B52', '#182932')
    grid.position.y = 0.02
    grid.material.transparent = true
    grid.material.opacity = 0.34
    this.factory.add(grid)

    const back = new THREE.Mesh(new THREE.BoxGeometry(48, 15, 0.5), material(COLORS.steel, 0.9, 0.05))
    back.position.set(0, 7, -14)
    back.receiveShadow = true
    this.factory.add(back)
    for (const x of [-19, -9.5, 0, 9.5, 19]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 14, 0.55), material(COLORS.steelLight, 0.66, 0.18))
      pillar.position.set(x, 6.8, -13.5)
      pillar.castShadow = true
      this.factory.add(pillar)
    }
    for (const x of [-16, 0, 16]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 27), material(COLORS.steelLight, 0.75, 0.18))
      beam.position.set(x, 12.4, -0.5)
      beam.rotation.x = Math.PI / 2
      this.factory.add(beam)
    }
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(48, 34), material(new THREE.Color('#0D1820'), 0.9, 0.03))
    ceiling.rotation.x = Math.PI / 2
    ceiling.position.y = 13
    this.factory.add(ceiling)

    const lightStrip = new THREE.Mesh(new THREE.BoxGeometry(34, 0.08, 0.35), glow(COLORS.cyan, 2.2))
    lightStrip.position.set(0, 11.8, -13.65)
    this.factory.add(lightStrip)
  }

  private buildProductionCells(): void {
    const stations = [
      [-14, -5, 0.8], [-6, -5, 0.95], [2, -5, 1.1], [10, -5, 0.9],
      [-10, 4, 0.86], [-1, 4, 1.05], [8, 4, 0.92],
    ] as const
    for (const [x, z, scale] of stations) {
      const cell = new THREE.Group()
      cell.userData.inspectionKey = 'fab.machine'
      cell.position.set(x, 0, z)
      cell.scale.setScalar(scale)
      const body = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.4, 3.1), material(COLORS.steel, 0.7, 0.2))
      body.position.y = 1.2
      body.castShadow = true
      body.receiveShadow = true
      cell.add(body)
      const glass = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.25, 0.08), material(COLORS.glass, 0.22, 0.52))
      glass.position.set(0, 1.55, 1.57)
      cell.add(glass)
      const line = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.07, 0.07), glow(this.currentAccent, 1.9))
      line.position.set(0, 1.0, 1.63)
      cell.add(line)
      const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.09, 24), glow(COLORS.amber, 1.4))
      dial.rotation.x = Math.PI / 2
      dial.position.set(-1.1, 1.45, 1.64)
      cell.add(dial)
      const wafer = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.08, 32), material(COLORS.white, 0.28, 0.5))
      wafer.userData.inspectionKey = 'fab.wafer'
      wafer.rotation.x = Math.PI / 2
      wafer.position.set(0, 2.46, 0)
      wafer.castShadow = true
      cell.add(wafer)
      this.animated.push(wafer)
      const belt = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.14, 0.8), material(COLORS.steelLight, 0.9, 0.1))
      belt.userData.inspectionKey = 'fab.conveyor'
      belt.position.set(0, 0.32, 2.1)
      belt.userData.phase = x * 0.13
      cell.add(belt)
      this.belts.push(belt)
      this.factory.add(cell)
      const status = new THREE.PointLight(this.currentAccent, 3.5, 7, 2)
      status.position.set(x, 2.8, z + 1.2)
      this.factory.add(status)
    }
    const aisle = new THREE.Mesh(new THREE.BoxGeometry(36, 0.04, 0.12), glow(COLORS.amber, 1.7))
    aisle.position.set(0, 0.05, 0)
    this.factory.add(aisle)
  }

  private addHeroMachine(): THREE.Group {
    const group = new THREE.Group()
    group.position.set(0, 0, -2.6)
    const base = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.65, 3.8), material(COLORS.steelLight, 0.68, 0.2))
    base.position.y = 0.34
    group.add(base)
    const enclosure = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.2, 2.9), material(new THREE.Color('#253A43'), 0.5, 0.28))
    enclosure.position.y = 2
    enclosure.castShadow = true
    group.add(enclosure)
    const window = new THREE.Mesh(new THREE.CircleGeometry(0.93, 32), glow(COLORS.cyan, 2.4))
    window.rotation.y = Math.PI / 2
    window.position.set(2.22, 2.15, 0)
    group.add(window)
    const amber = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.26), glow(COLORS.amber, 2.8))
    amber.position.set(1.8, 3.35, 0.9)
    group.add(amber)
    this.factory.add(group)
    return group
  }

  private buildStageBeacon(): void {
    for (let i = 0; i < 5; i += 1) {
      const light = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.08, 0.12), glow(COLORS.amber, 1.4))
      light.position.set(-10 + i * 5, 7.9, -13.7)
      this.factory.add(light)
      this.stageLights.push(light)
    }
  }

  private buildDesignBay(): void {
    const floor = new THREE.Mesh(new THREE.CircleGeometry(8, 48), material(new THREE.Color('#101E28'), 0.78, 0.18))
    floor.rotation.x = -Math.PI / 2
    floor.position.y = -0.08
    this.designBay.add(floor)
    const die = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.32, 7.2), material(new THREE.Color('#263E48'), 0.32, 0.35))
    die.position.y = 0.16
    die.castShadow = true
    this.chipAssembly.add(die)
    const grid = new THREE.GridHelper(7, 14, '#4ED8D0', '#24424A')
    grid.position.y = 0.34
    grid.material.transparent = true
    grid.material.opacity = 0.35
    this.chipAssembly.add(grid)
    this.chipAssembly.position.y = 0.8
    this.designBay.add(this.chipAssembly)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.035, 8, 64), glow(COLORS.amber, 1.8))
    ring.rotation.x = Math.PI / 2
    ring.position.y = 0.02
    this.designBay.add(ring)
  }

  private loadGeneratedHero(): void {
    const url = new URL('../../assets/models/wafer-inspection-module.glb', import.meta.url).href
    new GLTFLoader().load(url, gltf => {
      const model = gltf.scene
      model.position.set(0, 0.32, -2.6)
      model.scale.setScalar(1.8)
      model.traverse(object => {
        object.castShadow = true
        object.receiveShadow = true
      })
      this.factory.add(model)
      this.heroFallback.visible = false
    }, undefined, () => {
      this.heroFallback.visible = true
    })
  }

  inspect(clientX: number, clientY: number, rect: DOMRect): string | undefined {
    this.pointer.set((clientX / rect.width) * 2 - 1, -(clientY / rect.height) * 2 + 1)
    this.raycaster.setFromCamera(this.pointer, this.camera)
    const hit = this.raycaster.intersectObjects(this.factory.children, true).find(item => item.object.userData.inspectionKey)
    return hit?.object.userData.inspectionKey as string | undefined
  }
}

function material(color: THREE.Color, roughness: number, metalness: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness })
}

function glow(color: THREE.Color, intensity: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.34, metalness: 0.18 })
}
