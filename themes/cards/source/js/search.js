/*!
 * SeverusBlog — search
 * 首页标签即时筛选、Cmd/Ctrl+K 命令面板、/search/ 页面
 */
(function (window, document) {
  'use strict';

  var SB = window.SB || {};
  if (!SB.escapeHtml) return;

  // ---------------------------------------------------------------
  // 首页：标签即时筛选（跨全站，保留分页 URL）
  // ---------------------------------------------------------------
  var filterRoot = document.getElementById('home-filter');
  if (filterRoot) {
    var listEl = document.getElementById('post-list');
    var resultsEl = document.getElementById('filter-results');
    var emptyEl = document.getElementById('filter-empty');
    var statusEl = document.getElementById('filter-status');
    var statusText = document.getElementById('filter-status__text');
    var clearBtn = document.getElementById('filter-clear');
    var pagerEl = document.querySelector('.pager');
    var chips = Array.prototype.slice.call(filterRoot.querySelectorAll('.chip'));

    function setActiveChip(tag) {
      chips.forEach(function (chip) {
        var on = (chip.getAttribute('data-tag') || '') === tag;
        chip.classList.toggle('is-active', on);
        chip.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }

    function resetFilter() {
      if (listEl) listEl.hidden = false;
      if (resultsEl) { resultsEl.hidden = true; resultsEl.innerHTML = ''; }
      if (emptyEl) emptyEl.hidden = true;
      if (statusEl) statusEl.hidden = true;
      if (pagerEl) pagerEl.hidden = false;
      setActiveChip('');
    }

    function entryHtml(item) {
      var tags = item.tagLinks.map(function (pair) {
        var name = Array.isArray(pair) ? pair[0] : pair;
        var url = Array.isArray(pair) ? pair[1] : '';
        return '<a class="tag" href="' + SB.escapeHtml(url) + '">#' + SB.escapeHtml(name) + '</a>';
      }).join('');

      return '<article class="entry">' +
        '<div class="entry__meta">' +
          '<time class="entry__date">' + SB.escapeHtml(item.date) + '</time>' +
          '<span class="entry__dot" aria-hidden="true">·</span>' +
          '<span class="entry__rt">约 ' + SB.escapeHtml(item.readingTime) + ' 分钟</span>' +
        '</div>' +
        '<h2 class="entry__title"><a href="' + SB.escapeHtml(item.url) + '">' + SB.escapeHtml(item.title) + '</a></h2>' +
        '<p class="entry__excerpt">' + SB.escapeHtml(item.excerpt) + '</p>' +
        '<div class="entry__tags">' + tags + '</div>' +
        '<a class="entry__link" href="' + SB.escapeHtml(item.url) + '" aria-hidden="true" tabindex="-1"></a>' +
      '</article>';
    }

    function renderFilter(items, tag) {
      if (listEl) listEl.hidden = true;
      if (pagerEl) pagerEl.hidden = true;
      if (statusEl) statusEl.hidden = false;
      if (statusText) statusText.textContent = '#' + tag + ' · ' + items.length + ' 篇';

      if (!items.length) {
        if (resultsEl) { resultsEl.hidden = true; resultsEl.innerHTML = ''; }
        if (emptyEl) emptyEl.hidden = false;
        return;
      }

      if (emptyEl) emptyEl.hidden = true;
      if (resultsEl) {
        resultsEl.innerHTML = items.map(entryHtml).join('');
        resultsEl.hidden = false;
      }
    }

    filterRoot.addEventListener('click', function (e) {
      var chip = e.target.closest ? e.target.closest('.chip') : null;
      if (!chip) return;
      var tag = chip.getAttribute('data-tag') || '';
      setActiveChip(tag);
      if (!tag) { resetFilter(); return; }

      if (statusText) statusText.textContent = '#' + tag + ' · 加载中…';
      if (statusEl) statusEl.hidden = false;

      SB.loadData().then(function (data) {
        var items = data.filter(function (item) { return item.tags.indexOf(tag) >= 0; });
        renderFilter(items, tag);
      }).catch(function () {
        if (statusText) statusText.textContent = '加载搜索数据失败，请刷新页面重试';
      });
    });

    if (clearBtn) clearBtn.addEventListener('click', resetFilter);
  }

  // ---------------------------------------------------------------
  // 命令面板（Cmd/Ctrl + K）
  // ---------------------------------------------------------------
  var palette = document.getElementById('palette');
  var paletteInput = document.getElementById('palette-input');
  var paletteGroups = document.getElementById('palette-groups');
  var paletteEmpty = document.getElementById('palette-empty');
  var paletteTrigger = document.getElementById('cmd-trigger');

  var entries = [];
  var activeIndex = 0;
  var lastFocused = null;

  function baseCommands() {
    var r = SB.root;
    return [
      { title: '首页', sub: '~/severus', run: function () { window.location.href = r; } },
      { title: '归档', sub: '~/severus/blog/archives', run: function () { window.location.href = r + 'archives/'; } },
      { title: '标签', sub: '~/severus/blog/tags', run: function () { window.location.href = r + 'tags/'; } },
      { title: '搜索页', sub: '~/severus/blog/search', run: function () { window.location.href = r + 'search/'; } },
      { title: '关于', sub: '~/severus/about', run: function () { window.location.href = r + 'about/'; } },
      { title: '复制当前链接', sub: window.location.pathname, run: copyCurrentUrl },
      { title: '切换明暗主题', sub: 'dark / light', run: function () {
          var btn = document.getElementById('theme-toggle');
          if (btn) btn.click();
        } },
      { title: '回到顶部', sub: 'scroll to top', run: function () {
          window.scrollTo({ top: 0, behavior: SB.reducedMotion ? 'auto' : 'smooth' });
        } }
    ];
  }

  function copyCurrentUrl() {
    var url = window.location.href;
    var done = function () { flashInput('链接已复制'); };
    var fail = function () { flashInput('复制失败'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done, fail);
    } else {
      try {
        var ta = document.createElement('textarea');
        ta.value = url;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        done();
      } catch (e) { fail(); }
    }
  }

  function flashInput(text) {
    if (!paletteInput) return;
    var placeholder = paletteInput.getAttribute('placeholder');
    paletteInput.value = '';
    paletteInput.setAttribute('placeholder', text);
    setTimeout(function () { paletteInput.setAttribute('placeholder', placeholder); }, 1400);
  }

  function iconFor(kind) {
    if (kind === 'cmd') {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 17l6-5-6-5"/><path d="M12 19h8"/></svg>';
    }
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg>';
  }

  function buildGroups(query) {
    var q = String(query || '').trim();
    var groups = [];

    var cmds = baseCommands().filter(function (cmd) {
      return !q || SB.fuzzy(q, cmd.title + ' ' + cmd.sub) >= 0;
    });
    if (cmds.length) {
      groups.push({
        name: '命令',
        items: cmds.map(function (cmd) {
          return { kind: 'cmd', title: cmd.title, sub: cmd.sub, run: cmd.run };
        })
      });
    }

    var data = SB.data || [];
    if (q) {
      var hits = SB.search(q, 12);
      if (hits.length) {
        groups.push({
          name: '文章',
          items: hits.map(function (hit) {
            return {
              kind: 'post',
              title: hit.item.title,
              sub: (hit.item.date ? hit.item.date + ' · ' : '') + (hit.item.tags.length ? '#' + hit.item.tags.join(' #') : ''),
              url: hit.item.url
            };
          })
        });
      }
    } else {
      var recent = data.filter(function (item) { return !item.isPage; })
        .sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); })
        .slice(0, 6);
      if (recent.length) {
        groups.push({
          name: '最近文章',
          items: recent.map(function (item) {
            return {
              kind: 'post',
              title: item.title,
              sub: (item.date ? item.date + ' · ' : '') + (item.tags.length ? '#' + item.tags.join(' #') : ''),
              url: item.url
            };
          })
        });
      }
    }

    return groups;
  }

  function setActive(index) {
    if (!entries.length) return;
    if (index < 0) index = entries.length - 1;
    if (index >= entries.length) index = 0;
    activeIndex = index;
    entries.forEach(function (entry, i) {
      var on = i === activeIndex;
      entry.el.setAttribute('aria-selected', on ? 'true' : 'false');
      if (on && entry.el.scrollIntoView) {
        entry.el.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  function activate(index) {
    var entry = entries[index];
    if (!entry) return;
    var item = entry.item;
    closePalette();
    if (item.kind === 'cmd' && item.run) {
      item.run();
    } else if (item.url) {
      window.location.href = item.url;
    }
  }

  function paint(query) {
    var q = String(query || '').trim();
    var groups = buildGroups(q);
    paletteGroups.innerHTML = '';
    entries = [];

    groups.forEach(function (group) {
      var head = document.createElement('div');
      head.className = 'palette__group';
      head.textContent = group.name;
      paletteGroups.appendChild(head);

      var ul = document.createElement('ul');
      ul.className = 'palette__list';
      ul.setAttribute('role', 'listbox');

      group.items.forEach(function (item) {
        var li = document.createElement('li');
        li.className = 'palette__item';
        li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', 'false');
        li.innerHTML =
          '<span class="palette__item-icon">' + iconFor(item.kind) + '</span>' +
          '<span class="palette__item-main">' +
            '<span class="palette__item-title">' + (q ? SB.highlight(item.title, q) : SB.escapeHtml(item.title)) + '</span>' +
            '<span class="palette__item-sub">' + SB.escapeHtml(item.sub || '') + '</span>' +
          '</span>';

        var entry = { el: li, item: item };
        entries.push(entry);

        li.addEventListener('click', function () {
          activate(entries.indexOf(entry));
        });
        li.addEventListener('mouseenter', function () {
          setActive(entries.indexOf(entry));
        });

        ul.appendChild(li);
      });

      paletteGroups.appendChild(ul);
    });

    if (paletteEmpty) paletteEmpty.hidden = entries.length > 0;
    setActive(0);
  }

  function openPalette() {
    if (!palette) return;
    if (!palette.hidden) return;
    lastFocused = document.activeElement;
    palette.hidden = false;
    document.body.style.overflow = 'hidden';
    if (paletteInput) {
      paletteInput.value = '';
      paletteInput.focus();
    }
    paint('');
    SB.loadData().then(function () {
      if (!palette.hidden) paint(paletteInput ? paletteInput.value : '');
    }).catch(function () {});
  }

  function closePalette() {
    if (!palette || palette.hidden) return;
    palette.hidden = true;
    document.body.style.overflow = '';
    if (lastFocused && lastFocused.focus) lastFocused.focus();
  }

  if (palette) {
    if (paletteTrigger) paletteTrigger.addEventListener('click', openPalette);

    palette.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('[data-palette-close]')) closePalette();
    });

    if (paletteInput) {
      paletteInput.addEventListener('input', function () {
        paint(paletteInput.value);
      });
      paletteInput.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown') { e.preventDefault(); setActive(activeIndex + 1); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(activeIndex - 1); }
        else if (e.key === 'Enter') { e.preventDefault(); activate(activeIndex); }
        else if (e.key === 'Escape') { e.preventDefault(); closePalette(); }
      });
    }

    document.addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        if (palette.hidden) openPalette(); else closePalette();
      }
    });
  }

  // ---------------------------------------------------------------
  // /search/ 页面
  // ---------------------------------------------------------------
  var searchInput = document.getElementById('search-input');
  if (searchInput) {
    var resultList = document.getElementById('search-result__list');
    var resultNotice = document.getElementById('search-result__notice');

    function renderSearch(query) {
      var q = String(query || '').trim();
      if (!q) {
        if (resultList) resultList.innerHTML = '';
        if (resultNotice) resultNotice.textContent = '输入关键字开始搜索';
        return;
      }

      SB.loadData().then(function () {
        var hits = SB.search(q, 30);
        if (resultNotice) {
          resultNotice.textContent = hits.length
            ? '找到 ' + hits.length + ' 篇相关内容'
            : '没有找到与「' + q + '」相关的内容';
        }
        if (!resultList) return;

        resultList.innerHTML = hits.map(function (hit) {
          var item = hit.item;
          var tags = item.tagLinks.map(function (pair) {
            var name = Array.isArray(pair) ? pair[0] : pair;
            var url = Array.isArray(pair) ? pair[1] : '';
            return '<a class="tag" href="' + SB.escapeHtml(url) + '">#' + SB.escapeHtml(name) + '</a>';
          }).join('');

          return '<a class="search-result__item" href="' + SB.escapeHtml(item.url) + '">' +
            '<h2 class="search-result__title">' + SB.highlight(item.title, q) + '</h2>' +
            '<div class="search-result__meta">' +
              '<span>' + SB.escapeHtml(item.date) + '</span>' +
              '<span>约 ' + SB.escapeHtml(item.readingTime) + ' 分钟</span>' +
              '<span>' + SB.escapeHtml(item.wordCount) + ' 字</span>' +
            '</div>' +
            '<div class="search-result__content">' + SB.highlight(item.excerpt, q) + '</div>' +
            '<div class="entry__tags" style="margin-top: .6rem">' + tags + '</div>' +
          '</a>';
        }).join('');
      }).catch(function () {
        if (resultNotice) resultNotice.textContent = '加载搜索数据失败，请刷新页面重试';
      });
    }

    var debounced = SB.debounce(function () { renderSearch(searchInput.value); }, 180);
    searchInput.addEventListener('input', debounced);

    var match = /[?&]q=([^&#]*)/.exec(window.location.search);
    if (match) {
      try { searchInput.value = decodeURIComponent(match[1].replace(/\+/g, ' ')); } catch (e) { searchInput.value = match[1]; }
      renderSearch(searchInput.value);
    } else {
      renderSearch('');
    }
  }
})(window, document);
