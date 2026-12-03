import { sha256Hex } from '../utils/sha256'
import type {
  WorkerCall,
  WorkerProgress,
  WorkerReply,
  WorkerResponse,
} from './im2typst-worker-protocol'
import { repairTypstFormula } from './typst-formula-repair'
import { checkVisualFormulaText, type VisualPolicyResult } from './typst-visual-policy'
import {
  interpolatePositionGrid,
  prepareTypLensPatches,
  TYPLENS_PREPROCESSING,
  type TypLensPatches,
} from './typlens-preprocess'

const MODEL_RELEASE = 'typlens-v2.0-int4-941121283f0b'
const MODEL_NAME = 'TypLens V2-Pro INT4'
// Keys of asset-manifest.json's graphs, which list each graph's parts.
const ENCODER_GRAPH = 'encoder.int4.onnx'
const DECODER_GRAPH = 'decoder.int4.onnx'
const POSITION_GRID_FILE = 'encoder_pos_grid.f32'
// Token IDs 0 to 4 are reserved (pad, BOS, EOS, unknown and one spare) and have no text.
const FIRST_CONTENT_TOKEN_ID = 5
const MAX_FILE_BYTES = 20 * 1_000_000
const MAX_IMAGE_PIXELS = 50_000_000
const SUPPORTED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp'])

export type RecognizerStage =
  | 'loadingRuntime'
  | 'loadingMetadata'
  | 'downloadingEncoder'
  | 'downloadingDecoder'
  | 'verifyingModel'
  | 'initializingModel'
  | 'ready'
  | 'preprocessing'
  | 'encoding'
  | 'decoding'

export interface RecognizerProgress {
  stage: RecognizerStage
  percent?: number
  tokenCount?: number
}

export type RecognitionSafetyIssue = 'empty-output' | 'missing-eos' | 'reserved-token' | 'invalid-utf8'

export interface RecognitionResult {
  /** Whether decoding finished normally and the text passed the formula checks. */
  accepted: boolean
  decoderMilliseconds: number
  encoderMilliseconds: number
  inputHeight: number
  inputWidth: number
  /** The formula checks' verdict on text. */
  policy: VisualPolicyResult
  /** Why decoding stopped early or produced no usable text. */
  safetyIssue: RecognitionSafetyIssue | null
  text: string
  tokenCount: number
  tokenScore: number
  totalMilliseconds: number
}

export interface RecognizerInfo {
  modelBytes: number
  modelName: string
  parameters: number
}

interface ArtifactRecord {
  bytes: number
  sha256: string
}

/** An ONNX graph, stored as numbered parts that are each listed in model. */
interface GraphRecord extends ArtifactRecord {
  parts: string[]
}

interface AssetManifest {
  release: string
  model_variant: string
  model: Record<string, ArtifactRecord>
  graphs: Record<string, GraphRecord>
}

interface ModelConfig {
  bos_token_id: number
  decoder_heads: number
  decoder_hidden_size: number
  decoder_kv_heads: number
  decoder_layers: number
  encoder_hidden_size: number
  encoder_pos_grid: number
  eos_token_id: number
  in_channels: number
  max_patches: number
  max_position_embeddings: number
  pad_token_id: number
  patch_size: number
  vocab_size: number
}

interface GenerationConfig {
  bos_token_id: number
  eos_token_id: number
  forced_eos: boolean
  max_new_tokens: number
  pad_token_id: number
  strategy: string
}

interface ReleaseManifest {
  generation: GenerationConfig
  parameters: number
  preprocessing: Record<string, unknown>
  version: string
  vocabulary_size: number
}

type TokenBytes = (number[] | null)[]

/** The metadata the main thread needs; the ONNX sessions live in the worker. */
interface LoadedRecognizer {
  config: ModelConfig
  generation: GenerationConfig
  info: RecognizerInfo
  positionGrid: Float32Array
  tokenBytes: TokenBytes
}

