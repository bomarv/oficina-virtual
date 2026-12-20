import { joinRoom } from 'trystero'
import { T, W, H, ZONES, buildMap, renderStatic, findPath } from './map.js'
import { drawAvatar, avatarThumb, SHIRTS, SKINS, HAIRS, HAIR_STYLES } from './avatar.js'

const $ = (s) => document.querySelector(s)
const params = new URLSearchParams(location.search)
const APP_ID = 'oficina-virtual-p2p-v1'
const MAX_PEOPLE = 12
const HEAR_FULL = 2.5   // tiles: volumen al 100 %
const HEAR_MAX = 7      // tiles: a partir de aquí no se oye
const EMOTES = ['👋', '😂', '❤️', '👍', '🎉', '☕']

// ---------- estado ----------
const map = buildMap()
let layers = null
const me = {
  id: 'me', name: '', shirt: SHIRTS[1], skin: SKINS[0], hair: HAIRS[0], hairStyle: 0,
  x: (15 + Math.random() * 9 | 0) * T + T / 2, y: (14 + Math.random() * 2 | 0) * T + T / 2 + 6, dir: 0, moving: false, phase: 0, speaking: false,
  muted: false, cam: false, scr: false, seed: Math.random() * 10,
  bubble: null, emote: null, zone: 0,
}
const peers = new Map() // peerId -> peer
let room = null
let micStream = null, camStream = null, scrStream = null
let analyser = null, audioCtx = null
let path = null
const keys = new Set()
let zoom = 2
let camX = me.x, camY = me.y
let lastSent = 0, lastSentJson = ''

// ---------- utilidades ----------
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const clampStr = (s, n) => String(s ?? '').slice(0, n)
const tileOf = (v) => Math.floor(v / T)
function toast(msg, ms = 3500) {
  const el = document.createElement('div')
  el.className = 'toast'; el.textContent = msg
  $('#toasts').appendChild(el)
  setTimeout(() => el.classList.add('out'), ms)
  setTimeout(() => el.remove(), ms + 400)
}
function randomRoom() {
  const a = ['sol', 'luna', 'cafe', 'mar', 'roble', 'nube', 'rio', 'faro', 'pino', 'lince']
  return a[Math.random() * a.length | 0] + '-' + a[Math.random() * a.length | 0] + '-' + (Math.random() * 900 + 100 | 0)
}
function hearing(a, b) {
  const za = map.zone(tileOf(a.x), tileOf(a.y)), zb = map.zone(tileOf(b.x), tileOf(b.y))
  if (za || zb) return za === zb ? 1 : 0
  const d = Math.hypot(a.x - b.x, a.y - b.y) / T
  if (d <= HEAR_FULL) return 1
  if (d >= HEAR_MAX) return 0
  return 1 - (d - HEAR_FULL) / (HEAR_MAX - HEAR_FULL)
}

// ---------- lobby ----------
const saved = JSON.parse(localStorage.getItem('ov-profile') || '{}')
Object.assign(me, {
  name: saved.name || '',
  shirt: SHIRTS.includes(saved.shirt) ? saved.shirt : me.shirt,
  skin: SKINS.includes(saved.skin) ? saved.skin : me.skin,
  hair: HAIRS.includes(saved.hair) ? saved.hair : me.hair,
  hairStyle: Number.isInteger(saved.hairStyle) ? saved.hairStyle : 0,
})
$('#name').value = me.name
$('#room').value = (location.hash.slice(1) && decodeURIComponent(location.hash.slice(1))) || saved.room || randomRoom()

function swatches(el, list, key) {
  el.innerHTML = ''
  list.forEach((c) => {
    const b = document.createElement('button')
    b.type = 'button'; b.className = 'sw' + (me[key] === c ? ' on' : ''); b.style.background = c
    b.onclick = () => { me[key] = c; swatches(el, list, key); drawPreview() }
    el.appendChild(b)
  })
}
function styles() {
  const el = $('#sw-style'); el.innerHTML = ''
  HAIR_STYLES.forEach((n, i) => {
    const b = document.createElement('button')
    b.type = 'button'; b.className = 'chip' + (me.hairStyle === i ? ' on' : ''); b.textContent = n
    b.onclick = () => { me.hairStyle = i; styles(); drawPreview() }
    el.appendChild(b)
  })
}
const pv = $('#preview'), pctx = pv.getContext('2d')
function drawPreview(t = 0) {
  pctx.imageSmoothingEnabled = false
  pctx.clearRect(0, 0, pv.width, pv.height)
  pctx.save(); pctx.scale(4, 4)
  drawAvatar(pctx, 25, 44, { ...me, dir: [0, 2, 3, 1][Math.floor(t / 1.2) % 4], moving: true, phase: t * 10 }, t)
  pctx.restore()
}
swatches($('#sw-shirt'), SHIRTS, 'shirt')
swatches($('#sw-skin'), SKINS, 'skin')
swatches($('#sw-hair'), HAIRS, 'hair')
styles()
let lobbyAnim = true
;(function loopPreview(ts) { if (!lobbyAnim) return; drawPreview(ts / 1000); requestAnimationFrame(loopPreview) })(0)

