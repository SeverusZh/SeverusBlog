/*!
 * SeverusBlog — core
 * 命名空间、通用工具、search.json 数据加载与模糊搜索
 * 无第三方依赖
 */
(function (window, document) {
  'use strict';

  var SB = window.SB = window.SB || {};
  var rootEl = document.documentElement;

  SB.root = rootEl.getAttribute('data-root') || '/';
  SB.searchUrl = rootEl.getAttribute('data-search') || SB.root + 'search.json';
  SB.reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  SB.escapeHtml = function (str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  };

  SB.debounce = function (fn, wait) {
    var timer = null;
    return function () {
      var ctx = this;
      var args = arguments;
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () { fn.apply(ctx, args); }, wait || 150);
    };
  };

  SB.raf = function (fn) {
    var ticking = false;
    return function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () {
        ticking = false;
        fn();
      });
    };
  };

  // ---------- 数据 ----------
  SB.data = null;
  SB.dataPromise = null;

  SB.loadData = function () {
    if (SB.data) return Promise.resolve(SB.data);
    if (SB.dataPromise) return SB.dataPromise;
    SB.dataPromise = fetch(SB.searchUrl, { credentials: 'same-origin' })
      .then(function (res) {
        if (!res.ok) throw new Error('search.json ' + res.status);
        return res.json();
      })
      .then(function (json) {
        var list = Array.isArray(json) ? json : [];
        SB.data = list.map(function (item) {
          var tagPairs = Array.isArray(item.tags) ? item.tags : [];
          return {
            title: item.title || '',
            url: item.url || '',
            date: item.dateStr || (item.date ? String(item.date).slice(0, 10) : ''),
            tags: tagPairs.map(function (t) { return Array.isArray(t) ? t[0] : t; }),
            tagLinks: tagPairs,
            excerpt: item.excerpt || '',
            content: item.content || '',
            wordCount: item.wordCount || 0,
            readingTime: item.readingTime || 1,
            isPage: item.type === 'page'
          };
        });
        return SB.data;
      });
    return SB.dataPromise;
  };

  // ---------- 模糊匹配：子串优先，其次子序列 ----------
  SB.fuzzy = function (needle, haystack) {
    if (!needle) return 0;
    var n = String(needle).toLowerCase();
    var h = String(haystack || '').toLowerCase();
    var idx = h.indexOf(n);
    if (idx >= 0) return 1000 - Math.min(idx, 500);

    var ni = 0;
    var score = 0;
    var last = -2;
    for (var i = 0; i < h.length && ni < n.length; i++) {
      if (h[i] === n[ni]) {
        score += (last === i - 1) ? 8 : 3;
        last = i;
        ni++;
      }
    }
    return ni === n.length ? score : -1;
  };

  SB.search = function (query, limit) {
    var q = String(query || '').trim();
    if (!q || !SB.data) return [];

    var results = [];
    SB.data.forEach(function (item) {
      var titleScore = SB.fuzzy(q, item.title);
      var tagScore = -1;
      item.tags.forEach(function (tag) {
        var s = SB.fuzzy(q, tag);
        if (s > tagScore) tagScore = s;
      });
      var contentScore = q.length >= 2 ? SB.fuzzy(q, item.content) : -1;
      var best = Math.max(titleScore * 3, tagScore * 2, contentScore);
      if (best < 0) return;
      results.push({ item: item, score: best });
    });

    results.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return String(b.item.date).localeCompare(String(a.item.date));
    });

    return results.slice(0, limit || 20);
  };

  SB.highlight = function (text, query) {
    var safe = SB.escapeHtml(text);
    var q = String(query || '').trim();
    if (!q) return safe;
    var needle = SB.escapeHtml(q).toLowerCase();
    var lower = safe.toLowerCase();
    var idx = lower.indexOf(needle);
    if (idx < 0) return safe;
    return safe.slice(0, idx) + '<mark>' + safe.slice(idx, idx + needle.length) + '</mark>' + safe.slice(idx + needle.length);
  };
})(window, document);
