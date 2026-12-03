// Messages between im2typst.ts and im2typst.worker.ts. The worker imports only
// types from here: it is a classic script and cannot load modules.

export interface WorkerRuntime {
  /** The bundled ONNX Runtime Web script, loaded with importScripts. */
  script: string
  /** The runtime's Emscripten module and WebAssembly binary. */
  mjs: string
  wasm: string
}

export interface WorkerRecognizeInput {
  bosTokenId: number
  /** The shape of the empty decoder self-attention cache. */
  cacheShape: number[]
  eosTokenId: number
  /** Token IDs below this one are reserved; generating one ends decoding. */
  firstContentTokenId: number
  hiddenSize: number
  maxNewTokens: number
  patchArea: number
  patchCount: number
  /** float32 [patchCount, patchArea] */
  patches: Float32Array
  /** float32 [patchCount, hiddenSize] */
  positions: Float32Array
  vocabSize: number
}

export interface WorkerRecognizeResult {
  decoderMilliseconds: number
  encoderMilliseconds: number
  /** The sum of the generated tokens' log-probabilities. */
  logProbability: number
  /** Every generated token, ending with EOS or a reserved token unless the limit was reached. */
  tokens: number[]
}

export type WorkerCall =
  | { type: 'loadRuntime'; runtime: WorkerRuntime }
  | { type: 'createSessions'; encoder: ArrayBuffer; decoder: ArrayBuffer }
  | { type: 'recognize'; input: WorkerRecognizeInput }

export type WorkerRequest = WorkerCall & { id: number }

export type WorkerProgress =
  | { id: number; type: 'progress'; step: 'encoderReady' }
  | { id: number; type: 'progress'; step: 'token'; tokenCount: number }

export type WorkerReply =
  | { id: number; type: 'done' }
  | { id: number; type: 'recognized'; result: WorkerRecognizeResult }

export type WorkerResponse =
  | WorkerProgress
  | WorkerReply
  | { id: number; type: 'error'; message: string }
