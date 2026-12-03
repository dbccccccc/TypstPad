# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.17.0] - 2026-12-03

### Added
- **Cloudflare Workers Deployment** - Build and deploy the official website to Cloudflare Workers static assets with `npm run build:cloudflare` and Wrangler, with the same routes, redirects, and response headers as the Nginx image; releases deploy to typstpad.com after validation
- **Split Typst Compiler** - Store the 28 MB Typst compiler as parts under Cloudflare's 25 MiB asset limit, joined into one file by a Worker that runs only for that URL

### Changed
- **Image to Typst Model** - Upgrade to TypLens V2-Pro INT4, pinned to Hugging Face revision `941121283f0ba7501d7fedbdcbc642844dbfbd52` (tag `v2.0`), with 84.9 MB of model weights. It recognizes multi-line derivations, and on the upstream set of 12 unseen screenshots its mean CDM F1 rises from 0.626 for V1.1 INT8 to 0.837
- **Image Preprocessing** - Match V2-Pro's input: after V1.1's grayscale, background polarity, and content crop steps, the image becomes up to 1,024 patches of 16×16 pixels that keep its aspect ratio, with interpolated position embeddings, instead of a 384×384 square
- **Background Recognition** - Run the model in a Web Worker, so the page stays responsive while large formulas are recognized
- **Model Assets and Caching** - Refresh model metadata, checksums, provenance, English and Chinese descriptions, and the service worker cache for the new release, matching upstream's `v2.0` tag. The model graphs are stored as parts of at most 25 MiB, which the app joins and checks after download, so no file exceeds Cloudflare's asset limit or GitHub's 50 MB recommendation
- **Model Verification** - Check downloaded model files against their SHA-256 checksums in place instead of copying each one first, which saves about 85 MB of memory while the model loads
- **Incomplete Drafts** - When recognition stops at the 1,024-token limit or on a reserved token, Image to Typst shows a warning and lets you insert the draft once you have reviewed or completed it, instead of blocking it
- **Formula Repair** - Write a comma inside `chevron.l … chevron.r` that would split the arguments of `frac` as `comma`, as the upstream browser example does
- **Typlet 0.2.0** - Update Typlet from 0.1.0. Equation show-set rules such as `#show math.equation: set text(fill: blue)` now render with Typlet, and text in Latin letters beyond Western European ones, such as `"Erdős"`, and in Chinese, Japanese, and Korean is laid out by Typlet instead of drawn as MathML
- **CJK Image Exports with Typlet** - Export formulas with Chinese, Japanese, or Korean text as PNG, JPG, SVG, and HTML from Typlet's layout, with those characters in the system's serif font as in the preview
- **Dependencies** - Update Vite, Vitest, minimatch, cross-spawn, and DOMPurify to releases that clear the moderate-or-higher CI audit gate
- **Bundled Monaco Editor** - Build the editor from the monaco-editor package instead of serving a prebuilt copy, with the DOMPurify release that package.json pins in place of the DOMPurify 3.2.7 that Monaco includes, so the editor ships the version the CI audit checks; the editor's files are now cached like the other hashed assets

### Security
- **Formula Checks** - Check recognized drafts with TypLens's `visual-formula-output-policy-v2`, and again after every edit. Code such as `#import` or `#eval`, the `$`, `@`, and backtick markers, comments, calls to functions outside its list of math functions, and unbalanced parentheses, brackets, or braces keep a draft out of the editor until it is fixed, with a message naming what was found. Calls right after `_`, a digit, or `.`, such as `x_eval(...)`, are checked too. This matters most with typst.ts (Legacy), which runs such code

## [0.16.0] - 2026-10-05

