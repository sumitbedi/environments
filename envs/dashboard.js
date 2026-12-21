// Dashboard: the phone on a suction mount in a right-hand-drive car at golden hour.
// Contract for every environment module (see envs/README.md):
//   export const meta = {id, name, persona, controls}
//   export function build({scene, renderer, device, pmrem}) -> {camHome, camAim, blur, update(t, dt, values)}
import {T, WORLD, CABIN, HERO, W, H, D, put, V, rnd, range, wrap, wob, roundedRect, slab, rod, beam, paint, roadsideTrees} from '../kit.js'

export const meta = {
  id: 'dashboard', name: 'Car dashboard', persona: 'Cab or delivery driver',
  controls: [{id: 'speed', label: 'Speed', value: 16, options: [[0, 'Parked'], [8, 'City · 30 km/h'], [16, 'Road · 60 km/h'], [26, 'Highway · 95 km/h']]}]
}

export function build({scene, renderer, device, pmrem}) {
const HORIZON = new T.Color(.92, .55, .32)
scene.fog = new T.FogExp2(HORIZON.clone().multiplyScalar(.95), .0052)
const camHome = V(.092, 1.166, -.075), camAim = V(-.015, 1.137, -.45)
const sunDir = V(-Math.sin(.5) * Math.cos(.2), Math.sin(.2), -Math.cos(.5) * Math.cos(.2)).normalize()
const sunFrom = V(-.44, .36, -.82).normalize()
const sunOut = new T.DirectionalLight(new T.Color(1, .7, .44), 8); sunOut.position.copy(sunDir).multiplyScalar(50)
const hemiOut = new T.HemisphereLight(new T.Color(.6, .7, 1), new T.Color(.5, .36, .24), 1.9)
const sun = new T.DirectionalLight(new T.Color(1, .72, .46), 5.5)
sun.position.copy(camAim).addScaledVector(sunFrom, 3); sun.target.position.copy(camAim)
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048)
Object.assign(sun.shadow.camera, {left: -1.2, right: 1.2, top: 1.2, bottom: -1.2, near: .5, far: 6})
sun.shadow.bias = -.0006; sun.shadow.normalBias = .006; sun.shadow.radius = 6
const hemi = new T.HemisphereLight(new T.Color(.7, .76, 1), new T.Color(.42, .3, .2), .42)
for (const l of [sunOut, hemiOut]) { l.layers.set(1); scene.add(l) }
for (const l of [sun, sun.target, hemi]) { l.layers.set(2); l.layers.enable(3); scene.add(l) }