interface PendingCall {
  onProgress: (progress: WorkerProgress) => void
  reject: (error: Error) => void
  resolve: (reply: WorkerReply) => void
}

type ProgressListener = (progress: RecognizerProgress) => void

const progressListeners = new Set<ProgressListener>()
const pendingCalls = new Map<number, PendingCall>()
let latestProgress: RecognizerProgress | null = null
let recognizerPromise: Promise<LoadedRecognizer> | null = null
let recognitionRunning = false
let worker: Worker | null = null
let nextCallId = 1

function emitProgress(progress: RecognizerProgress): void {
  latestProgress = progress
  for (const listener of progressListeners) listener(progress)
}

export function subscribeToRecognizerProgress(listener: ProgressListener): () => void {
  progressListeners.add(listener)
  if (latestProgress) listener(latestProgress)
  return () => progressListeners.delete(listener)
}

function assetUrl(relativePath: string): string {
  const base = new URL(`${import.meta.env.BASE_URL}im2typst/`, window.location.origin)
  const url = new URL(relativePath, base)
  url.searchParams.set('release', MODEL_RELEASE)
  return url.href
}

/** Ends the worker and fails its calls. The next recognition loads the model again. */
function stopWorker(error: Error): void {
  worker?.terminate()
  worker = null
  recognizerPromise = null
  for (const pending of pendingCalls.values()) pending.reject(error)
  pendingCalls.clear()
}

function startWorker(): Worker {
  // A classic worker, so that it can load the bundled ONNX Runtime script.
  const created = new Worker(new URL('./im2typst.worker.ts', import.meta.url), {
    name: 'typlens',
    type: 'classic',
  })
  created.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
    const pending = pendingCalls.get(data.id)
    if (!pending) return
    if (data.type === 'progress') {
      pending.onProgress(data)
      return
    }
    pendingCalls.delete(data.id)
    if (data.type === 'error') pending.reject(new Error(data.message))
    else pending.resolve(data)
  }
  created.onerror = (event) => {
    stopWorker(new Error(event.message || 'The image recognition worker stopped unexpectedly.'))
  }
  created.onmessageerror = () => {
    stopWorker(new Error('The image recognition worker sent a message that could not be read.'))
  }
  return created
}

function callWorker(
  call: WorkerCall,
  transfer: Transferable[] = [],
  onProgress: (progress: WorkerProgress) => void = () => {}
): Promise<WorkerReply> {
  worker ??= startWorker()
  const target = worker
  const id = nextCallId++
  return new Promise((resolve, reject) => {
    pendingCalls.set(id, { onProgress, reject, resolve })
    try {
      target.postMessage({ ...call, id }, transfer)
    } catch (error) {
      pendingCalls.delete(id)
      reject(error instanceof Error ? error : new Error(String(error)))
    }
  })
}

/** Returns a buffer holding exactly these bytes, which can be transferred to the worker. */
function ownBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength
    ? bytes.buffer as ArrayBuffer
    : bytes.slice().buffer
}

async function fetchAsset(relativePath: string): Promise<Response> {
  const response = await fetch(assetUrl(relativePath))
  if (!response.ok) {
    throw new Error(`Could not load ${relativePath} (${response.status} ${response.statusText}).`)
  }
  return response
}

function isArtifactRecord(record: ArtifactRecord | undefined): record is ArtifactRecord {
  return !!record && Number.isInteger(record.bytes) && record.bytes >= 0 &&
    typeof record.sha256 === 'string' && /^[0-9a-f]{64}$/.test(record.sha256)
}

