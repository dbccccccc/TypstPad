// TypLens V2-Pro's v2-gray-naflex-1024 input contract: grayscale luminance,
// background polarity normalization, an ink crop with a 2% margin, and an
// aspect-preserving grid of 16x16 patches. See public/im2typst/model/INFERENCE.md
// and THIRD_PARTY_NOTICES.md.
export const TYPLENS_PREPROCESSING = {
  version: 'v2-gray-naflex-1024',
  channels: 1,
  patch_size: 16,
  max_patches: 1024,
  max_grid_dim: 128,
  min_height: 48,
  grayscale_weights: [77, 150, 29],
  grayscale_divisor: 256,
  alpha_background: 255,
  foreground_delta: 12,
  margin_ratio: 0.02,
  min_margin: 1,
  polarity: 'perimeter-median-below-128',
  resampler: 'pillow-bicubic-u8-v1',
  mean: [0.5],
  std: [0.5],
} as const

const MAX_IMAGE_PIXELS = 50_000_000

export interface NaflexGrid {
  gridH: number
  gridW: number
  resizedH: number
  resizedW: number
}

export interface TypLensPatches {
  /** float32 [gridH * gridW, patchSize * patchSize], patches in row-major grid order. */
  patches: Float32Array
  gridH: number
  gridW: number
}

// Pillow-compatible bicubic resize, including antialiasing and its 22-bit
// coefficient / 8-bit intermediate rounding. See public/im2typst/PILLOW-LICENSE.
const PRECISION = 2 ** 22

interface Filter {
  start: number
  weights: number[]
}

function cubic(value: number): number {
  const x = Math.abs(value)
  if (x < 1) return ((1.5 * x - 2.5) * x) * x + 1
  if (x < 2) return (((x - 5) * x + 8) * x - 4) * -0.5
  return 0
}

function filters(inputSize: number, outputSize: number): Filter[] {
  const scale = inputSize / outputSize
  const filterScale = Math.max(scale, 1)
  const support = 2 * filterScale
  return Array.from({ length: outputSize }, (_, index) => {
    const center = (index + 0.5) * scale
    const start = Math.max(0, Math.trunc(center - support + 0.5))
    const end = Math.min(inputSize, Math.trunc(center + support + 0.5))
    const weights = Array.from({ length: end - start }, (_, offset) =>
      cubic((start + offset - center + 0.5) * (1 / filterScale))
    )
    const total = weights.reduce((sum, weight) => sum + weight, 0)
    return {
      start,
      weights: weights.map((weight) => {
        const normalized = weight / total
        return Math.trunc(normalized * PRECISION + (normalized < 0 ? -0.5 : 0.5))
      }),
    }
  })
}

function clip(sum: number): number {
  return Math.max(0, Math.min(255, Math.floor(sum / PRECISION)))
}

// Like Pillow, resample only the axes whose size changes.
export function resizeBicubic(
  pixels: Uint8Array,
  width: number,
  height: number,
  targetWidth: number,
  targetHeight: number
): Uint8Array {
  let horizontal = pixels
  if (targetWidth !== width) {
    const columns = filters(width, targetWidth)
    horizontal = new Uint8Array(targetWidth * height)
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < targetWidth; x += 1) {
        const { start, weights } = columns[x]
        let sum = PRECISION / 2
        for (let offset = 0; offset < weights.length; offset += 1) {
          sum += pixels[y * width + start + offset] * weights[offset]
        }
        horizontal[y * targetWidth + x] = clip(sum)
      }
    }
  }
  if (targetHeight === height) return horizontal

  const rows = filters(height, targetHeight)
  const result = new Uint8Array(targetWidth * targetHeight)
  for (let y = 0; y < targetHeight; y += 1) {
    const { start, weights } = rows[y]
    for (let x = 0; x < targetWidth; x += 1) {
      let sum = PRECISION / 2
      for (let offset = 0; offset < weights.length; offset += 1) {
        sum += horizontal[(start + offset) * targetWidth + x] * weights[offset]
      }
      result[y * targetWidth + x] = clip(sum)
    }
  }
  return result
}

/**
 * Converts the image to grayscale with dark backgrounds inverted, and crops it
 * to the ink with a margin. Returns the crop and its background value.
 */