$('#lobby-form').onsubmit = async (e) => {
  e.preventDefault()
  me.name = clampStr($('#name').value.trim(), 20) || 'Invitado'
  const roomName = clampStr($('#room').value.trim().toLowerCase(), 40) || randomRoom()
  localStorage.setItem('ov-profile', JSON.stringify({ name: me.name, shirt: me.shirt, skin: me.skin, hair: me.hair, hairStyle: me.hairStyle, room: roomName }))
  const wantCam = $('#want-cam').checked
  $('#enter').disabled = true; $('#enter').textContent = 'Entrando…'
  await setupMedia(wantCam)
  lobbyAnim = false
  $('#lobby').hidden = true; $('#app').hidden = false
  history.replaceState(null, '', '#' + encodeURIComponent(roomName))
  $('#room-name').textContent = roomName
  startGame()
  connect(roomName)
}

// ---------- medios ----------
async function setupMedia(wantCam) {
  try {
    micStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    })
    audioCtx = new AudioContext()
    const src = audioCtx.createMediaStreamSource(micStream)
    analyser = audioCtx.createAnalyser(); analyser.fftSize = 512
    src.connect(analyser)
  } catch (err) {
    console.warn(err)
    micStream = null
    toast('No se pudo usar el micrófono. Podrás escuchar, pero no hablar.', 6000)
  }
  if (wantCam) await startCam()
}
async function startCam() {
  try {
    camStream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240, frameRate: 15 } })
    me.cam = true
    if (room) await room.addStream(camStream, { metadata: { t: 'cam' } })
  } catch (err) {
    console.warn(err); me.cam = false; camStream = null
    toast('No se pudo abrir la cámara.')
  }
  updateButtons(); renderVideos()
}
function stopCam() {
  if (camStream) {
    try { room?.removeStream(camStream) } catch {}
    camStream.getTracks().forEach((t) => t.stop())
  }
  camStream = null; me.cam = false
  updateButtons(); renderVideos(); sendState(true)
}
async function startScreen() {
  try {
    scrStream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 10 }, audio: false })
    me.scr = true
    scrStream.getVideoTracks()[0].onended = () => stopScreen()
    if (room) await room.addStream(scrStream, { metadata: { t: 'scr' } })
  } catch (err) { console.warn(err); scrStream = null; me.scr = false }
  updateButtons(); renderVideos(); sendState(true)
}
function stopScreen() {
  if (scrStream) {
    try { room?.removeStream(scrStream) } catch {}
    scrStream.getTracks().forEach((t) => t.stop())
  }
  scrStream = null; me.scr = false
  updateButtons(); renderVideos(); sendState(true)
}
function toggleMute() {
  if (!micStream) { toast('No hay micrófono disponible.'); return }
  me.muted = !me.muted
  micStream.getAudioTracks().forEach((t) => (t.enabled = !me.muted))
  updateButtons(); sendState(true)
}
const vbuf = new Uint8Array(512)
function detectSpeaking() {
  if (!analyser || me.muted) return false
  analyser.getByteTimeDomainData(vbuf)
  let sum = 0
  for (let i = 0; i < vbuf.length; i++) { const v = (vbuf[i] - 128) / 128; sum += v * v }
  const rms = Math.sqrt(sum / vbuf.length)
  return rms > 0.035
}

