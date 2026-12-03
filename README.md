# TypstPad

English · [简体中文](README.zh-CN.md)

![Version](https://img.shields.io/badge/version-0.17.0-blue)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

A browser workspace for writing, previewing, and sharing Typst formulas. Type a short expression, adapt a template, or recognize a printed formula from an image. Keep the source editable and export the result wherever you need it.

Use the hosted editor at **[typstpad.com](https://typstpad.com/)**. The [Guide](https://typstpad.com/guide) covers formula exports, Image to Typst, saving, and sharing.

## At a glance

- **Live preview.** Edit with Monaco, syntax highlighting, and Typst autocomplete. Formulas render instantly with [Typlet](https://github.com/dbccccccc/Typlet), with no compiler to download.
- **Quick selection.** Search symbols, structures, functions, and templates from one place.
- **Editable templates.** Start with equations, algebra, calculus, linear algebra, statistics, or probability, then move through the fields with Tab.
- **Practical exports.** Copy a PNG or export PNG, JPG, SVG, HTML, MathML, and Typst source.
- **Local formula library.** Autosave a draft and save, load, rename, or delete named formulas in your browser.
- **Image to Typst.** Recognize a single printed formula locally with the experimental TypLens model.
- **The legacy compiler on demand.** Switch the renderer to typst.ts for complete Typst documents, packages, and bundled or uploaded fonts.
- **An adjustable workspace.** Choose light, dark, or system theme; English or Simplified Chinese; and stacked or side-by-side panels.

No account or application backend is required.

## Write formulas

**Simplified Formula Mode is enabled by default.** Enter math directly, without surrounding `$` signs:

```typst
sum_(i=1)^n i = (n (n + 1)) / 2
```

The preview updates as you type. If you disable Simplified Formula Mode in Settings, write normal Typst markup and wrap mathematical expressions in `$...$`.

Typst keeps common notation short:

| Write | Typst source |
| --- | --- |
| Fraction | `(a + b) / (c + d)` |
| Power and subscript | `x_i^2` |
| Square root | `sqrt(x)` |
| Derivative | `(dif f) / (dif x)` |
| Integral | `integral_a^b f(x) dif x` |
| Matrix | `mat(a, b; c, d)` |
| Symbols and relations | `alpha`, `pi`, `infinity`, `<=`, `!=`, `->` |

For aligned equations, use `&` at the alignment point and a single backslash to separate lines:

```typst
a &= b + c \
x &= y + z
```

See the [Typst reference](https://typst.app/docs/) for the language beyond these examples.

### Quick selection and templates

| Group | Contents |
| --- | --- |
| **Symbols** | Operators, relations, Greek letters, sets, logic, and arrows |
| **Structures** | Fractions, roots, powers, brackets, vectors, and matrices |
| **Functions** | Integrals, sums, products, limits, and trigonometric functions |
| **Templates** | Aligned equations, derivations, piecewise functions, matrix layouts, and common formulas |

Open any group and search by name, symbol, or Typst code. Search spans all four groups. The Quick insert row provides one-click access to common structures.

After inserting a structure or template, replace the selected field and press **Tab** to continue. To build on an existing expression, select it first: selecting `x + y` and inserting a fraction produces `(x + y) / b`.

| Key | Action |
| --- | --- |
| Tab / Shift + Tab | Move between fields in an inserted snippet |
| Arrow keys | Browse items in the open picker |
| Enter | Insert the focused item, or the first result when searching |
| Esc | Close the picker |

### Renderers

Choose the renderer above the preview. The choice is remembered in this browser.

| Renderer | Typst version | How it works | Renders |
| --- | --- | --- | --- |
| **Typlet** (default) | 0.15.1 | [Typlet](https://github.com/dbccccccc/Typlet) lays out Typst math in JavaScript, as Typst does, with no WebAssembly or compiler | Formulas, with `#let` definitions, `#set` rules, and styling |
| **typst.ts** (Legacy) | 0.14.2 | [typst.ts](https://github.com/Myriad-Dreamin/typst.ts) compiles the document with the Typst compiler in WebAssembly, downloaded on first use | Complete Typst documents, including packages and custom fonts |

In plain Typst mode, Typlet renders a preamble of statements such as `#let` and `#set` followed by a single equation. For documents with text, several equations, show rules, loops, or packages, Typlet explains what it cannot render and offers to switch to typst.ts. Fonts apply to typst.ts; Typlet always uses New Computer Modern Math, Typst's default.

## Save, export, and share

The current draft is saved automatically in this browser. **Save** adds a named copy to your collection; **Load** opens a saved formula in the editor. Browser storage is local to the site and browser profile, with no cross-device sync. Download a Typst file for work you want to keep beyond browser storage.

Use **Export Image** or **Export Code** to choose a format:

| Format | Useful for |
| --- | --- |
| PNG | A transparent image for notes and documents; copy or download |
| JPG | An image with a white background |
| SVG | A vector image that stays sharp when resized |
| Typst (`.typ`) | Editable formula source |
| HTML | An HTML snippet or file with the formula image embedded |
| MathML (Typlet) | Formula markup for web pages and tools that read MathML |
| Typlet HTML (Typlet) | Typlet's own markup, with a link to the Typlet stylesheet it needs |

Settings includes a 1×–4× export scale for raster images.

With Typlet, image exports are drawn from Typlet's layout and are experimental. Images keep the size of typst.ts images: 24pt text with a pixel per point. SVG embeds the parts of Typlet's font that the formula uses, so it shows correctly in browsers but not in every editor or office application. Chinese, Japanese, and Korean text, which Typlet's font lacks, is drawn in the system's serif font, as in the preview. A formula that Typlet draws as MathML, such as one with Cyrillic or Hebrew text, can only be exported with typst.ts.

**Share** creates a URL containing the formula source and its formula mode, so it renders the same in Simplified Formula Mode and plain Typst mode. Anyone with the link can read it. The link does not include your formula library, renderer, custom fonts, or other settings; the recipient may need the same fonts to reproduce the result. Opening a link replaces the editor content and keeps the previous draft in your collection.

## Image to Typst · experimental

Choose **Image to Typst** in the input panel, then select, drop, or paste a PNG, JPEG, or WebP image. Use one tightly cropped printed formula, which may span several lines; light and dark backgrounds are supported.

Recognition runs in the browser without uploading the image. The first use downloads the bundled **TypLens V2-Pro INT4** model and runtime; the model weights are approximately 84.9 MB. Images are converted to grayscale, normalized for background polarity, and cropped around formula content, then divided into at most 1,024 patches of 16×16 pixels while keeping their aspect ratio. The model runs in a Web Worker, so the editor stays responsive during recognition. Check the generated source and preview before choosing **Use in editor**, which replaces the current editor content. Handwriting and full-page documents are outside the intended input.

The model produces native Typst directly. As in the upstream browser example, a comma inside `chevron.l … chevron.r` that would split the arguments of `frac` is rewritten as `comma` before the result is shown. If recognition stops early, at the 1,024-token limit or on a reserved token, the draft is shown with a warning, and you can complete it before using it. Drafts also go through TypLens's formula checks, which run again on every edit: a draft with Typst code such as `#import` or `#eval`, a comment, a call to anything but a formula function, or unbalanced delimiters cannot be inserted until it is fixed, because the typst.ts renderer would run that code. For model details and attribution, see the [model card](public/im2typst/model/MODEL_CARD.md), [inference contract](public/im2typst/model/INFERENCE.md), and [third-party notices](public/im2typst/THIRD_PARTY_NOTICES.md).

## Local development

Requires **Node.js 22 or newer** and npm.

```bash
git clone https://github.com/dbccccccc/TypstPad.git
cd TypstPad
npm ci
npm run dev
```

Open the local URL printed by Vite, usually [http://localhost:5173](http://localhost:5173).

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Type-check, build, and pre-render domain-neutral production files into `dist/` |
| `npm run build:site` | Build the official typstpad.com website |
| `npm run build:cloudflare` | Build the official website and prepare `dist/` for Cloudflare Workers |
| `npm run wrangler` | Run the pinned Wrangler CLI for Cloudflare |
| `npm run preview` | Preview the production build locally |
| `npm test` | Run the existing Vitest tests |
| `npm run lint` | Run ESLint |
| `npm run test:seo` | Check a domain-neutral build's HTML, metadata, routes, and indexing files |

The editor, Guide, and About page are available at `/`, `/guide`, and `/about`. These pages are pre-rendered from the same React components used by the browser. Informational pages do not load Monaco or the Typst compiler on a direct visit. The previous export and image guide URLs permanently redirect to `/guide` in Vite, Nginx, and Cloudflare.

## Deployment

### Docker

Build and serve this checkout with the included Nginx configuration:

```bash
docker build -t typstpad .
docker run -d --name typstpad -p 8080:80 typstpad
```

Open [http://localhost:8080](http://localhost:8080).

The image build precompresses assets with maximum Brotli compression, which takes about two minutes. Add `--build-arg BROTLI_QUALITY=5` for a faster local build.

To use a published build from GitHub Container Registry:

```bash
docker run -d --name typstpad -p 8080:80 ghcr.io/dbccccccc/typstpad:latest
```

Choose either the local image or the published image. To pin a published release, replace `latest` with an available numeric version tag. After validation, the release workflow publishes two `linux/amd64` variants from the same source:

| Variant | Version tag | Stable tag | Site metadata |
| --- | --- | --- | --- |
| Self-hosted | `<version>` | `latest` | No fixed canonical domain or sitemap |
| Official website | `<version>-site` | `site-latest` | Canonical URLs, structured data, and sitemap for typstpad.com |

Prereleases receive version tags only. The workflow builds and publishes images; deploying one to a server is a separate step.

For a custom domain, build with its origin:

```bash
docker build --build-arg SITE_URL=https://math.example.org -t typstpad .
```

For the official website, use `--build-arg BUILD_MODE=site`. To exclude an installation from search indexing, use `--build-arg SITE_INDEXABLE=false`. These are **build arguments**; setting environment variables with `docker run -e` does not rewrite the static files in an existing image.

For Docker Compose, save this as `compose.yaml`:

```yaml
services:
  typstpad:
    image: ghcr.io/dbccccccc/typstpad:latest
    ports:
      - "8080:80"
    restart: unless-stopped
```

Then run `docker compose up -d`.

### Cloudflare Workers

The official website runs on Cloudflare Workers static assets. [wrangler.jsonc](wrangler.jsonc) serves `dist/` with the same routes, redirects, and response headers as the Nginx image: `scripts/prepare-cloudflare.mjs` generates `_headers` from [nginx-security-headers.conf](nginx-security-headers.conf) and copies [cloudflare/_redirects](cloudflare/_redirects).

Workers accept assets of up to 25 MiB, so the build splits the 28 MB Typst compiler into parts. [cloudflare/worker.js](cloudflare/worker.js) runs only for the compiler's URL and streams the parts back as one file. Every other request is served without running Worker code, which keeps the site within the Workers Free plan.

```bash
npm run build:cloudflare
npm run wrangler -- dev     # http://localhost:8787
npm run wrangler -- deploy  # typstpad.com
```

Sign in with `npm run wrangler -- login`, or set `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The production deployment adds Worker routes for `typstpad.com/*` and `www.typstpad.com/*` on the zone's existing proxied DNS records; removing the routes sends traffic back to the origin those records point to. For another domain, change `routes` and build with its `SITE_URL`.

After validation, published releases deploy to typstpad.com through the [Cloudflare deploy workflow](.github/workflows/cloudflare-deploy.yml). It needs the `CLOUDFLARE_API_TOKEN` repository secret, created from the *Edit Cloudflare Workers* token template, and `CLOUDFLARE_ACCOUNT_ID`. Run the workflow manually to redeploy the current branch.

### Static hosting

Serve the complete `dist/` output, including nested page directories, bundled fonts, and recognition assets. Resolve `/about` to `/about/index.html` and `/guide` to `/guide/index.html`. Configure HTTP **301** redirects from `/guides/typst-to-png-svg` and `/guides/image-to-typst` (including trailing-slash and `/index.html` variants) to `/guide`; the build includes instant HTML redirects as a fallback for static hosts. Unknown paths must return HTTP **404**; use `404.html` as the error body while preserving that status. Do not fall back to the homepage for unknown paths. Include these cross-origin isolation headers:

```http
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

The Vite development server and bundled [Nginx configuration](nginx.conf) already set these headers. The Nginx configuration includes its shared response headers from [nginx-security-headers.conf](nginx-security-headers.conf); install that file at `/etc/nginx/snippets/typstpad-security-headers.conf` when using the configuration outside Docker. Use HTTPS for a public deployment so browser clipboard and service-worker features are available.

Formula rendering and recognition run locally. The app still downloads required assets, including the Typst compiler when the typst.ts renderer is chosen, and Typst package imports in that renderer can fetch packages from `packages.typst.org`.

### Website metadata and verification

`npm run build` defaults to a self-hosted build. Set `SITE_URL` to an absolute HTTP(S) origin, with no subpath, query, or fragment, to generate canonical URLs and a sitemap. `npm run build:site` defaults to `https://typstpad.com`; `SITE_URL` can override it. Set these variables in the build environment or an appropriate Vite `.env` file. `SITE_INDEXABLE=false` adds `noindex` to every page and omits the sitemap; robots.txt still allows crawling so crawlers can read that directive.

```bash
npm run build:site
npm run test:seo -- --site-url https://typstpad.com
```

For a custom domain, pass that same origin to `test:seo`. Add `--noindex` when testing a build with indexing disabled. CI verifies both variants and checks real HTTP responses from the Docker image and from `wrangler dev` (`--server cloudflare`), including missing paths and the cross-origin isolation headers.

After deploying the official build, verify the domain in Google Search Console, submit `https://typstpad.com/sitemap.xml`, and inspect the rendered homepage, Guide, and About page. Track impressions and clicks by page and search query. Shared formula query strings are not sitemap entries; the editor's canonical stays `/`.

## Repository map

| Location | Responsibility |
| --- | --- |
| `src/components/` | Editor, preview, quick selection, exports, and dialogs |
| `src/data/` | Symbols, templates, and completion data |
| `src/services/` | Typlet rendering and exports, typst.ts compilation, and image recognition |
| `src/utils/` | Local storage, sharing, exports, and editor support |
| `src/i18n/` | English and Simplified Chinese interface text |
| `src/pages/`, `src/navigation/` | Guide, About, not-found page, and crawlable navigation |
| `src/seo/`, `scripts/build.mjs` | Page metadata and static HTML/sitemap generation |
| `public/` | Fonts, recognition assets, and asset caching |
| `cloudflare/`, `wrangler.jsonc` | Cloudflare Workers deployment of the official website |

The interface uses React, TypeScript, Vite, Tailwind CSS, Radix UI, and Lucide icons. Monaco and Shiki provide editing and highlighting; Typlet renders formulas, and typst.ts provides the legacy browser compiler.

## Contributing

[Bug reports, ideas](https://github.com/dbccccccc/TypstPad/issues), and pull requests are welcome. Include a reproducible example for bugs and screenshots for interface changes. Keep English and Chinese interface text and READMEs aligned when changing user-facing behavior.

Run the checks relevant to your change. CI runs tests, lint, a dependency audit, and the production build.

## License and credits

TypstPad source is available under the [MIT license](LICENSE). Third-party libraries and model assets retain their own licenses and notices.

- [Typst](https://typst.app/) and [typst.ts](https://github.com/Myriad-Dreamin/typst.ts) — typesetting and browser compilation.
- [Typlet](https://github.com/dbccccccc/Typlet) — formula rendering, with New Computer Modern Math under the GUST Font License.
- [Monaco](https://microsoft.github.io/monaco-editor/) and [Shiki](https://shiki.matsu.io/) — editing and syntax highlighting.
- [TypLens](https://github.com/dbccccccc/TypLens) and [ONNX Runtime](https://github.com/microsoft/onnxruntime) — image-to-Typst recognition.
- [Radix UI](https://www.radix-ui.com/) and [Tailwind CSS](https://tailwindcss.com/) — interface foundations.
- [latexlive.com](https://www.latexlive.com/) — inspiration for parts of the original interface.

Model ancestry and training-data attribution, including SigLIP 2 and the OleehyO/latex-formulas and linxy/LaTeX_OCR datasets, are recorded in the bundled [model notice](public/im2typst/model/NOTICE.md). Preserve the [third-party notices](public/im2typst/THIRD_PARTY_NOTICES.md) when redistributing the model assets.
