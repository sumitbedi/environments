// Screen sources. `mirror` decodes the H.264 stream that serve.py relays from an Android phone
// (scrcpy's video socket); `shareWindow` uses the browser's own window capture, which is how an
// iPhone (through iPhone Mirroring or QuickTime) or anything else on this computer gets in.
const headers = {'X-Environments': 'local'}

export async function status() {
  return (await fetch('/device', {headers})).json()   // {ready, name, via, message}
}

export async function mirror(canvas, signal, onframe) {
  if (!window.VideoDecoder) throw Error('This browser cannot decode the phone stream. Use Chrome, or Share window.')
  const ctx = canvas.getContext('2d'); let config, bad
  const dec = new VideoDecoder({output(frame) {
    if (canvas.width !== frame.displayWidth || canvas.height !== frame.displayHeight) { canvas.width = frame.displayWidth; canvas.height = frame.displayHeight }
    ctx.drawImage(frame, 0, 0); frame.close(); onframe()
  }, error(e) { bad = e }})
  const result = await fetch('/feed', {headers, signal})
  if (!result.ok) throw Error(result.status === 409 ? 'The phone is busy in another tab. Close that mirror, then try again.' : 'Could not start the mirror. Check the terminal running serve.py.')
  const reader = result.body.getReader()
  let pending = new Uint8Array()
  try {
    while (!signal.aborted) {
      const {value, done} = await reader.read(); if (done) throw Error('The phone disconnected. Check the cable or Wi-Fi, then mirror again.')
      const b = new Uint8Array(pending.length + value.length); b.set(pending); b.set(value, pending.length)
      let i = 0
      // scrcpy frame: 8 bytes of flags + presentation time, 4 bytes of length, then the H.264 data.
      while (i + 12 <= b.length) {
        const dv = new DataView(b.buffer, i), len = dv.getUint32(8)
        if (i + 12 + len > b.length) break
        const flags = b[i], pts = (dv.getUint32(0) & 0x1fffffff) * 4294967296 + dv.getUint32(4)
        let data = b.subarray(i + 12, i + 12 + len); i += 12 + len
        if (flags & 64) {   // codec config (SPS/PPS): read the profile from the SPS
          config = data.slice(); let n = 0; while (n < data.length && (data[n] & 31) !== 7) n++
          const codec = 'avc1.' + Array.from(data.slice(n + 1, n + 4), x => x.toString(16).padStart(2, '0')).join('')
          dec.configure({codec, optimizeForLatency: true}); continue
        }
        if (bad) throw bad
        const key = !!(flags & 32)
        if (key && config) { const join = new Uint8Array(config.length + len); join.set(config); join.set(data, config.length); data = join }
        if (dec.state === 'configured') dec.decode(new EncodedVideoChunk({type: key ? 'key' : 'delta', timestamp: pts, data}))
      }
      pending = b.slice(i)
    }
  } finally { reader.cancel().catch(() => {}); if (dec.state !== 'closed') dec.close() }
}

export async function shareWindow(canvas, signal, onframe) {
  if (!navigator.mediaDevices?.getDisplayMedia) throw Error('This browser cannot share a window. Use Chrome.')
  let stream
  try { stream = await navigator.mediaDevices.getDisplayMedia({video: {frameRate: {ideal: 60}}, audio: false}) }
  catch (e) { throw Error(e.name === 'NotAllowedError' ? 'No window was shared.' : e.message) }
  if (signal.aborted) { stream.getTracks().forEach(t => t.stop()); return }   // stopped while the picker was open
  const video = document.createElement('video'), ctx = canvas.getContext('2d'), track = stream.getVideoTracks()[0]
  video.muted = true; video.playsInline = true; video.srcObject = stream
  try {
    await video.play()
    await new Promise(resolve => {
      signal.addEventListener('abort', resolve); track.addEventListener('ended', resolve)
      const draw = () => {
        if (signal.aborted || track.readyState === 'ended') return
        const w = video.videoWidth, h = video.videoHeight
        if (w && h) { if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h } ctx.drawImage(video, 0, 0); onframe() }
        if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(draw); else requestAnimationFrame(draw)
      }
      draw()
    })
  } finally { stream.getTracks().forEach(t => t.stop()); video.srcObject = null }
}
