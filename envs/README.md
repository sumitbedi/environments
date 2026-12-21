# Build your own environment

An environment is one JavaScript file in this folder. It builds the surroundings (a kitchen, a train, a shop counter) and says where the phone and the camera go. Everything else is done for you by `app.js`: the phone with its live screen, the out-of-focus background, the controls bar, scene switching and recording.

You need a little JavaScript and some [three.js](https://threejs.org/docs/) basics (meshes, materials, lights). No build step: save the file and reload the page.

## Quick start

1. Copy the starter scene:
   ```sh
   cp envs/starter.js envs/kitchen.js
   ```
2. In the new file, change `meta.id` to `'kitchen'` (it must match the file name) and set `meta.name` and `meta.persona`.
3. Register it in the `ENVS` list near the top of `app.js`:
   ```js
   const ENVS = [['dashboard', 'Car dashboard'], ['handlebar', 'Two-wheeler handlebar'], ['starter', 'Desk (starter)'], ['kitchen', 'Kitchen counter']]
   ```
4. Start the server (`python3 serve.py`) and open `http://127.0.0.1:8376/?env=kitchen`.
5. Edit, save, reload. Errors show in the browser console (View → Developer → JavaScript Console).

To work without a phone, add `&demo=docs/sample-screen.png` to the address, or drag any screenshot onto the page.

`starter.js` is short and commented line by line. `dashboard.js` and `handlebar.js` are the full examples: moving road, trees, traffic, a mount, gloved hands.

## The shape of a scene

```js
import {T, WORLD, CABIN, HERO, W, H, D, put, V} from '../kit.js'

export const meta = {
  id: 'kitchen',                       // same as the file name
  name: 'Kitchen counter',             // shown in the Scene menu
  persona: 'Home cook',                // shown at the top left
  controls: [                          // each one becomes a menu in the controls bar
    {id: 'steam', label: 'Steam', value: 'on', options: [['on', 'On'], ['off', 'Off']]}
  ]
}

export function build({scene, renderer, device, pmrem}) {
  // add lights and objects to `scene`, place `device` (the phone)
  return {
    camHome: V(0, 1.3, 0),             // where the camera is
    camAim:  V(0, 1.0, -.45),          // what it looks at (normally the phone)
    blur: .017,                        // softness of the far background
    fov: 36,                           // optional, vertical field of view in degrees
    update(t, dt, values, screen) {    // runs every frame
      return {shake: 0, streak: 0}
    }
  }
}
```

- `T` is three.js. `V(x, y, z)` makes a vector.
- Units are metres. +Y is up. The phone body is `W` × `H` × `D` (0.072 × 0.1528 × 0.0086) and its screen faces its local +Z.
- `device` is the phone. Set `device.position` and `device.rotation`, and add its mount or stand as children of `device`.

## The three layers

Every object goes in one of three layers with `put(object, LAYER)`. This is what makes the phone sharp and the rest soft.

| Layer | What goes in it | How it is drawn |
|---|---|---|
| `WORLD` | The far background: sky, buildings, a room's far wall | Heavily out of focus, with motion streaks if you ask for them. Low detail is fine |
| `CABIN` | Things within about 2 m: the desk, the dashboard, a mug | Focus falls off with distance from the phone |
| `HERO` | The phone and whatever holds it | Always sharp. `app.js` puts `device` and its children here |

Nothing in `CABIN` may sit between the camera and the phone, or it will be drawn behind the phone anyway and look wrong.

## Lights

Lights are filtered by layer too, so you need two sets:

- Far lights: `light.layers.set(WORLD)`.
- Near lights: `light.layers.set(CABIN); light.layers.enable(HERO)`.

Keep exactly one `DirectionalLight` and one `HemisphereLight` in each set. Only the near `DirectionalLight` should cast shadows. Call `castShadow = receiveShadow = true` on your `CABIN` meshes; the phone's shadow is handled for you.

## Reflections

The phone's glass and metal need something to reflect. Build a rough picture of the surroundings in a throwaway scene, turn it into an environment map with `pmrem.fromScene(...)`, and give it to every standard material on the phone and its mount:

```js
const env = pmrem.fromScene(probe, .02).texture
device.traverse(m => { if (m.isMesh && m.material.isMeshStandardMaterial) { m.material.envMap = env; m.material.needsUpdate = true } })
```

`starter.js` shows the smallest version: a grey sphere with one bright panel.

## `update(t, dt, values, screen)`

Runs every frame.

| Argument | Meaning |
|---|---|
| `t` | Seconds since the page loaded |
| `dt` | Seconds since the last frame |
| `values` | The current choice for each control in `meta.controls`, by id. Values arrive as strings once the user changes a menu, so use `Number(values.speed)` for numbers |
| `screen` | Average colour of what the phone is showing, `{r, g, b, luma}` from 0 to 1. Useful when the screen lights the room |

Return any of:

| Field | Meaning |
|---|---|
| `shake` | Camera vibration in metres. About 0.0004 parked, 0.002 on a moving bike |
| `streak` | Motion blur of the far background, 0 to 0.14 |
| `vanish` | A far-away `Vector3` in the direction of travel. Streaks point at it |
| `exposure` | Camera exposure for this frame. Default 0.82 |

The first control in `meta.controls` is the one the ↑ and ↓ keys step through, so put speed (or your main control) first.

## Helpers in `kit.js`

| Helper | What it gives you |
|---|---|
| `slab(w, h, d, radius, material)` | A box with rounded corners |
| `rod(a, b, radius, material)` | A cylinder from point `a` to point `b` |
| `beam(a, b, width, depth, material)` | A box from point `a` to point `b` |
| `roundedRect(w, h, r)` | A rounded rectangle `Shape` |
| `paint(size, draw, repeat)` | A texture you draw with canvas commands |
| `roadsideTrees({left, right})` | A ready-made scrolling avenue of trees. Add `forest.group` to your world, then call `forest.update(metresMoved)` each frame |
| `rnd()`, `range(a, b)` | Repeatable random numbers |
| `wob(t, a, b, c)` | A smooth wobble between -1 and 1 |
| `wrap(z, lo, hi)` | Loops a position, for objects that scroll past forever |

## Making it believable

- **Put the camera where that person's eye is.** A rider looks down at the handlebar from above; a driver looks across at the dashboard. Do this even when it makes the phone smaller. Do not go below about 30% of the frame height, or the screen stops being readable.
- **Hold the phone the way that person would.** A mount, a stand, propped against a jar. Keep the screen facing the camera within about 12 degrees.
- **Match the light to the place.** Low warm sun in a car, tube light in a shop, only the screen's glow in a dark room.
- **Decide what moves.** A road scrolls, a counter does not. A little camera shake sells motion.
- **Hands and people:** use a properly modelled, licensed asset, as `glove.js` does. Hands built from spheres and capsules look like balloons.

## Things that go wrong

| What you see | Why |
|---|---|
| Only the phone shows, on a flat colour | You set `scene.background`. It is painted over every layer. Use a big inside-out sphere in `WORLD` instead (see `starter.js`) |
| An object is missing | It has no layer. Call `put(group, WORLD)` or `put(group, CABIN)` after adding all its children |
| Everything is black | The lights are not on the right layers |
| An object is drawn behind the phone but should be in front | Something in `CABIN` is between the camera and the phone. Move it, or make it a child of `device` |
| The phone looks flat and grey | Its materials have no `envMap` |
| The scene does not appear in the menu | It is not in the `ENVS` list in `app.js`, or `meta.id` does not match the file name |

## Working with an AI assistant

These scenes were built with AI coding tools. Give the assistant this file, `starter.js` and `dashboard.js`, describe the place, the person and where their eye is, and ask for one new file in `envs/`. Most assistants cannot see what they render, so look at the result yourself and tell it what is off.

## Sharing your scene

Pull requests with new scenes are welcome. Keep each scene to one file, make no network requests, and include the licence for any model or texture you add.
