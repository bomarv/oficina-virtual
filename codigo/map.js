// Mapa de la oficina: rejilla de tiles + objetos.
export const T = 32
export const W = 40
export const H = 26

// tipos de suelo
export const WALL = 1, WOOD = 0, CARPET_A = 2, CARPET_B = 3, KITCHEN = 4, RUG = 5, GRASS = 6, WATER = 7, PATH = 8

export const ZONES = {
  0: null,
  1: 'Sala de reuniones Norte',
  2: 'Sala de reuniones Sur',
}

export function buildMap() {
  const ground = []
  for (let y = 0; y < H; y++) ground.push(new Array(W).fill(WOOD))
  const set = (x, y, v) => { if (x >= 0 && y >= 0 && x < W && y < H) ground[y][x] = v }
  const rect = (x0, y0, x1, y1, v) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, v) }
  const box = (x0, y0, x1, y1, inner) => {
    rect(x0, y0, x1, y1, WALL)
    rect(x0 + 1, y0 + 1, x1 - 1, y1 - 1, inner)
  }

  // borde
  rect(0, 0, W - 1, H - 1, WALL)
  rect(1, 1, W - 2, 16, WOOD)
  // jardín
  rect(1, 18, W - 2, H - 2, GRASS)
  rect(0, 17, W - 1, 17, WALL)

  box(0, 0, 12, 9, CARPET_A)     // sala A
  box(27, 0, 39, 9, CARPET_B)    // sala B
  box(0, 9, 12, 17, KITCHEN)     // cocina
  box(27, 9, 39, 17, RUG)        // lounge

  // puertas
  set(12, 5, CARPET_A); set(12, 4, CARPET_A)
  set(27, 5, CARPET_B); set(27, 4, CARPET_B)
  set(12, 13, KITCHEN); set(12, 14, KITCHEN)
  set(27, 13, RUG); set(27, 14, RUG)
  set(6, 17, PATH); set(19, 17, PATH); set(20, 17, PATH); set(33, 17, PATH)

  // camino y estanque en el jardín
  rect(19, 18, 20, 24, PATH)
  rect(2, 21, 37, 21, PATH)
  set(6, 18, PATH); set(6, 19, PATH); set(6, 20, PATH)
  set(33, 18, PATH); set(33, 19, PATH); set(33, 20, PATH)
  rect(26, 22, 30, 24, WATER); set(26, 22, GRASS); set(30, 24, GRASS)

  // objetos (sólidos salvo que se diga lo contrario)
  const objs = []
  const add = (type, x, y, w = 1, h = 1, solid = true) => objs.push({ type, x, y, w, h, solid })

  // sala A: mesa grande + sillas
  add('table', 3, 3, 6, 3)
  for (let i = 0; i < 6; i++) { add('chair', 3 + i, 2, 1, 1, false); add('chair', 3 + i, 6, 1, 1, false) }
  add('plant', 1, 1); add('plant', 11, 1); add('plant', 1, 8); add('screen', 4, 1, 4, 1)
  // sala B
  add('table', 30, 3, 6, 3)
  for (let i = 0; i < 6; i++) { add('chair', 30 + i, 2, 1, 1, false); add('chair', 30 + i, 6, 1, 1, false) }
  add('plant', 38, 1); add('plant', 28, 1); add('plant', 38, 8); add('screen', 31, 1, 4, 1)

  // oficina abierta: escritorios
  const deskRow = (y) => {
    for (const x of [14, 18, 22]) {
      add('desk', x, y, 2, 1)
      add('chair', x, y + 1, 1, 1, false)
      add('chair', x + 1, y + 1, 1, 1, false)
    }
  }
  deskRow(3); deskRow(7); deskRow(11)
  add('plant', 13, 1); add('plant', 26, 1); add('plant', 13, 16); add('plant', 26, 16)
  add('board', 17, 1, 6, 1)

  // cocina
  add('counter', 1, 10, 6, 1)
  add('fridge', 7, 10, 1, 1)
  add('coffee', 8, 10, 1, 1)
  add('table', 4, 13, 3, 2)
  add('stool', 3, 13, 1, 1, false); add('stool', 3, 14, 1, 1, false)
  add('stool', 7, 13, 1, 1, false); add('stool', 7, 14, 1, 1, false)
  add('plant', 11, 16)

  // lounge
  add('sofa', 29, 11, 4, 1)
  add('sofa', 29, 15, 4, 1)
  add('ctable', 30, 13, 2, 1)
  add('arcade', 37, 10, 1, 1)
  add('arcade', 38, 10, 1, 1)
  add('plant', 28, 10); add('plant', 38, 16)
  add('bookshelf', 34, 10, 2, 1)

  // jardín
  const trees = [[2, 19], [9, 19], [14, 23], [24, 19], [36, 19], [3, 24], [11, 24], [35, 24], [16, 19], [38, 23]]
  for (const [x, y] of trees) add('tree', x, y)
  add('bench', 22, 19, 2, 1); add('bench', 22, 23, 2, 1); add('bench', 7, 23, 2, 1)
  add('flowers', 12, 19, 1, 1, false); add('flowers', 13, 20, 1, 1, false); add('flowers', 31, 19, 1, 1, false)
  add('flowers', 4, 22, 1, 1, false); add('flowers', 17, 24, 1, 1, false); add('flowers', 37, 21, 1, 1, false)

  // colisión
  const solid = []
  for (let y = 0; y < H; y++) {
    solid.push([])
    for (let x = 0; x < W; x++) solid[y].push(ground[y][x] === WALL || ground[y][x] === WATER)
  }
  for (const o of objs) if (o.solid) for (let y = o.y; y < o.y + o.h; y++) for (let x = o.x; x < o.x + o.w; x++) solid[y][x] = true

  const zone = (tx, ty) => {
    const g = ground[ty]?.[tx]
    return g === CARPET_A ? 1 : g === CARPET_B ? 2 : 0
  }

  return { ground, objs, solid, zone }
}

