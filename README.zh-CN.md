# TypstPad

[English](README.md) · 简体中文

![版本](https://img.shields.io/badge/version-0.17.0-blue)
[![许可证：MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

在浏览器中编写、预览和分享 Typst 公式。直接输入表达式、改写一个模板，或从印刷体公式图片开始。保留可编辑源码，再将排版结果带到需要的地方。

## 主要功能

访问 **[typstpad.com](https://typstpad.com/)** 使用在线编辑器。[使用指南](https://typstpad.com/guide)涵盖公式导出、图片转 Typst、保存和分享。

- **实时预览。** 使用 Monaco 编辑器，支持语法高亮和 Typst 自动补全。公式由 [Typlet](https://github.com/dbccccccc/Typlet) 即时渲染，无需下载编译器。
- **快捷选择。** 在统一面板中搜索符号、结构、函数和模板。
- **可编辑模板。** 覆盖方程、代数、微积分、线性代数、统计和概率，按 Tab 逐个填写占位内容。
- **多种导出方式。** 复制 PNG 图片，或导出 PNG、JPG、SVG、HTML、MathML 和 Typst 源码。
- **本地公式收藏。** 自动保存草稿，在浏览器中保存、加载、重命名和删除命名公式。
- **图片转 Typst。** 通过实验性的 TypLens 模型，在本地识别单个印刷体公式。
- **按需使用旧版编译器。** 将渲染器切换为 typst.ts，即可渲染完整的 Typst 文档、使用 Typst 包以及内置和上传字体。
- **可调整的工作区。** 支持浅色、深色和跟随系统主题，中英文界面，以及上下或左右布局。

无需账号，也无需应用后端。

## 编写公式

**简化公式模式默认开启。** 直接输入数学表达式，无需在两侧添加 `$`：

```typst
sum_(i=1)^n i = (n (n + 1)) / 2
```

预览会随着输入自动更新。如果在设置中关闭简化公式模式，请使用标准 Typst 标记语法，并用 `$...$` 包裹数学表达式。

常用的 Typst 写法很简洁：

| 内容 | Typst 源码 |
| --- | --- |
| 分式 | `(a + b) / (c + d)` |
| 上下标 | `x_i^2` |
| 平方根 | `sqrt(x)` |
| 导数 | `(dif f) / (dif x)` |
| 积分 | `integral_a^b f(x) dif x` |
| 矩阵 | `mat(a, b; c, d)` |
| 符号与关系 | `alpha`、`pi`、`infinity`、`<=`、`!=`、`->` |

多行公式使用 `&` 标记对齐位置，用单个反斜杠换行：

```typst
a &= b + c \
x &= y + z
```

更多语法可查阅 [Typst 官方文档](https://typst.app/docs/)。

### 快捷选择与模板

| 分组 | 内容 |
| --- | --- |
| **符号** | 运算符、关系符、希腊字母、集合、逻辑和箭头 |
| **结构** | 分式、根式、上下标、括号、向量和矩阵 |
| **函数** | 积分、求和、连乘、极限和三角函数 |
| **模板** | 对齐等式、推导过程、分段函数、矩阵排版和常用公式 |

打开任意分组，按名称、符号或 Typst 代码搜索。搜索覆盖全部四组内容，快速插入栏则提供常用结构的一键入口。

插入结构或模板后，改写选中的字段，再按 **Tab** 继续。也可以先选中已有表达式：选中 `x + y` 后插入分式，会得到 `(x + y) / b`。

| 按键 | 操作 |
| --- | --- |
| Tab / Shift + Tab | 在插入的代码片段中切换占位内容 |
| 方向键 | 在打开的选择面板中浏览条目 |
| Enter | 插入当前条目，或搜索时的首个结果 |
| Esc | 关闭选择面板 |

### 渲染器

在预览上方选择渲染器，选择会保存在当前浏览器中。

| 渲染器 | Typst 版本 | 工作方式 | 可渲染内容 |
| --- | --- | --- | --- |
| **Typlet**（默认） | 0.15.1 | [Typlet](https://github.com/dbccccccc/Typlet) 用 JavaScript 按 Typst 的方式排版数学公式，无需 WebAssembly 或编译器 | 公式，包括 `#let` 定义、`#set` 规则和样式 |
| **typst.ts**（旧版） | 0.14.2 | [typst.ts](https://github.com/Myriad-Dreamin/typst.ts) 使用 WebAssembly 版 Typst 编译器编译文档，首次使用时下载 | 完整的 Typst 文档，包括 Typst 包和自定义字体 |

在普通 Typst 模式下，Typlet 能渲染 `#let`、`#set` 等语句加上一个公式。对于包含文本、多个公式、show 规则、循环或 Typst 包的文档，Typlet 会说明无法渲染的原因，并提供切换到 typst.ts 的按钮。字体设置只作用于 typst.ts；Typlet 始终使用 Typst 默认的 New Computer Modern Math 字体。

## 保存、导出与分享

当前草稿会自动保存在浏览器中。**保存**会添加一份命名副本，**加载**可将已保存的公式打开到编辑器。数据属于当前站点和浏览器配置文件，不会跨设备同步。需要长期保留的内容，请另外下载为 Typst 文件。

通过**导出图片**或**导出代码**选择格式：

| 格式 | 适用场景 |
| --- | --- |
| PNG | 用于笔记和文档的透明背景图片，可复制或下载 |
| JPG | 白色背景图片 |
| SVG | 缩放后仍保持清晰的矢量图片 |
| Typst（`.typ`） | 可继续编辑的公式源码 |
| HTML | 内嵌公式图片的 HTML 片段或文件 |
| MathML（Typlet） | 适用于网页和支持 MathML 的工具的公式标记 |
| Typlet HTML（Typlet） | Typlet 自身的标记，并附带所需 Typlet 样式表的链接 |

设置中可选择 1×–4× 的位图导出倍率。

使用 Typlet 时，图片导出基于 Typlet 的排版结果绘制，仍属实验功能。图片尺寸与 typst.ts 导出的图片一致：24pt 文字，每点一个像素。SVG 内嵌公式用到的 Typlet 字体子集，因此在浏览器中显示正确，但部分编辑器和办公软件无法正确显示。Typlet 字体缺少的中文、日文和韩文以系统的衬线字体绘制，与预览一致。Typlet 以 MathML 绘制的公式（例如包含西里尔字母或希伯来文）只能通过 typst.ts 导出。

**分享**会生成包含公式源码及其公式模式的网址，因此无论对方使用简化公式模式还是普通 Typst 模式，显示结果都相同。任何获得链接的人都可以读取公式。链接不包含本地公式收藏、渲染器、自定义字体或其他设置；如需重现相同结果，对方可能需要使用相同的字体。打开链接会替换编辑器内容，之前的草稿会保留在收藏中。

## 图片转 Typst · 实验功能

在输入区选择**图片转 Typst**，然后选择、拖入或粘贴 PNG、JPEG、WebP 图片。建议使用裁切紧凑的单个印刷体公式（可以包含多行），支持浅色和深色背景。

识别在浏览器中运行，不会上传图片。首次使用会下载内置的 **TypLens V2-Pro INT4** 模型和运行时，其中模型权重约为 84.9 MB。识别前会将图片转换为灰度、统一背景明暗方向，并围绕公式内容裁切，然后在保持宽高比的前提下划分为最多 1,024 个 16×16 像素的图块。模型在 Web Worker 中运行，识别期间编辑器不会卡顿。检查生成的源码和预览后，再选择**在编辑器中使用**；此操作会替换当前编辑器内容。该功能暂不适合手写内容或整页文档。

模型直接生成原生 Typst。与上游浏览器示例一致，显示结果前会把 `chevron.l … chevron.r` 中会拆分 `frac` 参数的逗号改写为 `comma`。如果识别提前停止（达到 1,024 个词元上限或生成保留词元），草稿会附带警告显示，补全后即可使用。草稿还需通过 TypLens 的公式检查，每次编辑后都会重新检查：含有 `#import`、`#eval` 等 Typst 代码、注释、非公式函数调用或括号不配对的草稿需修正后才能插入，因为 typst.ts 渲染器会执行这些代码。模型细节与来源可查阅[模型说明](public/im2typst/model/MODEL_CARD.md)、[推理规范](public/im2typst/model/INFERENCE.md)和[第三方声明](public/im2typst/THIRD_PARTY_NOTICES.md)。

## 本地开发

需要 **Node.js 22 或更新版本**及 npm。

```bash
git clone https://github.com/dbccccccc/TypstPad.git
cd TypstPad
npm ci
npm run dev
```

打开 Vite 输出的本地地址，通常为 [http://localhost:5173](http://localhost:5173)。

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 启动开发服务器 |
| `npm run build` | 检查类型、构建并预渲染不绑定域名的生产文件到 `dist/` |
| `npm run build:site` | 构建 typstpad.com 官方网站版本 |
| `npm run build:cloudflare` | 构建官方网站，并将 `dist/` 整理为 Cloudflare Workers 可部署的形式 |
| `npm run wrangler` | 运行固定版本的 Cloudflare Wrangler 命令行工具 |
| `npm run preview` | 在本地预览生产构建 |
| `npm test` | 运行现有 Vitest 测试 |
| `npm run lint` | 运行 ESLint |
| `npm run test:seo` | 检查不绑定域名构建的 HTML、元数据、路由和索引文件 |

编辑器、使用指南与关于页面分别位于 `/`、`/guide` 和 `/about`。这些页面使用与浏览器相同的 React 组件进行预渲染。直接访问介绍和指南页面时，不会加载 Monaco 或 Typst 编译器。Vite、Nginx 和 Cloudflare 会将原来的导出指南与图片识别指南网址永久重定向到 `/guide`。

## 部署

### Docker

使用仓库中的 Nginx 配置，构建并运行当前代码：

```bash
docker build -t typstpad .
docker run -d --name typstpad -p 8080:80 typstpad
```

打开 [http://localhost:8080](http://localhost:8080)。

构建镜像时会以最高 Brotli 压缩率预压缩资源，约需两分钟。本地构建可添加 `--build-arg BROTLI_QUALITY=5` 以加快速度。

也可以使用 GitHub Container Registry 中已经发布的镜像：

```bash
docker run -d --name typstpad -p 8080:80 ghcr.io/dbccccccc/typstpad:latest
```

本地镜像和已发布镜像两种方式任选其一。如需固定版本，将 `latest` 替换为已存在的数字版本标签。GitHub Release 发布并通过验证后，工作流会从同一份源码推送两种 `linux/amd64` 镜像：

| 版本 | 版本标签 | 稳定标签 | 站点元数据 |
| --- | --- | --- | --- |
| 自托管 | `<version>` | `latest` | 不固定规范域名，不生成站点地图 |
| 官方网站 | `<version>-site` | `site-latest` | 为 typstpad.com 生成规范网址、结构化数据和站点地图 |

预发布版本只生成版本标签。该工作流负责构建和推送镜像，部署到服务器需要另行完成。

使用自定义域名时，在构建阶段设置站点地址：

```bash
docker build --build-arg SITE_URL=https://math.example.org -t typstpad .
```

官方网站使用 `--build-arg BUILD_MODE=site`。若不希望安装实例被搜索引擎索引，添加 `--build-arg SITE_INDEXABLE=false`。这些参数均在**构建时**生效，`docker run -e` 不会重写已有镜像中的静态文件。

使用 Docker Compose 时，将以下内容保存为 `compose.yaml`：

```yaml
services:
  typstpad:
    image: ghcr.io/dbccccccc/typstpad:latest
    ports:
      - "8080:80"
    restart: unless-stopped
```

然后运行 `docker compose up -d`。

### Cloudflare Workers

官方网站运行在 Cloudflare Workers 静态资源上。[wrangler.jsonc](wrangler.jsonc) 以与 Nginx 镜像相同的路由、重定向和响应头托管 `dist/`：`scripts/prepare-cloudflare.mjs` 根据 [nginx-security-headers.conf](nginx-security-headers.conf) 生成 `_headers`，并复制 [cloudflare/_redirects](cloudflare/_redirects)。

Workers 单个静态资源最大为 25 MiB，因此构建时会将 28 MB 的 Typst 编译器拆分为多个部分。[cloudflare/worker.js](cloudflare/worker.js) 只处理编译器的网址，将各部分按顺序拼接后以单个文件返回。其他请求均直接返回静态资源，不运行 Worker 代码，因此网站可在 Workers 免费计划内运行。

```bash
npm run build:cloudflare
npm run wrangler -- dev     # http://localhost:8787
npm run wrangler -- deploy  # typstpad.com
```

使用 `npm run wrangler -- login` 登录，或设置 `CLOUDFLARE_API_TOKEN` 和 `CLOUDFLARE_ACCOUNT_ID`。正式部署会在该域名已有的代理 DNS 记录上添加 `typstpad.com/*` 和 `www.typstpad.com/*` 的 Worker 路由；删除这些路由后，流量会回到 DNS 记录指向的源站。使用其他域名时，请修改 `routes`，并以对应的 `SITE_URL` 构建。

GitHub Release 发布并通过验证后，[Cloudflare 部署工作流](.github/workflows/cloudflare-deploy.yml)会将其部署到 typstpad.com。该工作流需要仓库密钥 `CLOUDFLARE_API_TOKEN`（使用 *Edit Cloudflare Workers* 令牌模板创建）和 `CLOUDFLARE_ACCOUNT_ID`。也可手动运行该工作流，重新部署当前分支。

### 静态托管

托管完整的 `dist/` 输出，包括页面子目录、内置字体和识别资源。将 `/about` 解析为 `/about/index.html`，将 `/guide` 解析为 `/guide/index.html`。为 `/guides/typst-to-png-svg` 和 `/guides/image-to-typst`（含结尾斜杠及 `/index.html` 形式）配置到 `/guide` 的 HTTP **301** 重定向；构建也包含即时 HTML 重定向，供静态托管回退使用。未知路径必须返回 HTTP **404**，可使用 `404.html` 作为错误页面，但需保留 404 状态码。请勿将未知路径回退到首页。添加以下跨源隔离响应头：

```http
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

Vite 开发服务器和内置的 [Nginx 配置](nginx.conf)已经设置这些响应头。Nginx 配置从 [nginx-security-headers.conf](nginx-security-headers.conf) 引入共用响应头；在 Docker 之外使用该配置时，请将此文件放到 `/etc/nginx/snippets/typstpad-security-headers.conf`。公开部署时请使用 HTTPS，以便使用浏览器剪贴板和 Service Worker 等能力。

公式渲染与图片识别在本地运行，但应用仍需下载必要资源，选择 typst.ts 渲染器时还会下载 Typst 编译器；在该渲染器中使用 Typst 包导入时，也可能从 `packages.typst.org` 获取包。

### 网站元数据与验证

`npm run build` 默认生成自托管版本。在构建环境或对应的 Vite `.env` 文件中设置 `SITE_URL`，即可生成规范网址和站点地图。地址必须为 HTTP(S) 来源，不含子路径、查询参数或片段。`npm run build:site` 默认使用 `https://typstpad.com`，也可通过 `SITE_URL` 覆盖。设置 `SITE_INDEXABLE=false` 会为所有页面添加 `noindex` 并省略站点地图；robots.txt 仍允许抓取，以便搜索引擎读取此指令。

```bash
npm run build:site
npm run test:seo -- --site-url https://typstpad.com
```

自定义域名请向 `test:seo` 传入相同的地址。关闭索引的构建需额外添加 `--noindex`。CI 会验证两种构建，并通过 Docker 镜像和 `wrangler dev`（`--server cloudflare`）检查实际 HTTP 响应，包括未知路径及跨源隔离响应头。

部署官方网站后，在 Google Search Console 中验证域名，提交 `https://typstpad.com/sitemap.xml`，并检查首页、关于页面和指南的渲染结果。按页面和搜索词观察展示次数与点击次数。分享公式的查询参数不会加入站点地图，编辑器的规范网址保持为 `/`。

## 仓库结构

| 位置 | 职责 |
| --- | --- |
| `src/components/` | 编辑器、预览、快捷选择、导出及弹窗 |
| `src/data/` | 符号、模板和补全数据 |
| `src/services/` | Typlet 渲染与导出、typst.ts 编译和图片识别 |
| `src/utils/` | 本地存储、分享、导出和编辑器辅助功能 |
| `src/i18n/` | 英文与简体中文界面文案 |
| `src/pages/`、`src/navigation/` | 关于、指南、未找到页面及可抓取的导航 |
| `src/seo/`、`scripts/build.mjs` | 页面元数据与静态 HTML、站点地图生成 |
| `public/` | 字体、识别资源和静态资源缓存 |
| `cloudflare/`、`wrangler.jsonc` | 官方网站的 Cloudflare Workers 部署 |

界面使用 React、TypeScript、Vite、Tailwind CSS、Radix UI 和 Lucide 图标；Monaco 与 Shiki 提供编辑和高亮能力，Typlet 负责公式渲染，typst.ts 提供旧版浏览器端编译器。

## 参与贡献

欢迎提交[问题反馈、建议](https://github.com/dbccccccc/TypstPad/issues)和 Pull Request。反馈问题时请提供可复现示例，涉及界面改动时请附上截图。调整用户可见行为时，请同步更新中英文界面文案和 README。

运行与改动相关的检查即可。CI 会执行测试、代码检查、依赖审计和生产构建。

## 许可证与致谢

TypstPad 源码采用 [MIT 许可证](LICENSE)。第三方依赖和模型资源保留各自的许可证与声明。

- [Typst](https://typst.app/) 与 [typst.ts](https://github.com/Myriad-Dreamin/typst.ts)：数学排版与浏览器端编译。
- [Typlet](https://github.com/dbccccccc/Typlet)：公式渲染，所附 New Computer Modern Math 字体采用 GUST 字体许可证。
- [Monaco](https://microsoft.github.io/monaco-editor/) 与 [Shiki](https://shiki.matsu.io/)：编辑器与语法高亮。
- [TypLens](https://github.com/dbccccccc/TypLens) 与 [ONNX Runtime](https://github.com/microsoft/onnxruntime)：图片转 Typst 识别。
- [Radix UI](https://www.radix-ui.com/) 与 [Tailwind CSS](https://tailwindcss.com/)：界面基础组件与样式。
- [latexlive.com](https://www.latexlive.com/)：早期界面部分设计的灵感来源。

模型继承关系及 SigLIP 2、OleehyO/latex-formulas、linxy/LaTeX_OCR 等项目和数据集的署名信息见内置[模型声明](public/im2typst/model/NOTICE.md)。重新分发模型资源时，请保留[第三方声明](public/im2typst/THIRD_PARTY_NOTICES.md)。
