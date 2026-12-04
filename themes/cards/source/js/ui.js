/*!
 * SeverusBlog — ui
 * 主题切换、移动端导航、阅读进度、目录高亮与抽屉、代码块增强、图片灯箱、返回顶部
 */
(function (window, document) {
  'use strict';

  var SB = window.SB || {};
  var rootEl = document.documentElement;

  // ---------------------------------------------------------------
  // 主题切换（默认暗色黑绿）
  // ---------------------------------------------------------------
  var SCHEME_KEY = 'sb-color-scheme';
  var themeToggle = document.getElementById('theme-toggle');

  function currentMode() {
    return rootEl.getAttribute('data-user-color-scheme') === 'light' ? 'light' : 'dark';
  }

  function syncThemeToggle() {
    if (themeToggle) themeToggle.setAttribute('aria-pressed', currentMode() === 'dark' ? 'true' : 'false');
  }

  if (themeToggle) {
    themeToggle.addEventListener('click', function () {
      var next = currentMode() === 'dark' ? 'light' : 'dark';
      rootEl.setAttribute('data-user-color-scheme', next);
      try { localStorage.setItem(SCHEME_KEY, next); } catch (e) {}
      syncThemeToggle();
    });
    syncThemeToggle();
  }

  // ---------------------------------------------------------------
  // 移动端导航
  // ---------------------------------------------------------------
  var navToggle = document.getElementById('nav-toggle');
  var nav = document.getElementById('site-nav');

  function closeNav() {
    if (!nav) return;
    nav.classList.remove('is-open');
    if (navToggle) navToggle.setAttribute('aria-expanded', 'false');
  }

  if (navToggle && nav) {
    navToggle.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('.site-nav__link')) closeNav();
    });
  }

  // ---------------------------------------------------------------
  // 阅读进度条
  // ---------------------------------------------------------------
  var progressBar = document.getElementById('reading-progress__bar');
  if (progressBar && SB.raf) {
    var updateProgress = SB.raf(function () {
      var doc = document.documentElement;
      var max = doc.scrollHeight - window.innerHeight;
      var ratio = max > 0 ? Math.min(1, Math.max(0, window.pageYOffset / max)) : 0;
      progressBar.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
    });
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress);
    updateProgress();
  }

  // ---------------------------------------------------------------
  // 返回顶部
  // ---------------------------------------------------------------
  var btt = document.getElementById('btt');
  if (btt) {
    if (SB.raf) {
      var updateBtt = SB.raf(function () {
        btt.classList.toggle('is-visible', window.pageYOffset > window.innerHeight * 0.6);
      });
      window.addEventListener('scroll', updateBtt, { passive: true });
      updateBtt();
    }
    btt.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: SB.reducedMotion ? 'auto' : 'smooth' });
    });
  }

  // ---------------------------------------------------------------
  // 目录：滚动高亮 + 移动端抽屉
  // ---------------------------------------------------------------
  var side = document.getElementById('post-side');
  var drawer = document.getElementById('toc-drawer');
  var fab = document.getElementById('toc-fab');

  function linksIn(scope) {
    if (!scope) return [];
    return Array.prototype.slice.call(scope.querySelectorAll('.toc-link'));
  }

  function allTocLinks() {
    return linksIn(side).concat(linksIn(drawer));
  }

  var headings = [];

  function collectHeadings() {
    var seen = {};
    headings = [];
    allTocLinks().forEach(function (link) {
      var href = link.getAttribute('href') || '';
      if (href.charAt(0) !== '#') return;
      var id;
      try { id = decodeURIComponent(href.slice(1)); } catch (e) { id = href.slice(1); }
      if (seen[id]) return;
      var el = document.getElementById(id);
      if (!el) return;
      seen[id] = true;
      headings.push({ id: id, el: el });
    });
    headings.sort(function (a, b) {
      return (a.el.getBoundingClientRect().top + window.pageYOffset) -
             (b.el.getBoundingClientRect().top + window.pageYOffset);
    });
  }

  function setActiveHeading(id) {
    allTocLinks().forEach(function (link) {
      var href = link.getAttribute('href') || '';
      var target;
      try { target = decodeURIComponent(href.slice(1)); } catch (e) { target = href.slice(1); }
      link.classList.toggle('is-active', target === id);
    });
  }

  if (side || drawer) {
    collectHeadings();
    if (SB.raf && headings.length) {
      var spy = SB.raf(function () {
        var offset = window.pageYOffset + 120;
        var current = headings[0].id;
        for (var i = 0; i < headings.length; i++) {
          var top = headings[i].el.getBoundingClientRect().top + window.pageYOffset;
          if (top <= offset) current = headings[i].id; else break;
        }
        setActiveHeading(current);
      });
      window.addEventListener('scroll', spy, { passive: true });
      window.addEventListener('resize', spy);
      spy();
    }
  }

  function openDrawer() {
    if (!drawer) return;
    drawer.hidden = false;
    if (fab) fab.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    var closeBtn = drawer.querySelector('[data-toc-close]');
    if (closeBtn) closeBtn.focus();
  }

  function closeDrawer(restoreFocus) {
    if (!drawer || drawer.hidden) return;
    drawer.hidden = true;
    if (fab) fab.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
    if (restoreFocus && fab) fab.focus();
  }

  if (fab) fab.addEventListener('click', openDrawer);
  if (drawer) {
    drawer.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('[data-toc-close]')) {
        closeDrawer(true);
        return;
      }
      if (e.target.closest && e.target.closest('.toc-link')) closeDrawer(false);
    });
  }

  // ---------------------------------------------------------------
  // 代码块：终端窗口条 + 语言标识 + 文件名 + 一键复制
  // ---------------------------------------------------------------
  function copyText(text, onDone, onFail) {
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) onDone(); else onFail();
      } catch (e) {
        onFail();
      }
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(onDone, fallback);
    } else {
      fallback();
    }
  }

  function codeTextOf(figure) {
    var code = figure.querySelector('td.code pre') || figure.querySelector('pre');
    if (!code) return '';
    return code.innerText || code.textContent || '';
  }

  var figures = document.querySelectorAll('.prose figure.highlight');
  Array.prototype.forEach.call(figures, function (figure) {
    if (figure.querySelector('.code-head')) return;

    var cls = figure.className || '';
    var lang = figure.getAttribute('data-lang') || String(cls).replace('highlight', '').trim().split(/\s+/)[0] || '';
    var file = figure.getAttribute('data-filename') || '';

    var head = document.createElement('div');
    head.className = 'code-head';
    head.innerHTML =
      '<span class="code-head__dots" aria-hidden="true"><i></i><i></i><i></i></span>' +
      (lang ? '<span class="code-head__lang">' + SB.escapeHtml(lang) + '</span>' : '') +
      (file ? '<span class="code-head__file">' + SB.escapeHtml(file) + '</span>' : '') +
      '<button class="code-copy" type="button" aria-label="复制代码">复制</button>';

    figure.insertBefore(head, figure.firstChild);

    var btn = head.querySelector('.code-copy');
    btn.addEventListener('click', function () {
      var text = codeTextOf(figure);
      copyText(text, function () {
        btn.textContent = '已复制';
        btn.classList.add('is-copied');
        setTimeout(function () {
          btn.textContent = '复制';
          btn.classList.remove('is-copied');
        }, 1600);
      }, function () {
        btn.textContent = '复制失败';
        setTimeout(function () { btn.textContent = '复制'; }, 1600);
      });
    });
  });

  // ---------------------------------------------------------------
  // 图片灯箱
  // ---------------------------------------------------------------
  var lightbox = document.getElementById('lightbox');
  var lightboxImg = document.getElementById('lightbox-img');
  var lightboxCap = document.getElementById('lightbox-cap');
  var lastImage = null;

  function openLightbox(img) {
    if (!lightbox) return;
    lastImage = img;
    lightboxImg.src = img.currentSrc || img.src;
    lightboxImg.alt = img.alt || '';
    lightboxCap.textContent = img.alt || '';
    lightbox.hidden = false;
    document.body.style.overflow = 'hidden';
    var closeBtn = lightbox.querySelector('.lightbox__close');
    if (closeBtn) closeBtn.focus();
  }

  function closeLightbox() {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    document.body.style.overflow = '';
    if (lastImage) lastImage.focus();
  }

  document.addEventListener('click', function (e) {
    if (!e.target || !e.target.closest) return;

    if (e.target.closest('[data-lightbox-close]')) {
      closeLightbox();
      return;
    }

    var img = e.target.closest('.prose img');
    if (img && !e.target.closest('a')) {
      e.preventDefault();
      openLightbox(img);
    }
  });

  // ---------------------------------------------------------------
  // 全局 Esc
  // ---------------------------------------------------------------
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (lightbox && !lightbox.hidden) { closeLightbox(); return; }
    if (drawer && !drawer.hidden) { closeDrawer(true); return; }
    closeNav();
  });
})(window, document);
