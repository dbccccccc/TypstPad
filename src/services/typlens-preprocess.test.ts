import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  chooseNaflexGrid,
  interpolatePositionGrid,
  normalizeContent,
  prepareTypLensPatches,
  resizeBicubic,
  TYPLENS_PREPROCESSING,
} from './typlens-preprocess'

type Pixels = Pick<ImageData, 'data' | 'width' | 'height'>

const modelFile = (name: string) => resolve(process.cwd(), 'public', 'im2typst', 'model', name)

function formula(): Pixels {
  const width = 49, height = 31
  const data = new Uint8ClampedArray(width * height * 4).fill(255)
  const dot = (x: number, y: number, value = 0) =>
    data.fill(value, 4 * (y * width + x), 4 * (y * width + x) + 3)
  for (let x = 5; x <= 42; x += 1) dot(x, 15)
  for (let y = 4; y <= 12; y += 1) { dot(10, y); dot(20, y) }
  for (let y = 20; y <= 27; y += 1) dot(15, y)
  dot(43, 2) // Detached accent.
  dot(3, 27) // Decimal point outside the main strokes.
  dot(21, 7, 173) // Antialiasing must survive the content detection mask.
  dot(44, 2, 248) // Faint fringe just outside the detected bounds.
  return { width, height, data }
}

function padded(input: Pixels, left: number, top: number, right: number, bottom: number): Pixels {
  const width = input.width + left + right, height = input.height + top + bottom
  const data = new Uint8ClampedArray(width * height * 4).fill(255)
  for (let y = 0; y < input.height; y += 1) {
    data.set(input.data.subarray(y * input.width * 4, (y + 1) * input.width * 4),
      ((y + top) * width + left) * 4)
  }
  return { width, height, data }
}

const sha256 = (values: Float32Array) =>
  createHash('sha256').update(new Uint8Array(values.buffer, values.byteOffset, values.byteLength)).digest('hex')

describe('TypLens grayscale, polarity, crop and bicubic resize', () => {
  // V2-Pro keeps these V1.1 steps: browser/preprocess.js is the same file in
  // both releases, and only the formatting of the luminance rounding changed.
  // The hashes are V1.1's 384x384 float32 tensors, independently generated
  // with the upstream browser implementation at 3d19c7d09c60c22913494efa0e803f2967ae14e6.
  const v11Tensor = (image: Pixels) => {
    const { pixels, width, height } = normalizeContent(image)
    const resized = resizeBicubic(pixels, width, height, 384, 384)
    return Float32Array.from(resized, value => (Math.fround(value / 255) - 0.5) / 0.5)
  }

  it.each([
    ['dots, accents and gray fringes', formula(),
      'df752375b75c01309190240e718974176a3475f0152adc24eff751933b196517'],
    ['color and alpha rounding', {
      width: 7, height: 5,
      data: Uint8ClampedArray.from({ length: 7 * 5 * 4 }, (_, i) => (i * 79 + 13) % 256),
    }, '4d06dffe6515936248dc735ba425815af2d5e44a7d2094af63f4e167a8be2b61'],
    ['bicubic downsampling', {
      width: 513, height: 401,
      data: Uint8ClampedArray.from({ length: 513 * 401 * 4 }, (_, i) =>
        (i * 37 + Math.floor(i / 31)) % 256),
    }, '69e34da4aa460dfb3373232442ca0ace7cfe1844104ac8d63b9cc47b0b203f9b'],
    ['lower perimeter median and corner counting', {
      width: 4, height: 3,
      data: Uint8ClampedArray.from(
        [30, 60, 180, 210, 30, 90, 150, 210, 60, 90, 180, 220].flatMap(v => [v, v, v, 255])
      ),
    }, '5ab112033d0e580a64a943110a56a73e599530f3c63f9c9c169c0c1aa99dc498'],
    ['single-row input', {
      width: 4, height: 1,
      data: Uint8ClampedArray.from([
        255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 0, 0, 0, 128,
      ]),
    }, 'ea40b73ade951d4d22061b1eb407ceaf3035a145b358468fabaff4b8be322b0e'],
  ] as const)('matches upstream for %s', (_name, image, expected) => {
    expect(sha256(v11Tensor(image))).toBe(expected)
  })

  it('rejects malformed dimensions', () => {
    const input = { width: 2, height: 2, data: new Uint8ClampedArray(16).fill(255) }
    expect(() => normalizeContent({ ...input, width: 0 })).toThrow(/dimensions/)
    expect(() => normalizeContent({ ...input, height: 3 })).toThrow(/dimensions/)
    expect(() => normalizeContent({ ...input, width: 50_000_001 })).toThrow(/dimensions/)
  })
})

