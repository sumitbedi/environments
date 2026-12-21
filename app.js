// Environments: a live mirrored phone placed in a moving 3D scene. Each scene is a module in envs/ (see envs/README.md).
// The phone and its mount are drawn sharp; the cabin and the passing world are drawn out of focus,
// the way a camera focused on the phone would see them.
import {status, mirror, shareWindow} from './stream.js'
import {T, WORLD, CABIN, HERO, W, H, D, put, V, wob, roundedRect, slab, setAniso} from './kit.js'

const $ = id => document.getElementById(id)
const q = new URLSearchParams(location.search)
const say = s => { $('status').textContent = s }
const canvas = $('view')
const renderer = new T.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'})
renderer.toneMapping = T.ACESFilmicToneMapping
renderer.toneMappingExposure = .82
renderer.outputColorSpace = T.SRGBColorSpace
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFSoftShadowMap
renderer.autoClear = false


// ---------- phone screen source ----------
const phone = document.createElement('canvas'); phone.width = 1080; phone.height = 2424
const P = phone.getContext('2d')
function idleScreen() {
  phone.width = 1080; phone.height = 2424
  const w = phone.width, h = phone.height, g = P.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, '#10131a'); g.addColorStop(1, '#1c2230'); P.fillStyle = g; P.fillRect(0, 0, w, h)
  const d = new Date()
  P.fillStyle = '#eef1f6'; P.textAlign = 'center'
  P.font = '300 300px system-ui'; P.fillText(d.getHours().toString().padStart(2, '0') + ':' + d.getMinutes().toString().padStart(2, '0'), w / 2, h * .34)
  P.font = '400 54px system-ui'; P.fillStyle = '#aeb6c4'; P.fillText(d.toLocaleDateString('en-GB', {weekday: 'long', day: 'numeric', month: 'long'}), w / 2, h * .34 + 110)
  P.font = '400 46px system-ui'; P.fillStyle = '#7f8898'; P.fillText('Mirror a phone to show your screen', w / 2, h * .9)
}
idleScreen()
let screenTex = null, texW = 0, texH = 0, screenDirty = true, live = false
const maxAniso = renderer.capabilities.getMaxAnisotropy(); setAniso(maxAniso)


// ---------- environment registry ----------
const ENVS = [['dashboard', 'Car dashboard'], ['handlebar', 'Two-wheeler handlebar'], ['starter', 'Desk (starter)']]
let envId = ENVS.some(e => e[0] === q.get('env')) ? q.get('env') : 'dashboard'

