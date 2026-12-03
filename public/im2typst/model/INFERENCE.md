# TypLens V2-Pro inference contract

A runnable reference implementation is available in [browser/](https://github.com/dbccccccc/TypLens/blob/bfbde7382017903d067ebf9318db4a2d57937a3a/browser/README.md).
It implements the exact preprocessing, 2D position embedding interpolation,
cached ONNX decoding, and conservative syntax checks described below without
including training code or datasets.

TypLens V2-Pro recognizes a printed single-line or multi-line formula crop and
directly generates the body of a **Typst** math expression (place it inside
`$ ... $` delimiters in Typst). No LaTeX intermediate conversion is involved.

---

## 1. Required preprocessing (`v2-gray-naflex-1024`)

Unlike V1.1's fixed `384×384` square input, V2-Pro preserves each formula's
aspect ratio by packing grayscale pixels into a dynamic grid of `16×16` patches
(`num_patches = grid_h * grid_w <= 1024`, `max(grid_h, grid_w) <= 128`).

Apply these exact deterministic steps in order:

1. **Decode to 8-bit RGBA and composite onto white**:
   `C_out = floor((C * A + 255 * (255 - A) + 127) / 255)`.
2. **Convert to single-channel integer luminance**:
   `Y = floor((77 * R + 150 * G + 29 * B + 128) / 256)`.
   Never binarize; preserve antialiasing levels.
3. **Automatic dark-mode polarity normalization**:
   Collect perimeter pixels (counting each corner once) and take the lower
   median `b` (sorted 0-based index `floor((N - 1) / 2)`). If `b < 128`, invert
   every pixel `Y ← 255 - Y` and set `b ← 255 - b`.
4. **Ink content bounding box + 2% margin**:
   Find the inclusive bounding box of all pixels with `Y <= b - 12` (retaining
   disconnected dots, accents, and thin fraction bars). If non-empty with ink
   height `h`, expand each side by `margin = max(1, floor(0.02 * h + 0.5))`,
   filling any out-of-bounds border with `b`. If empty, keep the full image.
5. **NaFlex aspect-preserving grid planning (`choose_naflex_grid`)**:
   - Let `(sw, sh)` be the cropped content size (`patch_size = 16`,
     `min_height = 48`, `max_patches = 1024`, `max_grid_dim = 128`).
   - If `sh < 48`, upscale gently by `desired_scale = min(3.0, 48 / sh)`,
     giving `tw = max(1, floor(sw * desired_scale + 0.5))`,
     `th = max(1, floor(sh * desired_scale + 0.5))`.
   - Let `nat_gw = ceil(tw / 16)`, `nat_gh = ceil(th / 16)`. If
     `nat_gh <= 128`, `nat_gw <= 128`, and `nat_gh * nat_gw <= 1024`, use
     `(grid_h, grid_w, resized_h, resized_w) = (nat_gh, nat_gw, th, tw)`.
   - Otherwise search all `gh ∈ [1, 128]` with `gw = min(128, floor(1024 / gh))`,
     compute isotropic `scale = min((gw*16)/sw, (gh*16)/sh)`,
     `rw = min(gw*16, max(1, floor(sw*scale + 0.5)))`,
     `rh = min(gh*16, max(1, floor(sh*scale + 0.5)))`,
     trim unused patches `used_gh = ceil(rh/16)`, `used_gw = ceil(rw/16)`, and
     maximize `(scale, -(used_gh * used_gw), -abs(used_gh/used_gw - sh/sw))`.
6. **Bicubic resize & center pad onto `b`**:
   If `(rw, rh) != (sw, sh)`, resize with Pillow-compatible uint8 bicubic
   (`pillow-bicubic-u8-v1`, see `browser/preprocess.js`). Center-place the
   resized bitmap inside a `(grid_w * 16) × (grid_h * 16)` canvas filled with
   `b` at offsets `x0 = floor((cw - rw) / 2)`, `y0 = floor((ch - rh) / 2)`.
7. **Float32 normalization & patch packing**:
   Compute `v = (float32(u8 / 255) - 0.5) / 0.5` in `[-1, 1]`, then pack the
   canvas row-major into `[1, grid_h * grid_w, 256]` float32 patches
   (`patch[py * grid_w + px, dy * 16 + dx]`).

---

## 2. 2D position embedding interpolation (`encoder_pos_grid.f32`)

`encoder_pos_grid.f32` stores the `16 × 16 × 768` float32 base position grid
(`786,432` bytes, row-major). Before running `encoder.onnx`, resize this grid
from `(16, 16)` to `(grid_h, grid_w)` using **antialiased bilinear
interpolation (`align_corners=False`, `antialias=True`)** matching PyTorch's
`torch.nn.functional.interpolate(..., mode="bilinear", align_corners=False, antialias=True)`
and flatten to `pos_embeddings: float32[1, grid_h * grid_w, 768]`.

A zero-dependency JavaScript reference implementation matching PyTorch within
`<= 5e-6` is provided in `browser/native-inference.js` (`interpolatePosGrid`).

---

## 3. Cached 2-graph ONNX contract

Three precision variants share the exact same graph interface:

- `onnx/int4/` (**Compact INT4**, `84.9 MB`): 4-bit symmetric `MatMulNBits`
  (`block_size=32`); recommended for **WebGPU** (also runs on WASM).
- `onnx/int8/` (`q8` in `browser/`, **Balanced INT8**, `130.7 MB`): dynamic
  per-channel `QInt8` `MatMul`/`Gemm`; recommended for **multi-threaded WASM**
  and CPU runtimes.
- `onnx/fp32/` (**Full FP32**, `486.8 MB`): unquantized reference weights
  (`max_logit_diff = 4.29e-6` vs PyTorch).

Both `encoder.onnx` and `decoder.onnx` use hierarchical 4+4 KV-cache stacking so
every `Concat` node has at most 4 inputs (`<= 5` WebGPU storage buffers per
shader stage, compatible with the universal WebGPU limit of 8).

| Graph | Tensor name | Type and shape |
| --- | --- | --- |
| Encoder input | `pixel_values` | `float32 [1, num_patches, 256]` |
| Encoder input | `pos_embeddings` | `float32 [1, num_patches, 768]` |
| Encoder outputs | `cross_keys`, `cross_values` | `float32 [8, 1, 4, num_patches, 64]` each |
| Decoder input | `token_ids` | `int64 [1, 1]` |
| Decoder input | `position_ids` | `int64 [1, 1]` (0-based step index `0, 1, ...`) |
| Decoder inputs | `self_keys`, `self_values` | `float32 [8, 1, 4, past_length, 64]` each |
| Decoder inputs | `cross_keys`, `cross_values` | Encoder outputs, reused across all steps |
| Decoder output | `logits` | `float32 [1, 4096]` |
| Decoder outputs | `self_keys_out`, `self_values_out` | `float32 [8, 1, 4, past_length + 1, 64]` each |

### Greedy decoding & byte-level token decoding

1. Initialize empty `self_keys` and `self_values` with `past_length = 0`.
2. Start with `token_ids = [[1]]` (`<bos> = 1`) and `position_ids = [[0]]`.
3. At each step `t = 0 .. 1023`, select `argmax(logits[0])`, dispose previous
   caches, pass returned `self_keys_out` / `self_values_out` into step `t + 1`,
   and stop when `<eos> = 2` is generated.
4. Map every content token ID (`5 .. 4095`) through `token-bytes.json` (each
   entry is an array of raw UTF-8 bytes) and decode the concatenated byte buffer
   as strict UTF-8. IDs `0..4` are reserved (`<pad>=0`, `<bos>=1`, `<eos>=2`,
   `<unk>=3`, `<reserved>=4`).
5. Applications may optionally apply conservative non-destructive syntax repair
   (such as `repairTypstFormula` in `browser/formula-syntax.js`, which escapes
   raw `,` inside `chevron.l ... chevron.r` within `frac(...)`) and should keep
   generated output visible and editable with clear warnings if generation stops
   early or policy checks flag an issue.

---

## 4. Runtime notes

- Verified with **ONNX Runtime Web 1.22.0** in desktop Chromium on both
  **WebGPU** (`int4`) and **4-thread WASM SIMD** (`q8`, requires
  `Cross-Origin-Opener-Policy: same-origin` and
  `Cross-Origin-Embedder-Policy: require-corp`).
- Always dispose intermediate ONNX Runtime tensors (`tensor.dispose()`) inside
  `try / finally` blocks so WebGPU VRAM does not accumulate across recognitions.
