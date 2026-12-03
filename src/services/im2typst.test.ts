import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  recognitionToEditorCode,
  reviewRecognitionDraft,
  validateAssetManifest,
  validateFormulaImage,
  validateModelMetadata,
  type RecognitionSafetyIssue,
} from './im2typst'

describe('image-to-Typst editor integration', () => {
  it('uses formula-body output directly in simplified mode', () => {
    expect(recognitionToEditorCode('  frac(a, b)  ', true)).toBe('frac(a, b)')
  })

  it('adds math delimiters in full Typst mode', () => {
    expect(recognitionToEditorCode('x^2 + y^2', false)).toBe('$ x^2 + y^2 $')
  })

  it('accepts supported image formats and rejects unsafe inputs', () => {
    expect(() => validateFormulaImage(new Blob(['image'], { type: 'image/png' }))).not.toThrow()
    expect(() => validateFormulaImage(new Blob([], { type: 'image/png' }))).toThrow(/empty/)
    expect(() => validateFormulaImage(new Blob(['image'], { type: 'image/svg+xml' }))).toThrow(
      /PNG, JPEG, or WebP/
    )
  })
})

describe('reviewing a recognized draft', () => {
  const recognized = (safetyIssue: RecognitionSafetyIssue | null) => ({ safetyIssue })

  it('lets a complete, clean draft be inserted', () => {
    expect(reviewRecognitionDraft(recognized(null), 'frac(a, b) + sqrt(x)')).toEqual({
      canInsert: true,
      policy: { accepted: true, reason: 'policy-passed' },
      recognitionIssue: null,
    })
  })

  it('warns about a missing EOS but lets a reviewed draft be inserted', () => {
    // Decoding reached max_new_tokens = 1024 with a draft that still parses.
    const review = reviewRecognitionDraft(recognized('missing-eos'), 'x_1 + x_2 + x_3 + x_4')
    expect(review.recognitionIssue).toBe('missing-eos')
    expect(review.canInsert).toBe(true)
  })

  it('blocks a truncated draft until the edit completes it, keeping the warning', () => {
    const truncated = 'sum_(i=1)^n frac(a_i, b_i) + frac(c,'
    const before = reviewRecognitionDraft(recognized('missing-eos'), truncated)
    expect(before).toMatchObject({
      canInsert: false,
      policy: { accepted: false, reason: 'unbalanced-delimiters', detail: '(' },
      recognitionIssue: 'missing-eos',
    })

    const after = reviewRecognitionDraft(recognized('missing-eos'), `${truncated} d)`)
    expect(after).toEqual({
      canInsert: true,
      policy: { accepted: true, reason: 'policy-passed' },
      recognitionIssue: 'missing-eos',
    })
  })

  it('treats a reserved-token stop like a missing EOS', () => {
    expect(reviewRecognitionDraft(recognized('reserved-token'), 'a^2 + b^2').canInsert).toBe(true)
    expect(reviewRecognitionDraft(recognized('reserved-token'), 'a^2 + b^2').recognitionIssue)
      .toBe('reserved-token')
  })

  it('keeps Use in editor unavailable while the draft is empty', () => {
    for (const issue of [null, 'missing-eos', 'empty-output', 'invalid-utf8'] as const) {
      expect(reviewRecognitionDraft(recognized(issue), '  \n ')).toEqual({
        canInsert: false, policy: null, recognitionIssue: issue,
      })
    }
    // A formula typed after an empty result is checked like any other draft.
    expect(reviewRecognitionDraft(recognized('empty-output'), 'x + 1').canInsert).toBe(true)
  })

  it('blocks a draft that gains code or an unapproved call, until it is fixed again', () => {
    const steps: [string, boolean][] = [
      ['x^2 + 1', true],
      ['x^2 + 1 #import "@preview/cetz:0.3.0": *', false],
      ['x^2 + 1 // note', false],
      ['x^2 + eval("1")', false],
      ['x^2 + 1', true],
    ]
    for (const [draft, canInsert] of steps) {
      expect(reviewRecognitionDraft(recognized(null), draft).canInsert, draft).toBe(canInsert)
    }
  })
})

describe('bundled TypLens assets', () => {
  const root = resolve(process.cwd(), 'public', 'im2typst')
  const read = (name: string) => readFileSync(resolve(root, name))
  const json = (name: string) => JSON.parse(read(name).toString('utf8'))

  it('pass the client-side manifest and metadata contract', () => {
    const manifest = json('asset-manifest.json')
    expect(() => validateAssetManifest(manifest)).not.toThrow()

    const grid = read('model/encoder_pos_grid.f32')
    const positionGrid = new Float32Array(grid.buffer.slice(grid.byteOffset, grid.byteOffset + grid.byteLength))
    expect(() => validateModelMetadata(
      json('model/config.json'), json('model/release-manifest.json'), json('model/token-bytes.json'), positionGrid
    )).not.toThrow()
  })

  it('reject a manifest from another release or with a broken part list', () => {
    const manifest = json('asset-manifest.json')
    expect(() => validateAssetManifest({ ...manifest, release: 'typlens-v2.0-int4-622a92b484fd' }))
      .toThrow(/requires the bundled TypLens V2-Pro INT4 release/)
    const { ['encoder.int4.onnx.003']: _missing, ...model } = manifest.model
    expect(() => validateAssetManifest({ ...manifest, model })).toThrow(/no valid part list for encoder\.int4\.onnx/)
    expect(() => validateAssetManifest({
      ...manifest, model: { ...manifest.model, 'config.json': { bytes: 613, sha256: 'not a hash' } },
    })).toThrow(/no valid artifact record for config\.json/)
  })
})
