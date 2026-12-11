import { loadImage } from './templateOverlay'

// ==========================================
// PIXELBOOTH — Noise Reduction
// Filter bilateral (edge-preserving): meratakan bintik/grain halus
// pada kulit & latar, tapi menjaga tepi (mata, rambut, garis wajah).
// Berjalan 100% di browser, bekerja pada foto yang sudah diambil.
// ==========================================

export interface DenoiseOptions {
  /** Radius kernel dalam piksel (2 = jendela 5x5). Makin besar makin lambat. */
  radius?: number
  /** Toleransi beda warna (0-255). Makin besar makin halus, tapi detail ikut melembut. */
  sigmaRange?: number
  /** Kualitas JPEG hasil (0-1). */
  quality?: number
}

const DEFAULTS: Required<DenoiseOptions> = {
  radius: 2,
  sigmaRange: 32,
  quality: 0.92,
}

const ROWS_PER_CHUNK = 32
const CACHE_LIMIT = 24

// Cache hasil per (opsi + sumber) supaya toggle ON/OFF berikutnya instan.
const cache = new Map<string, Promise<string>>()

const yieldToUi = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

/**
 * Bilateral filter. Dikerjakan per-potongan baris dan memberi jeda ke UI
 * di antaranya agar layar kiosk/iPad tidak freeze saat memproses.
 */
export async function bilateralFilter(
  src: ImageData,
  radius: number,
  sigmaRange: number
): Promise<ImageData> {
  const { width: w, height: h, data } = src
  const out = new ImageData(w, h)
  const o = out.data

  const size = radius * 2 + 1
  const sigmaSpatial = Math.max(1, radius)

  // Bobot spasial (jarak) dihitung sekali
  const spatial = new Float32Array(size * size)
  let k = 0
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      spatial[k++] = Math.exp(-(dx * dx + dy * dy) / (2 * sigmaSpatial * sigmaSpatial))
    }
  }

  // Lookup table bobot warna (selisih intensitas 0..255)
  const lut = new Float32Array(256)
  for (let d = 0; d < 256; d++) {
    lut[d] = Math.exp(-(d * d) / (2 * sigmaRange * sigmaRange))
  }

  // Indeks X yang sudah di-clamp (hindari Math.min/max di loop dalam)
  const clampX = new Int32Array(w + radius * 2)
  for (let i = 0; i < clampX.length; i++) {
    clampX[i] = Math.min(w - 1, Math.max(0, i - radius))
  }

  const rowBase = new Int32Array(size)

  for (let y = 0; y < h; y++) {
    for (let r = 0; r < size; r++) {
      rowBase[r] = Math.min(h - 1, Math.max(0, y + r - radius)) * w
    }

    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      const r0 = data[i]
      const g0 = data[i + 1]
      const b0 = data[i + 2]

      let sr = 0
      let sg = 0
      let sb = 0
      let sw = 0
      let n = 0

      for (let ry = 0; ry < size; ry++) {
        const base = rowBase[ry]
        for (let rx = 0; rx < size; rx++) {
          const j = (base + clampX[x + rx]) * 4
          const r = data[j]
          const g = data[j + 1]
          const b = data[j + 2]
          const diff = ((r > r0 ? r - r0 : r0 - r) + (g > g0 ? g - g0 : g0 - g) + (b > b0 ? b - b0 : b0 - b)) / 3
          const wt = spatial[n++] * lut[diff | 0]
          sr += r * wt
          sg += g * wt
          sb += b * wt
          sw += wt
        }
      }

      o[i] = sr / sw
      o[i + 1] = sg / sw
      o[i + 2] = sb / sw
      o[i + 3] = 255
    }

    if ((y + 1) % ROWS_PER_CHUNK === 0) await yieldToUi()
  }

  return out
}

/**
 * Terapkan noise reduction ke satu gambar (URL, blob URL, atau data URL).
 * Mengembalikan data URL JPEG dengan resolusi yang sama dengan aslinya.
 */
export function denoiseImage(src: string, options: DenoiseOptions = {}): Promise<string> {
  const { radius, sigmaRange, quality } = { ...DEFAULTS, ...options }
  const key = `${radius}|${sigmaRange}|${quality}|${src}`

  const cached = cache.get(key)
  if (cached) return cached

  const task = (async () => {
    const img = await loadImage(src)
    const w = img.naturalWidth || img.width
    const h = img.naturalHeight || img.height
    if (!w || !h) throw new Error('Ukuran gambar tidak valid')

    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw new Error('Canvas 2D context tidak tersedia')

    ctx.drawImage(img, 0, 0, w, h)
    const filtered = await bilateralFilter(ctx.getImageData(0, 0, w, h), radius, sigmaRange)
    ctx.putImageData(filtered, 0, 0)

    return canvas.toDataURL('image/jpeg', quality)
  })()

  cache.set(key, task)
  task.catch(() => cache.delete(key))

  while (cache.size > CACHE_LIMIT) {
    const oldest = cache.keys().next().value
    if (oldest === undefined) break
    cache.delete(oldest)
  }

  return task
}

/** Denoise semua frame (urut satu per satu); slot kosong (null) dibiarkan. */
export async function denoiseFrames(
  frames: (string | null | undefined)[],
  options: DenoiseOptions = {}
): Promise<(string | null)[]> {
  const result: (string | null)[] = []
  for (const frame of frames) {
    result.push(frame ? await denoiseImage(frame, options) : null)
  }
  return result
}