// ---------- red (P2P, sin servidor propio) ----------
let sendState = () => {}, sendProfile = () => {}, sendChat = () => {}, sendEmote = () => {}
function connect(roomName) {
  const cfg = { appId: APP_ID, password: 'ov:' + roomName, maxUsers: MAX_PEOPLE, identity: 'none' }
  const relay = params.get('relay')
  if (relay) cfg.relayConfig = { urls: relay.split(',') }
  room = joinRoom(cfg, roomName)
  setStatus('Buscando compañeros…')

  const aState = room.makeAction('st')
  const aProf = room.makeAction('pf')
  const aChat = room.makeAction('ch')
  const aEmo = room.makeAction('em')

  const stateObj = () => ({
    x: Math.round(me.x), y: Math.round(me.y), d: me.dir, m: me.moving ? 1 : 0,
    s: me.speaking ? 1 : 0, mu: me.muted ? 1 : 0, c: me.cam ? 1 : 0, sc: me.scr ? 1 : 0,
  })
  const profObj = () => ({ n: me.name, sh: me.shirt, sk: me.skin, h: me.hair, hs: me.hairStyle })

  sendState = (force = false, target) => {
    const o = stateObj(), j = JSON.stringify(o), now = performance.now()
    if (!force && !target && j === lastSentJson && now - lastSent < 1000) return
    lastSentJson = j; lastSent = now
    aState.send(o, target ? { target } : undefined).catch(() => {})
  }
  sendProfile = (target) => aProf.send(profObj(), target ? { target } : undefined).catch(() => {})
  sendChat = (text) => aChat.send({ t: text }).catch(() => {})
  sendEmote = (e) => aEmo.send({ e }).catch(() => {})

  room.onPeerJoin(({ peerId }) => {
    getPeer(peerId)
    sendProfile(peerId)
    sendState(true, peerId)
    if (micStream) room.addStream(micStream, { target: peerId, metadata: { t: 'mic' } }).catch(console.warn)
    if (camStream) room.addStream(camStream, { target: peerId, metadata: { t: 'cam' } }).catch(console.warn)
    if (scrStream) room.addStream(scrStream, { target: peerId, metadata: { t: 'scr' } }).catch(console.warn)
    refreshPeople()
  })
  room.onPeerLeave(({ peerId }) => {
    const p = peers.get(peerId)
    if (p) {
      if (p.name) toast(`${p.name} salió de la oficina`)
      p.audio?.remove()
      peers.delete(peerId)
    }
    refreshPeople(); renderVideos()
  })
  aState.onMessage((o, { peerId }) => {
    if (!o || typeof o !== 'object') return
    const p = getPeer(peerId)
    const nx = +o.x, ny = +o.y
    if (Number.isFinite(nx) && Number.isFinite(ny)) {
      if (!p.seen) { p.x = nx; p.y = ny; p.seen = true }
      p.tx = nx; p.ty = ny
    }
    p.dir = [0, 1, 2, 3].includes(o.d) ? o.d : 0
    p.moving = !!o.m; p.speaking = !!o.s; p.muted = !!o.mu
    const hadCam = p.cam, hadScr = p.scr
    p.cam = !!o.c; p.scr = !!o.sc
    if (hadCam !== p.cam || hadScr !== p.scr) renderVideos()
  })
  aProf.onMessage((o, { peerId }) => {
    if (!o || typeof o !== 'object') return
    const p = getPeer(peerId)
    const isNew = !p.name
    p.name = clampStr(o.n, 20) || 'Invitado'
    p.shirt = SHIRTS.includes(o.sh) ? o.sh : SHIRTS[0]
    p.skin = SKINS.includes(o.sk) ? o.sk : SKINS[0]
    p.hair = HAIRS.includes(o.h) ? o.h : HAIRS[0]
    p.hairStyle = Number.isInteger(o.hs) && o.hs >= 0 && o.hs < HAIR_STYLES.length ? o.hs : 0
    if (isNew) toast(`${p.name} entró a la oficina 👋`)
    refreshPeople()
  })
  aChat.onMessage((o, { peerId }) => {
    const p = getPeer(peerId)
    const text = clampStr(o?.t, 300)
    if (!text) return
    addChat(p.name || 'Alguien', text, p.shirt)
    p.bubble = { text: clampStr(text, 60), until: performance.now() + 5000 }
  })
  aEmo.onMessage((o, { peerId }) => {
    if (!EMOTES.includes(o?.e)) return
    getPeer(peerId).emote = { e: o.e, start: performance.now() }
  })

  room.onPeerStream((stream, { peerId, metadata }) => {
    const p = getPeer(peerId)
    const kind = metadata?.t
    if (kind === 'mic') {
      if (!p.audio) {
        p.audio = document.createElement('audio')
        p.audio.autoplay = true; p.audio.playsInline = true
        $('#audios').appendChild(p.audio)
      }
      p.audio.srcObject = stream
      p.audio.volume = 0
      p.audio.play().catch(() => showAudioUnlock())
    } else if (kind === 'cam') { p.camStream = stream; renderVideos() }
    else if (kind === 'scr') { p.scrStream = stream; renderVideos() }
  })
  room.onError((err) => {
    console.warn('room error', err)
    if (err.code === 'room-full') toast('La oficina está llena (máx. ' + MAX_PEOPLE + ').', 8000)
    if (err.code === 'relay-failed') setStatus('Problema de conexión con los puntos de encuentro. Reintentando…')
    if (err.code === 'peer-connect-failed') toast('No se pudo conectar directamente con alguien (red muy restrictiva).', 6000)
  })

  if (micStream) room.addStream(micStream, { metadata: { t: 'mic' } }).catch(() => {})
  if (camStream) room.addStream(camStream, { metadata: { t: 'cam' } }).catch(() => {})
  setInterval(() => sendState(false), 100)
  setInterval(() => {
    const n = [...peers.values()].filter((p) => p.name).length
    setStatus(n ? `${n + 1} en la oficina` : 'Esperando a que entre alguien… comparte el enlace')
  }, 1000)
}
function setStatus(t) { $('#status').textContent = t }
function getPeer(id) {
  let p = peers.get(id)
  if (!p) {
    p = {
      id, name: '', shirt: SHIRTS[0], skin: SKINS[0], hair: HAIRS[0], hairStyle: 0,
      x: 19.5 * T, y: 14.5 * T, tx: 19.5 * T, ty: 14.5 * T, dir: 0, moving: false, phase: 0,
      speaking: false, muted: false, cam: false, scr: false, seed: Math.random() * 10,
      vol: 0, seen: false,
    }
    peers.set(id, p)
  }
  return p
}
let unlockShown = false
function showAudioUnlock() {
  if (unlockShown) return
  unlockShown = true
  const b = document.createElement('button')
  b.className = 'unlock'; b.textContent = '🔊 Pulsa para activar el audio'
  b.onclick = () => { peers.forEach((p) => p.audio?.play().catch(() => {})); audioCtx?.resume(); b.remove(); unlockShown = false }
  document.body.appendChild(b)
}