/** Returns a graph's parts and their sizes, which must add up to the graph's size. */
function graphParts(name: string, manifest: AssetManifest): { parts: string[]; sizes: number[]; bytes: number } {
  const graph = manifest.graphs?.[name]
  const parts: string[] = graph && Array.isArray(graph.parts) ? graph.parts : []
  const sizes = parts.map((part) => manifest.model?.[part]?.bytes ?? NaN)
  if (
    !isArtifactRecord(graph) || !parts.length ||
    !sizes.every((size) => Number.isInteger(size) && size > 0) ||
    sizes.reduce((sum, size) => sum + size, 0) !== graph.bytes
  ) {
    throw new Error(`The model manifest has no valid part list for ${name}.`)
  }
  return { parts, sizes, bytes: graph.bytes }
}

/** Checks the asset manifest against this release before any model file is downloaded. */
export function validateAssetManifest(manifest: AssetManifest): void {
  if (
    manifest?.release !== MODEL_RELEASE || manifest.model_variant !== 'int4' ||
    !manifest.model || typeof manifest.model !== 'object'
  ) {
    throw new Error(`TypstPad requires the bundled ${MODEL_NAME} release.`)
  }
  for (const [name, record] of Object.entries(manifest.model)) {
    if (!isArtifactRecord(record)) throw new Error(`The model manifest has no valid artifact record for ${name}.`)
  }
  for (const graph of [ENCODER_GRAPH, DECODER_GRAPH]) graphParts(graph, manifest)
}

async function verifyArtifact(bytes: Uint8Array, name: string, expected?: ArtifactRecord): Promise<void> {
  if (!isArtifactRecord(expected)) {
    throw new Error(`The model manifest has no valid artifact record for ${name}.`)
  }
  if (bytes.byteLength !== expected.bytes) {
    throw new Error(`${name} size mismatch: expected ${expected.bytes}, received ${bytes.byteLength}.`)
  }
  const hash = await sha256Hex(bytes)
  if (hash !== expected.sha256) throw new Error(`${name} failed SHA-256 verification.`)
}

async function fetchVerified(name: string, manifest: AssetManifest): Promise<Uint8Array> {
  const bytes = new Uint8Array(await (await fetchAsset(`model/${name}`)).arrayBuffer())
  await verifyArtifact(bytes, name, manifest.model[name])
  return bytes
}

async function fetchMetadata<T>(name: string, manifest: AssetManifest): Promise<T> {
  return JSON.parse(new TextDecoder().decode(await fetchVerified(name, manifest))) as T
}

/**
 * Downloads a graph's parts in order and joins them. The bundle splits each
 * graph into parts of at most 25 MiB, the Cloudflare static asset limit; the
 * caller verifies the joined bytes against the graph's SHA-256.
 */
async function fetchGraph(
  name: string,
  stage: RecognizerStage,
  startPercent: number,
  endPercent: number,
  manifest: AssetManifest
): Promise<Uint8Array> {
  const { parts, sizes, bytes: total } = graphParts(name, manifest)

  emitProgress({ stage, percent: startPercent })
  const bytes = new Uint8Array(total)
  let loaded = 0
  for (const [index, part] of parts.entries()) {
    const end = loaded + sizes[index]
    for await (const chunk of readChunks(await fetchAsset(`model/${part}`))) {
      if (loaded + chunk.byteLength > end) {
        throw new Error(`${part} is larger than the ${sizes[index]} bytes the manifest lists.`)
      }
      bytes.set(chunk, loaded)
      loaded += chunk.byteLength
      emitProgress({
        stage,
        percent: startPercent + Math.round((endPercent - startPercent) * loaded / total),
      })
    }
    if (loaded !== end) throw new Error(`${part} is smaller than the ${sizes[index]} bytes the manifest lists.`)
  }
  return bytes
}

/** Yields a response body as it arrives, and cancels the download if the caller stops early. */
async function* readChunks(response: Response): AsyncGenerator<Uint8Array> {
  if (!response.body) {
    yield new Uint8Array(await response.arrayBuffer())
    return
  }
  const reader = response.body.getReader()
  let done = false
  try {
    while (!done) {
      const result = await reader.read()
      done = result.done
      if (result.value) yield result.value
    }
  } finally {
    if (!done) await reader.cancel()
  }
}

