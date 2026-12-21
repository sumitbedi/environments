// Shared helpers for environment scenes.
import * as T from './vendor/three.js'
export {T}
export const WORLD = 1, CABIN = 2, HERO = 3   // render passes: far background, near surroundings, phone + mount
export const W = .072, H = .1528, D = .0086    // phone body in metres
export const put = (o, layer) => { o.traverse(c => c.layers.set(layer)); return o }
export const V = (x, y, z) => new T.Vector3(x, y, z)
let seed = 7
export const reseed = n => { seed = n }
export const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
export const range = (a, b) => a + (b - a) * rnd()
export const wrap = (z, lo, hi) => z > hi ? z - (hi - lo) : z < lo ? z + (hi - lo) : z
export const wob = (t, a, b, c) => Math.sin(t * a) * .5 + Math.sin(t * b + 1.7) * .3 + Math.sin(t * c + 4.1) * .2
let maxAniso = 8
export const setAniso = n => { maxAniso = n }
export function roundedRect(w, h, r) {
  const s = new T.Shape(), x = -w / 2, y = -h / 2
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false)
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false)
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false)
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false)
  return s
}
export function slab(w, h, d, r, mat, bevel = .001) {
  const g = new T.ExtrudeGeometry(roundedRect(w - 2 * bevel, h - 2 * bevel, Math.max(.0001, r - bevel)), {depth: d - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 20})
  g.center(); return new T.Mesh(g, mat)
}
export function between(a, b, geo, mat) {
  const dir = b.clone().sub(a), len = dir.length(), m = new T.Mesh(geo, mat)
  m.scale.y = len; m.position.copy(a).addScaledVector(dir, .5); m.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize()); return m
}
export const rod = (a, b, r, mat) => between(a, b, new T.CylinderGeometry(r, r, 1, 20), mat)
export const beam = (a, b, w, d, mat) => between(a, b, new T.BoxGeometry(w, 1, d), mat)
export function paint(size, draw, repeat) {
  const c = document.createElement('canvas'); c.width = size[0]; c.height = size[1]; draw(c.getContext('2d'), c.width, c.height)
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = maxAniso
  if (repeat) t.repeat.set(repeat[0], repeat[1]); return t
}