// sky
const skyMat = new T.ShaderMaterial({
  side: T.BackSide, depthWrite: false, fog: false, uniforms: {sunDir: {value: sunDir}, time: {value: 0}},
  vertexShader: 'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 dir;uniform vec3 sunDir;uniform float time;
  float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n2(p);p=p*2.03+7.1;a*=.5;}return s;}
  void main(){
   vec3 d=normalize(dir);float h=max(d.y,0.),s=max(dot(d,sunDir),0.);
   vec3 col=mix(vec3(1.,.56,.28),vec3(.34,.44,.72),smoothstep(0.,.3,h));
   col=mix(col,vec3(.08,.17,.42),smoothstep(.2,.85,h));
   col+=vec3(1.,.5,.2)*pow(s,5.)*.75+vec3(1.,.7,.42)*pow(s,48.)*2.2;
   vec2 uv=d.xz/(d.y+.14);
   float c=smoothstep(.5,.82,fbm(uv*1.15+vec2(time*.004,0.)))*smoothstep(.0,.1,d.y);
   col=mix(col,mix(vec3(.5,.32,.3),vec3(1.25,.78,.5),pow(s,1.6)),c*.7);
   col+=vec3(1.,.86,.62)*smoothstep(.99935,.9998,s)*40.;
   col=mix(col,vec3(.42,.3,.2),smoothstep(0.,-.06,d.y));
   gl_FragColor=vec4(col,1.);}`
})
scene.add(put(new T.Mesh(new T.SphereGeometry(1800, 48, 24), skyMat), WORLD))

// reflections: one probe for the open world, one from inside the cabin
const probe = new T.Scene()
probe.add(new T.Mesh(new T.SphereGeometry(40, 32, 16), skyMat))
const skyEnv = pmrem.fromScene(probe, .01).texture
const shade = new T.MeshBasicMaterial({color: 0x0b0b0c, side: T.DoubleSide})
const panel = (w, h, pos, rx, ry) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), shade); m.position.copy(pos); m.rotation.set(rx, ry, 0); probe.add(m) }
panel(2.2, 3.2, V(0, .34, .3), Math.PI / 2, 0); panel(2.2, 3.2, V(0, -.5, .3), Math.PI / 2, 0)
panel(3.2, .42, V(-.82, -.3, .3), 0, Math.PI / 2); panel(3.2, .42, V(.82, -.3, .3), 0, Math.PI / 2)
panel(1.7, .7, V(0, -.16, 1.1), 0, 0); panel(1.7, .42, V(0, -.3, -.95), 0, 0)
panel(.5, .7, V(-.2, -.12, .55), 0, 0); panel(.5, .7, V(.3, -.12, .55), 0, 0)
const cabinEnv = pmrem.fromScene(probe, .015).texture
scene.environment = skyEnv; scene.environmentIntensity = .6

// ---------- world ----------
const world = new T.Group(); scene.add(world)
const roadTex = paint([512, 1024], (c, w, h) => {
  c.fillStyle = '#3b3b3d'; c.fillRect(0, 0, w, h)
  for (let i = 0; i < 16000; i++) { c.fillStyle = rnd() < .5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.09)'; c.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 3) }
  for (const u of [.11, .37, .61, .87]) { const g = c.createLinearGradient(u * w - 26, 0, u * w + 26, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.5, 'rgba(0,0,0,.16)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(u * w - 26, 0, 52, h) }
  c.fillStyle = '#d9d4c6'; c.fillRect(.033 * w - 5, 0, 10, h); c.fillRect(.954 * w - 5, 0, 10, h); c.fillRect(.493 * w - 5, 0, 10, h * .25)
}, [1, 700 / 12])
const road = new T.Mesh(new T.PlaneGeometry(7.6, 700), new T.MeshStandardMaterial({map: roadTex, roughness: .82, metalness: 0}))
road.rotation.x = -Math.PI / 2; road.position.set(1.8, 0, -330)
const groundTex = paint([256, 256], (c, w, h) => {
  c.fillStyle = '#4f3f22'; c.fillRect(0, 0, w, h)
  for (let i = 0; i < 5000; i++) { c.fillStyle = ['rgba(60,72,24,.5)', 'rgba(120,98,52,.5)', 'rgba(40,36,18,.4)'][i % 3]; c.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 6, 2 + rnd() * 6) }
}, [100, 100])
const ground = new T.Mesh(new T.PlaneGeometry(1400, 1400), new T.MeshLambertMaterial({map: groundTex}))
ground.rotation.x = -Math.PI / 2; ground.position.set(0, -.03, -500)
world.add(road, ground)
{ // distant hills
  const n = 180, pos = [], idx = []
  for (let i = 0; i <= n; i++) {
    const a = i / n * Math.PI * 2, hgt = 26 + 60 * Math.abs(Math.sin(a * 3.1 + 1) * Math.sin(a * 7.3) + .35 * Math.sin(a * 17.))
    pos.push(Math.cos(a) * 1100, -2, Math.sin(a) * 1100, Math.cos(a) * 1100, hgt, Math.sin(a) * 1100)
    if (i < n) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2)
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx)
  world.add(new T.Mesh(g, new T.MeshBasicMaterial({color: new T.Color(.62, .44, .38), side: T.DoubleSide, fog: false})))
}
const forest = roadsideTrees(); world.add(forest.group)
// poles, buildings, traffic
const poles = [], poleMat = new T.MeshLambertMaterial({color: 0x56524b})
for (let i = 0; i < 9; i++) { const g = new T.Group(); g.add(rod(V(0, 0, 0), V(0, 7.5, 0), .1, poleMat), beam(V(-1, 7, 0), V(1, 7, 0), .08, .08, poleMat)); g.position.set(-3.3, 0, -i * 42 - 8); poles.push(g); world.add(g) }
const blocks = []
for (let i = 0; i < 16; i++) {
  const w = range(6, 14), h = range(3.5, 11), m = new T.Mesh(new T.BoxGeometry(w, h, range(6, 12)), new T.MeshLambertMaterial({color: new T.Color().setHSL(range(.02, .16), range(.2, .5), range(.5, .72))}))
  m.position.set((i % 2 ? 1 : -1) * range(18, 46) + (i % 2 ? 4 : 0), h / 2, range(-360, 0)); blocks.push(m); world.add(m)
}
function vehicle(paintColor, kind) {
  const g = new T.Group(), mat = new T.MeshStandardMaterial({color: paintColor, roughness: .35, metalness: .3}), dark = new T.MeshStandardMaterial({color: 0x0c0d10, roughness: .2})
  const dims = kind === 'truck' ? [2.4, 2.9, 8.5] : kind === 'auto' ? [1.35, 1.1, 2.6] : [1.72, .62, 4.1]
  const body = new T.Mesh(new T.BoxGeometry(...dims), mat); body.position.y = .35 + dims[1] / 2; g.add(body)
  if (kind !== 'truck') { const top = new T.Mesh(new T.BoxGeometry(dims[0] * .86, kind === 'auto' ? .7 : .5, dims[2] * .5), kind === 'auto' ? new T.MeshStandardMaterial({color: 0x15160f, roughness: .6}) : dark); top.position.set(0, .35 + dims[1] + (kind === 'auto' ? .35 : .25), .15); g.add(top) }
  const lamp = (x, z, c) => { const m = new T.Mesh(new T.SphereGeometry(kind === 'truck' ? .13 : .1, 10, 8), new T.MeshBasicMaterial({color: c, fog: false})); m.position.set(x, .78, z); g.add(m) }
  const head = new T.Color(9, 7.6, 5.4), tail = new T.Color(7, .35, .2), hx = dims[0] / 2 - .2, hz = dims[2] / 2
  g.userData = {head: () => { lamp(-hx, hz, head); lamp(hx, hz, head) }, tail: () => { lamp(-hx, hz, tail); lamp(hx, hz, tail) }}
  world.add(g); return g
}
const traffic = []
for (const [c, kind] of [[0xb9bcc2, 'car'], [0x8a1d1d, 'car'], [0xd98a1e, 'truck'], [0x22355c, 'car']]) { const g = vehicle(c, kind); g.userData.head(); g.position.set(3.55, 0, -range(60, 420)); traffic.push({g, own: range(13, 19), lane: 'oncoming'}) }
{ const g = vehicle(0xe8e8ea, 'car'); g.userData.tail(); g.position.set(0, 0, -34); traffic.push({g, own: 0, lane: 'lead', phase: 0}) }
{ const g = vehicle(0xe0b21c, 'auto'); g.userData.tail(); g.position.set(-1.1, 0, -120); traffic.push({g, own: 9, lane: 'slow'}) }
put(world, WORLD)

// ---------- cabin ----------
const cabin = new T.Group(); scene.add(cabin)
const grain = paint([256, 256], (c, w, h) => { c.fillStyle = '#808080'; c.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const v = 90 + rnd() * 80 | 0; c.fillStyle = `rgb(${v},${v},${v})`; c.beginPath(); c.arc(rnd() * w, rnd() * h, .6 + rnd() * 1.6, 0, 7); c.fill() } }, [26, 26])
const soft = new T.MeshStandardMaterial({color: 0x1a1b1e, roughness: .72, metalness: 0, envMap: cabinEnv, envMapIntensity: .45, bumpMap: grain, bumpScale: .12})
const trim = new T.MeshStandardMaterial({color: 0x121316, roughness: .5, envMap: cabinEnv, envMapIntensity: 1})
const leather = new T.MeshStandardMaterial({color: 0x17181b, roughness: .46, envMap: cabinEnv, envMapIntensity: 1.2})
const satin = new T.MeshStandardMaterial({color: 0x9a9da3, roughness: .32, metalness: 1, envMap: cabinEnv, envMapIntensity: 1.2})
const dashY = z => 1.055 + Math.max(0, -z - .42) / .68 * -.035
{
  const s = new T.Shape(); s.moveTo(.33, .5); s.lineTo(.335, .965); s.quadraticCurveTo(.338, 1.052, .42, 1.055); s.lineTo(1.1, 1.02); s.lineTo(1.1, .5); s.closePath()
  const g = new T.ExtrudeGeometry(s, {depth: 2, bevelEnabled: false, curveSegments: 18}); g.rotateY(Math.PI / 2); g.translate(-1, 0, 0)
  cabin.add(new T.Mesh(g, soft))
  const hood = new T.Mesh(new T.SphereGeometry(1, 40, 20), soft); hood.scale.set(.2, .075, .15); hood.position.set(.42, 1.045, -.52); cabin.add(hood)
  const cowl = new T.Mesh(new T.BoxGeometry(2, .035, .09), trim); cowl.position.set(0, 1.03, -1.12); cabin.add(cowl)
  for (const x of [-.3, .34]) { const vent = new T.Mesh(new T.BoxGeometry(.34, .004, .05), trim); vent.position.set(x, dashY(-.98) + .001, -.98); cabin.add(vent) }
  cabin.add(beam(V(-.62, 1.045, -1.1), V(-.05, 1.05, -1.07), .02, .012, trim), beam(V(.05, 1.045, -1.1), V(.62, 1.05, -1.07), .02, .012, trim))
  cabin.add(beam(V(-.76, .98, -1.08), V(-.66, 1.5, -.4), .1, .13, trim), beam(V(.76, .98, -1.08), V(.66, 1.5, -.4), .1, .13, trim))
  for (const x of [-.82, .82]) { const door = new T.Mesh(new T.BoxGeometry(.08, .6, 1.6), soft); door.position.set(x, .72, -.3); cabin.add(door) }
  const header = new T.Mesh(new T.BoxGeometry(1.7, .08, .3), trim); header.position.set(0, 1.5, -.36); cabin.add(header)
  // steering wheel (right-hand drive)
  const wheel = new T.Group(); wheel.position.set(.42, .985, -.24); wheel.rotation.x = -.44
  wheel.add(new T.Mesh(new T.TorusGeometry(.186, .0165, 20, 80), leather))
  const hub = new T.Mesh(new T.SphereGeometry(.062, 28, 18), trim); hub.scale.z = .5; hub.position.z = -.03; wheel.add(hub)
  for (const a of [0, Math.PI, -Math.PI / 2]) wheel.add(beam(V(0, 0, -.025), V(Math.cos(a) * .18, Math.sin(a) * .18, -.006), .034, .014, trim))
  const badge = new T.Mesh(new T.CircleGeometry(.018, 24), satin); badge.position.z = .002; wheel.add(badge)
  cabin.add(wheel, rod(V(.42, .985, -.24), V(.42, .86, -.5), .03, trim))
  // sun haze on the windscreen
  const glassTex = paint([64, 256], (c, w, h) => { const g = c.createLinearGradient(0, h, 0, 0); g.addColorStop(0, 'rgba(255,206,150,.34)'); g.addColorStop(.35, 'rgba(255,200,140,.1)'); g.addColorStop(1, 'rgba(255,200,140,.03)'); c.fillStyle = g; c.fillRect(0, 0, w, h) })
  const glass = new T.Mesh(new T.PlaneGeometry(1.5, .84), new T.MeshBasicMaterial({map: glassTex, transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending, opacity: .32}))
  glass.position.set(0, 1.265, -.76); glass.rotation.x = .966; cabin.add(glass)
}
cabin.traverse(m => { if (m.isMesh && !m.material.transparent) m.castShadow = m.receiveShadow = true })
put(cabin, CABIN)


// ---------- phone placement and mount ----------
const hero = new T.Group(); scene.add(hero)
device.position.set(-.02, 1.142, -.45); device.rotation.set(-.15, .17, 0, 'YXZ')
const frameEnv = cabinEnv
device.traverse(m => { if (m.isMesh && m.material.isMeshStandardMaterial) { m.material.envMap = frameEnv; m.material.needsUpdate = true } })
const plastic = new T.MeshStandardMaterial({color: 0x101113, roughness: .42, metalness: 0, envMap: cabinEnv, envMapIntensity: 1})
const rubber = new T.MeshStandardMaterial({color: 0x08080a, roughness: .9, envMap: cabinEnv, envMapIntensity: .5})
// cradle
const back = slab(.052, .09, .007, .006, plastic); back.position.set(0, -.004, -D / 2 - .0036); device.add(back)
for (const sx of [-1, 1]) {
  const grip = slab(.0075, .034, D + .0105, .003, plastic); grip.position.set(sx * (W / 2 + .0028), -.006, -.0026); device.add(grip)
  const pad = slab(.002, .028, D + .002, .0008, rubber, .0004); pad.position.set(sx * (W / 2 + .0006), -.006, 0); device.add(pad)
  const foot = slab(.013, .0075, D + .0105, .003, plastic); foot.position.set(sx * .019, -H / 2 - .003, -.0026); device.add(foot)
}
const neck = slab(.022, .022, .016, .008, plastic); neck.position.set(0, -.012, -D / 2 - .014); device.add(neck)
device.updateMatrixWorld(true)
const ball = device.localToWorld(V(0, -.012, -D / 2 - .027)), base = V(-.02, dashY(-.575), -.575)
const knuckle = new T.Mesh(new T.SphereGeometry(.0125, 28, 18), plastic); knuckle.position.copy(ball)
const elbow = V(-.02, base.y + .034, -.56)
const ring = new T.Mesh(new T.CylinderGeometry(.0135, .0135, .012, 28), satin); ring.position.copy(ball).lerp(elbow, .32); ring.quaternion.setFromUnitVectors(V(0, 1, 0), elbow.clone().sub(ball).normalize())
const pedestal = new T.Mesh(new T.CylinderGeometry(.03, .037, .01, 48), plastic); pedestal.position.copy(base).y += .005
const dome = new T.Mesh(new T.SphereGeometry(.03, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), plastic); dome.scale.y = .5; dome.position.copy(base).y += .01
const joint = new T.Mesh(new T.SphereGeometry(.0105, 24, 16), plastic); joint.position.copy(elbow)
hero.add(knuckle, ring, rod(ball, elbow, .0078, plastic), rod(elbow, base.clone().setY(base.y + .012), .0092, plastic), joint, pedestal, dome)
put(hero, HERO)

let cruise = 16, travelled = 0
const vp = V(0, 1.17, -2000)
function update(t, dt, values) {
  const speed = Number(values.speed)
  cruise += (speed - cruise) * Math.min(1, dt * 1.2)
  const move = cruise * dt, drive = Math.min(1, cruise / 16); travelled += move
  // world motion
  roadTex.offset.y = (travelled / 12) % 1; groundTex.offset.y = (travelled / 14) % 1
  forest.update(move)
  for (const p of poles) p.position.z = wrap(p.position.z + move, -370, 8)
  for (const b of blocks) b.position.z = wrap(b.position.z + move, -380, 20)
  for (const v of traffic) {
    if (v.lane === 'oncoming') { v.g.position.z += (cruise + v.own) * dt; if (v.g.position.z > 14) v.g.position.z = -range(260, 520) }
    else if (v.lane === 'lead') v.g.position.z = -34 - 9 * Math.sin(t * .11) - (1 - drive) * 6
    else { v.g.position.z += (cruise - v.own * drive) * dt; if (v.g.position.z > 14) v.g.position.z = -range(160, 380); if (v.g.position.z < -400) v.g.position.z = -120 }
  }
  // light through the roadside trees
  const flick = .5 + .5 * Math.sin(travelled * .45) * Math.sin(travelled * .173 + 1.3) + .25 * Math.sin(travelled * 1.31)
  sun.intensity = 5.5 * (1 - .5 * drive * T.MathUtils.smoothstep(flick, .35, .9))
  skyMat.uniforms.time.value = t
  device.rotation.x = -.15 + wob(t, 17.3, 23.1, 8.9) * .0012 * drive
  return {shake: .0011 * drive, streak: .085 * Math.min(1.6, cruise / 16), vanish: vp}
}
return {camHome, camAim, blur: .017, update}
}