function matchesPreprocessing(actual: Record<string, unknown> | undefined): boolean {
  const expected = Object.entries(TYPLENS_PREPROCESSING)
  return !!actual && Object.keys(actual).length === expected.length &&
    expected.every(([key, value]) => {
      const candidate = actual[key]
      return Array.isArray(value)
        ? Array.isArray(candidate) && candidate.length === value.length &&
          candidate.every((item, index) => item === value[index])
        : candidate === value
    })
}

/** Checks the model metadata against the TypLens V2-Pro inference contract this app implements. */
export function validateModelMetadata(
  config: ModelConfig,
  release: ReleaseManifest,
  tokenBytes: TokenBytes,
  positionGrid: Float32Array
): void {
  const { generation } = release
  if (
    config.patch_size !== TYPLENS_PREPROCESSING.patch_size ||
    config.in_channels !== TYPLENS_PREPROCESSING.channels ||
    config.max_patches !== TYPLENS_PREPROCESSING.max_patches ||
    config.encoder_hidden_size !== 768 || config.encoder_pos_grid !== 16 ||
    config.decoder_hidden_size !== 512 || config.decoder_heads !== 8 ||
    config.decoder_kv_heads !== 4 || config.decoder_layers !== 8 ||
    config.vocab_size !== 4096 || release.vocabulary_size !== 4096 ||
    config.pad_token_id !== 0 || config.bos_token_id !== 1 || config.eos_token_id !== 2 ||
    release.version !== 'v2.0' || !matchesPreprocessing(release.preprocessing) ||
    generation?.pad_token_id !== 0 || generation.bos_token_id !== 1 || generation.eos_token_id !== 2 ||
    generation.max_new_tokens !== 1024 || generation.strategy !== 'greedy' ||
    generation.forced_eos !== false || config.max_position_embeddings < generation.max_new_tokens ||
    positionGrid.length !== config.encoder_pos_grid ** 2 * config.encoder_hidden_size ||
    !positionGrid.every(Number.isFinite) ||
    !Array.isArray(tokenBytes) || tokenBytes.length !== config.vocab_size ||
    tokenBytes.some((bytes, index) => index < FIRST_CONTENT_TOKEN_ID
      ? bytes !== null
      : !Array.isArray(bytes) || !bytes.length || bytes.some((byte) =>
          !Number.isInteger(byte) || byte < 0 || byte > 255))
  ) {
    throw new Error('The bundled metadata does not match the TypLens V2-Pro inference contract.')
  }
}

