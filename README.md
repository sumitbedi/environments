# Environments

Your live phone screen, inside a moving 3D scene.

Mirror an Android phone or an iPhone into a car dashboard mount or onto a two-wheeler's handlebar, with the road going past out of focus. Tap around on the real phone and the phone in the scene follows. Record a clip for a case study, a demo or a portfolio.

![A phone on a two-wheeler's handlebar mount, seen from the rider's seat](docs/handlebar.jpg)

![A phone on a car dashboard mount with the road passing behind it](docs/dashboard.jpg)

It runs on your own computer. Nothing is uploaded, and nothing is sent to the phone except the request to show its screen.

## What you need

- A computer with Python 3 and Google Chrome.
- One of:
  - an Android phone (USB cable or Wi-Fi),
  - an iPhone (shown through a window on your Mac),
  - or just a screen recording or screenshot.

Tested on macOS with Chrome and a Pixel 10, over USB and Wi-Fi. The iPhone routes, Linux and Windows are written to work but have not been tested on real devices yet. Reports are welcome.

## Start

```sh
git clone https://github.com/sumitbedi/environments.git
cd environments
python3 serve.py
```

Chrome opens `http://127.0.0.1:8376/`. On a Mac you can double-click `start.command` instead. Keep the terminal window open; Ctrl-C stops it.

With no phone connected you will see a placeholder clock on the phone. The scenes, controls and recording all work without a phone.

## Android