// Roadside trees that scroll towards the camera and recycle. Three species so the tree line has a
// varied silhouette: broad rain-tree canopies, tall slender trees and low shrubs. Add `group` to the
// WORLD pass and call update(metresMoved) every frame.
export function roadsideTrees({count = 190, left = -4.6, right = 8.4, spread = 58, near = 12, far = -364} = {}) {
  const group = new T.Group(), obj = new T.Object3D(), BL = 7
  const leafGeo = new T.IcosahedronGeometry(1, 3)
  { const p = leafGeo.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
      const k = 1 + .2 * Math.sin(x * 4.3 + y * 2.9) * Math.cos(z * 3.7 + y * 1.9) + .13 * Math.sin(x * 9.1 + z * 7.7 + y * 8.3) + .07 * Math.sin(x * 19 + y * 17 + z * 23)
      p.setXYZ(i, x * k, y * k, z * k)
    }
    leafGeo.computeVertexNormals() }
  const trunkGeo = new T.CylinderGeometry(.55, 1, 1, 7); trunkGeo.translate(0, .5, 0)
  const trunks = new T.InstancedMesh(trunkGeo, new T.MeshLambertMaterial({color: 0xffffff}), count * 3)
  const leaves = new T.InstancedMesh(leafGeo, new T.MeshLambertMaterial({color: 0xffffff}), count * BL)
  trunks.frustumCulled = leaves.frustumCulled = false
  const trees = [], col = new T.Color(), avenue = Math.round(count * .3)
  for (let i = 0; i < count; i++) {
    const isLeft = i % 2 === 0, lined = i < avenue, pick = rnd()
    const kind = lined ? (pick < .8 ? 0 : 1) : pick < .5 ? 0 : pick < .78 ? 1 : 2
    const off = lined ? range(0, 1.4) : 2.5 + Math.pow(rnd(), 1.6) * spread
    const t = {kind, z: lined ? far + (near - far) * ((i >> 1) / (avenue / 2)) + range(-3, 3) : range(far, near), x: isLeft ? left - off : right + off, lean: range(-.07, .07), turn: range(0, 6.28)}
    t.h = kind === 0 ? range(3, 5.4) : kind === 1 ? range(6.5, 11) : range(.3, .8)
    t.r = kind === 0 ? range(2.6, 4.8) : kind === 1 ? range(1.1, 1.9) : range(.9, 1.7)
    t.w = kind === 0 ? range(.2, .34) : kind === 1 ? range(.12, .2) : .06
    // trunk plus two limbs
    t.limbs = [0, 1].map(() => [range(0, 6.28), range(.5, .85), range(.45, .7)])
    t.blobs = []
    for (let b = 0; b < BL; b++) {
      if (kind === 0) { const a = b / BL * 6.28 + range(-.4, .4), d = b === 0 ? 0 : range(.45, .95) * t.r; t.blobs.push([Math.cos(a) * d, b === 0 ? t.r * .32 : range(-.12, .2) * t.r, Math.sin(a) * d, range(.5, .78) * t.r, range(.55, .75)]) }
      else if (kind === 1) { const f = b / (BL - 1); t.blobs.push([range(-.35, .35), -t.h * .55 * (1 - f), range(-.35, .35), t.r * (1.05 - .5 * f) * range(.8, 1.1), range(1.1, 1.5)]) }
      else t.blobs.push([range(-1, 1) * t.r, range(.1, .5), range(-1, 1) * t.r, range(.45, .85) * t.r, range(.6, .8)])
      const lit = kind === 0 && b === 0 ? .06 : kind === 1 ? .015 * b : 0, dry = rnd() < .12 ? .06 : 0
      leaves.setColorAt(i * BL + b, col.setRGB(range(.045, .1) + lit + dry, range(.085, .15) + lit + dry * .6, range(.018, .045)))
    }
    for (let k = 0; k < 3; k++) trunks.setColorAt(i * 3 + k, col.setRGB(range(.1, .16), range(.07, .1), range(.04, .06)))
    trees.push(t)
  }
  group.add(trunks, leaves)
  function update(move) {
    for (let i = 0; i < count; i++) {
      const t = trees[i]; t.z = wrap(t.z + move, far, near)
      obj.position.set(t.x, 0, t.z); obj.rotation.set(t.lean, t.turn, t.lean * .6); obj.scale.set(t.w, t.h, t.w); obj.updateMatrix(); trunks.setMatrixAt(i * 3, obj.matrix)
      for (let k = 0; k < 2; k++) {
        const [a, at, len] = t.limbs[k], show = t.kind === 0 ? 1 : 0
        obj.position.set(t.x, t.h * at, t.z); obj.rotation.set(Math.cos(a) * .8, 0, Math.sin(a) * .8); obj.scale.set(t.w * .5 * show, t.r * len * show, t.w * .5 * show); obj.updateMatrix(); trunks.setMatrixAt(i * 3 + 1 + k, obj.matrix)
      }
      for (let b = 0; b < BL; b++) {
        const q = t.blobs[b]
        obj.position.set(t.x + q[0], t.h + q[1] + (t.kind === 2 ? 0 : t.r * .3), t.z + q[2]); obj.rotation.set(0, t.turn + b * 1.7, 0); obj.scale.set(q[3], q[3] * q[4], q[3]); obj.updateMatrix(); leaves.setMatrixAt(i * BL + b, obj.matrix)
      }
    }
    trunks.instanceMatrix.needsUpdate = leaves.instanceMatrix.needsUpdate = true
  }
  update(0)
  return {group, update}
}