export function normalizeContent(image: Pick<ImageData, 'data' | 'width' | 'height'>) {
  const { data, width, height } = image
  if (
    !Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 ||
    width * height > MAX_IMAGE_PIXELS || data.length !== width * height * 4
  ) {
    throw new Error('Invalid formula image dimensions.')
  }

  const gray = new Uint8Array(width * height)
  const histogram = new Uint32Array(256)
  let edgeCount = 0
  const { alpha_background, grayscale_weights, grayscale_divisor } = TYPLENS_PREPROCESSING
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = y * width + x
      const offset = index * 4
      const alpha = data[offset + 3]
      let weighted = 0
      for (let channel = 0; channel < 3; channel += 1) {
        const composite = Math.floor(
          (data[offset + channel] * alpha + alpha_background * (255 - alpha) + 127) / 255
        )
        weighted += grayscale_weights[channel] * composite
      }
      gray[index] = Math.floor((weighted + 128) / grayscale_divisor)
      // Count corners once, including images that are only one pixel wide/high.
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
        histogram[gray[index]] += 1
        edgeCount += 1
      }
    }
  }

  let background = 255
  let cumulative = 0
  for (let value = 0; value < histogram.length; value += 1) {
    cumulative += histogram[value]
    if (cumulative > Math.floor((edgeCount - 1) / 2)) {
      background = value
      break
    }
  }
  const inverted = background < 128
  if (inverted) background = 255 - background

  let left = width, top = height, right = -1, bottom = -1
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = y * width + x
      if (inverted) gray[index] = 255 - gray[index]
      if (gray[index] <= background - TYPLENS_PREPROCESSING.foreground_delta) {
        left = Math.min(left, x)
        top = Math.min(top, y)
        right = Math.max(right, x)
        bottom = Math.max(bottom, y)
      }
    }
  }

  if (right < 0) return { pixels: gray, width, height, background }
  const margin = Math.max(
    TYPLENS_PREPROCESSING.min_margin,
    Math.floor((bottom - top + 1) * TYPLENS_PREPROCESSING.margin_ratio + 0.5)
  )
  const sourceWidth = right - left + 1 + 2 * margin
  const sourceHeight = bottom - top + 1 + 2 * margin
  if (sourceWidth * sourceHeight > MAX_IMAGE_PIXELS) {
    throw new Error('Normalized formula image is too large. Choose a smaller formula image.')
  }
  left -= margin
  top -= margin
  const pixels = new Uint8Array(sourceWidth * sourceHeight).fill(background)
  for (let y = 0; y < sourceHeight; y += 1) {
    const originalY = top + y
    if (originalY < 0 || originalY >= height) continue
    for (let x = 0; x < sourceWidth; x += 1) {
      const originalX = left + x
      if (originalX >= 0 && originalX < width) {
        pixels[y * sourceWidth + x] = gray[originalY * width + originalX]
      }
    }
  }
  return { pixels, width: sourceWidth, height: sourceHeight, background }
}

/**
 * Plans the patch grid for content of the given size: short formulas are
 * enlarged up to 3x to 48 px tall, and content that needs more than 1,024
 * patches or 128 per side is scaled down without changing its aspect ratio.
 */
export function chooseNaflexGrid(width: number, height: number): NaflexGrid {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new Error('Invalid formula image dimensions.')
  }
  const {
    patch_size: patchSize,
    max_patches: maxPatches,
    max_grid_dim: maxGridDim,
    min_height: minHeight,
  } = TYPLENS_PREPROCESSING
  const desiredScale = height < minHeight ? Math.min(3, minHeight / height) : 1
  const targetW = Math.max(1, Math.floor(width * desiredScale + 0.5))
  const targetH = Math.max(1, Math.floor(height * desiredScale + 0.5))
  const naturalW = Math.ceil(targetW / patchSize)
  const naturalH = Math.ceil(targetH / patchSize)
  if (naturalH <= maxGridDim && naturalW <= maxGridDim && naturalH * naturalW <= maxPatches) {
    return { gridH: naturalH, gridW: naturalW, resizedH: targetH, resizedW: targetW }
  }

  // Prefer the largest scale, then the fewest patches, then the closest aspect ratio.
  let best: (NaflexGrid & { scale: number; patches: number; aspectError: number }) | null = null
  for (let gh = 1; gh <= Math.min(maxGridDim, maxPatches); gh += 1) {
    const gw = Math.min(maxGridDim, Math.floor(maxPatches / gh))
    if (gw < 1) continue
    const scale = Math.min((gw * patchSize) / width, (gh * patchSize) / height)
    const resizedW = Math.min(gw * patchSize, Math.max(1, Math.floor(width * scale + 0.5)))
    const resizedH = Math.min(gh * patchSize, Math.max(1, Math.floor(height * scale + 0.5)))
    const gridH = Math.ceil(resizedH / patchSize)
    const gridW = Math.ceil(resizedW / patchSize)
    const patches = gridH * gridW
    const aspectError = Math.abs(gridH / gridW - height / width)
    if (
      !best || scale > best.scale ||
      (scale === best.scale && patches < best.patches) ||
      (scale === best.scale && patches === best.patches && aspectError < best.aspectError)
    ) {
      best = { scale, patches, aspectError, gridH, gridW, resizedH, resizedW }
    }
  }
  if (!best) throw new Error('Invalid formula image dimensions.')
  return { gridH: best.gridH, gridW: best.gridW, resizedH: best.resizedH, resizedW: best.resizedW }
}

