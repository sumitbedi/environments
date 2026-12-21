// Starter scene: a phone on a small stand on a desk. Copy this file to make your own scene.
//
//   1. Copy it:        cp envs/starter.js envs/kitchen.js
//   2. Change meta.id to the new file name ('kitchen') and give it a name.
//   3. Register it:    add ['kitchen', 'Kitchen counter'] to the ENVS list near the top of app.js.
//   4. Reload the page and pick it from the Scene menu.
//
// Units are metres, +Y is up, and the camera looks towards -Z. The full rules are in envs/README.md.
import {T, WORLD, CABIN, HERO, W, H, D, put, V, slab, wob} from '../kit.js'

// What the controls bar shows. Each control becomes a menu; update() receives the chosen values.
export const meta = {
  id: 'starter', name: 'Desk (starter)', persona: 'Someone at their desk',
  controls: [{id: 'light', label: 'Light', value: 'day', options: [['day', 'Daylight'], ['evening', 'Evening']]}]
}

export function build({scene, renderer, device, pmrem}) {
  const DESK = .74                                   // desk height

  // ---- 1. Lights. One sun + one sky light for the far background (WORLD),
  //         and one of each for everything near (CABIN and the phone's HERO pass).
  const farSun = new T.DirectionalLight(0xfff1dc, 3), farSky = new T.HemisphereLight(0xcfe0ff, 0x8a7460, 1.4)
  for (const l of [farSun, farSky]) { l.layers.set(WORLD); scene.add(l) }
  const sun = new T.DirectionalLight(0xfff1dc, 4), sky = new T.HemisphereLight(0xdde8ff, 0x9a8468, 1.1)
  sun.position.set(-.9, DESK + 1.4, .5); sun.target.position.set(0, DESK, -.45)
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .006; sun.shadow.radius = 6
  Object.assign(sun.shadow.camera, {left: -.8, right: .8, top: .8, bottom: -.8, near: .2, far: 5})
  for (const l of [sun, sun.target, sky]) { l.layers.set(CABIN); l.layers.enable(HERO); scene.add(l) }

  // ---- 2. WORLD: the far background. It is drawn heavily out of focus, so simple shapes are enough.
  const world = new T.Group()
  const wall = new T.Mesh(new T.PlaneGeometry(14, 6), new T.MeshStandardMaterial({color: 0xd9d2c6, roughness: 1}))
  wall.position.set(0, 2, -5); world.add(wall)
  const pane = new T.Mesh(new T.PlaneGeometry(2.2, 1.6), new T.MeshBasicMaterial({color: 0xffffff}))   // a bright window makes soft blur discs
  pane.position.set(-1.6, 1.9, -4.95); world.add(pane)
  const shelf = new T.Mesh(new T.BoxGeometry(1.8, .9, .3), new T.MeshStandardMaterial({color: 0x6b5a48, roughness: .8}))
  shelf.position.set(1.7, 1.2, -4.6); world.add(shelf)
  // The backdrop is a big inside-out sphere. Do not use scene.background: it would be painted over every pass.
  world.add(new T.Mesh(new T.SphereGeometry(60, 24, 12), new T.MeshBasicMaterial({color: 0xcfc8bc, side: T.BackSide})))
  scene.add(put(world, WORLD))

  // ---- 3. CABIN: things within arm's reach. Focus falls off with distance from the phone.
  //         Nothing here may sit between the camera and the phone.
  const cabin = new T.Group()
  const wood = new T.MeshStandardMaterial({color: 0xb08a5e, roughness: .55})
  const desk = new T.Mesh(new T.BoxGeometry(1.8, .04, 1.1), wood); desk.position.set(0, DESK - .02, -.55); cabin.add(desk)
  const mug = new T.Mesh(new T.CylinderGeometry(.04, .036, .09, 40), new T.MeshStandardMaterial({color: 0xf2efe9, roughness: .35}))
  mug.position.set(.24, DESK + .045, -.62); cabin.add(mug)
  const book = slab(.15, .21, .018, .004, new T.MeshStandardMaterial({color: 0x2f4a66, roughness: .7}))
  book.rotation.set(-Math.PI / 2, 0, .3); book.position.set(-.26, DESK + .009, -.56); cabin.add(book)
  cabin.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true })
  scene.add(put(cabin, CABIN))

  // ---- 4. Reflections for the phone's glass and metal: a small, rough picture of the surroundings.
  const probe = new T.Scene()
  probe.add(new T.Mesh(new T.SphereGeometry(20, 24, 12), new T.MeshBasicMaterial({color: 0xbfb8ac, side: T.BackSide})))
  const glow = new T.Mesh(new T.PlaneGeometry(8, 6), new T.MeshBasicMaterial({color: 0xffffff})); glow.position.set(-6, 5, -8); glow.lookAt(0, 0, 0); probe.add(glow)
  const env = pmrem.fromScene(probe, .02).texture
  device.traverse(m => { if (m.isMesh && m.material.isMeshStandardMaterial) { m.material.envMap = env; m.material.needsUpdate = true } })

  // ---- 5. The phone. Place and tilt it, then build whatever holds it as children of `device`
  //         (they are drawn sharp, in the HERO pass). The screen faces the phone's local +Z.
  const TILT = -.3                                   // leaning back about 17 degrees
  device.position.set(0, DESK + H / 2 * Math.cos(TILT) + .004, -.45); device.rotation.set(TILT, 0, 0)
  const metal = new T.MeshStandardMaterial({color: 0x9aa0a8, roughness: .35, metalness: 1, envMap: env})
  const lip = slab(.06, .012, .022, .004, metal); lip.position.set(0, -H / 2 - .004, .004); device.add(lip)        // the phone rests on this
  const back = slab(.05, .1, .006, .003, metal); back.position.set(0, -H / 2 + .046, -D / 2 - .004); device.add(back)
  const foot = slab(.07, .006, .09, .003, metal); foot.rotation.x = -TILT; foot.position.set(0, -H / 2 - .008, -.03); device.add(foot)

  // ---- 6. The camera: where this person's eye really is, and what it looks at.
  const camHome = V(.03, DESK + .3, .02), camAim = V(0, DESK + .075, -.45)

  // ---- 7. Every frame. t = seconds since start, dt = seconds since the last frame,
  //         values = the current choice for each control in meta.controls.
  function update(t, dt, values) {
    const evening = values.light === 'evening'
    sun.color.set(evening ? 0xffb070 : 0xfff1dc); sun.intensity = evening ? 2.4 : 4
    sky.intensity = evening ? .5 : 1.1; farSun.intensity = evening ? 1.2 : 3; farSky.intensity = evening ? .6 : 1.4
    pane.material.color.set(evening ? 0xffc890 : 0xffffff)
    // shake: camera vibration in metres. streak: motion blur towards `vanish` (0 for a still scene).
    return {shake: .00015, streak: 0, exposure: evening ? .7 : .82}
  }
  // blur: how soft the far background is. fov: vertical field of view in degrees.
  return {camHome, camAim, blur: .02, fov: 34, update}
}
