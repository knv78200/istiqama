// Dessine l'icône (croissant et étoile à huit branches) en SVG et en PNG, sans dépendance.
import { writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'

const TOP = [22, 56, 46], BOTTOM = [8, 16, 14], LIGHT = [240, 214, 138], DEEP = [186, 148, 58]
const CRESCENT = { x: 0.47, y: 0.51, r: 0.29 }, CUT = { x: 0.575, y: 0.45, r: 0.255 }
const STAR = { x: 0.625, y: 0.43, r: 0.082 }

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
const inCircle = (x, y, c) => (x - c.x) ** 2 + (y - c.y) ** 2 <= c.r ** 2
function color(x, y) {
  const dx = Math.abs(x - STAR.x), dy = Math.abs(y - STAR.y)
  const star = Math.max(dx, dy) <= STAR.r * 0.72 || dx + dy <= STAR.r * 1.02
  if (star || (inCircle(x, y, CRESCENT) && !inCircle(x, y, CUT))) return mix(LIGHT, DEEP, y)
  const glow = Math.max(0, 1 - Math.hypot(x - 0.5, y - 0.3) / 0.75)
  return mix(mix(TOP, BOTTOM, y), [40, 166, 121], glow * 0.22)
}

function png(size) {
  const n = 4 // suréchantillonnage pour des bords lisses
  const raw = Buffer.alloc(size * (size * 3 + 1))
  for (let py = 0; py < size; py++)
    for (let px = 0; px < size; px++) {
      const sum = [0, 0, 0]
      for (let i = 0; i < n * n; i++) color((px + ((i % n) + 0.5) / n) / size, (py + (Math.floor(i / n) + 0.5) / n) / size).forEach((v, k) => (sum[k] += v))
      sum.forEach((v, k) => (raw[py * (size * 3 + 1) + 1 + px * 3 + k] = Math.round(v / (n * n))))
    }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data])
    const out = Buffer.alloc(body.length + 8)
    out.writeUInt32BE(data.length, 0)
    body.copy(out, 4)
    out.writeUInt32BE(crc32(body), body.length + 4)
    return out
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header.set([8, 2, 0, 0, 0], 8)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
}

const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')
const S = 512, p = (v) => +(v * S).toFixed(1)
const square = `x="${p(STAR.x - STAR.r * 0.72)}" y="${p(STAR.y - STAR.r * 0.72)}" width="${p(STAR.r * 1.44)}" height="${p(STAR.r * 1.44)}"`
const circle = (c, fill) => `<circle cx="${p(c.x)}" cy="${p(c.y)}" r="${p(c.r)}" fill="${fill}"/>`
writeFileSync('public/icon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}">
<defs><linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${hex(TOP)}"/><stop offset="1" stop-color="${hex(BOTTOM)}"/></linearGradient>
<linearGradient id="o" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${S}"><stop stop-color="${hex(LIGHT)}"/><stop offset="1" stop-color="${hex(DEEP)}"/></linearGradient>
<mask id="m"><rect width="${S}" height="${S}" fill="#fff"/>${circle(CUT, '#000')}</mask></defs>
<rect width="${S}" height="${S}" fill="url(#f)"/>
<g fill="url(#o)"><g mask="url(#m)">${circle(CRESCENT, 'url(#o)')}</g>
<rect ${square}/><rect ${square} transform="rotate(45 ${p(STAR.x)} ${p(STAR.y)})"/></g>
</svg>
`)
for (const [file, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]]) writeFileSync(`public/${file}`, png(size))
