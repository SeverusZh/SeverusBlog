# 维护说明

站点：**https://severuszh.github.io/SeverusBlog/**（仓库 `SeverusZh/SeverusBlog`）

仓库根目录是**写作源**（Markdown + 图片 + 配置 + 主题）；线上站点由 GitHub Actions 构建
`public/` 后通过 Pages 部署，构建产物不进 Git。

---

## 写一篇新文章

```bash
npm ci                         # 首次或依赖变更后
npx hexo new post "文章标题"    # 生成 source/_posts/文章标题.md
npx hexo server                # 本地预览 http://localhost:4000/SeverusBlog/
```

编辑 `source/_posts/文章标题.md`，图片放到 `source/image/<文章名>/`，正文里用
`/image/<文章名>/<文件名>.png` 引用（Hexo 会自动补上 `/SeverusBlog/` 前缀）。

发布 = 提交并推送：

```bash
export TZ=Asia/Shanghai        # 必须，见下文“构建时区”
git add -A && git commit -m "post: 文章标题" && git push
```

推送后 CI 会先检查文章格式与 URL 稳定性，再构建部署，约 1 分钟生效。

## 文章格式规范

38 篇文章统一遵循 [`tools/style-spec.md`](../tools/style-spec.md)：

- 不重复写标题（主题已在页顶渲染）；首个标题层级为 `##` 且不跳级；不写「字数：…」行。
- 代码块语言小写，代码内容（含 Tab）不动；无序列表用 `-`；有序列表保留显式编号
  （这些文章的编号步骤常被代码块打断，重编号会让页面显示成一排 “1.”）。
- 散文 NBSP 一律用普通空格；文末单换行；不留行尾空格。

```bash
python3 tools/normalize-posts.py     # 按规范自动规范化（幂等）
python3 tools/lint-posts.py          # 检查是否合规（CI 也会跑）
python3 tools/verify-normalization.py <基线public>   # 证明只做了规范内的改动
```

`themes/cards/layout/_meta/updated.ejs` 有一处本地补丁：仅当 `updated` 与 `date`
不同天才显示「更新于」；升级主题后需要重打。

### 新增可用的写作语法（不影响既有文章）

- **代码块文件名**：围栏 info 里加 `file=xxx` 或 `title=xxx`，例如

  ````markdown
  ```c file=hawk.c
  int main() { return 0; }
  ```
  ````

  构建时由 `themes/cards/scripts/filters/content-enhance.js` 剥离该标记并注入
  `data-filename`，页面上的终端窗口条会显示文件名；不写则只显示语言。

- **Callout 提示框**：引用块首行写 `[!NOTE]` / `[!TIP]` / `[!IMPORTANT]` /
  `[!WARNING]` / `[!CAUTION]`，可跟自定义标题：

  ```markdown
  > [!NOTE] 标题
  > 正文内容
  ```

- 主题自带的 `{% note %}` 标签插件也已启用（`themes/cards/_config.yml` 的 `note: true`）。

## 视觉系统与主题结构

主题仍是 vendored 的 hexo-theme-cards v1.5.1，但样式层、模板层与脚本层已按
「现代黑客 / 赛博极简」重写。**产物路径 `css/style/main.css` 保持不变**（URL 守卫依赖）。

```
themes/cards/
├── _config.yml                     # 主题配置：导航、hero、about、TOC、note 等
├── layout/                         # EJS 模板
│   ├── layout.ejs                  # 骨架：skip-link、进度条、顶栏、页脚、灯箱、命令面板
│   ├── index.ejs                   # 首页（hero + 列表 + 筛选 + 分页）
│   ├── post.ejs / page.ejs / about.ejs
│   ├── _pages/{post,archive,tag,search}.ejs
│   └── _partial/                   # head/meta、header、footer、breadcrumb、hero、
│                                   # progress、lightbox、cmd-palette、post/*、scripts/index
├── source/css/style/
│   ├── main.styl                   # 入口（显式 import，产物 css/style/main.css）
│   ├── _base/                      # tokens / base / markdown / code / callout
│   ├── _layout/                    # layout / hero / palette / lightbox
│   ├── _pages/                     # home / post / toc / archive / tags / search / about
│   └── _plugins/                   # note / fold
├── source/js/                      # core.js（数据+模糊搜索）/ ui.js / search.js
└── scripts/
    ├── lib/content.js              # 字数、阅读时间、摘要（helper 与 generator 共用）
    ├── helpers/content-stats.js    # post_excerpt / word_count / reading_time
    ├── filters/content-enhance.js  # 代码块 data-lang/data-filename、表格包裹、Callout
    └── generators/local-search.js  # search.json（已扩展字段）
```