const NORMALIZED = Float32Array.from({ length: 256 }, (_, value) =>
  (Math.fround(value / 255) - TYPLENS_PREPROCESSING.mean[0]) / TYPLENS_PREPROCESSING.std[0]
)

export function prepareTypLensPatches(
  image: Pick<ImageData, 'data' | 'width' | 'height'>
): TypLensPatches {
  const { pixels, width, height, background } = normalizeContent(image)
  const { gridH, gridW, resizedH, resizedW } = chooseNaflexGrid(width, height)
  const resized = resizeBicubic(pixels, width, height, resizedW, resizedH)

  // Center the content on a background-filled canvas of whole patches.
  const patchSize = TYPLENS_PREPROCESSING.patch_size
  const canvasWidth = gridW * patchSize
  const canvasHeight = gridH * patchSize
  const canvas = new Uint8Array(canvasWidth * canvasHeight).fill(background)
  const x0 = Math.floor((canvasWidth - resizedW) / 2)
  const y0 = Math.floor((canvasHeight - resizedH) / 2)
  for (let y = 0; y < resizedH; y += 1) {
    canvas.set(resized.subarray(y * resizedW, (y + 1) * resizedW), (y0 + y) * canvasWidth + x0)
  }

  const patches = new Float32Array(canvas.length)
  let index = 0
  for (let py = 0; py < gridH; py += 1) {
    for (let px = 0; px < gridW; px += 1) {
      for (let dy = 0; dy < patchSize; dy += 1) {
        const row = (py * patchSize + dy) * canvasWidth + px * patchSize
        for (let dx = 0; dx < patchSize; dx += 1) patches[index++] = NORMALIZED[canvas[row + dx]]
      }
    }
  }
  return { patches, gridH, gridW }
}

// Antialiased bilinear weights matching PyTorch's F.interpolate(mode='bilinear',
// align_corners=False, antialias=True), as in the upstream browser example.
function bilinearWeights(sourceSize: number, targetSize: number) {
  const scale = sourceSize / targetSize
  const support = scale >= 1 ? scale : 1
  const inverseScale = 1 / support
  return Array.from({ length: targetSize }, (_, index) => {
    const center = scale * (index + 0.5)
    const start = Math.max(0, Math.floor(center - support + 0.5))
    const end = Math.min(sourceSize, Math.floor(center + support + 0.5))
    const weights = new Float32Array(Math.max(1, end - start))
    let total = 0
    for (let offset = 0; offset < weights.length; offset += 1) {
      const distance = Math.abs((Math.min(sourceSize - 1, start + offset) + 0.5 - center) * inverseScale)
      const weight = distance < 1 ? 1 - distance : 0
      weights[offset] = weight
      total += weight
    }
    if (total > 0) {
      const inverse = 1 / total
      for (let offset = 0; offset < weights.length; offset += 1) weights[offset] *= inverse
    } else {
      weights[0] = 1
    }
    return { start, weights }
  })
}

/**
 * Resizes the square base position grid ([size, size, dim] float32) to the
 * patch grid, giving the encoder's pos_embeddings ([gridH * gridW, dim]).
 */
export function interpolatePositionGrid(
  base: Float32Array,
  size: number,
  dim: number,
  gridH: number,
  gridW: number
): Float32Array {
  if (base.length !== size * size * dim) throw new Error('Invalid base position embedding grid.')
  if (gridH === size && gridW === size) return base.slice()

  const columns = bilinearWeights(size, gridW)
  const horizontal = new Float32Array(size * gridW * dim)
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < gridW; x += 1) {
      const { start, weights } = columns[x]
      const target = (y * gridW + x) * dim
      for (let offset = 0; offset < weights.length; offset += 1) {
        const weight = weights[offset]
        if (weight === 0) continue
        const source = (y * size + start + offset) * dim
        for (let d = 0; d < dim; d += 1) horizontal[target + d] += base[source + d] * weight
      }
    }
  }

  const rows = bilinearWeights(size, gridH)
  const rowLength = gridW * dim
  const result = new Float32Array(gridH * rowLength)
  for (let y = 0; y < gridH; y += 1) {
    const { start, weights } = rows[y]
    for (let offset = 0; offset < weights.length; offset += 1) {
      const weight = weights[offset]
      if (weight === 0) continue
      const source = (start + offset) * rowLength
      for (let index = 0; index < rowLength; index += 1) {
        result[y * rowLength + index] += horizontal[source + index] * weight
      }
    }
  }
  return result
}
