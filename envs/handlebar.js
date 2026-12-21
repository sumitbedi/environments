// Open-air commuter motorcycle; metres, travel along -Z, left-hand traffic.
import {loadGlove, WRAP, COVER, mix} from '../glove.js'
import {T, WORLD, CABIN, HERO, W, H, D, put, V, rnd, range, wrap, rod, beam, slab, paint, roundedRect, roadsideTrees} from '../kit.js'

export const meta = {
  id: 'handlebar', name: 'Two-wheeler handlebar', persona: 'Delivery rider or bike-taxi captain',
  controls: [{id: 'speed', label: 'Speed', value: 11, options: [[0, 'Stopped'], [6, 'Lane · 20 km/h'], [11, 'City · 40 km/h'], [18, 'Open road · 65 km/h']]},
    {id: 'hands', label: 'Hands', value: 'on', options: [['on', 'Gloved'], ['off', 'None']]}]
}

export function build({scene, renderer, device, pmrem}) {
const camHome = V(0, 1.42, -.12), camAim = V(0, 1.218, -.62)
// Higher rider eye; the phone is independent of the camera aim (39-degree FOV).
const HORIZON = new T.Color(.92, .55, .32)
scene.fog = new T.FogExp2(HORIZON.clone().multiplyScalar(.95), .0052)
const sunDir = V(-.47, .22, -.85).normalize()
const sunOut = new T.DirectionalLight(new T.Color(1, .7, .44), 8)
sunOut.position.copy(sunDir).multiplyScalar(50)
const hemiOut = new T.HemisphereLight(0x99b3ff, 0x805c3d, 1.9)
const sun = new T.DirectionalLight(new T.Color(1, .72, .46), 7)
sun.position.copy(camAim).addScaledVector(sunDir, 3); sun.target.position.copy(camAim)
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048)
Object.assign(sun.shadow.camera, {left: -.6, right: .6, top: .6, bottom: -.6, near: .5, far: 5})
sun.shadow.bias = -.0002; sun.shadow.normalBias = .001; sun.shadow.radius = 4
const hemi = new T.HemisphereLight(0xb3c2ff, 0x6b4d33, 1.6)
for (const light of [sunOut, hemiOut]) { light.layers.set(WORLD); scene.add(light) }
for (const light of [sun, sun.target, hemi]) { light.layers.set(CABIN); light.layers.enable(HERO); scene.add(light) }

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

// Open-air reflection probe: no car roof or windscreen to darken the phone.
const probe = new T.Scene()
probe.add(new T.Mesh(new T.SphereGeometry(40, 32, 16), skyMat))
const skyEnv = pmrem.fromScene(probe, .01).texture
scene.environment = skyEnv; scene.environmentIntensity = .7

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
const forest = roadsideTrees({left: -4.6, right: 8.4}); world.add(forest.group)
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

