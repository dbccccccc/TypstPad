import { createHash, randomBytes, webcrypto } from 'node:crypto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { sha256Hex, sha256HexSync } from './sha256'

function nodeSha256(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex')
}

/** Replaces Web Crypto with Node's, recording what digest receives. */
function stubDigest() {
  const digest = vi.fn((algorithm: string, data: BufferSource) => webcrypto.subtle.digest(algorithm, data))
  vi.stubGlobal('crypto', { subtle: { digest } })
  return digest
}

/** Random bytes in an ArrayBuffer of their own, at offset 0. */
function randomArray(length: number): Uint8Array {
  return Uint8Array.from(randomBytes(length))
}

describe('sha256', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('matches the FIPS 180-4 example', () => {
    expect(sha256HexSync(new TextEncoder().encode('abc'))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    )
  })

  it('matches Node across padding boundaries and large inputs', () => {
    for (const length of [0, 1, 55, 56, 63, 64, 65, 119, 120, 127, 128, 1000, 3_000_017]) {
      const bytes = new Uint8Array(randomBytes(length))
      expect(sha256HexSync(bytes), `length ${length}`).toBe(nodeSha256(bytes))
    }
  })

  it('hashes a view into a larger buffer', () => {
    const buffer = new Uint8Array(randomBytes(300))
    const view = buffer.subarray(17, 211)
    expect(sha256HexSync(view)).toBe(nodeSha256(view))
  })

  it('uses Web Crypto when available and the fallback otherwise', async () => {
    const bytes = new Uint8Array(randomBytes(4096))
    await expect(sha256Hex(bytes)).resolves.toBe(nodeSha256(bytes))

    vi.stubGlobal('crypto', {})
    await expect(sha256Hex(bytes)).resolves.toBe(nodeSha256(bytes))
  })

  it('passes a whole array to Web Crypto without copying it', async () => {
    const digest = stubDigest()
    const bytes = randomArray(1 << 20)
    await expect(sha256Hex(bytes)).resolves.toBe(nodeSha256(bytes))
    expect(digest).toHaveBeenCalledOnce()
    expect(digest.mock.calls[0][1]).toBe(bytes)
  })

  it('hashes only the range of a view at a non-zero offset, without copying it', async () => {
    const digest = stubDigest()
    const buffer = randomArray(10_000)
    for (const view of [buffer.subarray(1, 9_999), buffer.subarray(4_093), buffer.subarray(64, 64)]) {
      expect(view.byteOffset).toBeGreaterThan(0)
      await expect(sha256Hex(view), `offset ${view.byteOffset}`).resolves.toBe(nodeSha256(view))
      expect(digest.mock.lastCall?.[1]).toBe(view)
    }
    expect(digest).toHaveBeenCalledTimes(3)
  })

  it('copies a view of shared memory, which Web Crypto rejects', async () => {
    const digest = stubDigest()
    const shared = new Uint8Array(new SharedArrayBuffer(300))
    shared.set(randomBytes(300))
    const view = shared.subarray(5, 260)
    const expected = nodeSha256(Uint8Array.from(view))
    await expect(sha256Hex(view)).resolves.toBe(expected)

    const passed = digest.mock.calls[0][1] as Uint8Array
    expect(passed).not.toBe(view)
    expect(passed.buffer).toBeInstanceOf(ArrayBuffer)
    expect(passed.byteLength).toBe(view.byteLength)
  })

  it('hashes views at an offset without Web Crypto', async () => {
    vi.stubGlobal('crypto', {})
    const buffer = randomArray(5_000)
    const view = buffer.subarray(3, 4_131)
    await expect(sha256Hex(view)).resolves.toBe(nodeSha256(view))

    const shared = new Uint8Array(new SharedArrayBuffer(256))
    shared.set(randomBytes(256))
    await expect(sha256Hex(shared.subarray(7))).resolves.toBe(nodeSha256(Uint8Array.from(shared.subarray(7))))
  })
})
