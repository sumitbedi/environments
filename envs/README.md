# Environment modules

Each scene is one file in this folder. `app.js` (the core) owns the renderer, the phone
model with the live screen, the depth-of-field passes and the controls bar. A scene only builds its
surroundings and says where the phone and camera go. `dashboard.js` is the reference: copy its shape.

```js
import {T, WORLD, CABIN, HERO, W, H, D, put, V, rnd, range, wrap, wob, roundedRect, slab, rod, beam, paint} from '../kit.js'
export const meta = {id, name, persona, controls: [{id, label, value, options: [[value, 'Label'], ...]}]}
export function build({scene, renderer, device, pmrem}) {
  ...
  return {camHome, camAim, blur, update(t, dt, values)}   // update returns {shake, streak, vanish}
}
```

Rules
- Units are metres. The phone body is W x H x D (0.072 x 0.1528 x 0.0086); its screen faces local +Z.
- Three render passes, chosen with `put(object, LAYER)`:
  - `WORLD`: far background. Drawn heavily out of focus with motion streaks towards `vanish`. Low detail is fine here.
  - `CABIN`: surroundings within about 2 m. Focus falls off with distance from the phone. Nothing in this pass may sit between the camera and the phone.
  - `HERO`: the phone mount and anything touching the phone. Always sharp. The core puts `device` in this pass.
- Lights are filtered by pass too: give outdoor lights `layers.set(WORLD)` and near lights `layers.set(CABIN); layers.enable(HERO)`. Keep exactly one DirectionalLight and one HemisphereLight per pass. Only the near DirectionalLight casts shadows.
- Set `device.position` / `device.rotation` yourself, build the mount around it, and give every MeshStandardMaterial on `device` an `envMap` from `pmrem.fromScene(...)` (see dashboard.js).
- `camHome` is the camera position, `camAim` the point it looks at (normally the phone). Place the camera where that persona's eye really is, even if the phone ends up small (not below about 30% of frame height) and facing the camera within about 12 degrees so the screen stays readable.
- `update(t, dt, values)` runs every frame; `values` holds the current value of each control in `meta.controls` (strings). Return `{shake}` in metres of camera vibration, `{streak}` 0-0.14 for motion blur and `{vanish}` a world-space Vector3 far along the direction of travel.
- No network requests. Prefer procedural geometry, canvas textures and shaders. Hands and people only from a properly modelled, licensed asset (see `glove.js`), never built from primitives.
- Register a new scene by adding it to the `ENVS` list in `app.js`.
- Trees: do not write your own. `import {roadsideTrees} from '../kit.js'`; `const forest = roadsideTrees({left: -4.6, right: 8.4}); world.add(forest.group)` before `put(world, WORLD)`, then `forest.update(metresMovedThisFrame)` in update. `left`/`right` are the x of the nearest tree line on each side of the road.
- Optional return fields from build: `fov` (vertical degrees, default 36).
- `update(t, dt, values, screen)`: the 4th argument is the average colour of what the phone is showing right now, `{r, g, b, luma}` in 0-1 (sRGB values, updated about ten times a second). Use it when the screen is a light source.
- `update` may also return `exposure` (default 0.82) to set the camera exposure for that frame.