// ---------- dibujo estático ----------
const rnd = (x, y, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0
  h = (h ^ (h >>> 13)) * 1274126177
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

function drawGround(ctx, map) {
  const { ground } = map
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const g = ground[y][x], px = x * T, py = y * T, r = rnd(x, y)
    switch (g) {
      case WOOD: {
        ctx.fillStyle = '#c99a6b'; ctx.fillRect(px, py, T, T)
        ctx.fillStyle = 'rgba(90,50,20,.18)'
        for (let i = 0; i < 4; i++) ctx.fillRect(px, py + i * 8 + 7, T, 1)
        const off = (y % 2) * 16
        ctx.fillRect(px + ((off + 8) % T), py, 1, T)
        if (r > .7) { ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(px, py, T, T) }
        break
      }
      case CARPET_A: case CARPET_B: {
        ctx.fillStyle = g === CARPET_A ? '#4a6fa5' : '#8a5a9e'; ctx.fillRect(px, py, T, T)
        ctx.fillStyle = 'rgba(255,255,255,.07)'
        if ((x + y) % 2) ctx.fillRect(px, py, T, T)
        break
      }
      case KITCHEN: {
        ctx.fillStyle = (x + y) % 2 ? '#e9e4d8' : '#d6cfbf'; ctx.fillRect(px, py, T, T)
        break
      }
      case RUG: {
        ctx.fillStyle = '#b5534a'; ctx.fillRect(px, py, T, T)
        ctx.fillStyle = 'rgba(255,220,150,.15)'; ctx.fillRect(px + 2, py + 2, T - 4, T - 4)
        break
      }
      case GRASS: {
        ctx.fillStyle = r > .5 ? '#6bb35a' : '#66ad55'; ctx.fillRect(px, py, T, T)
        ctx.fillStyle = '#5a9c4a'
        for (let i = 0; i < 5; i++) ctx.fillRect(px + rnd(x, y, i) * 30, py + rnd(x, y, i + 9) * 30, 2, 3)
        break
      }
      case PATH: {
        ctx.fillStyle = '#d8c39a'; ctx.fillRect(px, py, T, T)
        ctx.fillStyle = 'rgba(120,90,50,.2)'
        for (let i = 0; i < 3; i++) ctx.fillRect(px + rnd(x, y, i) * 28, py + rnd(x, y, i + 4) * 28, 4, 3)
        break
      }
      case WATER: {
        ctx.fillStyle = '#4fa3d9'; ctx.fillRect(px, py, T, T)
        ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(px + 6 + r * 10, py + 10, 8, 2)
        break
      }
      case WALL: break
    }
  }
  // paredes con efecto 3D
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (ground[y][x] !== WALL) continue
    const px = x * T, py = y * T
    const below = ground[y + 1]?.[x]
    ctx.fillStyle = '#3d3a4f'; ctx.fillRect(px, py, T, T)
    ctx.fillStyle = '#57536e'; ctx.fillRect(px, py, T, T - (below !== undefined && below !== WALL ? 12 : 0))
    if (below !== undefined && below !== WALL) {
      ctx.fillStyle = '#e8e1d3'; ctx.fillRect(px, py + T - 12, T, 12)
      ctx.fillStyle = '#cfc6b4'; ctx.fillRect(px, py + T - 2, T, 2)
    }
  }
}