// ---------- scene, phone ----------
const camera = new T.PerspectiveCamera(36, 1, .05, 3000)
const pmrem = new T.PMREMGenerator(renderer)
const device = new T.Group()
const frame = new T.MeshStandardMaterial({color: 0x8793a6, roughness: .3, metalness: 1, envMapIntensity: 1.5})
const blackGlass = new T.MeshStandardMaterial({color: 0x030304, roughness: .07, metalness: 0, envMapIntensity: 1.4})
device.add(slab(W, H, D, .0106, frame, .0011))
const face = new T.Mesh(new T.ShapeGeometry(roundedRect(W - .0018, H - .0018, .0098), 24), blackGlass); face.position.z = D / 2 + .00004; device.add(face)
for (const [y, len] of [[.028, .011], [.004, .021]]) { const b = slab(.0016, len, .003, .0007, frame, .0004); b.position.set(W / 2 + .0002, y, 0); device.add(b) }
const screenMat = new T.ShaderMaterial({
  transparent: true, toneMapped: false,
  uniforms: {map: {value: null}, size: {value: new T.Vector2(1, 1)}, radius: {value: .0082}, gain: {value: 1}},
  vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 v;uniform sampler2D map;uniform vec2 size;uniform float radius,gain;
  void main(){
   vec2 p=(v-.5)*size,e=abs(p)-size*.5+radius;
   float d=length(max(e,0.))+min(max(e.x,e.y),0.)-radius,aa=fwidth(d)+1e-7;
   vec3 c=texture2D(map,v).rgb*gain;
   float hole=length(p-vec2(0.,size.y*.5-.0056))-.00185;
   c*=smoothstep(-aa,aa,hole);
   gl_FragColor=vec4(c,1.-smoothstep(-aa,aa,d));
   #include <colorspace_fragment>
  }`
})
const screen = new T.Mesh(new T.PlaneGeometry(1, 1), screenMat); screen.position.z = D / 2 + .00009; device.add(screen)
const sheen = new T.Mesh(face.geometry, new T.MeshStandardMaterial({color: 0x000000, roughness: .05, metalness: 0, envMapIntensity: 1.25, transparent: true, blending: T.AdditiveBlending, depthWrite: false}))
sheen.position.z = D / 2 + .00014; device.add(sheen)
function fitScreen() {
  const sw = W - .0046, sh = Math.min(H - .0046, sw * phone.height / phone.width)
  screen.scale.set(sw, sh, 1); screenMat.uniforms.size.value.set(sw, sh)
}

// Every scene is built once into its own THREE.Scene and kept; the one phone moves between them,
// so the mirror stream and its texture are never interrupted by a switch.
const ghost = new T.MeshBasicMaterial({colorWrite: false, depthWrite: false})
const loaded = {}
let scene, env, meta, camHome, camAim
async function load(id) {
  if (loaded[id]) return loaded[id]
  const mod = await import(`./envs/${id}.js`), sc = new T.Scene()
  device.removeFromParent(); device.position.set(0, 0, 0); device.rotation.set(0, 0, 0); device.scale.setScalar(1)
  const built = mod.build({scene: sc, renderer, device, pmrem})
  if (!device.parent) sc.add(device)
  put(device, HERO)
  device.traverse(m => { if (m.userData.standIn) m.layers.set(CABIN) })
  // The phone and mount live in their own pass, so they need stand-ins to cast shadows on the surroundings.
  const solids = []
  sc.traverse(m => { if (m.isMesh && m.layers.mask === 1 << HERO && !m.material.transparent && !m.userData.ghosted) { m.castShadow = m.receiveShadow = true; m.userData.ghosted = true; solids.push(m) } })
  for (const m of solids) { const g = m.isSkinnedMesh ? new T.SkinnedMesh(m.geometry, ghost) : new T.Mesh(m.geometry, ghost); if (m.isSkinnedMesh) { g.bind(m.skeleton, m.bindMatrix); g.frustumCulled = false } g.position.copy(m.position); g.quaternion.copy(m.quaternion); g.scale.copy(m.scale); g.castShadow = true; g.userData.standIn = true; g.layers.set(CABIN); m.parent.add(g) }
  const mats = []; device.traverse(m => { if (m.isMesh && m.material.isMeshStandardMaterial) mats.push([m.material, m.material.envMap, m.material.envMapIntensity]) })
  const values = {}; for (const c of mod.meta.controls || []) values[c.id] = (id === envId && q.get(c.id)) || c.value
  return loaded[id] = {id, meta: mod.meta, env: built, scene: sc, values, mats, parent: device.parent, position: device.position.clone(), rotation: device.rotation.clone()}
}
function activate(it) {
  it.parent.add(device); device.position.copy(it.position); device.rotation.copy(it.rotation)
  for (const [m, map, k] of it.mats) { m.envMap = map; m.envMapIntensity = k; m.needsUpdate = true }
  scene = it.scene; env = it.env; meta = it.meta; camHome = env.camHome; camAim = env.camAim; envId = it.id; values = it.values
}
let values = {}
activate(await load(envId))

// ---------- post ----------
const fsScene = new T.Scene(), fsCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsQuad = new T.Mesh(new T.PlaneGeometry(2, 2)); fsQuad.frustumCulled = false; fsScene.add(fsQuad)
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
const target = depth => { const t = new T.WebGLRenderTarget(4, 4, {type: T.HalfFloatType, depthBuffer: true}); if (depth) t.depthTexture = new T.DepthTexture(4, 4); return t }
const rtWorld = target(), rtA = target(), rtB = target(), rtCabin = target(true), rtCabinBlur = target()
const streak = new T.ShaderMaterial({depthTest: false, vertexShader: VS, uniforms: {map: {value: null}, vp: {value: new T.Vector2(.5, .5)}, amount: {value: .05}},
  fragmentShader: 'varying vec2 v;uniform sampler2D map;uniform vec2 vp;uniform float amount;void main(){vec2 d=v-vp;vec3 a=vec3(0.);for(int i=0;i<12;i++){a+=texture2D(map,v+d*(float(i)/11.-.5)*amount).rgb;}gl_FragColor=vec4(a/12.,1.);}'})
const bokeh = new T.ShaderMaterial({depthTest: false, vertexShader: VS, uniforms: {map: {value: null}, r: {value: new T.Vector2()}, turn: {value: 0}},
  fragmentShader: `varying vec2 v;uniform sampler2D map;uniform vec2 r;uniform float turn;
  void main(){vec3 a=vec3(0.);float w=0.;
   for(int i=0;i<48;i++){float f=float(i)+.5,rad=sqrt(f/48.),an=f*2.3999632+turn;
    vec3 c=texture2D(map,v+vec2(cos(an),sin(an))*rad*r).rgb;float k=1.+.35*dot(c,vec3(.333));a+=c*k;w+=k;}
   gl_FragColor=vec4(a/w,1.);}`})
const lens = new T.ShaderMaterial({depthTest: false, vertexShader: VS, uniforms: {map: {value: null}, depth: {value: null}, px: {value: new T.Vector2()}, near: {value: .05}, far: {value: 3000}, focus: {value: .5}, strength: {value: 8}, maxR: {value: 12}},
  fragmentShader: `varying vec2 v;uniform sampler2D map,depth;uniform vec2 px;uniform float near,far,focus,strength,maxR;
  float zAt(vec2 uv){float z=texture2D(depth,uv).r*2.-1.;return 2.*near*far/(far+near-z*(far-near));}
  float coc(float z){return min(maxR,abs(1./focus-1./z)*strength);}
  void main(){
   float zc=zAt(v),cc=coc(zc);vec4 a=texture2D(map,v);float w=1.;
   for(int i=0;i<36;i++){float f=float(i)+.5,rad=sqrt(f/36.)*maxR,an=f*2.3999632;
    vec2 uv=v+vec2(cos(an),sin(an))*rad*px;float zs=zAt(uv),cs=coc(zs);
    if(zs>zc)cs=min(cs,cc);
    float k=smoothstep(rad-1.,rad+1.,cs);a+=texture2D(map,uv)*k;w+=k;}
   gl_FragColor=a/w;}`})
const combine = new T.ShaderMaterial({depthTest: false, depthWrite: false, vertexShader: VS, uniforms: {world: {value: null}, cabin: {value: null}, time: {value: 0}, res: {value: new T.Vector2()}},
  fragmentShader: `varying vec2 v;uniform sampler2D world,cabin;uniform float time;uniform vec2 res;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){
   vec4 c=texture2D(cabin,v);vec3 col=texture2D(world,v).rgb*(1.-c.a)+c.rgb;
   vec2 p=v-.5;col*=1.-dot(p,p)*.5;
   gl_FragColor=vec4(col,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   gl_FragColor.rgb+=(h(v*res+fract(time)*91.)-.5)*.014;
  }`})
function pass(material, to) { fsQuad.material = material; renderer.setRenderTarget(to); renderer.render(fsScene, fsCam) }

// ---------- controls ----------
const ui = $('envcontrols')
const select = (label, options, value, onchange) => {
  const wrapEl = document.createElement('label'); wrapEl.className = 'field'
  const sp = document.createElement('span'); sp.textContent = label
  const el = document.createElement('select'); for (const [v, name] of options) el.add(new Option(name, v)); el.value = String(value); el.onchange = () => onchange(el.value)
  wrapEl.append(sp, el); return wrapEl
}
const sceneField = select('Scene', ENVS, envId, v => switchTo(v)); $('envslot').replaceWith(sceneField)
function showControls() {
  ui.replaceChildren(); const vals = values
  for (const c of meta.controls || []) ui.append(select(c.label, c.options, vals[c.id], v => { vals[c.id] = v }))
  $('persona').textContent = meta.persona || ''; sceneField.querySelector('select').value = envId
}
showControls()
// Switching: freeze the last frame, swap the scene underneath, then let the frozen frame zoom and
// dissolve away while the new scene's camera eases in.
const veil = new T.ShaderMaterial({depthTest: false, depthWrite: false, transparent: true, toneMapped: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  uniforms: {map: {value: null}, k: {value: 0}},
  fragmentShader: 'varying vec2 v;uniform sampler2D map;uniform float k;void main(){vec2 u=(v-.5)/(1.+.22*k)+.5;gl_FragColor=vec4(texture2D(map,u).rgb,1.-smoothstep(.05,1.,k));}'})
let frozen = null, fade = -1, wantFreeze = false, switching = false
async function switchTo(id) {
  if (switching || id === envId) { sceneField.querySelector('select').value = envId; return }
  switching = true; wantFreeze = true
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
  try { activate(await load(id)) } catch (e) { say('Could not load that scene: ' + e.message); fade = 0; switching = false; showControls(); return }
  bw = 0; showControls()
  const u = new URL(location.href); u.searchParams.set('env', id); for (const c of ['speed']) u.searchParams.delete(c); history.replaceState(null, '', u)
  fade = 0; switching = false
}
let ratio = q.get('ratio') || 'fill'
const stage = $('stage')
function layout() {
  const [a, b] = ratio === 'fill' ? [0, 0] : ratio.split(':').map(Number), W0 = innerWidth, H0 = innerHeight
  let w = W0, h = H0
  if (a) { const pad = W0 < 640 ? 118 : 76; w = Math.min(W0 - 32, (H0 - pad * 2) * a / b); h = w * b / a }
  stage.style.width = w + 'px'; stage.style.height = h + 'px'; stage.classList.toggle('framed', !!a)
}
$('ratioslot').replaceWith(select('Frame', [['fill', 'Fill window'], ['16:9', '16:9'], ['1:1', '1:1'], ['4:5', '4:5'], ['9:16', '9:16']], ratio, v => { ratio = v; layout() }))
addEventListener('resize', layout); layout()
// Quality: the scene is redrawn every frame, so resolution and frame rate decide how warm the laptop runs.
const QUALITY = {sharp: [2, 60], balanced: [1.5, 60], cool: [1.2, 30]}
let quality = QUALITY[q.get('quality')] ? q.get('quality') : (localStorage.getItem('env-quality-2') in QUALITY ? localStorage.getItem('env-quality-2') : 'sharp')
$('qualityslot').replaceWith(select('Quality', [['sharp', 'Sharp'], ['balanced', 'Balanced'], ['cool', 'Cool · 30 fps']], quality, v => { quality = v; localStorage.setItem('env-quality-2', v); bw = 0 }))
$('hide').onclick = () => document.body.classList.add('clean')

// ---------- sizing ----------
let bw = 0, bh = 0
function resize() {
  const dpr = Math.min(devicePixelRatio || 1, QUALITY[quality][0]), w = Math.max(2, Math.round(canvas.clientWidth * dpr)), h = Math.max(2, Math.round(canvas.clientHeight * dpr))
  if (w === bw && h === bh) return
  bw = w; bh = h; renderer.setSize(w, h, false)
  camera.aspect = w / h; const fov = env.fov || 36; camera.fov = w / h > 1.25 ? fov : fov + (1.25 - w / h) * 15; camera.updateProjectionMatrix()
  const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2)
  rtWorld.setSize(hw, hh); rtA.setSize(hw, hh); rtB.setSize(hw, hh); rtCabin.setSize(w, h); rtCabinBlur.setSize(w, h)
}

// ---------- screen sources ----------
// Three ways to fill the phone screen: an Android phone through the local server (adb + scrcpy),
// any window shared from this computer (iPhone Mirroring, QuickTime, an emulator), or a dropped file.
let source = null, demo = null
const buttons = {adb: $('connect'), window: $('share')}, labels = {adb: 'Mirror phone', window: 'Share window'}
async function start(kind) {
  if (source) { const same = source.kind === kind; source.abort(); if (same) return }   // same button stops; the other one switches
  const controller = new AbortController(), b = buttons[kind]; controller.kind = kind; source = controller; live = false
  try {
    let told = 'Showing the shared window'
    if (kind === 'adb') {
      b.textContent = 'Connecting…'
      const s = await status(); if (!s.ready) throw Error(s.message)
      told = `${s.name} mirrored over ${s.via}`
    }
    const onframe = () => { screenDirty = true; if (!live) { live = true; dropFile(); b.textContent = kind === 'adb' ? 'Disconnect' : 'Stop sharing'; b.classList.add('on'); say(told) } }
    await (kind === 'adb' ? mirror : shareWindow)(phone, controller.signal, onframe)
  } catch (e) { if (!controller.signal.aborted) say(e.message) }
  finally { b.classList.remove('on'); b.textContent = labels[kind]; if (source === controller) { if (live && controller.signal.aborted) say('Mirror stopped'); source = null; live = false; if (!demo) idleScreen(); screenDirty = true } }
}
buttons.adb.onclick = () => start('adb'); buttons.window.onclick = () => start('window')
// A screen recording or screenshot as the screen: drop a file on the page, or pass ?demo=<url>.
function dropFile() { if (demo) { if (demo.src.startsWith('blob:')) URL.revokeObjectURL(demo.src); demo.pause?.(); demo = null } }
function showFile(url, image) {
  source?.abort(); dropFile()
  if (image) { const img = demo = new Image(); img.onload = () => { if (demo === img) { phone.width = img.naturalWidth; phone.height = img.naturalHeight; P.drawImage(img, 0, 0); screenDirty = true } }; img.src = url }
  else { demo = document.createElement('video'); demo.muted = true; demo.loop = true; demo.playsInline = true; demo.src = url; demo.play().catch(() => {}) }
}
addEventListener('dragover', e => e.preventDefault())
addEventListener('drop', e => {
  e.preventDefault(); const f = e.dataTransfer.files[0]; if (!f) return
  if (!/^(video|image)\//.test(f.type)) return say('Drop a screen recording or a screenshot.')
  showFile(URL.createObjectURL(f), f.type.startsWith('image/')); say('Showing ' + f.name)
})
// ?demo= takes a file from this folder only: media from another site would lock the canvas against reading.
if (q.get('demo') && new URL(q.get('demo'), location.href).origin === location.origin) { showFile(q.get('demo'), /\.(png|jpe?g|webp)$/i.test(q.get('demo'))); say('Showing ' + q.get('demo').split('/').pop()) }
else status().then(s => { if (s.ready) start('adb'); else say(s.message) }).catch(() => say('Showing a placeholder screen'))

// ---------- record ----------
// Saves what the canvas shows (never the controls) as a video file, at the current Frame crop.
let recorder = null
function record() {
  if (recorder) { recorder.stop(); return }
  const type = window.MediaRecorder && ['video/mp4;codecs=avc1.640033', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t))
  if (!type) return say('This browser cannot record. Use Chrome.')
  const chunks = [], began = performance.now(), b = $('record'), stream = canvas.captureStream(60)
  let r
  try { r = new MediaRecorder(stream, {mimeType: type, videoBitsPerSecond: 12e6}) } catch (e) { stream.getTracks().forEach(t => t.stop()); return say('Recording could not start: ' + e.message) }
  recorder = r
  const clock = setInterval(() => { const s = Math.floor((performance.now() - began) / 1000); b.textContent = `Stop ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }, 250)
  r.ondataavailable = e => { if (e.data.size) chunks.push(e.data) }
  r.onstop = () => {
    clearInterval(clock); recorder = null; b.textContent = 'Record'; b.classList.remove('on'); stream.getTracks().forEach(t => t.stop())
    const blob = new Blob(chunks, {type}), a = document.createElement('a'), d = new Date(), two = n => String(n).padStart(2, '0')
    a.href = URL.createObjectURL(blob); a.download = `environments-${envId}-${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}.${type.includes('mp4') ? 'mp4' : 'webm'}`
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); window.lastClip = blob.size; say('Clip saved to your downloads folder')
  }
  r.onerror = () => { say('Recording stopped: the encoder failed.'); if (r.state !== 'inactive') r.stop() }
  try { r.start(500) } catch (e) { clearInterval(clock); recorder = null; stream.getTracks().forEach(t => t.stop()); return say('Recording could not start: ' + e.message) }
  b.textContent = 'Stop 0:00'; b.classList.add('on'); say('Recording. Press R or Stop to finish.')
}
$('record').onclick = record
document.addEventListener('keydown', e => { if ((e.key === 'r' || e.key === 'R') && !e.metaKey && !e.ctrlKey && !e.altKey) record() })
document.addEventListener('keydown', e => { if (e.key === 'h' || e.key === 'H') document.body.classList.toggle('clean'); if (e.key === 'Escape') document.body.classList.remove('clean') })
// Arrow keys: left and right change the scene, up and down step through the scene's first control (speed).
document.addEventListener('keydown', e => {
  if (!e.key.startsWith('Arrow') || e.metaKey || e.ctrlKey || e.altKey) return
  e.preventDefault(); if (document.activeElement && document.activeElement.tagName === 'SELECT') document.activeElement.blur()
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    const i = ENVS.findIndex(x => x[0] === envId), n = ENVS.length
    switchTo(ENVS[(i + (e.key === 'ArrowRight' ? 1 : -1) + n) % n][0])
  } else {
    const c = (meta.controls || [])[0]; if (!c) return
    const i = c.options.findIndex(o => String(o[0]) === String(values[c.id])), j = Math.max(0, Math.min(c.options.length - 1, i + (e.key === 'ArrowUp' ? 1 : -1)))
    values[c.id] = c.options[j][0]; showControls()
  }
})
const look = {x: 0, y: 0, tx: 0, ty: 0}
addEventListener('pointermove', e => { if (e.target.closest && e.target.closest('#dock')) return; look.tx = e.clientX / innerWidth * 2 - 1; look.ty = e.clientY / innerHeight * 2 - 1 })

