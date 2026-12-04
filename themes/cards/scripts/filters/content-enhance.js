'use strict';

// 内容渲染增强（不改动任何文章源文件）：
//  1. 围栏代码块支持 file=xxx / title=xxx，注入 data-filename（供终端风格窗口条使用）
//  2. 为每个代码块注入 data-lang（语言标识）
//  3. 表格包裹横向滚动容器
//  4. GitHub 风格 Callout：> [!NOTE] / [!TIP] / [!IMPORTANT] / [!WARNING] / [!CAUTION]
//
// 注意：Hexo 的过滤器链可能替换传入对象，跨过滤器挂在 data 上的状态不可靠，
// 因此文件名用模块级注册表按 data.source 传递。

const FENCE = /^(\s*)(`{3,}|~{3,})(.*)$/;
const FILE_TOKEN = /\s(?:file|title)=("[^"]*"|'[^']*'|\S+)/g;

// source -> [filename|null, ...]
const fileRegistry = new Map();

function keyOf(data) {
  if (!data) return '';
  return data.source || data.full_source || data.path || '';
}

function escapeAttr(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// 记录每个围栏的文件名（无则 null），并把 file=/title= 从 info 串里剥离，
// 保证高亮器看到的仍是干净的语言标识。
function extractFenceFiles(md) {
  const files = [];
  let open = null;
  const lines = String(md).split('\n').map((rawLine) => {
    // 文章源文件可能是 CRLF：按行剥离 \r 再匹配，重组时原样还原
    const cr = rawLine.endsWith('\r') ? '\r' : '';
    const line = cr ? rawLine.slice(0, -1) : rawLine;
    const m = line.match(FENCE);
    if (!m) return rawLine;

    const indent = m[1];
    const fence = m[2];
    const info = m[3] || '';
    const char = fence[0];
    const len = fence.length;

    if (open) {
      if (char === open.char && len >= open.len && info.trim() === '') open = null;
      return rawLine;
    }

    open = { char: char, len: len };
    let filename = null;
    const cleaned = info.replace(FILE_TOKEN, (match, value) => {
      filename = String(value).replace(/^['"]|['"]$/g, '');
      return '';
    });
    files.push(filename);
    return indent + fence + cleaned + cr;
  });

  return { text: lines.join('\n'), files: files };
}

function wrapTables(html) {
  if (html.indexOf('<table') === -1) return html;
  const stash = [];
  let out = html.replace(/<figure class="highlight[\s\S]*?<\/figure>/g, (block) => {
    stash.push(block);
    return '\u0000FIG' + (stash.length - 1) + '\u0000';
  });
  out = out.replace(/<table(\s[^>]*)?>[\s\S]*?<\/table>/g, (table) => {
    return '<div class="table-wrap">' + table + '</div>';
  });
  return out.replace(/\u0000FIG(\d+)\u0000/g, (m, i) => stash[Number(i)]);
}

function convertCallouts(html) {
  return html.replace(
    /<blockquote>\s*<p>\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][ \t]*([^\n<]*)\n?/gi,
    (match, type, rest) => {
      const kind = type.toLowerCase();
      const title = (rest && rest.trim()) ? rest.trim() : type.toUpperCase();
      return '<blockquote class="callout callout--' + kind + '"><p class="callout__title">' + title + '</p><p>';
    }
  );
}

// 为代码块注入 data-lang / data-filename
function decorateFigures(html, files) {
  const figureRe = /<figure class="highlight([^"]*)"/g;
  let count = 0;
  html.replace(figureRe, () => { count++; return ''; });

  const useFiles = Array.isArray(files) && files.length === count;
  let i = 0;

  return html.replace(figureRe, (match, cls) => {
    const lang = String(cls || '').trim().split(/\s+/)[0] || '';
    const name = useFiles ? files[i++] : null;
    let attrs = '';
    if (lang) attrs += ' data-lang="' + escapeAttr(lang) + '"';
    if (name) attrs += ' data-filename="' + escapeAttr(name) + '"';
    return '<figure class="highlight' + cls + '"' + attrs;
  });
}

hexo.extend.filter.register('before_post_render', function (data) {
  if (!data || typeof data.content !== 'string') return data;
  if (data.content.indexOf('```') === -1 && data.content.indexOf('~~~') === -1) return data;

  const res = extractFenceFiles(data.content);
  data.content = res.text;

  const key = keyOf(data);
  if (key) fileRegistry.set(key, res.files);
  return data;
});

hexo.extend.filter.register('after_post_render', function (data) {
  if (!data || typeof data.content !== 'string') return data;

  const key = keyOf(data);
  const files = key ? fileRegistry.get(key) : null;
  if (key) fileRegistry.delete(key);

  let html = data.content;
  html = decorateFigures(html, files);
  html = wrapTables(html);
  html = convertCallouts(html);

  data.content = html;
  return data;
});