function drawObj(ctx, o, layer) {
  const px = o.x * T, py = o.y * T, w = o.w * T, h = o.h * T
  const sh = (x, y, ww, hh) => { ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x + 3, y + 4, ww, hh) }
  if (layer === 'top') {
    if (o.type === 'tree') {
      const cx = px + 16, cy = py - 6
      ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.ellipse(cx + 4, cy + 14, 24, 14, 0, 0, 7); ctx.fill()
      ctx.fillStyle = '#2f7a3a'; ctx.beginPath(); ctx.arc(cx, cy, 22, 0, 7); ctx.fill()
      ctx.fillStyle = '#3c9548'; ctx.beginPath(); ctx.arc(cx - 6, cy - 5, 15, 0, 7); ctx.fill()
      ctx.fillStyle = '#56b062'; ctx.beginPath(); ctx.arc(cx - 9, cy - 9, 7, 0, 7); ctx.fill()
    }
    return
  }
  switch (o.type) {
    case 'table': case 'ctable':
      sh(px, py, w, h)
      ctx.fillStyle = '#7a5230'; ctx.fillRect(px + 2, py + 2, w - 4, h - 4)
      ctx.fillStyle = '#946640'; ctx.fillRect(px + 4, py + 4, w - 8, h - 10)
      break
    case 'desk':
      sh(px, py, w, h)
      ctx.fillStyle = '#efe9df'; ctx.fillRect(px + 1, py + 4, w - 2, h - 6)
      ctx.fillStyle = '#c9c1b2'; ctx.fillRect(px + 1, py + h - 4, w - 2, 3)
      // monitor
      ctx.fillStyle = '#222'; ctx.fillRect(px + 18, py - 4, 28, 16)
      ctx.fillStyle = '#5ec8f0'; ctx.fillRect(px + 20, py - 2, 24, 12)
      ctx.fillStyle = '#444'; ctx.fillRect(px + 30, py + 12, 4, 4)
      ctx.fillStyle = '#555'; ctx.fillRect(px + 22, py + 18, 20, 4) // teclado
      ctx.fillStyle = '#e94f37'; ctx.fillRect(px + 6, py + 10, 6, 7)  // taza
      break
    case 'chair': case 'stool':
      ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.ellipse(px + 16, py + 20, 10, 6, 0, 0, 7); ctx.fill()
      ctx.fillStyle = o.type === 'stool' ? '#8b5a2b' : '#2e2e3a'
      ctx.beginPath(); ctx.arc(px + 16, py + 16, 9, 0, 7); ctx.fill()
      ctx.fillStyle = o.type === 'stool' ? '#a26c38' : '#454558'
      ctx.beginPath(); ctx.arc(px + 16, py + 15, 6, 0, 7); ctx.fill()
      break
    case 'plant':
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(px + 18, py + 28, 11, 4, 0, 0, 7); ctx.fill()
      ctx.fillStyle = '#b5651d'; ctx.fillRect(px + 9, py + 18, 14, 11)
      ctx.fillStyle = '#2f8a3d'
      for (const [dx, dy, r] of [[16, 12, 9], [10, 14, 6], [22, 14, 6], [16, 6, 6]]) { ctx.beginPath(); ctx.arc(px + dx, py + dy, r, 0, 7); ctx.fill() }
      ctx.fillStyle = '#4cb35a'; ctx.beginPath(); ctx.arc(px + 13, py + 9, 4, 0, 7); ctx.fill()
      break
    case 'screen':
      ctx.fillStyle = '#1b1b24'; ctx.fillRect(px + 4, py - 6, w - 8, 22)
      ctx.fillStyle = '#2b6cb0'; ctx.fillRect(px + 7, py - 3, w - 14, 16)
      ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(px + 14, py + 1, w * .4, 3); ctx.fillRect(px + 14, py + 7, w * .25, 3)
      break
    case 'board':
      ctx.fillStyle = '#ddd'; ctx.fillRect(px + 4, py - 8, w - 8, 22)
      ctx.fillStyle = '#fff'; ctx.fillRect(px + 6, py - 6, w - 12, 18)
      ctx.strokeStyle = '#3a7bd5'; ctx.lineWidth = 2; ctx.beginPath()
      ctx.moveTo(px + 14, py + 6); ctx.lineTo(px + 40, py - 2); ctx.lineTo(px + 70, py + 4); ctx.lineTo(px + 110, py - 3); ctx.stroke()
      ctx.fillStyle = '#e94f37'; ctx.fillRect(px + 140, py - 3, 30, 3); ctx.fillStyle = '#f2b134'; ctx.fillRect(px + 140, py + 3, 22, 3)
      break
    case 'counter':
      sh(px, py, w, h)
      ctx.fillStyle = '#8d8d99'; ctx.fillRect(px, py, w, h)
      ctx.fillStyle = '#b8b8c4'; ctx.fillRect(px, py, w, h - 8)
      ctx.fillStyle = '#9fd3f0'; ctx.fillRect(px + 70, py + 6, 28, 14) // fregadero
      ctx.fillStyle = '#333'; ctx.fillRect(px + 140, py + 6, 22, 14)
      ctx.fillStyle = '#e94f37'; ctx.beginPath(); ctx.arc(px + 146, py + 13, 3, 0, 7); ctx.arc(px + 156, py + 13, 3, 0, 7); ctx.fill()
      break
    case 'fridge':
      sh(px, py, w, h)
      ctx.fillStyle = '#e8eef2'; ctx.fillRect(px + 2, py - 10, w - 4, h + 8)
      ctx.fillStyle = '#b8c4cc'; ctx.fillRect(px + 2, py + 6, w - 4, 2); ctx.fillRect(px + 24, py - 4, 2, 8)
      break
    case 'coffee':
      sh(px, py, w, h)
      ctx.fillStyle = '#2b2b2b'; ctx.fillRect(px + 6, py - 4, 20, 26)
      ctx.fillStyle = '#c0392b'; ctx.fillRect(px + 9, py, 14, 5)
      ctx.fillStyle = '#fff'; ctx.fillRect(px + 12, py + 12, 8, 7)
      break
    case 'sofa':
      sh(px, py, w, h)
      ctx.fillStyle = '#2f5d7c'; ctx.fillRect(px, py + 2, w, h - 2)
      ctx.fillStyle = '#3f78a0'; ctx.fillRect(px + 4, py + 6, w - 8, h - 12)
      ctx.fillStyle = '#2f5d7c'; for (let i = 1; i < o.w; i++) ctx.fillRect(px + i * T - 1, py + 6, 2, h - 12)
      break
    case 'arcade':
      sh(px, py, w, h)
      ctx.fillStyle = '#6c2bd9'; ctx.fillRect(px + 3, py - 12, w - 6, h + 10)
      ctx.fillStyle = '#111'; ctx.fillRect(px + 6, py - 8, w - 12, 12)
      ctx.fillStyle = '#39ff88'; ctx.fillRect(px + 9, py - 5, 6, 4); ctx.fillStyle = '#ff3b6b'; ctx.fillRect(px + 18, py - 3, 4, 4)
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(px + 12, py + 10, 3, 0, 7); ctx.fill()
      break
    case 'bookshelf':
      sh(px, py, w, h)
      ctx.fillStyle = '#6b4226'; ctx.fillRect(px, py - 14, w, h + 12)
      const cols = ['#e94f37', '#3a7bd5', '#f2b134', '#43aa8b', '#9b5de5', '#f15bb5']
      for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) {
        ctx.fillStyle = cols[(i + r * 2) % cols.length]; ctx.fillRect(px + 3 + i * 6.5, py - 11 + r * 10, 5, 8)
      }
      break
    case 'tree':
      ctx.fillStyle = '#6b4226'; ctx.fillRect(px + 12, py + 4, 8, 24)
      break
    case 'bench':
      sh(px, py, w, h)
      ctx.fillStyle = '#8b5a2b'; ctx.fillRect(px + 2, py + 8, w - 4, 14)
      ctx.fillStyle = '#a26c38'; ctx.fillRect(px + 2, py + 8, w - 4, 4); ctx.fillRect(px + 2, py + 15, w - 4, 3)
      break
    case 'flowers': {
      const c = ['#ff6b9a', '#ffd23f', '#ffffff', '#c77dff'][(o.x + o.y) % 4]
      for (const [dx, dy] of [[8, 10], [20, 8], [14, 20], [24, 22], [6, 24]]) {
        ctx.fillStyle = '#3c8d3c'; ctx.fillRect(px + dx, py + dy + 2, 2, 5)
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(px + dx + 1, py + dy, 3, 0, 7); ctx.fill()
      }
      break
    }
  }
}

