// #stamp art - turns a photo of a drawing into a stamp: crop to a circle and take the paper out.
// a png that's already see-through skips all that. everything happens on the phone before uploading

const SIZE = 560 // finished stamp, in pixels
const MAX_SIDE = 1400 // working copy of the photo
const MAX_BYTES = 1000 * 1024 // a little under the 1 MB limit on the storage bucket

// blank canvas to draw on, square unless you give it a height
function makeCanvas(width, height = width) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.imageSmoothingQuality = 'high'
  return { canvas, ctx }
}

// #stamp art - open the picture. gives { canvas, seeThrough }
export async function openStampPicture(file) {
  let bitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new Error('Could not open that picture. Try a PNG or JPEG.')
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height)) // never make it bigger
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))
  const { canvas, ctx } = makeCanvas(width, height)
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close() // free the memory

  // see-through if at least 3% of it is empty
  const { data } = ctx.getImageData(0, 0, width, height)
  let empty = 0
  for (let i = 3; i < data.length; i += 4) if (data[i] < 20) empty++
  const share = empty / (data.length / 4)
  if (share === 1) throw new Error('That picture is blank. Try a different one.')
  return { canvas, seeThrough: share > 0.03 }
}

// #stamp art - draw the part of the photo that's in view. view = { x, y } center + zoom (1 = whole photo)
export function drawView(target, photo, view) {
  const side = Math.max(photo.width, photo.height) / view.zoom
  const k = target.width / side
  const ctx = target.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.clearRect(0, 0, target.width, target.height)
  ctx.drawImage(photo, target.width / 2 - view.x * k, target.height / 2 - view.y * k, photo.width * k, photo.height * k)
}

// see-through png: trim the empty edges and center it
function fitSeeThrough(photo) {
  const { width, height } = photo
  const { data } = photo.getContext('2d').getImageData(0, 0, width, height)
  let left = width, right = 0, top = height, bottom = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < 20) continue
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
  }
  const w = right - left + 1
  const h = bottom - top + 1
  const k = SIZE / Math.max(w, h)
  const { canvas, ctx } = makeCanvas(SIZE)
  ctx.drawImage(photo, left, top, w, h, (SIZE - w * k) / 2, (SIZE - h * k) / 2, w * k, h * k)
  return canvas
}

// the paper isn't one color, light makes one side darker. so we fit a smooth curve to the paper's color
const curve = (x, y) => [1, x, y, x * x, x * y, y * y]
// the curve's value at one spot = how bright the paper is there (one color channel)
const valueAt = (c, f) => c.reduce((sum, v, i) => sum + v * f[i], 0)

// least squares fit: the 6 numbers that make the curve match these points best (gaussian elimination)
function fitCurve(points, channel) {
  const m = Array.from({ length: 6 }, () => new Array(7).fill(0))
  for (const p of points) {
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 6; c++) m[r][c] += p.f[r] * p.f[c]
      m[r][6] += p.f[r] * p.rgb[channel]
    }
  }
  for (let i = 0; i < 6; i++) {
    let best = i
    for (let r = i + 1; r < 6; r++) if (Math.abs(m[r][i]) > Math.abs(m[best][i])) best = r
    const swap = m[i]
    m[i] = m[best]
    m[best] = swap
    if (Math.abs(m[i][i]) < 1e-9) return null
    for (let r = 0; r < 6; r++) {
      if (r === i) continue
      const k = m[r][i] / m[i][i]
      for (let c = i; c < 7; c++) m[r][c] -= k * m[i][c]
    }
  }
  return m.map((row, i) => row[6] / row[i])
}

// is this pixel inside the stamp's circle?
const inCircle = (x, y) => (x + 0.5 - SIZE / 2) ** 2 + (y + 0.5 - SIZE / 2) ** 2 <= (SIZE / 2) ** 2