Android mirroring uses [scrcpy](https://github.com/Genymobile/scrcpy) and adb. Install them once.

| System | Install |
|---|---|
| macOS | `brew install scrcpy` and `brew install --cask android-platform-tools` |
| Linux | `sudo apt install scrcpy adb`, or follow scrcpy's own Linux guide for a newer version |
| Windows | Download scrcpy for Windows (adb is included), unzip it, and add that folder to your PATH. Start with `py serve.py` |

scrcpy 5 or newer is needed (tested with 5.0.1). Older versions use a different stream format; the page will tell you if yours is too old. Check with `scrcpy --version`.

### 1. Turn on USB debugging (once per phone)

1. Open **Settings → About phone**.
2. Tap **Build number** seven times, until it says you are a developer.
3. Open **Settings → System → Developer options**.
4. Turn on **USB debugging**.

The menu names differ a little between phone makers. Searching Settings for "build number" and "USB debugging" finds them.

### 2. Mirror over USB

1. Plug the phone into the computer and unlock it.
2. On the phone, tick **Always allow from this computer** and tap **Allow**.
3. In the page, press **Mirror phone**.

The status text at the top right shows the phone's name and "mirrored over USB".

### 3. Mirror over Wi-Fi (no cable)

The phone and the computer must be on the same Wi-Fi network.

1. Mirror once over USB first, so the phone trusts the computer.
2. With the cable still in, run:
   ```sh
   python3 serve.py --wifi
   ```
3. Approve the prompt on the phone if one appears.
4. Unplug the cable and press **Mirror phone**.

This lasts until the phone restarts. After a restart, plug in and run the command again. The server remembers the phone's address in a file called `.phone-wifi` and reconnects by itself.

If you prefer not to use a cable at all, Android 11 and newer can pair wirelessly: **Developer options → Wireless debugging → Pair device with pairing code**, then run `adb pair <ip>:<port>` and `adb connect <ip>:<port>` with the numbers shown on the phone. Once `adb devices` lists the phone, **Mirror phone** works.

Expect a little more delay on Wi-Fi than on the cable.

## iPhone

iPhones do not allow the kind of direct mirroring Android does, so Environments shows a window from your Mac instead. Anything that puts the iPhone's screen in a window works.

### Option A: iPhone Mirroring (no cable)

Needs macOS 15 or newer and iOS 18 or newer, both signed in to the same Apple Account. It is not available in every region.

1. Open the **iPhone Mirroring** app on the Mac and connect to your iPhone.
2. In Environments, press **Share window**.
3. In Chrome's picker choose the **Window** tab, pick **iPhone Mirroring**, and press **Share**.

### Option B: QuickTime Player (cable)

Works on any recent Mac.

1. Plug the iPhone into the Mac and tap **Trust** on the phone.
2. Open **QuickTime Player** and choose **File → New Movie Recording**.
3. Click the small arrow next to the red record button and choose your iPhone as the camera.
4. In Environments, press **Share window** and pick the QuickTime window.
5. Move the pointer off the QuickTime window so its controls fade out.

You do not need to press record in QuickTime.

The first time, macOS asks to let Chrome record the screen: **System Settings → Privacy & Security → Screen & System Audio Recording → Google Chrome**, then restart Chrome.

Keep the shared window open and not minimised. It can sit behind other windows.

### Option C: a screen recording

No Mac? Record your screen on the iPhone (Control Centre → Screen Recording), send the video to your computer, and drag it onto the page.

## No phone at all

Drag a screen recording (`.mp4`, `.mov`, `.webm`) or a screenshot onto the page. It plays on the phone in the scene, on a loop.

**Share window** also works for anything else on your computer: an Android emulator, the iOS Simulator, a Figma prototype in its own window.

## Controls

| Control | What it does |
|---|---|
| Scene | Car dashboard, Two-wheeler handlebar, or the Desk starter scene |
| Speed | From parked to highway |
| Hands | Two-wheeler only: gloved hands on the grips, or none |
| Frame | Crop the view to 16:9, 1:1, 4:5 or 9:16 for the place you will post it |
| Quality | Sharp, Balanced, or Cool at 30 fps if your laptop runs warm |
| Record | Save a clip of the scene |
| Share window | Show any window from this computer on the phone |
| Mirror phone | Mirror the connected Android phone |

Keyboard:

| Key | Action |
|---|---|
| ← → | Previous or next scene. The mirror stays connected |
| ↑ ↓ | Faster or slower |
| R | Start or stop recording |
| H | Hide or show the controls. Esc brings them back |

Moving the pointer looks around a little.

## Recording a clip

Press **Record** (or R), use your phone, and press **Stop**. The clip downloads as an MP4, or WebM if your browser cannot write MP4.

The clip contains only the scene, never the controls or the status text, and it uses the crop chosen under **Frame**. It has no sound.

## If something does not work

| What you see | What to do |
|---|---|
| "No phone found" | Check the cable carries data (some only charge). Run `adb devices` in a terminal; the phone should be listed |
| "Unlock the phone and allow USB debugging" | Unlock the phone and accept the prompt. No prompt? Unplug and plug in again, or turn USB debugging off and on |
| "The phone is offline" | Unplug and plug in again. If it persists, run `adb kill-server` and try again |
| "The phone is busy in another tab" | Only one tab can mirror at a time. Close the other one |
| The phone screen in the scene is black | Some apps block screen capture (banking, streaming video). Unlock the phone; a locked phone can also show black |
| Wi-Fi stopped working | The phone restarted, or its address changed. Plug in and run `python3 serve.py --wifi` again |
| "scrcpy-server not found" | Set the `SCRCPY_SERVER_PATH` environment variable to the `scrcpy-server` file from your scrcpy install |
| Share window shows the wrong thing | Press **Stop sharing** and share again, choosing the **Window** tab in the picker |
| The laptop gets warm | Set **Quality** to Balanced or Cool. Hidden tabs stop drawing |
| Port 8376 is in use | Another copy is already running. `python3 serve.py` opens that one |

Hold the phone upright. Landscape works but is shown small.

## Privacy and safety

- The server listens on `127.0.0.1` only, so other devices on your network cannot reach it.
- Screen frames go from the phone to your browser and are drawn straight to the page. They are not saved unless you press Record, and a recording only goes to your own downloads folder.
- No touches, keys, clipboard or audio are sent to or read from the phone.
- USB debugging gives a computer you approve wide access to your phone. Only approve computers you own, and turn USB debugging off when you are done if you do not otherwise need it.
- Whatever is on your phone screen appears in the scene and in recordings, including notifications. Turn on Do Not Disturb before you record.

## How it works

- `serve.py` starts scrcpy's server on the phone through adb and forwards its H.264 video packets to the page. It has no dependencies beyond Python's standard library.
- `stream.js` decodes those packets with the browser's WebCodecs video decoder, or reads a shared window or a dropped file, and draws the result to a canvas.
- `app.js` uses that canvas as the screen texture of a 3D phone in [three.js](https://threejs.org/). The phone is drawn sharp. The surroundings are drawn in separate passes with depth-of-field and motion blur, the way a camera focused on the phone would see them.
- Each scene is one file in `envs/`. Scenes are built once and kept, and the one phone moves between them, so switching scenes never interrupts the mirror.

```
serve.py        local server and Android relay
index.html      the page and controls bar
app.js          renderer, phone, screen sources, recording
stream.js       Android stream decoder and window capture
kit.js          shared helpers for scenes (shapes, layers, roadside trees)
glove.js        loads and poses the glove model
envs/           one file per scene, a starter to copy, and a guide for writing your own
assets/glove/   glove model and textures
vendor/         three.js
```

## Build your own environment

Environments is meant to be extended. A scene is one JavaScript file: it builds the surroundings and says where the phone and the camera go. The phone, its live screen, the blur, the controls and recording come for free.

1. Copy the starter: `cp envs/starter.js envs/kitchen.js`
2. Change `meta.id` in the new file to `'kitchen'`.
3. Add `['kitchen', 'Kitchen counter']` to the `ENVS` list near the top of `app.js`.
4. Open `http://127.0.0.1:8376/?env=kitchen`, then edit, save and reload.

`envs/starter.js` is a small desk scene with every line explained. The full guide is in [`envs/README.md`](envs/README.md): the three layers, lights, reflections, the per-frame update, helper functions, and a table of common mistakes.

One rule has served these scenes well: put the camera where that person's eye really is, even when it makes the phone smaller. The rider's view looks down from above the handlebar, so the phone is smaller there than on the dashboard.

Ideas nobody has built yet: auto-rickshaw, metro, treadmill, kitchen counter, shop counter, bedside at night. Pull requests are welcome.

## Credits and licences

- Code: MIT, see [LICENSE](LICENSE). Third-party files are listed in [NOTICE](NOTICE).
- [three.js](https://threejs.org/): MIT, see `vendor/THREE-LICENSE`.
- Glove model: from Valve's SteamVR Unity plugin, BSD-3-Clause, see `assets/glove/LICENSE-Valve-BSD3.txt`.
- Android mirroring relies on [scrcpy](https://github.com/Genymobile/scrcpy) by Genymobile, which you install yourself.

Made by [Sumit Bedi](https://sumitbedi.com).