// ---------- vídeos ----------
function videoTile(key, stream, label, big, mirror) {
  let tile = document.querySelector(`[data-vid="${key}"]`)
  if (!tile) {
    tile = document.createElement('div')
    tile.className = 'vtile' + (big ? ' big' : '')
    tile.dataset.vid = key
    tile.innerHTML = `<video autoplay playsinline muted></video><span></span>`
    tile.onclick = () => tile.classList.toggle('zoomed')
  }
  const v = tile.querySelector('video')
  if (v.srcObject !== stream) { v.srcObject = stream; v.play().catch(() => {}) }
  v.style.transform = mirror ? 'scaleX(-1)' : ''
  tile.querySelector('span').textContent = label
  return tile
}
let lastVideoKey = ''
function renderVideos(force = true) {
  const want = []
  if (me.cam && camStream) want.push(['me-cam', camStream, me.name + ' (tú)', false, true])
  if (me.scr && scrStream) want.push(['me-scr', scrStream, 'Tu pantalla', true, false])
  for (const p of peers.values()) {
    if (!p.name || hearing(me, p) <= 0) continue
    if (p.cam && p.camStream) want.push([p.id + '-cam', p.camStream, p.name, false, false])
    if (p.scr && p.scrStream) want.push([p.id + '-scr', p.scrStream, 'Pantalla de ' + p.name, true, false])
  }
  const key = want.map((w) => w[0]).join('|')
  if (!force && key === lastVideoKey) return
  lastVideoKey = key
  const box = $('#videos')
  const tiles = want.map((w) => videoTile(...w))
  ;[...box.children].forEach((c) => { if (!tiles.includes(c)) c.remove() })
  tiles.forEach((t) => box.appendChild(t))
}