### Added
- **Typlet Renderer** - Render formulas with [Typlet](https://github.com/dbccccccc/Typlet), a JavaScript renderer of Typst math, by default; the preview and symbol picker appear without downloading the Typst compiler, and errors keep Typst's messages and hints
- **Renderer Selector** - Choose Typlet or typst.ts (Legacy) above the preview; typst.ts, the previous renderer, is unchanged and downloads only when chosen, and Typlet offers it for documents it cannot render
- **Plain Typst Mode with Typlet** - Render `#let` definitions, `#set` rules, and other statements followed by one equation
- **MathML and Typlet HTML** - Copy a formula as MathML or as Typlet's HTML from Export Code when Typlet renders it
- **Experimental Typlet Image Exports** - Export PNG, JPG, SVG, and HTML from Typlet's own layout, at the size of the typst.ts images

### Changed
- **Picker Symbols** - Use the symbol names that Typst 0.15 keeps, `inter`, `chevron.l`, and `chevron.r`, which also work in typst.ts
- **Fonts** - Show the Fonts button with the typst.ts renderer, the only one that uses custom fonts
- **Dependencies** - Update source-map-js to fix a security advisory

### Fixed
- **Big Operators** - The big union, intersection, direct sum, and tensor product picker entries insert the n-ary operators `union.big`, `inter.big`, `plus.o.big`, and `times.o.big` instead of the binary ones

## [0.15.2] - 2026-10-02

### Changed
- **Web Analytics** - Allow the Cloudflare Web Analytics script on typstpad.com, which counts visits and page load times without cookies, and mention it on the About page

## [0.15.1] - 2026-10-02

### Fixed
- **Docker Image Content Types** - Serve `.mjs` files as JavaScript so Image to Typst can load its runtime, and show the model card and notices as text instead of downloading them

## [0.15.0] - 2026-10-02

### Fixed
- **Shared Links** - Reloading after opening a shared link keeps your edits; the link is removed from the address bar once the formula loads, and the previous draft is kept in your collection
- **Formula Mode** - Shared links and saved formulas record their formula mode, so they render the same in Simplified Formula Mode and plain Typst mode
- **Error Messages** - Show every compiler error instead of only the first, and keep quotes and other escaped characters in messages and hints
- **Plain-HTTP Self-Hosting** - Font upload and Image to Typst work on installations served without HTTPS
- **Exports** - Keep download links valid long enough for Safari, copy PNG images in Safari, and report failed PNG and JPG exports
- **Loading Progress** - Show download progress for compressed responses and stop showing font counts as byte sizes
- **Nginx Headers** - Send the security headers with scripts, styles, WebAssembly, and the service worker, not only with pages
- **Caching** - Revalidate pages and unversioned public files after each deployment instead of caching some of them for a year

### Changed
- **Font Changes** - Reuse the compiled Typst compiler when fonts change instead of compiling it again
- **Docker Image** - Precompress assets at build time so Nginx no longer compresses the 28 MB compiler on every request
- **Node.js** - Require Node.js 22 or newer; CI and the Docker build use Node.js 24
- **Dependencies** - Update DOMPurify and brace-expansion to fix security advisories

### Removed
- **Unused Dependencies** - Remove unused Radix UI packages, `tailwindcss-animate`, `autoprefixer`, `eslint-plugin-react-refresh`, and the unused Tailwind v3 configuration

## [0.14.0] - 2026-09-25

### Changed
- **Image to Typst Model** - Upgrade the bundled INT8 encoder and decoder to TypLens V1.1, pinned to Hugging Face revision `f98216362a14a3b218f228ed7c007d31825d0ab1`, with 33.1 MB of model weights
- **Image Preprocessing** - Match V1.1's single-channel grayscale input, white alpha compositing, background polarity normalization, content crop, and Pillow-compatible bicubic resizing
- **Model Assets and Caching** - Refresh model metadata, checksums, provenance, English and Chinese descriptions, and browser cache keys for the new release
- **Guide Layout** - Organize exports, image recognition, and saving/sharing into separate topics with shorter steps and expandable examples and tips in English and Simplified Chinese

### Removed
- **Editor Guide Section** - Remove the extra Guide card and example formula below the editor

## [0.13.0] - 2026-09-21

### Added
- **Guide** - One page for formula exports, Image to Typst, saving, and sharing, with a worked example and section links in English and Simplified Chinese
- **Search Metadata** - Pre-rendered public pages, page-specific titles and descriptions, canonical URLs, structured data, and a generated sitemap
- **Build Variants** - Domain-neutral self-hosted and official website builds, with separate Docker release tags and automated SEO checks

### Changed
- **About** - Rewritten project introduction, browser storage and processing details, and open-source resources
- **Navigation** - Editor, Guide, and About links; old export and image guide URLs redirect to the unified Guide
- **Public Page Loading** - Direct visits to informational pages avoid loading the editor and Typst compiler

### Fixed
- **Missing Pages** - Unknown URLs return a real 404 response with indexing disabled

## [0.10.0] - 2026-08-22

### Added
- **Local Image to Typst** - Recognize a tightly cropped printed formula from PNG, JPEG, or WebP and review the generated Typst before inserting it into the editor
- **Bundled IBEM Model** - Ship the qualified Phase 10 encoder, decoder, tokenizer metadata, ONNX Runtime Web assets, model card, and third-party notices with the application
- **Model Project Links** - Link the bundled model's Hugging Face page and source repository from the About page
- **Recognition Tests** - Validate model assets, preprocessing, decoding safeguards, and formula-output handling in the automated test suite

### Changed
- **Offline Asset Delivery** - Cache model and runtime assets locally and serve them with explicit WebAssembly, ONNX, and cross-origin isolation headers
- **Documentation** - Document the experimental recognition workflow, supported image types, local-only processing, limitations, provenance, and licenses
- **Node.js Build Baseline** - Align local, CI, and Docker builds on Node.js 20 or newer

### Security
- **Model Integrity Checks** - Verify bundled model metadata and SHA-256 hashes before initializing inference
- **Formula Output Policy** - Reject incomplete, repetitive, repaired, or non-formula model output instead of inserting it automatically
- **Dependency Patches** - Update DOMPurify and affected build dependencies to releases that clear the moderate-or-higher CI audit gate

## [0.9.3] - 2026-07-13

### Changed
- **Stable Typst.ts Runtime** - Upgraded the browser compiler, renderer, and wrapper packages from `0.7.0-rc2` to stable `0.7.0` (Typst 0.14.2)
- **Public Package Imports** - Replaced internal `dist/esm` imports with supported `typst.ts` package entry points
- **Release Validation** - Added automated test, lint, audit, and production build checks for pushes and pull requests

### Security
- **Dependency Patches** - Updated vulnerable transitive sanitizer and build-tool dependencies

### Removed
- **Unused React Wrapper** - Removed the unused `@myriaddreamin/typst.react` dependency


## [0.8.4] - 2026-01-21

### Changed
- **Improve Highlighting under Math Mode** - Use a math-only editor mode when simplified formulas are enabled

## [0.8.3] - 2026-01-20

### Changed
- **Formula Library UI** - Refined saved formulas layout with a two-column grid and always-visible actions
- **Save Formula Dialog** - Added content preview, auto-name hint, and roomier layout

## [0.8.2] - 2026-01-20

### Changed
- **Formula Library UI** - Move saved formulas action next to Save and label it as Load

## [0.8.1] - 2026-01-19

### Changed
- **Font Manager** - Group uploaded variants by family and ignore duplicate uploads

## [0.8.0] - 2026-01-19

### Added
- **Font Manager** - Install/remove bundled fonts and upload local .otf/.ttf fonts stored in the browser
- **Font Manager Shortcut** - Added a Fonts button beside Save in the input header for quick access

### Changed
- **Default Font Set** - Reduced bundled defaults to a minimal serif + math set for faster loading
- **Font Loading Pipeline** - Load only selected bundled fonts and uploaded fonts

### Fixed
- **Font Refresh Loading** - Prevent loading progress from sticking after installing new fonts

## [0.7.0] - 2026-01-18

### Added
- **Internationalization** - English and Simplified Chinese UI translations with locale detection and persistence
- **Language Switcher** - Header language menu with system locale suffix when supported

### Changed
- **Header Actions Spacing** - Tighter spacing between header buttons
- **Math Toolbar Layout** - Allow wrapping to avoid horizontal scrollbar on narrow widths

## [0.6.8] - 2026-01-16

### Added
- **Floating Menu Component** - Shared dropdown menu logic with hover/click support, outside-click dismissal, and collision-aware positioning

### Changed
- **Header Layout** - Keep title and actions on one line; move theme switcher into a dropdown menu
- **Mobile Spacing** - Reduced paddings and panel heights on small screens for better fit
- **Export Actions Layout** - Right-align export/share buttons across breakpoints and hide text labels on small screens
- **Symbol Picker Layout** - Adjust grid columns on small screens and constrain menu height with scrolling
- **Settings Dialog Layout** - Stack controls and use full-width selects/sliders on small screens
- **Dialog Sizing** - Add max-height scrolling and smaller padding for better mobile usability
- **Formula Card Actions** - Show action buttons on small screens without hover
- **Viewport Height Handling** - Use dynamic viewport height to better handle mobile browser chrome

## [0.6.7] - 2026-01-16

### Changed
- **Typst Loading Progress** - Support multiple subscribers and fail fast on missing WASM assets
- **Export Pipeline** - Reuse shared SVG-to-PNG conversion for downloads
- **Settings Startup** - Avoid double-reading local settings on load
- **HTML Export Helpers** - Centralized HTML snippet generation for copy/download

### Fixed
- **Formula Storage Validation** - Sanitize and migrate invalid localStorage payloads
- **Clipboard PNG Copy** - Guard against unsupported clipboard image APIs

### Removed
- **Unused Tabs UI** - Dropped unused tabs component

## [0.6.6] - 2026-01-16

### Removed
- **Automatic Version Detection** - Removed update checks and update notification UI

## [0.6.5] - 2026-01-14

### Changed
- **Package Updates** - Updated dependencies to latest versions

## [0.6.4] - 2026-01-09

### Added
- **Automatic Version Detection** - Detects when a new version is deployed and prompts users to update
  - Checks for updates on app startup (after 5 seconds)
  - Periodic checks every 30 minutes
  - Checks when user returns to the tab (visibility change)
  - Update notification dialog with "Update Now" and "Remind Later" options
  - Auto-dismisses after 60 seconds if no action taken
  - Automatically disabled in development environment
  - Silent failure handling for network errors

## [0.6.3] - 2026-01-09

### Security
- **SVG Rendering Hardening** - Render preview/symbol SVG via data-URI `<img>` to avoid DOM injection
- **Service Worker Validation** - Cache only same-origin GET requests with stricter response validation
- **Security Headers** - Added CSP, Referrer-Policy, and Permissions-Policy; moved theme init script to an external file for CSP compatibility

### Fixed
- **Settings Storage Robustness** - Prevent crashes when saved settings JSON in localStorage is corrupted
- **Linting Noise** - Excluded bundled Monaco Editor files from ESLint scanning

### Changed
- **HTML Export** - Exported HTML now embeds the formula as a data-URI image instead of inlining raw SVG
- **Docker Reproducibility** - Pinned the production Nginx base image version (removed `:latest`)

## [0.6.2] - 2026-01-07

### Changed
- **Monaco Editor Localization** - Switched from CDN to local file loading

### Improved
- **Shiki Syntax Highlighting Optimization** - Implemented fine-grained imports

## [0.6.1] - 2026-01-06

### Fixed
- **PNG/JPG Export** - Fixed "tainted canvas" SecurityError that prevented image export
  - Switched from blob URLs to data URLs to avoid CORS/COEP conflicts
  - Resolves compatibility issues with Cross-Origin-Embedder-Policy headers

## [0.6.0] - 2026-01-05

### Added
- **Layout Mode Setting** - Choose between vertical and side-by-side layouts
  - Options: "Vertical" (default) or "Side by Side"
  - Side-by-side mode displays input on the left and output on the right with 50/50 split
  - Independent scrolling for each panel in side-by-side mode
  - Responsive design: automatically switches to vertical layout on screens smaller than 1024px
  - Accessible in Settings dialog under "Editor Settings" section

## [0.5.0] - 2026-01-04

### Added
- **Typst Auto Complete** - Intelligent symbol and function suggestions while typing
  - Suggests Typst symbols (Greek letters, operators, arrows, etc.)
  - Suggests Typst functions (frac, sqrt, sum, integral, etc.)
  - Shows symbol preview and category in suggestions
- **Auto Complete Setting** - Toggle to enable/disable auto complete (enabled by default)

## [0.4.1] - 2026-01-04

### Added
- **Startup Behavior** setting - Choose whether to start with a blank editor or resume from last edit
  - Options: "Last Edit" (default) or "Blank"
  - Accessible in Settings dialog under "Editor Settings" section

## [0.4.0] - 2026-01-04

### Added
- **Formula Library** - Save and manage your formulas locally in the browser
  - Save button in Input section header for quick formula saving
  - Saved Formulas dialog accessible from header (Bookmark icon)
  - Load, rename, and delete saved formulas
  - Clear All button to remove all saved formulas at once
- **Auto-save Draft** - Automatically saves your current work to localStorage
  - Restores last edited content when reopening the app
  - No more losing work when accidentally closing the browser

### Changed
- Removed default example formulas - new users now start with a blank editor
- Improved user experience for first-time users

## [0.3.0] - 2025-12-30

### Added
- **Simplified Formula Mode** setting: Automatically wraps content in `$ ... $` for math mode
  - Enabled by default for easier formula input
  - Users can disable it to manually control math mode delimiters
  - Accessible in Settings dialog under "Formula Mode" section

### Changed
- Improved default demo formulas to display on separate lines with proper Typst line breaks
- Enhanced formula rendering consistency across different input modes

## [0.2.0] - 2025-12-30

### Added
- Math toolbar

## [0.1.6] - 2025-12-29

### Fixed
- Restored working linting with ESLint v9 flat config
- Removed deprecated `escape`/`unescape` usage in share/export utilities
- Debounced preview compilation and prevented stale updates

### Changed
- Documented Node.js 18+ requirement and enforced via `package.json` engines

## [0.1.5] - 2025-12-27

### Fixed
- Nginx startup command deleted to fix startup error

## [0.1.4] - 2025-12-27

### Added
- Brotli compression support for improved asset delivery
- Service worker caching for WASM and font files
- Enhanced offline performance and reduced load times

### Changed
- Switched production Docker image to Nginx with Brotli support
- Updated nginx.conf to enable Brotli compression
- Enhanced README with image and license badges

## [0.1.3] - 2025-12-26

### Added
- Application icon/favicon

## [0.1.2] - 2025-12-26

### Added
- Automated version display from package.json

## [0.1.1] - 2025-12-26

### Added
- Self-hosted fonts to reduce external CDN dependency
- WASM streaming compilation for faster loading
- Loading progress display for compiler, renderer, and fonts
- WASM preload tags via Vite plugin

### Changed
- Updated nginx config for font caching (.otf support)
- Added font download script for easy font updates
- Updated Docker build configuration

## [0.1.0] - 2025-12-26

### Added
- Initial release of TypstPad
- Real-time Typst formula preview with Monaco editor
- Multiple export formats (PNG, JPG, SVG, HTML, Typst)
- Clipboard support for images and code
- Share functionality with URL encoding
- Theme support (Light, Dark, System)
- Customizable settings:
  - Adjustable font size (12-24px)
  - Toggle line numbers
  - PNG export scale (1x-4x)
  - Dark mode preview background options
- Syntax highlighting for Typst code using Shiki
- Error display with helpful hints and documentation links
- Professional UI built with Radix UI components
- Responsive layout with Tailwind CSS

### Technical
- Built with React 18 and TypeScript
- Vite as build tool
- Monaco Editor for code editing
- @myriaddreamin/typst.ts for Typst compilation
- Full TypeScript support with strict type checking