function drawLabels(ctx) {
  ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center'
  const lab = (t, x, y) => {
    const w = ctx.measureText(t).width + 14
    ctx.fillStyle = 'rgba(20,20,35,.55)'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 11, w, 20, 10); ctx.fill()
    ctx.fillStyle = '#fff'; ctx.fillText(t, x, y + 4)
  }
  lab('🔒 Sala Norte', 6.5 * T, 8.4 * T)
  lab('🔒 Sala Sur', 33.5 * T, 8.4 * T)
  lab('☕ Cocina', 6.5 * T, 16.4 * T)
  lab('🎮 Lounge', 33.5 * T, 16.6 * T)
  lab('🌳 Jardín', 19.5 * T, 24.5 * T)
}

export function renderStatic(map) {
  const base = document.createElement('canvas')
  base.width = W * T; base.height = H * T
  const b = base.getContext('2d')
  drawGround(b, map)
  for (const o of map.objs) drawObj(b, o, 'base')
  drawLabels(b)
  const top = document.createElement('canvas')
  top.width = W * T; top.height = H * T
  const t = top.getContext('2d')
  for (const o of map.objs) drawObj(t, o, 'top')
  return { base, top }
}

// búsqueda de camino (BFS) para clic-para-moverse
export function findPath(map, sx, sy, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= W || ty >= H || map.solid[ty][tx]) return null
  const prev = new Int32Array(W * H).fill(-1)
  const start = sy * W + sx, goal = ty * W + tx
  prev[start] = start
  const q = [start]
  while (q.length) {
    const c = q.shift()
    if (c === goal) break
    const cx = c % W, cy = (c / W) | 0
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || map.solid[ny][nx]) continue
      const n = ny * W + nx
      if (prev[n] !== -1) continue
      prev[n] = c; q.push(n)
    }
  }
  if (prev[goal] === -1) return null
  const path = []
  for (let c = goal; c !== start; c = prev[c]) path.push([c % W, (c / W) | 0])
  return path.reverse()
}
