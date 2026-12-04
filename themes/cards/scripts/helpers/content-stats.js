'use strict';

const content = require('../lib/content');

// 摘要（不含代码块与表格）
hexo.extend.helper.register('post_excerpt', function (post, length) {
  return content.excerpt(post && post.content, length);
});

// 字数（中文按字、英文按词）
hexo.extend.helper.register('word_count', function (post) {
  return content.wordCount(post && post.content);
});

// 预计阅读时间（分钟）
hexo.extend.helper.register('reading_time', function (post) {
  return content.readingMinutes(content.wordCount(post && post.content));
});