// ---------- UI ----------
function updateButtons() {
  $('#b-mic').classList.toggle('off', me.muted || !micStream)
  $('#b-mic').innerHTML = (me.muted || !micStream ? '🔇' : '🎤') + '<small>Micro</small>'
  $('#b-cam').classList.toggle('off', !me.cam)
  $('#b-cam').innerHTML = (me.cam ? '📷' : '🚫') + '<small>Cámara</small>'
  $('#b-scr').classList.toggle('on', me.scr)
  $('#b-scr').innerHTML = '🖥️<small>' + (me.scr ? 'Dejar de compartir' : 'Pantalla') + '</small>'
}
function refreshPeople() {
  const list = $('#people-list')
  list.innerHTML = ''
  const all = [me, ...[...peers.values()].filter((p) => p.name)]
  $('#people-count').textContent = all.length
  for (const p of all) {
    const li = document.createElement('li')
    li.appendChild(avatarThumb(p))
    const zoneName = ZONES[map.zone(tileOf(p.x), tileOf(p.y))]
    const info = document.createElement('div')
    info.innerHTML = `<b>${esc(p.name)}${p === me ? ' (tú)' : ''}</b><small>${zoneName ? esc(zoneName) : ''}</small>`
    li.appendChild(info)
    const st = document.createElement('span')
    st.textContent = (p.muted ? '🔇' : '') + (p.cam ? '📷' : '')
    li.appendChild(st)
    if (p !== me) {
      li.title = 'Ir hacia ' + p.name
      li.onclick = () => walkTo(p.x, p.y + T)
    }
    list.appendChild(li)
  }
}
const chatLog = $('#chat-log')
function addChat(name, text, color) {
  const d = document.createElement('div')
  d.innerHTML = `<b style="color:${esc(color || '#fff')}">${esc(name)}:</b> ${esc(text)}`
  chatLog.appendChild(d)
  chatLog.scrollTop = chatLog.scrollHeight
  while (chatLog.children.length > 100) chatLog.firstChild.remove()
  if ($('#chat').classList.contains('closed') && name !== me.name) $('#b-chat').classList.add('notify')
}
function doEmote(i) {
  const e = EMOTES[i]; if (!e) return
  me.emote = { e, start: performance.now() }
  sendEmote?.(e)
}

function bindUI() {
  $('#b-mic').onclick = toggleMute
  $('#b-cam').onclick = () => (me.cam ? stopCam() : startCam().then(() => sendState(true)))
  $('#b-scr').onclick = () => (me.scr ? stopScreen() : startScreen())
  $('#b-chat').onclick = () => {
    $('#chat').classList.toggle('closed'); $('#b-chat').classList.remove('notify')
    if (!$('#chat').classList.contains('closed')) $('#chat-input').focus()
  }
  $('#b-people').onclick = () => $('#people').classList.toggle('closed')
  $('#b-leave').onclick = () => { room?.leave(); location.reload() }
  const em = $('#emotes')
  EMOTES.forEach((e, i) => {
    const b = document.createElement('button')
    b.innerHTML = `${e}<small>${i + 1}</small>`; b.onclick = () => doEmote(i)
    em.appendChild(b)
  })
  $('#copy-link').onclick = async () => {
    try { await navigator.clipboard.writeText(location.href); toast('Enlace copiado. ¡Compártelo!') }
    catch { prompt('Copia este enlace:', location.href) }
  }
  $('#chat-form').onsubmit = (e) => {
    e.preventDefault()
    const text = clampStr($('#chat-input').value.trim(), 300)
    if (!text) return
    $('#chat-input').value = ''
    addChat(me.name, text, me.shirt)
    me.bubble = { text: clampStr(text, 60), until: performance.now() + 5000 }
    sendChat?.(text)
  }
  $('#chat-input').addEventListener('keydown', (e) => { if (e.key === 'Escape') e.target.blur() })

  addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return
    const k = e.key.toLowerCase()
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) {
      keys.add(k); path = null; e.preventDefault()
    } else if (k === 'enter') {
      $('#chat').classList.remove('closed'); $('#b-chat').classList.remove('notify'); $('#chat-input').focus(); e.preventDefault()
    } else if (k === 'm') toggleMute()
    else if (k === 'c') $('#b-cam').click()
    else if (k >= '1' && k <= '6') doEmote(+k - 1)
  })
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()))
  addEventListener('blur', () => keys.clear())

  const cv = $('#game')
  cv.addEventListener('click', (e) => {
    const r = cv.getBoundingClientRect()
    const wx = (e.clientX - r.left - cv.clientWidth / 2) / zoom + camX
    const wy = (e.clientY - r.top - cv.clientHeight / 2) / zoom + camY
    walkTo(wx, wy)
  })
  cv.addEventListener('wheel', (e) => {
    e.preventDefault()
    zoom = Math.max(1, Math.min(3.5, zoom * (e.deltaY < 0 ? 1.1 : 0.9)))
  }, { passive: false })
}
function walkTo(wx, wy) {
  let tx = tileOf(wx), ty = tileOf(wy)
  if (map.solid[ty]?.[tx]) {
    // si el destino es sólido, busca la casilla libre más cercana
    let best = null, bd = 1e9
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const x = tx + dx, y = ty + dy
      if (map.solid[y]?.[x] === false && dx * dx + dy * dy < bd) { bd = dx * dx + dy * dy; best = [x, y] }
    }
    if (!best) return
    ;[tx, ty] = best
  }
  path = findPath(map, tileOf(me.x), tileOf(me.y), tx, ty)
}