### 设计 tokens

所有颜色、字体、间距、圆角、阴影、动效时长集中在
`themes/cards/source/css/style/_base/tokens.styl`：

- **暗色为默认**（`:root`），浅色通过 `[data-user-color-scheme="light"]` 启用；
  切换状态存 `localStorage['sb-color-scheme']`，由 head 内联脚本在首屏前设置，避免闪烁。
- 正文使用灰白（`--text-body`），绿色只用于交互、光标、激活态与关键高亮。
- 语法高亮配色由 `_base/code.styl` 提供，**不再加载 `css/highlight/*.css`**。
- `prefers-reduced-motion: reduce` 下动效时长归零、滚动不做平滑处理。

### 字体

`source/fonts/` 自托管 JetBrains Mono（等宽）与 Inter（正文），latin + latin-ext 子集，
SIL OFL 1.1，许可文本见 `source/fonts/LICENSE-*.txt`。

`@font-face` 写在 `layout/_partial/head/index.ejs` 的内联 `<style>` 里：
Stylus 的 `hexo-config` 只能读到主题配置，取不到站点 `root`，交给 `url_for` 才能保证
`/SeverusBlog/` 前缀正确。中文回落到系统字体（PingFang SC / Noto Sans SC / 微软雅黑）。

### 关于页

`/about/` 由 `source/about/index.md`（`layout: about`）+ `themes/cards/layout/about.ejs`
渲染，内容数据在 `themes/cards/_config.yml` 的 `about` 段（简介、focus、projects、links）。
改内容只需改配置，不必动模板。

### 交互

- **Cmd/Ctrl + K 命令面板**：复用 `search.json`，标题/标签/正文模糊搜索，↑↓/Enter/Esc，
  内置命令（首页、归档、标签、搜索页、关于、复制当前链接、切换主题、回到顶部）。
- **首页标签筛选**：点击胶囊后用 `search.json` 跨全站筛选并就地渲染，**分页 URL 不变**；
  「清除筛选」恢复当前分页。
- **文章页**：顶部阅读进度条、右侧固定目录 + 滚动高亮（移动端为抽屉）、终端风格代码块
  （语言 / 文件名 / 行号 / 一键复制）、表格横向滚动、图片灯箱、上下篇导航、返回顶部。
- 全部脚本无第三方依赖，`defer` 加载；`/search/` 页仍可用（支持 `?q=` 参数）。

## 目录结构

| 路径 | 说明 |
| --- | --- |
| `source/_posts/` | 38 篇文章（Markdown，写作主体） |
| `source/image/` | 文章配图（按文章名分目录） |
| `source/fonts/` | 自托管字体与许可文本 |
| `source/README.md` | 站点上的 `/README.html` 页面 |
| `source/about/index.md` | `/about/` 关于页 |
| `source/tags/index.md` | `/tags/` 标签页（`layout: tag`） |
| `source/search/index.md` | `/search/` 搜索页（`layout: search`） |
| `themes/cards/` | 主题 hexo-theme-cards **v1.5.1**（vendored，已深度定制） |
| `_config.yml` | 站点配置 |
| `themes/cards/_config.yml` | 主题配置（导航、hero、about、TOC、摘要等） |
| `tools/` | 迁移与校验脚本（可复跑，供溯源/复核） |
| `.github/workflows/deploy.yml` | 构建 + 部署流水线 |

## 依赖与版本约束（**改动前请先读**）

- `hexo` **8.1.2**（2026-10 从 7.3.0 升级；Node 需 ≥ 20.19，CI 用 22）
- `hexo-renderer-marked` 6.3.0、`hexo-renderer-stylus` 3.0.1、`hexo-renderer-ejs` 2.0.0
- `highlight.js` **11.11.2**（精确锁定）

`highlight.js` 是关键：11.12.0 起 Java 语法高亮的分词结果变化，会让代码块的
`<span>` 结构与既有文章不一致，并影响列表页摘要的截断位置。
升级 Hexo / 主题 / highlight.js 前，请先跑校验确认产物仍然一致。

## 维护须知

