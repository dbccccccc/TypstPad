# Third-party notices

## TypLens V2-Pro (INT4)

TypstPad redistributes only the INT4 encoder and decoder from
[TypLens V2-Pro](https://github.com/dbccccccc/TypLens), plus the encoder's base
position-embedding grid, the model metadata, and the token table. The weights
and metadata, including the model card and license, are pinned to Hugging Face
revision `622a92b484fdf5e9794eb612fd1c96f4a68b26a4` of
[dbcccc/TypLens](https://huggingface.co/dbcccc/TypLens). The model card and
inference contract link to the browser example at GitHub revision
`bfbde7382017903d067ebf9318db4a2d57937a3a` (release `TypLens-V2`); those links
are made absolute for this bundle. The TypeScript preprocessor,
position-embedding interpolation, and formula repair follow that revision's
MIT-licensed browser implementation and the bundled inference contract.

The project contributions are MIT licensed. The TypLens V2-Pro vision encoder is
a fine-tuned derivative of Google SigLIP 2 (`google/siglip2-base-patch16-naflex`),
which is licensed under the Apache License 2.0. Keep
[model/LICENSE](model/LICENSE), [model/NOTICE.md](model/NOTICE.md), and the
[SigLIP 2 license](model/licenses/SIGLIP2-APACHE-2.0.txt) with redistributed
weights. The model notice also records the changes made to the encoder and the
training-data attribution. No dataset images or training source are bundled.

The upstream [model card](model/MODEL_CARD.md) and
[release manifest](model/release-manifest.json) describe the FP32, INT8, and INT4
variants for provenance; TypstPad ships and loads only INT4 (84,940,876 bytes of
weights). The original ONNX files are named `onnx/int4/encoder.onnx` and
`onnx/int4/decoder.onnx`. This bundle stores their bytes unchanged as numbered
parts of at most 25 MiB, `encoder.int4.onnx.001` to `.003` and
`decoder.int4.onnx.001` to `.002`, which TypstPad joins after download and
checks against the upstream SHA-256 of each graph.
[asset-manifest.json](asset-manifest.json) inventories the local files and lists
each graph's parts, and [model/SHA256SUMS](model/SHA256SUMS) lists the files'
checksums.

## Pillow resampling

The TypeScript image preprocessor adapts Pillow 11.2.1's separable bicubic
resampling algorithm and rounding to match the model's inference contract.
See [PILLOW-LICENSE](PILLOW-LICENSE) and the
[upstream implementation](https://github.com/python-pillow/Pillow/blob/11.2.1/src/libImaging/Resample.c).

## ONNX Runtime Web

The browser package redistributes the pinned JavaScript/WASM runtime from ONNX
Runtime Web 1.22.0. ONNX Runtime is copyright Microsoft Corporation and is
licensed under the MIT License. See [ONNXRUNTIME-LICENSE](ONNXRUNTIME-LICENSE)
and <https://github.com/microsoft/onnxruntime/tree/v1.22.0>.
