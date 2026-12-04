'use strict';

// 共享的内容统计工具：供 helper（模板）与 generator（search.json）复用

const { stripHTML } = require('hexo-util');

const PROSE_STRIP = [
  /<figure class="highlight[\s\S]*?<\/figure>/g,
  /<pre[\s\S]*?<\/pre>/g,
  /<table[\s\S]*?<\/table>/g,
  /<script[\s\S]*?<\/script>/g,
  /<style[\s\S]*?<\/style>/g
];

// 去掉代码块/表格后的纯文本（用于摘要）
function plain(html) {
  let out = String(html || '');
  PROSE_STRIP.forEach((re) => { out = out.replace(re, ' '); });
  return stripHTML(out).replace(/\s+/g, ' ').trim();
}

// 中文字符 + 英文单词计数
function units(text) {
  const src = String(text || '');
  const cjkRe = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g;
  const cjk = (src.match(cjkRe) || []).length;
  const latin = (src.replace(cjkRe, ' ').match(/[A-Za-z0-9_]+/g) || []).length;
  return cjk + latin;
}

function wordCount(html) {
  return units(stripHTML(String(html || '')));
}

// 中文阅读速度约 320 字/分钟
function readingMinutes(count) {
  return Math.max(1, Math.round(count / 320));
}

function excerpt(html, length) {
  const text = plain(html);
  const max = length || 140;
  if (text.length <= max) return text;
  return text.slice(0, max).replace(/\s+\S*$/, '').trim() + '…';
}

module.exports = { plain, units, wordCount, readingMinutes, excerpt };
