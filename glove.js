// Riding glove: Valve's SteamVR glove model (BSD-3-Clause, see assets/glove/LICENSE-Valve-BSD3.txt),
// a stitched glove with photo textures and a full finger rig. Sizes are metres.
import {T} from './kit.js'
import {GLTFLoader} from './vendor/addons/GLTFLoader.js'

const FINGERS = ['index', 'middle', 'ring', 'pinky', 'thumb']
let file
// Fingers: [knuckle, middle joint, end joint] bend in degrees, plus optional spread. Thumb: [base, middle, end].
export const WRAP = {index: [38, 74, 42], middle: [40, 78, 44], ring: [42, 80, 44], pinky: [44, 78, 42], thumb: [10, 20, 28], thumbIn: 22}
export const COVER = {index: [10, 30, 20], middle: [12, 32, 22], ring: [42, 80, 44], pinky: [44, 78, 42], thumb: [10, 20, 28], thumbIn: 22}

export async function loadGlove({left = false, pose = WRAP} = {}) {
  file ||= fetch(new URL('./assets/glove/glove-right.glb', import.meta.url)).then(r => r.arrayBuffer())
  const gltf = await new GLTFLoader().parseAsync((await file).slice(0), '')
  const root = new T.Group(), model = gltf.scene, bones = {}, rest = {}
  model.traverse(o => {
    if (o.isBone) { bones[o.name] = o; rest[o.name] = o.quaternion.clone() }
    if (o.isSkinnedMesh) {
      o.castShadow = o.receiveShadow = true; o.frustumCulled = false
      const map = new T.TextureLoader().load(new URL('./assets/glove/glove-color.jpg', import.meta.url).href); map.flipY = false; map.colorSpace = T.SRGBColorSpace
      const normalMap = new T.TextureLoader().load(new URL('./assets/glove/glove-normal.png', import.meta.url).href)
      normalMap.flipY = false; normalMap.anisotropy = 8; map.anisotropy = 8
      o.material = new T.MeshPhysicalMaterial({map, normalMap, normalScale: new T.Vector2(1.2, 1.2), roughness: .62, sheen: .35, sheenRoughness: .6, sheenColor: 0x555a66})
      root.userData.material = o.material
    }
  })
  root.add(model); if (left) root.scale.x = -1
  const q = new T.Quaternion(), Z = new T.Vector3(0, 0, 1), Y = new T.Vector3(0, 1, 0), rad = T.MathUtils.degToRad
  const turn = (name, z, y = 0) => { const b = bones[name]; if (!b) return; b.quaternion.copy(rest[name]).multiply(q.setFromAxisAngle(Z, rad(z))); if (y) b.quaternion.multiply(q.setFromAxisAngle(Y, rad(y))) }
  function setPose(P) {
    for (const f of FINGERS) { const [a, b, c] = P[f]; turn(`finger_${f}_0_r`, a, f === 'thumb' ? (P.thumbIn || 0) : 0); turn(`finger_${f}_1_r`, b); turn(`finger_${f}_2_r`, c) }
  }
  setPose(pose)
  return {root, bones, setPose, wrist: bones.wrist_r}
}
export const mix = (a, b, t, out = {}) => { for (const k in a) out[k] = Array.isArray(a[k]) ? a[k].map((x, i) => x + (b[k][i] - x) * t) : a[k] + (b[k] - a[k]) * t; return out }