async function loadRecognizer(): Promise<LoadedRecognizer> {
  emitProgress({ stage: 'loadingRuntime', percent: 3 })
  await callWorker({
    type: 'loadRuntime',
    runtime: {
      script: assetUrl('ort/ort.wasm.min.js'),
      mjs: assetUrl('ort/ort-wasm-simd-threaded.mjs'),
      wasm: assetUrl('ort/ort-wasm-simd-threaded.wasm'),
    },
  })

  emitProgress({ stage: 'loadingMetadata', percent: 8 })
  const manifest = await (await fetchAsset('asset-manifest.json')).json() as AssetManifest
  validateAssetManifest(manifest)
  const [config, release, tokenBytes, positionBytes] = await Promise.all([
    fetchMetadata<ModelConfig>('config.json', manifest),
    fetchMetadata<ReleaseManifest>('release-manifest.json', manifest),
    fetchMetadata<TokenBytes>('token-bytes.json', manifest),
    fetchVerified(POSITION_GRID_FILE, manifest),
  ])
  const positionGrid = new Float32Array(
    positionBytes.buffer, positionBytes.byteOffset, positionBytes.byteLength / 4
  )
  validateModelMetadata(config, release, tokenBytes, positionGrid)

  // Split the download progress between the graphs by size.
  const encoderSize = manifest.graphs?.[ENCODER_GRAPH]?.bytes ?? 0
  const decoderSize = manifest.graphs?.[DECODER_GRAPH]?.bytes ?? 0
  const split = 10 + Math.round(52 * encoderSize / Math.max(1, encoderSize + decoderSize))
  const encoderBytes = await fetchGraph(ENCODER_GRAPH, 'downloadingEncoder', 10, split, manifest)
  const decoderBytes = await fetchGraph(DECODER_GRAPH, 'downloadingDecoder', split, 62, manifest)
  emitProgress({ stage: 'verifyingModel', percent: 66 })
  await Promise.all([
    verifyArtifact(encoderBytes, ENCODER_GRAPH, manifest.graphs[ENCODER_GRAPH]),
    verifyArtifact(decoderBytes, DECODER_GRAPH, manifest.graphs[DECODER_GRAPH]),
  ])

  emitProgress({ stage: 'initializingModel', percent: 72 })
  const encoder = ownBuffer(encoderBytes)
  const decoder = ownBuffer(decoderBytes)
  await callWorker({ type: 'createSessions', encoder, decoder }, [encoder, decoder], (progress) => {
    if (progress.step === 'encoderReady') emitProgress({ stage: 'initializingModel', percent: 88 })
  })

  emitProgress({ stage: 'ready', percent: 100 })
  return {
    config, positionGrid, tokenBytes,
    generation: release.generation,
    info: {
      modelBytes: encoderSize + decoderSize,
      modelName: MODEL_NAME,
      parameters: release.parameters,
    },
  }
}

function getRecognizer(): Promise<LoadedRecognizer> {
  if (!recognizerPromise) {
    recognizerPromise = loadRecognizer().catch((error: unknown) => {
      const failure = error instanceof Error ? error : new Error(String(error))
      stopWorker(failure)
      throw failure
    })
  }
  return recognizerPromise
}

export function preloadImageRecognizer(): Promise<RecognizerInfo> {
  return getRecognizer().then(({ info }) => info)
}

export function validateFormulaImage(blob: Blob): void {
  if (!blob || blob.size === 0) throw new Error('The selected image is empty.')
  if (blob.size > MAX_FILE_BYTES) throw new Error('Choose an image smaller than 20 MB.')
  if (blob.type && !SUPPORTED_IMAGE_TYPES.has(blob.type)) {
    throw new Error('Use a PNG, JPEG, or WebP image.')
  }
}

async function preprocessImage(blob: Blob): Promise<TypLensPatches> {
  const image = await createImageBitmap(blob, {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  })
  try {
    const { width, height } = image
    if (!width || !height || width * height > MAX_IMAGE_PIXELS || width > 32767 || height > 32767) {
      throw new Error('Choose an image under 50 megapixels and 32,768 pixels per side.')
    }
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) throw new Error('This browser does not provide a 2D canvas context.')
    context.drawImage(image, 0, 0)
    return prepareTypLensPatches(context.getImageData(0, 0, width, height))
  } finally {
    image.close()
  }
}