- **站点 URL 不能改**：仓库名/路径一旦变化，所有文章链接与评论归档都会失联。
- **构建时区必须是 `Asia/Shanghai`**：Hexo 的 permalink 日期按构建机器的时区渲染，
  时区不同会改变文章 URL（例如 2025-04-08 凌晨的文章在 UTC 下会变成 2025-04-07）。
  CI 已在 workflow 里设 `TZ: Asia/Shanghai`。
- CI 生成后会跑 `python3 tools/check-permalinks.py`：URL 集合一旦与历史站点不一致
  就让构建失败，避免悄悄改掉链接。守卫清单 `tools/expected-paths.txt` 现含 74 条
  （新增 `about/index.html`）。
- 文章底部若出现「**更新于**」一行，其值来自 front matter 的 `updated:`；
  不写该项时按 `date`（`updated_option: date`，不依赖文件 mtime）。
- 列表页摘要由 `post_excerpt` helper 生成（去掉代码块与表格后截断 140 字），无需手写。
- 代码块围栏可带语言（如 ``` `c` ```）；未带语言的块由 `highlight.auto_detect` 识别。
- **评论已停用**（2026-10，原用 Valine/LeanCloud）：页面不再加载第三方评论脚本，
  也不再暴露 appId/appKey。如需恢复，把 `themes/cards/_config.yml` 的 `comments.use:`
  改成 `valine`；LeanCloud 侧的应用/数据需要登录控制台处理。
- `search.json` 由主题生成器产出，除原有字段外新增 `type`、`dateStr`、`excerpt`、
  `wordCount`、`readingTime`（供命令面板、首页筛选与搜索页使用）；既有键未改动。
- 站点**没有 RSS**（未安装 `hexo-generator-feed`）。如需订阅能力，自行添加该插件并
  在 `layout/_partial/head/index.ejs` 补 `<link rel="alternate">`。

## 界面语言（必须用合法语言标签）

`_config.yml` 用 `language: zh-CN`，与主题的 `languages/zh-CN.yml` 对应，界面为中文
（“标签”“文章目录”）。

**不要写 `zh_CN`**：它不是合法的 BCP-47 标签，Node 22（CI）与 Node 24（本地）对
`Intl.Locale` 的处理不同，会让界面语言随构建环境在中文/英文之间跳变（已实测）。
想要英文界面，改成 `language: en`（同样确定）。

## 本地验证

```bash
npm ci
TZ=Asia/Shanghai npx hexo clean && TZ=Asia/Shanghai npx hexo generate
python3 tools/lint-posts.py          # 文章格式
python3 tools/check-permalinks.py    # URL 稳定性（74 条）
npx hexo server                     # http://localhost:4000/SeverusBlog/
```

`tools/verify-rebuild.py` 与 `tools/verify-live.py` 用于比对**重构前**的历史产物
（写作源由 2025-04-08 的线上产物反向重建而来）。本次视觉重构有意改变了 HTML/CSS/JS，
这两个脚本不再适用于当前产物，仅保留作溯源记录。

## 升级主题

主题已深度定制，**不建议直接覆盖**。若确需升级：

```bash
git clone --depth 1 --branch v1.5.1 https://github.com/ChrAlpha/hexo-theme-cards.git /tmp/cards
```

需要保留/重打的本地改动：

1. `layout/_meta/updated.ejs`：仅当 `updated` 与 `date` 不同天才输出「更新于」。
2. 本次重构替换的模板：`layout.ejs`、`index.ejs`、`post.ejs`、`page.ejs`、`about.ejs`、
   `_pages/{post,archive,tag,search}.ejs`、`_partial/head/{index,meta}.ejs`、
   `_partial/source/{header,footer}.ejs`、`_partial/post/*`、`_partial/scripts/index.ejs`，
   以及新增的 `_partial/{breadcrumb,hero,progress,lightbox,cmd-palette}.ejs`。
3. 样式：`source/css/style/` 下全部模块（`tokens/base/markdown/code/callout`、
   `_layout/*`、`_pages/*`、`_plugins/{note,fold}`）与 `main.styl` 入口。
4. 脚本：`source/js/{core,ui,search}.js` 与 `scripts/{lib,helpers,filters,generators}`。
5. 已删除的旧文件：`source/css/style/{dark.styl,_base/{_defines,darkmode}.styl,_functions/*}`、
   `source/js/{local-search,darkmode,b2t}.js`、`layout/_partial/source/cover.ejs`、
   `layout/_plugins/{darkmode,back_to_top,search/local-search}`。
