// Runs the TypLens ONNX graphs off the main thread: the V2-Pro encoder alone can
// take seconds on a large formula. It is a classic worker so that it can load
// the bundled ONNX Runtime script with importScripts.
//
// In development Vite serves this file as a classic script, so its top-level
// names are globals there. None may be `ort`, which the runtime script declares
// with var, and imports must be type-only.
import type {
  WorkerProgress,
  WorkerRecognizeInput,
  WorkerRecognizeResult,
  WorkerRequest,
  WorkerResponse,
  WorkerRuntime,
} from './im2typst-worker-protocol'

interface OrtTensor {
  data: Float32Array
  dispose: () => void
}

interface OrtSession {
  run: (feeds: Record<string, OrtTensor>) => Promise<Record<string, OrtTensor>>
  release: () => Promise<void>
}

interface OrtApi {
  env: {
    logLevel: string
    wasm: {
      numThreads: number
      proxy: boolean
      wasmPaths: { mjs: string; wasm: string }
    }
  }
  InferenceSession: {
    create: (
      model: Uint8Array,
      options: { executionProviders: string[]; graphOptimizationLevel: string }
    ) => Promise<OrtSession>
  }
  Tensor: new (
    type: string,
    data: Float32Array | BigInt64Array,
    dimensions: number[]
  ) => OrtTensor
}

const workerScope = self as unknown as {
  crossOriginIsolated: boolean
  importScripts: (...urls: string[]) => void
  navigator: { hardwareConcurrency?: number }
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null
  ort?: OrtApi
  postMessage: (message: WorkerResponse) => void
}

let runtimeApi: OrtApi | null = null
let sessions: { decoder: OrtSession; encoder: OrtSession } | null = null

function postProgress(message: WorkerProgress): void {
  workerScope.postMessage(message)
}

function safeDispose(tensor: OrtTensor | undefined): void {
  try {
    tensor?.dispose()
  } catch {
    // A failed run may already have released its tensors.
  }
}

function loadRuntime(runtime: WorkerRuntime): void {
  if (runtimeApi) throw new Error('The ONNX runtime is already loaded.')
  try {
    workerScope.importScripts(runtime.script)
  } catch {
    throw new Error('The local ONNX runtime could not be loaded.')
  }
  const api = workerScope.ort
  if (!api) throw new Error('The ONNX runtime loaded without exposing its browser API.')
  // WebAssembly threads need SharedArrayBuffer, which needs cross-origin isolation.
  api.env.wasm.numThreads = workerScope.crossOriginIsolated
    ? Math.min(4, workerScope.navigator.hardwareConcurrency || 1)
    : 1
  api.env.wasm.proxy = false
  api.env.wasm.wasmPaths = { mjs: runtime.mjs, wasm: runtime.wasm }
  api.env.logLevel = 'warning'
  runtimeApi = api
}

async function createSessions(id: number, encoderBytes: ArrayBuffer, decoderBytes: ArrayBuffer): Promise<void> {
  if (!runtimeApi) throw new Error('The ONNX runtime is not loaded.')
  if (sessions) throw new Error('The recognition model is already loaded.')
  const options = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }
  const encoder = await runtimeApi.InferenceSession.create(new Uint8Array(encoderBytes), options)
  postProgress({ id, type: 'progress', step: 'encoderReady' })
  try {
    sessions = { encoder, decoder: await runtimeApi.InferenceSession.create(new Uint8Array(decoderBytes), options) }
  } catch (error) {
    await encoder.release()
    throw error
  }
}

async function recognize(id: number, input: WorkerRecognizeInput): Promise<WorkerRecognizeResult> {
  if (!runtimeApi || !sessions) throw new Error('The recognition model is not loaded.')
  const api = runtimeApi
  const { decoder, encoder } = sessions
  let pixelValues: OrtTensor | undefined
  let positionEmbeddings: OrtTensor | undefined
  let selfKeys: OrtTensor | undefined
  let selfValues: OrtTensor | undefined
  let encoded: Record<string, OrtTensor> | undefined
  const tokens: number[] = []
  let logProbability = 0

  try {
    const encoderStarted = performance.now()
    pixelValues = new api.Tensor('float32', input.patches, [1, input.patchCount, input.patchArea])
    positionEmbeddings = new api.Tensor('float32', input.positions, [1, input.patchCount, input.hiddenSize])
    encoded = await encoder.run({ pixel_values: pixelValues, pos_embeddings: positionEmbeddings })
    const encoderMilliseconds = performance.now() - encoderStarted
    selfKeys = new api.Tensor('float32', new Float32Array(0), input.cacheShape)
    selfValues = new api.Tensor('float32', new Float32Array(0), input.cacheShape)
    let current = input.bosTokenId
    const decoderStarted = performance.now()

    for (let position = 0; position < input.maxNewTokens; position += 1) {
      const token = new api.Tensor('int64', BigInt64Array.from([BigInt(current)]), [1, 1])
      const positionId = new api.Tensor('int64', BigInt64Array.from([BigInt(position)]), [1, 1])
      let result: Record<string, OrtTensor>
      try {
        result = await decoder.run({
          token_ids: token,
          position_ids: positionId,
          self_keys: selfKeys,
          self_values: selfValues,
          cross_keys: encoded.cross_keys,
          cross_values: encoded.cross_values,
        })
      } finally {
        safeDispose(token)
        safeDispose(positionId)
      }
      const previousKeys = selfKeys
      const previousValues = selfValues
      selfKeys = result.self_keys_out
      selfValues = result.self_values_out
      safeDispose(previousKeys)
      safeDispose(previousValues)
      try {
        const logits = result.logits.data
        if (logits.length !== input.vocabSize || !logits.every(Number.isFinite)) {
          throw new Error('TypLens returned invalid token scores.')
        }
        current = 0
        for (let index = 1; index < logits.length; index += 1) {
          if (logits[index] > logits[current]) current = index
        }
        let denominator = 0
        for (const value of logits) denominator += Math.exp(value - logits[current])
        logProbability -= Math.log(denominator)
      } finally {
        safeDispose(result.logits)
      }

      tokens.push(current)
      if (current === input.eosTokenId || current < input.firstContentTokenId) break
      if (tokens.length === 1 || tokens.length % 4 === 0) {
        postProgress({ id, type: 'progress', step: 'token', tokenCount: tokens.length })
      }
    }

    return {
      decoderMilliseconds: performance.now() - decoderStarted,
      encoderMilliseconds,
      logProbability,
      tokens,
    }
  } finally {
    safeDispose(pixelValues)
    safeDispose(positionEmbeddings)
    safeDispose(selfKeys)
    safeDispose(selfValues)
    if (encoded) Object.values(encoded).forEach(safeDispose)
  }
}

workerScope.onmessage = async ({ data }) => {
  try {
    if (data.type === 'loadRuntime') {
      loadRuntime(data.runtime)
      workerScope.postMessage({ id: data.id, type: 'done' })
    } else if (data.type === 'createSessions') {
      await createSessions(data.id, data.encoder, data.decoder)
      workerScope.postMessage({ id: data.id, type: 'done' })
    } else if (data.type === 'recognize') {
      workerScope.postMessage({ id: data.id, type: 'recognized', result: await recognize(data.id, data.input) })
    }
  } catch (error) {
    workerScope.postMessage({
      id: data.id,
      type: 'error',
      message: error instanceof Error ? error.message : String(error),
    })
  }
}
