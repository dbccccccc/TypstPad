# License and attribution

## Released weights and metadata

TypLens V2-Pro combines a fine-tuned single-channel grayscale vision encoder
derived from Google **SigLIP 2 NaFlex** (`google/siglip2-base-patch16-naflex`)
with an original 8-layer RoPE/GQA/SwiGLU Typst decoder and 4,096-token
math-aware byte-level vocabulary. The FP32, INT8, and INT4 ONNX exports are
variants of the same checkpoint. Copyright (c) 2026 dbcccc.

Project-authored contributions to the model architecture, decoder weights,
tokenizer, inference pipeline, and documentation are licensed under the
**MIT License** ([LICENSE](LICENSE)), to the extent contributors hold
applicable licensable rights. Upstream rights and notices are retained. Keep
`LICENSE`, this `NOTICE.md`, and the `licenses/` directory with redistributed
model files. No training source code or training datasets are included.

## Pretrained vision encoder attribution

- **SigLIP 2 (`google/siglip2-base-patch16-naflex`)** by Google LLC:
  [model card](https://huggingface.co/google/siglip2-base-patch16-naflex),
  licensed under the **Apache License, Version 2.0**
  (full text retained in `licenses/SIGLIP2-APACHE-2.0.txt`).
- Modifications made to the upstream vision encoder:
  1. Analytically folded the 3-channel RGB patch projection (`768 × 768`) into a
     1-channel grayscale luminance projection (`768 × 256`).
  2. Fine-tuned jointly with a custom bridge and 8-layer Typst decoder on
     printed mathematical formula screenshots under the `v2-gray-naflex-1024`
     preprocessing contract.
  3. Exported into a custom 2-graph KV-cache ONNX layout (FP32, dynamic INT8,
     and 4-bit `MatMulNBits` INT4).

## Training-data attribution (datasets are not redistributed)

TypLens V2-Pro was trained on native Typst pairs compiled and verified from:

- **OleehyO/latex-formulas (`cleaned_formulas`)**:
  [Hugging Face dataset](https://huggingface.co/datasets/OleehyO/latex-formulas).
  Printed ArXiv formula images and LaTeX annotations converted to canonical
  Typst and filtered via Typst 0.15 compilation.
- **linxy/LaTeX_OCR (`full` printed split only)**:
  [Hugging Face dataset](https://huggingface.co/datasets/linxy/LaTeX_OCR).
  Printed formula images and annotations converted to canonical Typst and
  filtered via Typst 0.15 compilation. Handwritten splits were excluded.
- **Project-authored synthetic Typst corpus**:
  260,000 original multi-line derivations, nested calculus expressions, dense
  accent formulas, matrices, and `cases(...)` expressions rendered directly
  with Typst 0.15.

No dataset images, upstream annotations, or source PDFs are redistributed in
this repository or model archives. This release does not relicense upstream
datasets. Typst, `tex2typst`, and ONNX Runtime binaries are not part of the
model weights archive and retain their own licenses.

## Optional browser example

The `browser/` directory provides MIT-licensed inference source without training
code. Its ready-to-run ZIP bundles ONNX Runtime Web 1.22.0; see
`browser/NOTICE.md` and `browser/licenses/` for Microsoft MIT/third-party
notices and the Pillow-compatible bicubic resampler attribution.