async function runRecognition(model: LoadedRecognizer, input: TypLensPatches): Promise<RecognitionResult> {
  const { config, generation, positionGrid, tokenBytes } = model
  const totalStarted = performance.now()
  emitProgress({ stage: 'encoding', percent: 8 })

  let reply: WorkerReply
  try {
    reply = await callWorker({
      type: 'recognize',
      input: {
        bosTokenId: generation.bos_token_id,
        cacheShape: [config.decoder_layers, 1, config.decoder_kv_heads, 0,
          config.decoder_hidden_size / config.decoder_heads],
        eosTokenId: generation.eos_token_id,
        firstContentTokenId: FIRST_CONTENT_TOKEN_ID,
        hiddenSize: config.encoder_hidden_size,
        maxNewTokens: generation.max_new_tokens,
        patchArea: config.patch_size ** 2,
        patchCount: input.gridH * input.gridW,
        patches: input.patches,
        positions: interpolatePositionGrid(
          positionGrid, config.encoder_pos_grid, config.encoder_hidden_size, input.gridH, input.gridW
        ),
        vocabSize: config.vocab_size,
      },
    }, [], (progress) => {
      if (progress.step !== 'token') return
      emitProgress({
        stage: 'decoding',
        percent: Math.min(12 + Math.round((progress.tokenCount / generation.max_new_tokens) * 88), 99),
        tokenCount: progress.tokenCount,
      })
    })
  } catch (error) {
    // A runtime failure can leave the WebAssembly instance unusable, so start
    // the next recognition from a new worker.
    const failure = error instanceof Error ? error : new Error(String(error))
    stopWorker(failure)
    throw failure
  }
  if (reply.type !== 'recognized') throw new Error('The image recognition worker sent an unexpected reply.')

  const { decoderMilliseconds, encoderMilliseconds, logProbability, tokens } = reply.result
  const bytes: number[] = []
  let tokenCount = 0
  let eosReached = false
  let safetyIssue: RecognitionSafetyIssue | null = null
  for (const token of tokens) {
    if (token === generation.eos_token_id) {
      eosReached = true
      break
    }
    const content = tokenBytes[token]
    if (token < FIRST_CONTENT_TOKEN_ID || !content) {
      safetyIssue = 'reserved-token'
      break
    }
    bytes.push(...content)
    tokenCount += 1
  }

  let text = ''
  try {
    text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(Uint8Array.from(bytes))
  } catch {
    safetyIssue ??= 'invalid-utf8'
  }
  if (!eosReached) safetyIssue ??= 'missing-eos'
  if (!text.trim()) safetyIssue ??= 'empty-output'
  else text = repairTypstFormula(text).text
  const policy = checkVisualFormulaText(text)

  return {
    accepted: safetyIssue === null && policy.accepted,
    decoderMilliseconds, encoderMilliseconds,
    inputHeight: input.gridH * config.patch_size, inputWidth: input.gridW * config.patch_size,
    policy, safetyIssue, text, tokenCount,
    tokenScore: tokens.length ? Math.exp(logProbability / tokens.length) : 0,
    totalMilliseconds: performance.now() - totalStarted,
  }
}

export async function recognizeFormulaImage(blob: Blob): Promise<RecognitionResult> {
  validateFormulaImage(blob)
  if (recognitionRunning) throw new Error('A formula is still being recognized. Please wait and try again.')
  recognitionRunning = true
  try {
    const model = await getRecognizer()
    emitProgress({ stage: 'preprocessing', percent: 2 })
    const patches = await preprocessImage(blob)
    return await runRecognition(model, patches)
  } finally {
    recognitionRunning = false
  }
}

export interface DraftReview {
  /** Whether Use in editor may insert the draft. */
  canInsert: boolean
  /** The formula checks' verdict on the draft as edited, or null while it is empty. */
  policy: VisualPolicyResult | null
  /**
   * Why decoding stopped early or failed. Editing does not clear it: only the
   * person can tell whether the draft is now complete.
   */
  recognitionIssue: RecognitionSafetyIssue | null
}

/**
 * Decides what the dialog shows for a draft and whether it can be inserted.
 * A decoding issue such as missing-eos only warns, because the person can
 * review and complete the draft; the formula checks block insertion until the
 * draft passes them, and run again on every edit.
 */
export function reviewRecognitionDraft(
  result: Pick<RecognitionResult, 'safetyIssue'>,
  draft: string
): DraftReview {
  const policy = draft.trim() ? checkVisualFormulaText(draft) : null
  return { canInsert: policy?.accepted === true, policy, recognitionIssue: result.safetyIssue }
}

export function recognitionToEditorCode(text: string, simplifiedFormulaMode: boolean): string {
  const formula = text.trim()
  return simplifiedFormulaMode ? formula : `$ ${formula} $`
}