// ---------- juego ----------
const SPEED = 4.2 * T // px/s
const R = 9 // radio de colisión
function blocked(x, y) {
  for (const [dx, dy] of [[-R, -4], [R, -4], [-R, 4], [R, 4]]) {
    const tx = tileOf(x + dx), ty = tileOf(y + dy)
    if (tx < 0 || ty < 0 || tx >= W || ty >= H || map.solid[ty][tx]) return true
  }
  return false
}
function updateMe(dt) {
  let vx = 0, vy = 0
  if (keys.has('arrowleft') || keys.has('a')) vx -= 1
  if (keys.has('arrowright') || keys.has('d')) vx += 1
  if (keys.has('arrowup') || keys.has('w')) vy -= 1
  if (keys.has('arrowdown') || keys.has('s')) vy += 1
  if (!vx && !vy && path && path.length) {
    const [tx, ty] = path[0]
    const gx = (tx + 0.5) * T, gy = (ty + 0.5) * T + 6
    const dx = gx - me.x, dy = gy - me.y, d = Math.hypot(dx, dy)
    if (d < 3) { path.shift(); if (!path.length) path = null }
    else { vx = dx / d; vy = dy / d }
  }
  const len = Math.hypot(vx, vy)
  me.moving = len > 0
  if (me.moving) {
    vx /= len; vy /= len
    const nx = me.x + vx * SPEED * dt, ny = me.y + vy * SPEED * dt
    if (!blocked(nx, me.y)) me.x = nx
    if (!blocked(me.x, ny)) me.y = ny
    if (Math.abs(vx) > Math.abs(vy)) me.dir = vx < 0 ? 1 : 2
    else me.dir = vy < 0 ? 3 : 0
    me.phase += dt * 12
  }
  me.speaking = detectSpeaking()
  const z = map.zone(tileOf(me.x), tileOf(me.y))
  if (z !== me.zone) {
    me.zone = z
    $('#zone').textContent = ZONES[z] ? '🔒 ' + ZONES[z] + ' · solo te oyen quienes estén dentro' : ''
    $('#zone').hidden = !ZONES[z]
    refreshPeople()
  }
}
function updatePeers(dt) {
  for (const p of peers.values()) {
    const k = 1 - Math.exp(-dt * 12)
    const dx = p.tx - p.x, dy = p.ty - p.y
    if (Math.hypot(dx, dy) > 6 * T) { p.x = p.tx; p.y = p.ty } else { p.x += dx * k; p.y += dy * k }
    if (p.moving || Math.hypot(dx, dy) > 1) p.phase += dt * 12
    // volumen por proximidad (suavizado)
    const target = hearing(me, p)
    p.vol += (target - p.vol) * Math.min(1, dt * 6)
    if (p.audio) {
      const v = Math.max(0, Math.min(1, p.vol))
      p.audio.volume = v < 0.01 ? 0 : v
    }
  }
}