// finds the paper's color everywhere in the circle. null if we can't tell what's paper
function findPaper(data) {
  // every 4th pixel is plenty. split into tiles so a shadow on one side doesn't confuse it
  const points = []
  const tiles = new Map()
  for (let y = 2; y < SIZE; y += 4) {
    for (let x = 2; x < SIZE; x += 4) {
      const i = (y * SIZE + x) * 4
      if (data[i + 3] < 250 || !inCircle(x, y)) continue
      const rgb = [data[i], data[i + 1], data[i + 2]]
      const point = { f: curve(x / SIZE, y / SIZE), rgb, light: Math.min(...rgb) }
      points.push(point)
      const tile = `${Math.floor(x / 70)},${Math.floor(y / 70)}`
      if (!tiles.has(tile)) tiles.set(tile, [])
      tiles.get(tile).push(point)
    }
  }
  if (points.length < 500) return null

  // first guess: the lightest part of each tile. then keep dropping whatever doesn't match the curve
  let paper = []
  for (const tile of tiles.values()) {
    tile.sort((a, b) => b.light - a.light)
    paper.push(...tile.slice(0, Math.ceil(tile.length * 0.4)))
  }
  let curves = null
  for (let round = 0; round < 14; round++) {
    const fits = [0, 1, 2].map((channel) => fitCurve(paper, channel))
    if (fits.includes(null)) return null
    const allowed = Math.max(10, 34 - round * 3)
    paper = points.filter((p) => fits.every((c, n) => Math.abs(p.rgb[n] - valueAt(c, p.f)) < allowed))
    if (paper.length < points.length * 0.08) return null // hardly any paper, like a drawing that's colored all over
    curves = fits
  }
  return curves
}

// #stamp art - make the stamp. gives { canvas, paperFound }
export function makeStamp({ photo, seeThrough, view, removePaper }) {
  if (seeThrough) return { canvas: fitSeeThrough(photo), paperFound: true }
  const { canvas, ctx } = makeCanvas(SIZE)
  drawView(canvas, photo, view)
  const picture = ctx.getImageData(0, 0, SIZE, SIZE)
  const { data } = picture
  const curves = removePaper ? findPaper(data) : null

  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = (y * SIZE + x) * 4
      if (!inCircle(x, y)) { // outside the circle
        data[i + 3] = 0
        continue
      }
      if (!curves || data[i + 3] === 0) continue // keeping the paper
      const f = curve(x / SIZE, y / SIZE)
      // 1 = same as the paper, lower = ink
      const rgb = curves.map((c, n) => Math.min(1, data[i + n] / (0.97 * Math.max(1, valueAt(c, f)))))
      const ink = 1 - Math.min(...rgb)
      const fade = Math.max(0, Math.min(1, (ink - 0.07) / 0.08)) // faint paper texture goes away
      const solid = Math.min(1, ink * 1.25) // a little stronger than the photo
      // take the paper color back out so only the ink is left
      rgb.forEach((v, n) => {
        data[i + n] = solid ? Math.max(0, Math.round(255 * (1 - ((1 - v) * 1.25) / solid))) : 255
      })
      data[i + 3] = Math.round(255 * solid * fade)
    }
  }
  ctx.putImageData(picture, 0, 0)
  return { canvas, paperFound: Boolean(curves) }
}

// canvas.toBlob uses a callback, this makes it a promise so we can await it
const toBlob = (canvas, type, quality) => new Promise((resolve) => canvas.toBlob(resolve, type, quality))

// #stamp art - canvas -> file to upload. webp, or png on safari (it can't make webp, and jpeg can't be see-through)
export async function stampFile(canvas) {
  for (const size of [SIZE, 460, 380]) {
    const { canvas: sized, ctx } = makeCanvas(size)
    ctx.drawImage(canvas, 0, 0, size, size)
    let blob = await toBlob(sized, 'image/webp', 0.85)
    if (!blob || blob.type !== 'image/webp') blob = await toBlob(sized, 'image/png')
    if (blob && blob.size <= MAX_BYTES) return blob
  }
  throw new Error('That picture is too large. Try a different one.')
}
