import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('bundled image recognizer assets', () => {
  it('matches every model and ONNX Runtime artifact in the release manifest', () => {
    const root = resolve(process.cwd(), 'public', 'im2typst')
    const manifest = JSON.parse(
      readFileSync(resolve(root, 'asset-manifest.json'), 'utf8')
    )

    for (const [section, directory] of [
      [manifest.model, 'model'],
      [manifest.runtime, 'ort'],
    ]) {
      for (const [name, expected] of Object.entries(section)) {
        const bytes = readFileSync(resolve(root, directory, name))
        expect(bytes.byteLength, `${directory}/${name} byte length`).toBe(expected.bytes)
        expect(
          createHash('sha256').update(bytes).digest('hex'),
          `${directory}/${name} SHA-256`
        ).toBe(expected.sha256)
      }
    }
  })

  it('bundles a matching V2-Pro INT4 model pair and metadata', () => {
    const root = resolve(process.cwd(), 'public', 'im2typst')
    const json = name => JSON.parse(readFileSync(resolve(root, name), 'utf8'))
    const manifest = json('asset-manifest.json')
    const release = json('model/release-manifest.json')
    const config = json('model/config.json')
    const tokenizer = json('model/tokenizer_v2.json')

    expect(release.version).toBe('v2.0')
    expect(manifest.model_variant).toBe('int4')
    expect(manifest.model_name).toBe(release.model_name)
    expect(manifest.source.source_model_sha256).toBe(release.source_model_sha256)
    // Every file stays under Cloudflare's 25 MiB asset limit, and so under
    // GitHub's 50 MB warning; the graphs are split into parts for that.
    for (const [name, record] of Object.entries(manifest.model)) {
      expect(record.bytes, `model/${name} byte length`).toBeLessThanOrEqual(25 * 1024 * 1024)
    }
    for (const graph of ['encoder', 'decoder']) {
      const { parts, ...record } = manifest.graphs[`${graph}.int4.onnx`]
      expect(record).toEqual(release.artifacts[`onnx/int4/${graph}.onnx`])
      const joined = Buffer.concat(parts.map((part) => readFileSync(resolve(root, 'model', part))))
      expect(joined.byteLength, `${graph} parts byte length`).toBe(record.bytes)
      expect(createHash('sha256').update(joined).digest('hex'), `${graph} parts SHA-256`).toBe(record.sha256)
    }
    expect(manifest.model['token-bytes.json']).toEqual(release.token_bytes)
    expect(manifest.model['encoder_pos_grid.f32']).toEqual(release.encoder_pos_grid)
    expect(manifest.model['encoder_pos_grid.f32'].bytes)
      .toBe(config.encoder_pos_grid ** 2 * config.encoder_hidden_size * 4)
    expect(release.architecture).toEqual(config)
    expect(release.vocabulary_size).toBe(config.vocab_size)
    expect(json('model/token-bytes.json')).toHaveLength(config.vocab_size)
    expect(tokenizer.vocab_size).toBe(config.vocab_size)
    expect(release.generation).toMatchObject({
      bos_token_id: config.bos_token_id,
      eos_token_id: config.eos_token_id,
      max_new_tokens: 1024,
      strategy: 'greedy',
      forced_eos: false,
    })
    expect(config.max_position_embeddings).toBeGreaterThanOrEqual(release.generation.max_new_tokens)

    const sums = readFileSync(resolve(root, 'model/SHA256SUMS'), 'utf8').trim().split(/\r?\n/)
    expect(sums.length).toBe(Object.keys(manifest.model).length - 1)
    for (const line of sums) expect(manifest.model[line.slice(66)].sha256).toBe(line.slice(0, 64))
  })
})