// ---------- frame ----------
let last = 0, frames = 0, lastDraw = 0
const probe = document.createElement('canvas'); probe.width = 8; probe.height = 16
const probeCtx = probe.getContext('2d', {willReadFrequently: true}), glow = {r: 0, g: 0, b: 0, luma: 0}
const tmp = V(0, 0, 0)
function tick(ms) {
  requestAnimationFrame(tick)
  if (QUALITY[quality][1] === 30 && ms - lastDraw < 30) return
  lastDraw = ms
  const t = ms / 1000, dt = Math.min(.05, t - last || .016); last = t
  resize()
  // screen
  if (demo && demo.videoWidth && demo.readyState >= 2) { if (phone.width !== demo.videoWidth) { phone.width = demo.videoWidth; phone.height = demo.videoHeight } P.drawImage(demo, 0, 0); screenDirty = true }
  if (!screenTex || texW !== phone.width || texH !== phone.height) {
    screenTex?.dispose(); screenTex = new T.CanvasTexture(phone); screenTex.colorSpace = T.SRGBColorSpace; screenTex.anisotropy = maxAniso
    screenTex.minFilter = T.LinearMipmapLinearFilter; screenTex.generateMipmaps = true
    texW = phone.width; texH = phone.height; screenMat.uniforms.map.value = screenTex; fitScreen(); screenDirty = true
  }
  if (screenDirty) { screenTex.needsUpdate = true; screenDirty = false }
  if (fade >= 0) fade = Math.min(1, fade + dt / .9)
  const ease = fade < 0 ? 1 : 1 - Math.pow(1 - fade, 3)
  // Average colour of what the phone is showing, for scenes where the screen lights the room.
  if (frames % 6 === 0) { probeCtx.drawImage(phone, 0, 0, 8, 16); const d = probeCtx.getImageData(0, 0, 8, 16).data; let r = 0, g = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2] } const n = d.length / 4 * 255; glow.r = r / n; glow.g = g / n; glow.b = b / n; glow.luma = .2126 * glow.r + .7152 * glow.g + .0722 * glow.b }
  const state = env.update(t, dt, values, glow) || {}
  renderer.toneMappingExposure = state.exposure ?? .82
  // camera: gentle look-around plus vibration
  look.x += (look.tx - look.x) * Math.min(1, dt * 3); look.y += (look.ty - look.y) * Math.min(1, dt * 3)
  const shake = state.shake || 0
  camera.position.set(camHome.x + look.x * .05 + wob(t, 7.3, 11.9, 3.1) * shake, camHome.y - look.y * .028 + wob(t, 9.1, 13.3, 2.3) * shake * 1.5, camHome.z + wob(t, 5.3, 8.7, 1.9) * shake)
  camera.position.addScaledVector(tmp.copy(camHome).sub(camAim), .22 * (1 - ease))
  camera.lookAt(camAim); camera.rotateZ(wob(t, 6.1, 9.7, 2.9) * shake)
  const focus = camera.position.distanceTo(device.getWorldPosition(tmp))

  // 1. world, out of focus
  camera.layers.set(WORLD); renderer.setRenderTarget(rtWorld); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera)
  if (state.vanish) { tmp.copy(state.vanish).project(camera); streak.uniforms.vp.value.set(tmp.x * .5 + .5, tmp.y * .5 + .5) }
  streak.uniforms.map.value = rtWorld.texture; streak.uniforms.amount.value = state.streak || 0
  pass(streak, rtA)
  const blur = env.blur ?? .017
  bokeh.uniforms.map.value = rtA.texture; bokeh.uniforms.r.value.set(blur / camera.aspect, blur); bokeh.uniforms.turn.value = 0; pass(bokeh, rtB)
  bokeh.uniforms.map.value = rtB.texture; bokeh.uniforms.r.value.set(blur * .28 / camera.aspect, blur * .28); bokeh.uniforms.turn.value = 1.3; pass(bokeh, rtA)
  // 2. cabin, focus falling off with distance from the phone
  camera.layers.set(CABIN); renderer.setRenderTarget(rtCabin); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, camera)
  lens.uniforms.map.value = rtCabin.texture; lens.uniforms.depth.value = rtCabin.depthTexture
  lens.uniforms.px.value.set(1 / bw, 1 / bh); lens.uniforms.focus.value = focus; lens.uniforms.strength.value = bh * .0085; lens.uniforms.maxR.value = bh * .012
  pass(lens, rtCabinBlur)
  // 3. together, then the phone on top, sharp
  combine.uniforms.world.value = rtA.texture; combine.uniforms.cabin.value = rtCabinBlur.texture; combine.uniforms.time.value = t; combine.uniforms.res.value.set(bw, bh)
  renderer.setRenderTarget(null); renderer.clear(); pass(combine, null)
  renderer.clearDepth(); camera.layers.set(HERO); renderer.render(scene, camera)
  if (wantFreeze) { wantFreeze = false; frozen?.dispose(); frozen = new T.FramebufferTexture(bw, bh); renderer.copyFramebufferToTexture(frozen); veil.uniforms.map.value = frozen; veil.uniforms.k.value = 0 }
  else if (frozen) { veil.uniforms.k.value = fade < 0 ? 0 : fade; pass(veil, null); if (fade >= 1) { frozen.dispose(); frozen = null; fade = -1 } }
  if (q.get('switch') && frames === Number(q.get('at') || 40)) switchTo(q.get('switch'))
  ++frames; if (q.get('shot') && frames === Number(q.get('shot'))) document.title = 'done'
}
requestAnimationFrame(tick)
