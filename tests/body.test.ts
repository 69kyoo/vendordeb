import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { Body } from '../src/sim/body'
import { CollisionWorld } from '../src/sim/collision'
import { Player } from '../src/sim/player'
import { cleanSettings } from '../src/settings'
import type { Settings } from '../src/sim/types'

const DT = 1 / 60, DEG = 180 / Math.PI, S = { ...cleanSettings({}), headBob: 0, smoothing: 0 } as Settings
/** The real body.glb goes through the real loader and Body.load; only the way to the disk is replaced, and the pictures stay empty. */
beforeAll(() => {
  vi.stubGlobal('window', { addEventListener() {}, removeEventListener() {} })
  vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(function (this: GLTFLoader, url: string) { const b = readFileSync(`public/${url}`); return this.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer, '') })
  vi.spyOn(THREE.TextureLoader.prototype, 'loadAsync').mockImplementation(async () => new THREE.Texture<HTMLImageElement>())
})
afterAll(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })
const make = async () => {
  const cam = new THREE.PerspectiveCamera(), p = new Player(cam, new CollisionWorld(), () => 0, () => S, () => true, () => true), body = await Body.load(new THREE.LoadingManager(), () => 0); p.place([0, 0], 0); p.enabled = true; body.face(true)
  const step = (s: number, each?: () => void) => { for (let i = 0; i < Math.round(s * 60); i++) { p.update(DT); body.update(p, DT); each?.() } }; step(0.5); return { p, cam, body, step }
}

describe('arms while jumping', () => {
  for (const [name, keys] of [['standing', []], ['running', ['forward']], ['sprinting', ['forward', 'sprint']]] as const) it(`neither jerk nor wind up over ten jumps, ${name}`, async () => {
    const { p, body, step } = await make(), arms: THREE.Bone[] = []; body.group.traverse((o) => { if (/(Clavicle|UpperArm|Forearm|Hand)$/.test(o.name)) arms.push(o as THREE.Bone) }); expect(arms).toHaveLength(8)
    for (const k of keys) p.hold(k); step(1.5)
    let last = arms.map((a) => a.quaternion.clone()), most = 0, off = last, swing = 0; const swings: number[] = []
    for (let j = 0; j < 10; j++) {
      off = arms.map((a) => a.quaternion.clone()); swing = 0; let air = 0; p.stamina = 1; p.hold('jump')
      step(0.9, () => { arms.forEach((a, i) => { most = Math.max(most, a.quaternion.angleTo(last[i]) * DEG); if (!p.grounded) swing = Math.max(swing, a.quaternion.angleTo(off[i]) * DEG) }); if (!p.grounded) air++; last = arms.map((a) => a.quaternion.clone()) }); p.hold('jump', false); expect(air, `jump ${j} left the ground`).toBeGreaterThan(20); swings.push(swing)
    }
    expect(most, 'degrees in one frame').toBeLessThan(15); swings.forEach((q, j) => expect(q, `degrees away from the take-off pose in jump ${j}`).toBeLessThan(35))
  })
})
describe('head', () => {
  it('faces where the camera looks', async () => {
    const { p, cam, body, step } = await make(), d = new THREE.Vector3(); let worst = 0
    for (const yaw of [-0.7, -0.35, 0, 0.35, 0.7]) for (const pitch of [-0.8, -0.4, 0, 0.3, 0.6]) {
      p.place([0, 0], 0); body.snap(); step(0.2); p.look(yaw, pitch); step(0.05); cam.updateMatrixWorld(true); worst = Math.max(worst, body.gaze().angleTo(cam.getWorldDirection(d)) * DEG)
    }
    expect(worst).toBeLessThan(2)
  })
  it('keeps facing there while running, crouching and jumping', async () => {
    const { p, cam, body, step } = await make(), d = new THREE.Vector3(); let worst = 0; const look = () => { cam.updateMatrixWorld(true); worst = Math.max(worst, body.gaze().angleTo(cam.getWorldDirection(d)) * DEG) }
    // the camera itself nods a little when speed changes or the knees give way, so only the gaze the player asked for counts here
    const wanted = () => { d.set(-Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), -Math.cos(p.yaw) * Math.cos(p.pitch)); worst = Math.max(worst, body.gaze().angleTo(d) * DEG) }
    p.look(0.5, 0.3); p.hold('forward'); p.hold('sprint'); step(1.5, wanted); p.hold('jump'); step(1, wanted); p.release(); step(1, wanted); p.look(0.2, -0.6); p.hold('crouch'); step(1, wanted); look(); expect(worst).toBeLessThan(2)
  })
})
