/* ============================================================================
 * deck-core.js · 网页 deck 通用骨架
 * ----------------------------------------------------------------------------
 * 用法：在 HTML 里引入，然后
 *   Deck.init({ slides: '.slide', onChange: (i, el) => {} })
 *
 * 提供：翻页、进度条、总览、讲稿、键盘/滚轮/触屏
 * 不含任何视觉样式，样式由使用方提供。
 * ==========================================================================*/
(function (global) {
  'use strict';

  var Deck = {
    slides: [],
    idx: 0,
    opts: {},
    _wheelLock: 0,
    _touchX: 0,

    init: function (options) {
      var o = options || {};
      this.opts = o;

      var sel = o.slides || '.slide';
      this.slides = Array.prototype.slice.call(document.querySelectorAll(sel));
      if (!this.slides.length) {
        console.warn('[Deck] 没有找到 slide，选择器：' + sel);
        return this;
      }

      this._bindKeys();
      this._bindWheel();
      this._bindTouch();
      this._bindResize();
      this._buildOverview();
      this.show(0);

      return this;
    },

    /* --------------------------------------------------------------------
     * 翻页
     * ---------------------------------------------------------------- */
    show: function (n) {
      n = Math.max(0, Math.min(this.slides.length - 1, n));
      var prev = this.idx;

      this.slides.forEach(function (s, i) {
        s.classList.toggle('on', i === n);
      });
      this.idx = n;

      var el = this.slides[n];

      /* 进度条 */
      var bar = document.getElementById('bar');
      if (bar) {
        bar.style.width = ((n + 1) / this.slides.length * 100) + '%';
      }

      /* 讲稿 */
      var sp = document.getElementById('sp-n');
      if (sp) {
        sp.textContent = el.getAttribute('data-note') || '';
      }

      /* 提示淡出 */
      var hint = document.getElementById('hint');
      if (hint && n > 0) hint.classList.add('gone');

      /* 回调：外部在这里切换 3D 场景 / 触发动画 */
      if (typeof this.opts.onChange === 'function') {
        try {
          this.opts.onChange(n, el, prev);
        } catch (e) {
          console.warn('[Deck] onChange 抛错：', e);
        }
      }

      return this;
    },

    next: function () { return this.show(this.idx + 1); },
    prev: function () { return this.show(this.idx - 1); },

    /* --------------------------------------------------------------------
     * 事件绑定
     * ---------------------------------------------------------------- */
    _bindKeys: function () {
      var self = this;
      global.addEventListener('keydown', function (e) {
        var k = e.key;

        if (k === 'ArrowRight' || k === 'ArrowDown' || k === ' ' ||
            k === 'PageDown' || k === 'Enter') {
          e.preventDefault();
          self.next();
        } else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp') {
          e.preventDefault();
          self.prev();
        } else if (k === 'Escape') {
          e.preventDefault();
          self.toggleOverview();
        } else if (k === 'p' || k === 'P') {
          var sp = document.getElementById('sp');
          if (sp) sp.classList.toggle('on');
        } else if (k === 'Home') {
          self.show(0);
        } else if (k === 'End') {
          self.show(self.slides.length - 1);
        } else if (/^[1-9]$/.test(k)) {
          self.show(parseInt(k, 10) - 1);
        }
      });
    },

    _bindWheel: function () {
      var self = this;
      /* 滚轮节流：太灵敏会一滑跳好几页 */
      var gap = this.opts.wheelGap || 900;

      global.addEventListener('wheel', function (e) {
        var now = Date.now();
        if (now - self._wheelLock < gap) return;
        if (Math.abs(e.deltaY) < 12) return;
        self._wheelLock = now;
        e.deltaY > 0 ? self.next() : self.prev();
      }, { passive: true });
    },

    _bindTouch: function () {
      var self = this;
      var threshold = this.opts.swipeThreshold || 50;

      global.addEventListener('touchstart', function (e) {
        self._touchX = e.touches[0].clientX;
      }, { passive: true });

      global.addEventListener('touchend', function (e) {
        var dx = e.changedTouches[0].clientX - self._touchX;
        if (Math.abs(dx) > threshold) {
          dx < 0 ? self.next() : self.prev();
        }
      }, { passive: true });
    },

    _bindResize: function () {
      var self = this;
      global.addEventListener('resize', function () {
        if (typeof self.opts.onResize === 'function') {
          self.opts.onResize();
        }
      });
    },

    /* --------------------------------------------------------------------
     * 总览
     * ---------------------------------------------------------------- */
    _buildOverview: function () {
      var ov = document.getElementById('ov');
      if (!ov) return;
      var self = this;

      this.slides.forEach(function (s, i) {
        var c = document.createElement('div');
        c.className = 'ov-c';

        /* 取第一个有内容的标题 */
        var t = s.querySelector('.cv-title, .poem-line, .dk-head, .end-head, h1, h2');
        var label = t ? t.textContent.trim().slice(0, 9) : '·';

        c.innerHTML = label + '<b>' + String(i + 1).padStart(2, '0') + '</b>';
        c.addEventListener('click', function () {
          self.show(i);
          ov.classList.remove('on');
        });
        ov.appendChild(c);
      });
    },

    toggleOverview: function () {
      var ov = document.getElementById('ov');
      if (!ov) return;
      ov.classList.toggle('on');

      var cur = this.idx;
      Array.prototype.forEach.call(ov.children, function (c, i) {
        c.classList.toggle('cur', i === cur);
      });
    }
  };

  global.Deck = Deck;

})(window);
