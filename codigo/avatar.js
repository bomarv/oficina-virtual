// Dibujo de avatares pixel-art animados (sin imágenes externas).
export const SHIRTS = ['#e94f37', '#3a7bd5', '#43aa8b', '#f2b134', '#9b5de5', '#f15bb5', '#00b4d8', '#ff8c42']
export const SKINS = ['#f6d1b1', '#e8b48f', '#c98b5e', '#8d5a3b', '#5c3a24']
export const HAIRS = ['#2b1d14', '#6b3e1f', '#d9a441', '#b33a2b', '#1c1c1c', '#cfcfcf', '#4a6cf7']
export const HAIR_STYLES = ['corto', 'largo', 'pelado', 'moño', 'punk']

// dir: 0 abajo, 1 izquierda, 2 derecha, 3 arriba
export function drawAvatar(ctx, x, y, a, t) {
  const moving = a.moving
  const ph = a.phase || 0
  const bob = moving ? Math.abs(Math.sin(ph)) * -2.5 : Math.sin(t * 2.2 + (a.seed || 0)) * 0.6
  const ox = Math.round(x), oy = Math.round(y)

  // sombra
  ctx.fillStyle = 'rgba(0,0,0,.22)'
  ctx.beginPath(); ctx.ellipse(ox, oy + 1, 10, 4, 0, 0, 7); ctx.fill()

  // anillo de voz
  if (a.speaking) {
    const p = (Math.sin(t * 10) + 1) / 2
    ctx.strokeStyle = `rgba(60,230,120,${0.5 + p * 0.4})`
    ctx.lineWidth = 2
    ctx.beginPath(); ctx.ellipse(ox, oy + 1, 13 + p * 3, 6 + p * 1.5, 0, 0, 7); ctx.stroke()
  }

  const by = oy + bob
  const dir = a.dir || 0
  const side = dir === 1 || dir === 2
  const flip = dir === 1 ? -1 : 1

  // piernas
  const legSwing = moving ? Math.sin(ph) * 3 : 0
  ctx.fillStyle = '#2d3142'
  if (side) {
    ctx.fillRect(ox - 3 + legSwing * flip, oy - 7, 4, 7)
    ctx.fillRect(ox - 1 - legSwing * flip, oy - 7, 4, 7)
  } else {
    ctx.fillRect(ox - 5, oy - 7 - (moving ? Math.max(0, Math.sin(ph)) * 2 : 0), 4, 7)
    ctx.fillRect(ox + 1, oy - 7 - (moving ? Math.max(0, -Math.sin(ph)) * 2 : 0), 4, 7)
  }
  // zapatos
  ctx.fillStyle = '#1a1a1a'
  if (!side) { ctx.fillRect(ox - 5, oy - 1, 4, 2); ctx.fillRect(ox + 1, oy - 1, 4, 2) }

  // cuerpo
  ctx.fillStyle = a.shirt
  ctx.fillRect(ox - 7, by - 17, 14, 11)
  ctx.fillStyle = 'rgba(0,0,0,.15)'
  ctx.fillRect(ox - 7, by - 8, 14, 2)
  // brazos
  const armSwing = moving ? Math.sin(ph) * 2.5 : 0
  ctx.fillStyle = a.shirt
  if (side) {
    ctx.fillRect(ox - 2 - armSwing * flip, by - 16, 4, 9)
    ctx.fillStyle = a.skin; ctx.fillRect(ox - 2 - armSwing * flip, by - 8, 4, 2)
  } else {
    ctx.fillRect(ox - 10, by - 16 + armSwing, 3, 8)
    ctx.fillRect(ox + 7, by - 16 - armSwing, 3, 8)
    ctx.fillStyle = a.skin
    ctx.fillRect(ox - 10, by - 9 + armSwing, 3, 2)
    ctx.fillRect(ox + 7, by - 9 - armSwing, 3, 2)
  }

  // cabeza
  const hx = ox - 7, hy = by - 30
  ctx.fillStyle = a.skin
  ctx.fillRect(hx, hy, 14, 13)

  // pelo
  const style = a.hairStyle || 0
  ctx.fillStyle = a.hair
  if (style !== 2) {
    if (dir === 3) {
      ctx.fillRect(hx - 1, hy - 2, 16, 13)
      if (style === 1) ctx.fillRect(hx - 1, hy + 10, 16, 6)
    } else {
      ctx.fillRect(hx - 1, hy - 2, 16, 5)
      if (side) ctx.fillRect(dir === 2 ? hx - 1 : hx + 10, hy, 5, 8)
      else { ctx.fillRect(hx - 1, hy, 3, 6); ctx.fillRect(hx + 12, hy, 3, 6) }
      if (style === 1) {
        if (side) ctx.fillRect(dir === 2 ? hx - 1 : hx + 10, hy + 6, 5, 9)
        else { ctx.fillRect(hx - 2, hy + 4, 3, 11); ctx.fillRect(hx + 13, hy + 4, 3, 11) }
      }
    }
    if (style === 3) { ctx.beginPath(); ctx.arc(ox, hy - 4, 4, 0, 7); ctx.fill() }
    if (style === 4) { for (let i = 0; i < 4; i++) ctx.fillRect(hx + 1 + i * 3.5, hy - 6 - (i % 2) * 2, 3, 5) }
  }

  // cara
  if (dir !== 3) {
    ctx.fillStyle = '#1b1b1b'
    const blink = (Math.floor(t * 1000 / 120 + (a.seed || 0) * 50) % 40) === 0
    const eh = blink ? 1 : 3
    if (dir === 0) {
      ctx.fillRect(hx + 3, hy + 5, 2, eh); ctx.fillRect(hx + 9, hy + 5, 2, eh)
      ctx.fillStyle = 'rgba(220,90,90,.35)'; ctx.fillRect(hx + 1, hy + 9, 3, 2); ctx.fillRect(hx + 10, hy + 9, 3, 2)
      ctx.fillStyle = '#8a3b2b'
      if (a.speaking && Math.sin(t * 18) > 0) ctx.fillRect(hx + 5, hy + 9, 4, 3)
      else ctx.fillRect(hx + 5, hy + 10, 4, 1)
    } else {
      const ex = dir === 2 ? hx + 9 : hx + 3
      ctx.fillRect(ex, hy + 5, 2, eh)
      ctx.fillStyle = '#8a3b2b'
      const mx = dir === 2 ? hx + 9 : hx + 2
      if (a.speaking && Math.sin(t * 18) > 0) ctx.fillRect(mx, hy + 9, 3, 2)
      else ctx.fillRect(mx, hy + 10, 3, 1)
    }
  }
}

// Mini retrato para el panel lateral
export function avatarThumb(a, size = 28) {
  const c = document.createElement('canvas')
  c.width = size; c.height = size
  const ctx = c.getContext('2d')
  ctx.imageSmoothingEnabled = false
  ctx.scale(size / 32, size / 32)
  drawAvatar(ctx, 16, 34, { ...a, dir: 0, moving: false, speaking: false }, 0)
  return c
}