function startGame() {
  layers = renderStatic(map)
  bindUI(); updateButtons(); refreshPeople()
  const cv = $('#game'), ctx = cv.getContext('2d')
  const resize = () => {
    const dpr = devicePixelRatio || 1
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr
    cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px'
    zoom = Math.max(1.2, Math.min(2.6, innerWidth / (18 * T)))
  }
  resize(); addEventListener('resize', resize)
  let last = performance.now(), peopleTimer = 0, vidTimer = 0
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now
    const t = now / 1000
    updateMe(dt); updatePeers(dt)
    peopleTimer += dt; vidTimer += dt
    if (peopleTimer > 1.5) { peopleTimer = 0; refreshPeople() }
    if (vidTimer > 0.3) { vidTimer = 0; renderVideos(false) }

    const dpr = devicePixelRatio || 1
    const vw = cv.width / dpr, vh = cv.height / dpr
    camX += (me.x - camX) * Math.min(1, dt * 8)
    camY += (me.y - 16 - camY) * Math.min(1, dt * 8)
    const halfW = vw / 2 / zoom, halfH = vh / 2 / zoom
    const cx = W * T < halfW * 2 ? W * T / 2 : Math.max(halfW, Math.min(W * T - halfW, camX))
    const cy = H * T < halfH * 2 ? H * T / 2 : Math.max(halfH, Math.min(H * T - halfH, camY))

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.fillStyle = '#1e1d2b'; ctx.fillRect(0, 0, vw, vh)
    ctx.imageSmoothingEnabled = false
    ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * (vw / 2 - cx * zoom), dpr * (vh / 2 - cy * zoom))
    ctx.drawImage(layers.base, 0, 0)

    // radio de escucha
    if (!me.zone) {
      const g = ctx.createRadialGradient(me.x, me.y, HEAR_FULL * T * 0.5, me.x, me.y, HEAR_MAX * T)
      g.addColorStop(0, 'rgba(120,200,255,0.10)'); g.addColorStop(1, 'rgba(120,200,255,0)')
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(me.x, me.y, HEAR_MAX * T, 0, 7); ctx.fill()
    }
    // destino del clic
    if (path && path.length) {
      const [px, py] = path[path.length - 1]
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2
      ctx.beginPath(); ctx.ellipse((px + .5) * T, (py + .5) * T + 6, 8 + Math.sin(t * 6) * 2, 4, 0, 0, 7); ctx.stroke()
    }

    const all = [me, ...[...peers.values()].filter((p) => p.name)]
    all.sort((a, b) => a.y - b.y)
    for (const a of all) {
      const alpha = a === me ? 1 : 0.55 + 0.45 * Math.min(1, a.vol * 2)
      ctx.globalAlpha = alpha
      drawAvatar(ctx, a.x, a.y, a, t)
      ctx.globalAlpha = 1
    }
    ctx.drawImage(layers.top, 0, 0)

    // etiquetas en espacio de pantalla (texto nítido)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const sx = (wx) => (wx - cx) * zoom + vw / 2, sy = (wy) => (wy - cy) * zoom + vh / 2
    ctx.textAlign = 'center'
    for (const a of all) {
      const x = sx(a.x), y = sy(a.y - 34)
      ctx.font = '600 12px system-ui, sans-serif'
      const label = (a.muted ? '🔇 ' : '') + a.name
      const w = ctx.measureText(label).width + 12
      ctx.fillStyle = a === me ? 'rgba(40,110,220,.85)' : 'rgba(20,20,35,.7)'
      ctx.beginPath(); ctx.roundRect(x - w / 2, y - 16, w, 18, 9); ctx.fill()
      ctx.fillStyle = '#fff'; ctx.fillText(label, x, y - 3)
      if (a.bubble && now < a.bubble.until) {
        ctx.font = '13px system-ui, sans-serif'
        const bw = Math.min(220, ctx.measureText(a.bubble.text).width + 18)
        const by = y - 46
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(x - bw / 2, by, bw, 24, 10); ctx.fill()
        ctx.beginPath(); ctx.moveTo(x - 5, by + 24); ctx.lineTo(x + 5, by + 24); ctx.lineTo(x, by + 30); ctx.fill()
        ctx.fillStyle = '#222'; ctx.fillText(a.bubble.text, x, by + 16, bw - 10)
      }
      if (a.emote) {
        const el = (now - a.emote.start) / 1000
        if (el > 2.5) a.emote = null
        else {
          ctx.globalAlpha = Math.min(1, (2.5 - el) * 2)
          const s = 22 + Math.sin(Math.min(el, .4) / .4 * Math.PI) * 10
          ctx.font = `${s}px system-ui, sans-serif`
          ctx.fillText(a.emote.e, x + Math.sin(el * 5) * 4, y - 24 - el * 26)
          ctx.globalAlpha = 1
        }
      }
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

// para pruebas automáticas
window.__ov = { me, peers, map, walkTo }