describe('TypLens V2-Pro NaFlex input', () => {
  it('follows the bundled release preprocessing contract', () => {
    const release = JSON.parse(readFileSync(modelFile('release-manifest.json'), 'utf8'))
    expect(release.preprocessing).toEqual(TYPLENS_PREPROCESSING)
  })

  it.each([
    // Natural grids, with short formulas enlarged up to 3x toward 48 px.
    [300, 50, { gridH: 4, gridW: 19, resizedH: 50, resizedW: 300 }],
    [40, 20, { gridH: 3, gridW: 6, resizedH: 48, resizedW: 96 }],
    [10, 5, { gridH: 1, gridW: 2, resizedH: 15, resizedW: 30 }],
    [1, 1, { gridH: 1, gridW: 1, resizedH: 3, resizedW: 3 }],
    [1300, 40, { gridH: 3, gridW: 98, resizedH: 48, resizedW: 1560 }],
    // Searched grids: largest scale, then fewest patches.
    [700, 600, { gridH: 30, gridW: 34, resizedH: 466, resizedW: 544 }],
    [2400, 1200, { gridH: 22, gridW: 44, resizedH: 352, resizedW: 704 }],
    [2048, 2048, { gridH: 32, gridW: 32, resizedH: 512, resizedW: 512 }],
    [2100, 40, { gridH: 3, gridW: 128, resizedH: 39, resizedW: 2048 }],
    [5000, 60, { gridH: 2, gridW: 128, resizedH: 25, resizedW: 2048 }],
    [60, 5000, { gridH: 128, gridW: 2, resizedH: 2048, resizedW: 25 }],
  ])('plans the patch grid for a %ix%i crop', (width, height, expected) => {
    const grid = chooseNaflexGrid(width, height)
    expect(grid).toEqual(expected)
    expect(grid.gridH * grid.gridW).toBeLessThanOrEqual(1024)
  })

  it('centers the resized crop on whole background patches, packed patch by patch', () => {
    // A 60x40 block crops to 62x42 with a 1 px margin, is enlarged to 71x48,
    // and sits 4 px from the left of an 80x48 canvas of 3x5 patches.
    const width = 100, height = 60
    const data = new Uint8ClampedArray(width * height * 4).fill(255)
    for (let y = 10; y < 50; y += 1) {
      for (let x = 20; x < 80; x += 1) data.fill(0, 4 * (y * width + x), 4 * (y * width + x) + 3)
    }
    const { patches, gridH, gridW } = prepareTypLensPatches({ width, height, data })
    expect([gridH, gridW]).toEqual([3, 5])
    expect(patches.length).toBe(15 * 256)
    const canvas = (x: number, y: number) =>
      patches[((Math.floor(y / 16) * gridW + Math.floor(x / 16)) * 16 + y % 16) * 16 + x % 16]
    for (let y = 0; y < 48; y += 1) {
      for (const x of [0, 1, 2, 3, 75, 76, 77, 78, 79]) expect(canvas(x, y)).toBe(1)
    }
    expect(canvas(40, 24)).toBe(-1)
    expect(canvas(7, 24)).toBe(-1)
    expect(patches[(1 * gridW + 2) * 256 + 8 * 16 + 8]).toBe(-1)
  })

  it('produces identical patches for added borders, inverted colors and transparent backgrounds', () => {
    const input = formula()
    const expected = prepareTypLensPatches(input)
    const inverse = Uint8ClampedArray.from(input.data, (value, i) => i % 4 === 3 ? value : 255 - value)
    const transparent = input.data.slice()
    for (let i = 0; i < transparent.length; i += 4) {
      transparent[i + 3] = 255 - input.data[i]
      transparent[i] = transparent[i + 1] = transparent[i + 2] = 0
    }
    for (const image of [
      padded(input, 12, 12, 12, 12),
      padded(input, 31, 4, 2, 27),
      { ...input, data: inverse },
      { ...input, data: transparent },
    ]) expect(prepareTypLensPatches(image)).toEqual(expected)
  })

  it('keeps blank images finite', () => {
    const blank = prepareTypLensPatches({ width: 2, height: 2, data: new Uint8ClampedArray(16).fill(255) })
    expect([blank.gridH, blank.gridW]).toEqual([1, 1])
    expect(blank.patches.every(value => value === 1)).toBe(true)
  })
})

describe('TypLens V2-Pro position embeddings', () => {
  it('interpolates bilinearly with half-pixel centers when enlarging', () => {
    const base = Float32Array.from([0, 4, 8, 12])
    expect(Array.from(interpolatePositionGrid(base, 2, 1, 4, 4))).toEqual([
      0, 1, 3, 4,
      2, 3, 5, 6,
      6, 7, 9, 10,
      8, 9, 11, 12,
    ])
  })

  it('antialiases when shrinking', () => {
    // Each output averages three inputs with triangle weights 1/7, 3/7 and 3/7.
    const base = Float32Array.from({ length: 16 }, (_, i) => i)
    const shrunk = interpolatePositionGrid(base, 4, 1, 2, 2)
    for (const [index, expected] of [25 / 7, 36 / 7, 69 / 7, 80 / 7].entries()) {
      expect(shrunk[index]).toBeCloseTo(expected, 5)
    }
  })

  it('keeps the bundled 16x16 grid and constant fields unchanged', () => {
    const bytes = readFileSync(modelFile('encoder_pos_grid.f32'))
    const grid = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4)
    expect(interpolatePositionGrid(grid, 16, 768, 16, 16)).toEqual(grid)
    for (const [gridH, gridW] of [[1, 1], [4, 19], [2, 128], [128, 8], [32, 32]]) {
      const positions = interpolatePositionGrid(grid, 16, 768, gridH, gridW)
      expect(positions.length).toBe(gridH * gridW * 768)
      expect(positions.every(Number.isFinite)).toBe(true)
    }

    const constant = Float32Array.from({ length: 16 * 16 * 8 }, (_, i) => (i % 8) + 1.5)
    const wide = interpolatePositionGrid(constant, 16, 8, 3, 21)
    for (let i = 0; i < wide.length; i += 1) expect(Math.abs(wide[i] - ((i % 8) + 1.5))).toBeLessThan(1e-5)
    expect(() => interpolatePositionGrid(constant, 16, 768, 4, 4)).toThrow(/position/)
  })
})