// ---------- cabin: every part stays below or behind the phone ----------
const cabin = new T.Group(); scene.add(cabin)
const metal = new T.MeshStandardMaterial({color: 0x858b91, metalness: .95, roughness: .28, envMap: skyEnv})
const black = new T.MeshStandardMaterial({color: 0x17191b, roughness: .5, metalness: .15, envMap: skyEnv})
const rubber = new T.MeshStandardMaterial({color: 0x090a0b, roughness: .9, envMap: skyEnv})
const enamel = new T.MeshStandardMaterial({color: 0x294548, roughness: .28, metalness: .45, envMap: skyEnv})
const add = (parent, geometry, material, x, y, z) => {
  const m = new T.Mesh(geometry, material); m.position.set(x, y, z); parent.add(m); return m
}
// Rounded rear-view glass: local XY supplies normalized coordinates on the shaped face.
const mirrorMat = new T.ShaderMaterial({
  fog: false, uniforms: {distance: {value: 0}},
  vertexShader: `varying vec2 p;void main(){p=position.xy/vec2(.128,.078)+.5;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `varying vec2 p;uniform float distance;
    void main(){
      float horizon=.48;
      vec3 col=mix(vec3(.94,.62,.38),vec3(.38,.55,.75),smoothstep(horizon,1.,p.y));
      float treetop=.55+.025*sin(p.x*73.)+.018*sin(p.x*139.);
      if(p.y<treetop) col=vec3(.12,.18,.12);
      float depth=max((horizon-p.y)/horizon,0.);
      float centre=.48, halfwidth=.015+depth*.65;
      if(p.y<horizon && abs(p.x-centre)<halfwidth){
        col=vec3(.27,.28,.29)*(1.-depth*.16);
        // Rearward scene: increasing distance carries each dash UP towards the horizon.
        float metres=2./max(depth,.025);
        float dash=1.-smoothstep(.30,.38,fract((metres-distance)/4.));
        float line=1.-smoothstep(.004*depth,.012*depth+.001,abs(p.x-centre));
        col=mix(col,vec3(.88,.83,.64),dash*line*smoothstep(0.,.12,depth));
        float edge=1.-smoothstep(.008,.018,abs(abs(p.x-centre)-halfwidth*.87));
        col=mix(col,vec3(.75,.73,.65),edge*.65);
      }
      float vignette=1.-.27*smoothstep(.2,.67,length((p-.5)*vec2(1.,.85)));
      gl_FragColor=vec4(col*vignette,1.);
    }`
})
// Bar advanced 12 cm from the starting layout: grip ends fit the camera frame.
// Rising shoulders and lower swept-back grip ends (0.72 m overall).
const barY = 1.08, barZ = -0.740
cabin.add(rod(V(-.13, barY, barZ), V(.13, barY, barZ), .012, metal))
const buttonMat = new T.MeshStandardMaterial({color: 0x62696a, roughness: .48})
const red = new T.MeshStandardMaterial({color: 0xb53120, roughness: .45})
const gripAnchors = new Map()
for (const s of [-1, 1]) {
  const shoulder = V(s*.21, 1.105, -0.695), inner = V(s*.24, 1.065, -0.670), outer = V(s*.355, 1.06, -0.650)
  cabin.add(rod(V(s*.13, barY, barZ), shoulder, .012, metal), rod(shoulder, inner, .012, metal))
  gripAnchors.set(s, {inner, outer})
  const grip = new T.Group(); grip.position.copy(inner)
  grip.quaternion.setFromUnitVectors(V(0,1,0), outer.clone().sub(inner).normalize())
  add(grip, new T.CylinderGeometry(.017,.017,.115,32), rubber, 0,.0575,0)
  add(grip, new T.CylinderGeometry(.023,.023,.006,32), rubber, 0,0,0)
  for(let i=0;i<8;i++) {
    const rib = add(grip, new T.TorusGeometry(.017,.0008,8,32), black, 0,.014+i*.012,0)
    rib.rotation.x=Math.PI/2
  }
  const weight=add(grip,new T.SphereGeometry(1,24,16),metal,0,.12,0); weight.scale.set(.017,.012,.017)
  cabin.add(grip)
  const switches = slab(.043,.042,.048,.010,black); switches.position.set(s*.216,1.068,-0.668); switches.rotation.x=-.45; cabin.add(switches)
  for(let i=0;i<3;i++) {
    const button=slab(.012,.009,.005,.003,s>0 && i===0 ? red : buttonMat)
    button.position.set((i-1)*.013,.008,.026); switches.add(button)
  }
  const perch=slab(.025,.027,.036,.006,black); perch.position.set(s*.234,1.078,-0.695); cabin.add(perch)
  const points=[V(s*.232,1.078,-0.699),V(s*.257,1.079,-0.714),V(s*.293,1.075,-0.715),V(s*.327,1.066,-0.700),V(s*.357,1.06,-0.683)]
  for(let i=1;i<points.length;i++) cabin.add(rod(points[i-1],points[i],.0045,metal))
  const tip=points.at(-1); add(cabin,new T.SphereGeometry(.0065,16,12),metal,tip.x,tip.y,tip.z)
  // Outward stalks and deep rounded housings, with glass aimed directly at the eye.
  const root=V(s*.215,1.09,-0.700), elbow=V(s*.262,1.2,-0.790), end=V(s*.315,1.262,-0.860)
  cabin.add(rod(root,elbow,.0045,metal),rod(elbow,end,.0045,metal))
  const mirror = new T.Group(); mirror.position.copy(end); mirror.lookAt(camHome)
  const housing=slab(.14,.09,.023,.027,black); mirror.add(housing)
  const glass=add(mirror,new T.ShapeGeometry(roundedRect(.128,.078,.021)),mirrorMat,0,0,.0122)
  glass.name='rear-view-glass'; cabin.add(mirror)
}
// Round analogue speedometer, below and behind the cradle.
const gauge = new T.Group(); gauge.position.set(0, 1.10, -.86); gauge.rotation.x = -.57
add(gauge, new T.CylinderGeometry(.061, .064, .034, 48), black, 0, 0, 0).rotation.x = Math.PI / 2
const dialTex = paint([256, 256], (c, w, h) => {
  c.fillStyle = '#171b1b'; c.fillRect(0, 0, w, h)
  c.strokeStyle = '#c9d2bf'; c.fillStyle = '#c9d2bf'; c.lineWidth = 3
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '16px sans-serif'
  for (let i = 0; i <= 24; i++) {
    const a = (140 + i * 260 / 24) * Math.PI / 180, r = i % 4 ? 98 : 89
    c.beginPath(); c.moveTo(128 + r * Math.cos(a), 128 + r * Math.sin(a)); c.lineTo(128 + 109 * Math.cos(a), 128 + 109 * Math.sin(a)); c.stroke()
    if (i % 4 === 0) c.fillText(String(i * 5), 128 + 73 * Math.cos(a), 128 + 73 * Math.sin(a))
  }
  c.font = '12px sans-serif'; c.fillText('km/h', 128, 166)
  c.fillStyle = '#829477'; c.fillRect(99, 184, 58, 18)
  c.fillStyle = '#16221a'; c.fillText('02841', 128, 194)
})
add(gauge, new T.CircleGeometry(.055, 48), new T.MeshStandardMaterial({map: dialTex, roughness: .5}), 0, 0, .018)
const needle = beam(V(0, -.012, .020), V(0, .043, .020), .002, .001, new T.MeshBasicMaterial({color: 0xed7342}))
const needlePivot = new T.Group(); needlePivot.add(needle); gauge.add(needlePivot)
add(gauge, new T.SphereGeometry(.004, 12, 8), metal, 0, 0, .022); cabin.add(gauge)
// Sculpted tank: nose extended under the bar so its cap enters the low camera frame.
const cowl = add(cabin, new T.SphereGeometry(1, 40, 20), enamel, 0, .99, -.95); cowl.scale.set(.19,.09,.14)
const rings=[[-.70,.045,.94,1.04],[-.66,.11,.87,1.065],[-.58,.16,.82,1.025],[-.40,.185,.78,.98],[-.17,.14,.75,.91],[.05,.035,.77,.84]]
const vertices=[], indices=[], segments=40
for(const [z,width,bottom,top] of rings) for(let j=0;j<=segments;j++) {
  const a=j/segments*Math.PI*2
  vertices.push(Math.sin(a)*width,(top+bottom)/2+Math.cos(a)*(top-bottom)/2,z)
}
for(let i=0;i<rings.length-1;i++) for(let j=0;j<segments;j++) {
  const a=i*(segments+1)+j,b=a+segments+1; indices.push(a,b,a+1,b,b+1,a+1)
}
const tankGeo=new T.BufferGeometry(); tankGeo.setAttribute('position',new T.Float32BufferAttribute(vertices,3)); tankGeo.setIndex(indices); tankGeo.computeVertexNormals()
cabin.add(new T.Mesh(tankGeo,enamel))
const cap=add(cabin,new T.CylinderGeometry(.026,.028,.006,40),metal,0,1.068,-.66)
const capInset=add(cabin,new T.CylinderGeometry(.020,.020,.002,32),black,0,1.072,-.66)
const latch=slab(.018,.005,.005,.002,metal); latch.position.set(0,1.074,-.66); latch.rotation.x=-Math.PI/2; cabin.add(latch)
cabin.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true })
put(cabin, CABIN)
// Real glove models (Valve's SteamVR glove), fitted to the grips once they load. The left is a mirror of the right.
const gloves = [], FIT = {hole: [.024, .002, .058], yaw: 20, pitch: 4}
const sleeveMat = new T.MeshStandardMaterial({color: 0x2b3140, roughness: .88, envMap: skyEnv, envMapIntensity: .45})
for (const s of [-1, 1]) loadGlove().then(g => {
  const {inner, outer} = gripAnchors.get(1), side = new T.Group(), holder = new T.Group(), spin = new T.Group()
  side.scale.x = s; holder.position.copy(inner).lerp(outer, .42)
  // model axes: palm +X, thumb +Y, fingers +Z -> palm down, thumb to the bike's centre, fingers forward
  const base = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(V(0, -1, 0), V(-1, 0, 0), V(0, 0, -1)))
  holder.quaternion.setFromAxisAngle(V(0, 1, 0), FIT.yaw * Math.PI / 180).multiply(new T.Quaternion().setFromAxisAngle(V(1, 0, 0), FIT.pitch * Math.PI / 180)).multiply(base)
  g.root.position.set(...FIT.hole).negate()
  const sleeve = new T.Mesh(new T.CylinderGeometry(.040, .050, .30, 32), sleeveMat); sleeve.rotation.x = Math.PI / 2; sleeve.position.set(.016, .006, -.150); g.root.add(sleeve)
  const cuff = new T.Mesh(new T.TorusGeometry(.041, .005, 10, 40), sleeveMat); cuff.position.set(.016, .006, -.006); g.root.add(cuff)
  g.root.userData.material.envMap = skyEnv; g.root.userData.material.envMapIntensity = .5
  spin.add(g.root); holder.add(spin); side.add(holder); scene.add(side)
  side.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true }); put(side, CABIN)
  gloves.push({s, side, spin, g, pose: {}})
})

// ---------- hero: bar clamp, rigid arm, ball joint, four corner cradle ----------
device.position.set(0, 1.17, -.60); device.rotation.set(-.52, 0, 0)
device.traverse(m => {
  if (!m.isMesh) return
  for (const material of Array.isArray(m.material) ? m.material : [m.material]) {
    if (material.isMeshStandardMaterial) { material.envMap = skyEnv; if (material.transparent) material.envMapIntensity = .22; material.needsUpdate = true }
  }
})
const hero = new T.Group(); scene.add(hero)
const plastic = black.clone(); plastic.roughness = .4
const back = slab(W - .009, H - .017, .006, .008, plastic)
back.position.set(0, 0, -D / 2 - .004); device.add(back)
for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
  // Maximum edge overlap: 1.5 mm (screen starts 2.3 mm inside the body).
  const jaw = slab(.005,.014,D+.006,.0015,plastic,.0005)
  jaw.position.set(sx*(W/2+.001),sy*(H/2-.007),-.0005); device.add(jaw)
  const foot=slab(.012,.004,D+.006,.001,plastic,.0005)
  foot.position.set(sx*(W/2-.004),sy*(H/2+.0005),-.0005); device.add(foot)
}
device.updateMatrixWorld(true)
const ball=device.localToWorld(V(0,-.021,-D/2-.018)), clamp=V(0,barY,barZ)
const collar=add(hero,new T.TorusGeometry(.015,.004,12,36),plastic,0,barY,barZ); collar.rotation.y=Math.PI/2
const clampBlock=slab(.056,.026,.034,.006,plastic); clampBlock.position.copy(clamp); hero.add(clampBlock)
for(const x of [-.019,.019]) {
  const bolt=add(hero,new T.CylinderGeometry(.004,.004,.004,6),metal,x,barY+.015,barZ+.007)
  add(hero,new T.CylinderGeometry(.0018,.0018,.0005,6),black,x,barY+.0173,barZ+.007)
}
hero.add(rod(V(0,barY+.014,barZ),ball,.008,plastic))
add(hero,new T.SphereGeometry(.011,24,16),rubber,ball.x,ball.y,ball.z)
hero.add(rod(ball,device.localToWorld(V(0,-.021,-D/2-.005)),.009,plastic))
hero.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true }); put(hero, HERO)

let cruise = 11, travelled = 0
const vanish = V(0, 1.35, -2000)
function update(t, dt, values) {
  const requested = Number(values.speed ?? 11), speed = Number.isFinite(requested) ? T.MathUtils.clamp(requested, 0, 18) : 11
  const step = Math.max(0, dt)
  cruise += (speed - cruise) * (1 - Math.exp(-step * 2))
  const move = cruise * step, drive = T.MathUtils.clamp(cruise / 18, 0, 1); travelled += move
  roadTex.offset.y = (travelled / 12) % 1; groundTex.offset.y = (travelled / 14) % 1
  forest.update(move)
  mirrorMat.uniforms.distance.value = travelled
  for (const p of poles) p.position.z = wrap(p.position.z + move, -370, 8)
  for (const b of blocks) b.position.z = wrap(b.position.z + move, -380, 20)
  for (const v of traffic) {
    const relative = v.lane === 'oncoming' ? cruise + v.own : cruise - (v.lane === 'lead' ? 11 : v.own)
    v.g.position.z += relative * step
    if (v.g.position.z > 14) v.g.position.z = -range(180, 380)
    if (v.g.position.z < -520) v.g.position.z = -range(60, 160)
  }
  for (const gl of gloves) {
    gl.side.visible = (values.hands ?? 'on') === 'on'
    // Throttle hand rolls a little with the engine; every so often two fingers reach out to cover the lever.
    const phase = gl.s > 0 ? 0 : 3.7, cycle = (t + phase) % 11, cover = T.MathUtils.smoothstep(cycle, 0, .7) * (1 - T.MathUtils.smoothstep(cycle, 2.6, 3.4))
    gl.g.setPose(mix(WRAP, COVER, cover * (drive > .05 ? 1 : .4), gl.pose))
    const roll = gl.s > 0 ? (.035 * Math.sin(t * .55) + .02 * Math.sin(t * 1.7 + 1)) * drive : .01 * Math.sin(t * .4 + 2)
    gl.spin.rotation.y = roll + (Math.sin(t * 31 + gl.s) * .0025 + Math.sin(t * 47) * .0015) * (.3 + drive)
  }
  needlePivot.rotation.z = (130 - cruise * 3.6 / 120 * 260) * Math.PI / 180
  skyMat.uniforms.time.value = t
  const flick = .5 + .5 * Math.sin(travelled * .45) * Math.sin(travelled * .173 + 1.3)
  sun.intensity = 7 * (1 - .28 * drive * T.MathUtils.smoothstep(flick, .35, .9))
  // Core moves the eye; the rigid phone/mount relationship stays intact.
  return {shake: .0004 + .0018 * drive, streak: .14 * drive, vanish}
}
update(0, 0, {speed: 11})
return {camHome, camAim, fov: 39, blur: .017, update}
}
