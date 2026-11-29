/* UI: иконки, кнопки и карточки прогресса. Без innerHTML (совместимо с Trusted Types). */
(() => {
  const T = (self.__TVD = self.__TVD || {});
  const SVG_NS = 'http://www.w3.org/2000/svg';

  /* ---------- Иконки ---------- */
  const ICONS = {
    download: [['path', { d: 'M12 4v10' }], ['path', { d: 'm7.5 10.5 4.5 4.5 4.5-4.5' }], ['path', { d: 'M5 19h14' }]],
    video: [['rect', { x: 3, y: 6, width: 13, height: 12, rx: 3 }], ['path', { d: 'm16 10.5 5-3v9l-5-3' }]],
    image: [
      ['rect', { x: 3.5, y: 4.5, width: 17, height: 15, rx: 3 }],
      ['circle', { cx: 9, cy: 10, r: 1.6 }],
      ['path', { d: 'm4 17 5-4.5 3.5 3L15 13.5l5 4.5' }],
    ],
    pack: [
      ['path', { d: 'm12 3 8.5 4.5L12 12 3.5 7.5 12 3Z' }],
      ['path', { d: 'm3.5 12 8.5 4.5 8.5-4.5' }],
      ['path', { d: 'm3.5 16.5 8.5 4.5 8.5-4.5' }],
    ],
    check: [['path', { d: 'm5 12.5 4.5 4.5L19 7.5' }]],
    x: [['path', { d: 'M6 6l12 12M18 6 6 18' }]],
    retry: [['path', { d: 'M4 12a8 8 0 1 0 2.6-5.9' }], ['path', { d: 'M4 4v4.5h4.5' }]],
  };

  function svgEl(tag, attrs = {}) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    return node;
  }

  function icon(name, size = 18, strokeWidth = 2) {
    const svg = svgEl('svg', {
      class: 'tvd-ic',
      width: size,
      height: size,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': strokeWidth,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    });
    for (const [tag, attrs] of ICONS[name]) svg.append(svgEl(tag, attrs));
    return svg;
  }

  function h(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  /* ---------- Форматирование ---------- */
  function formatBytes(n) {
    if (!Number.isFinite(n)) return '';
    const units = ['B', 'KB', 'MB', 'GB'];
    let i = 0;
    while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
    return `${n >= 100 || i === 0 ? Math.round(n) : n.toFixed(1)} ${units[i]}`;
  }

  function formatEta(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '';
    sec = Math.round(sec);
    if (sec < 60) return `${Math.max(sec, 1)} ${T.t('sec')}`;
    if (sec < 3600) return `${Math.floor(sec / 60)} ${T.t('min')} ${sec % 60} ${T.t('sec')}`;
    return `${Math.floor(sec / 3600)} ${T.t('hour')} ${Math.floor((sec % 3600) / 60)} ${T.t('min')}`;
  }

  /* ---------- Кнопки внутри чата ---------- */
  /** Плавающая кнопка «Скачать» поверх фото/видео. */
  function createInlineButton({ compact, onClick }) {
    const btn = h('button', 'tvd-btn' + (compact ? ' tvd-compact' : ''));
    btn.type = 'button';
    btn.title = T.t('download');
    btn.setAttribute('aria-label', T.t('download'));
    btn.append(icon('download', 16, 2.4));
    if (!compact) btn.append(h('span', 'tvd-btn-label', T.t('download')));
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onClick(btn);
    });
    return btn;
  }

  /** Кнопка «Скачать весь пак» для окна набора стикеров / эмодзи. */
  function createPackButton({ onClick }) {
    const btn = h('button', 'tvd-pack-btn');
    btn.type = 'button';
    btn.title = T.t('downloadPack');
    btn.append(icon('pack', 17, 2.2), h('span', 'tvd-btn-label', T.t('downloadPack')));
    btn.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (btn.disabled) return;
      btn.disabled = true;
      btn.classList.add('tvd-busy');
      try { await onClick(btn); } finally {
        btn.disabled = false;
        btn.classList.remove('tvd-busy');
      }
    });
    return btn;
  }

  /** Круглая кнопка «Скачать историю», закреплённая в углу экрана просмотрщика историй. */
  function createStoryButton({ onClick }) {
    const btn = h('button', 'tvd-story-btn');
    btn.type = 'button';
    btn.title = T.t('downloadStory');
    btn.setAttribute('aria-label', T.t('downloadStory'));
    btn.append(icon('download', 20, 2.3));
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onClick(btn);
    });
    // Клики и нажатия не должны ставить историю на паузу / листать её
    for (const type of ['mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart', 'touchend']) {
      btn.addEventListener(type, (e) => e.stopPropagation());
    }
    return btn;
  }

  /* ---------- Карточки прогресса ---------- */
  const RING_R = 19;
  const RING_C = 2 * Math.PI * RING_R;
  let uid = 0;

  function getStack() {
    let stack = document.getElementById('tvd-stack');
    if (!stack) {
      stack = h('div', 'tvd-stack');
      stack.id = 'tvd-stack';
      stack.setAttribute('aria-live', 'polite');
      document.body.append(stack);
    }
    return stack;
  }

  /**
   * Карточка загрузки с круговым индикатором.
   * @param {{kind: 'video'|'image'|'pack', title: string, onCancel?: Function, onRetry?: Function}} opts
   */
  function createCard({ kind = 'video', title = '', onCancel, onRetry }) {
    const id = ++uid;
    const root = h('div', 'tvd-card tvd-in');
    root.dataset.state = 'active';
    root.setAttribute('role', 'status');

    // Кольцо прогресса
    const ring = h('div', 'tvd-ring');
    const ringSvg = svgEl('svg', { viewBox: '0 0 44 44', class: 'tvd-ring-svg' });
    const grad = svgEl('linearGradient', { id: `tvd-grad-${id}`, x1: '0', y1: '0', x2: '1', y2: '1' });
    grad.append(svgEl('stop', { offset: '0', 'stop-color': '#5ac8ff' }), svgEl('stop', { offset: '1', 'stop-color': '#3390ec' }));
    const defs = svgEl('defs');
    defs.append(grad);
    const track = svgEl('circle', { class: 'tvd-ring-track', cx: 22, cy: 22, r: RING_R });
    const bar = svgEl('circle', {
      class: 'tvd-ring-bar',
      cx: 22, cy: 22, r: RING_R,
      stroke: `url(#tvd-grad-${id})`,
      'stroke-dasharray': RING_C.toFixed(2),
      'stroke-dashoffset': RING_C.toFixed(2),
    });
    ringSvg.append(defs, track, bar);
    const ringIcon = h('span', 'tvd-ring-icon');
    ringIcon.append(icon(kind, 18, 2));
    ring.append(ringSvg, ringIcon);

    // Текст
    const body = h('div', 'tvd-body');
    const titleEl = h('div', 'tvd-title', title);
    titleEl.title = title;
    const statusEl = h('div', 'tvd-status', T.t('preparing'));
    body.append(titleEl, statusEl);

    // Действия
    const actions = h('div', 'tvd-actions');
    const retryBtn = h('button', 'tvd-icon-btn tvd-retry');
    retryBtn.type = 'button';
    retryBtn.title = T.t('retry');
    retryBtn.setAttribute('aria-label', T.t('retry'));
    retryBtn.append(icon('retry', 15, 2.2));
    const closeBtn = h('button', 'tvd-icon-btn tvd-close');
    closeBtn.type = 'button';
    closeBtn.title = T.t('cancel');
    closeBtn.setAttribute('aria-label', T.t('cancel'));
    closeBtn.append(icon('x', 15, 2.4));
    actions.append(retryBtn, closeBtn);

    root.append(ring, body, actions);
    getStack().append(root);

    // ---- состояние ----
    let dismissTimer = null;
    let hovered = false;
    let removed = false;
    let meter = null;

    const setRing = (fraction) => {
      if (fraction == null) {
        root.classList.add('tvd-indeterminate');
        bar.style.strokeDashoffset = (RING_C * 0.72).toFixed(2);
      } else {
        root.classList.remove('tvd-indeterminate');
        bar.style.strokeDashoffset = (RING_C * (1 - Math.min(Math.max(fraction, 0), 1))).toFixed(2);
      }
    };

    // plain: обычный связный текст (для итоговых состояний), иначе — отдельные блоки
    const setStatus = (parts, plain = false) => {
      statusEl.replaceChildren();
      if (plain) {
        statusEl.append(document.createTextNode(parts.filter(Boolean).join(' · ')));
        return;
      }
      const list = parts.filter(Boolean);
      list.forEach((part, i) => {
        // Каждая часть — неразрывный блок; разделитель «приклеен» к предыдущей части
        const cell = h('span', 'tvd-part');
        cell.append(typeof part === 'string' ? document.createTextNode(part) : part);
        if (i < list.length - 1) cell.append(h('span', 'tvd-dot', '·'));
        statusEl.append(cell);
      });
    };

    const setIcon = (name, size = 18, sw = 2) => ringIcon.replaceChildren(icon(name, size, sw));

    const scheduleDismiss = (ms) => {
      clearTimeout(dismissTimer);
      dismissTimer = setTimeout(function tick() {
        if (hovered) { dismissTimer = setTimeout(tick, 1000); return; }
        api.remove();
      }, ms);
    };

    const setState = (state) => { root.dataset.state = state; };

    const api = {
      el: root,

      /** Возвращает карточку в состояние «идёт загрузка». */
      reset() {
        clearTimeout(dismissTimer);
        meter = null;
        setState('active');
        setIcon(kind, 18, 2);
        setRing(null);
        setStatus([T.t('preparing')]);
        closeBtn.title = T.t('cancel');
        closeBtn.setAttribute('aria-label', T.t('cancel'));
        retryBtn.hidden = true;
      },

      setTitle(text) { titleEl.textContent = text; titleEl.title = text; },

      /** Загрузка байтов: считает скорость и оставшееся время. */
      transfer(done, total) {
        const now = performance.now();
        if (!meter) meter = { t: now, b: done, speed: 0 };
        const dt = (now - meter.t) / 1000;
        if (dt >= 0.4) {
          const inst = (done - meter.b) / dt;
          meter.speed = meter.speed ? meter.speed * 0.7 + inst * 0.3 : inst;
          meter.t = now;
          meter.b = done;
        }
        const frac = total ? done / total : null;
        setRing(frac);
        const bold = h('b', 'tvd-pct', frac != null ? `${Math.floor(frac * 100)}%` : formatBytes(done));
        const size = total ? `${formatBytes(done)} / ${formatBytes(total)}` : null;
        const speed = meter.speed > 0 ? `${formatBytes(meter.speed)}/${T.t('sec')}` : null;
        const eta = total && meter.speed > 0 ? `${formatEta((total - done) / meter.speed)} ${T.t('left')}` : null;
        setStatus([bold, frac != null ? size : null, speed, eta]);
      },

      /** Прогресс по шагам (для паков): fraction 0..1 или null. */
      step(fraction, text) {
        setRing(fraction);
        const parts = [];
        if (fraction != null) parts.push(h('b', 'tvd-pct', `${Math.floor(fraction * 100)}%`));
        parts.push(text);
        setStatus(parts);
      },

      done(text) {
        clearTimeout(dismissTimer);
        setState('done');
        root.classList.remove('tvd-indeterminate');
        bar.style.strokeDashoffset = '0';
        setIcon('check', 20, 2.6);
        setStatus([T.t('saved'), text], true);
        closeBtn.title = T.t('close');
        closeBtn.setAttribute('aria-label', T.t('close'));
        scheduleDismiss(5000);
      },

      fail(text) {
        clearTimeout(dismissTimer);
        setState('error');
        root.classList.remove('tvd-indeterminate');
        bar.style.strokeDashoffset = '0';
        setIcon('x', 20, 2.6);
        setStatus([text || T.t('failed')], true);
        closeBtn.title = T.t('close');
        closeBtn.setAttribute('aria-label', T.t('close'));
        retryBtn.hidden = !onRetry;
      },

      cancelled() {
        clearTimeout(dismissTimer);
        setState('cancelled');
        root.classList.remove('tvd-indeterminate');
        setStatus([T.t('cancelled')], true);
        scheduleDismiss(1500);
      },

      remove() {
        if (removed) return;
        removed = true;
        clearTimeout(dismissTimer);
        root.classList.remove('tvd-in');
        root.classList.add('tvd-out');
        const kill = () => root.remove();
        root.addEventListener('animationend', (e) => { if (e.target === root) kill(); });
        setTimeout(kill, 400);
      },
    };

    closeBtn.addEventListener('click', () => {
      if (root.dataset.state === 'active') onCancel?.();
      else api.remove();
    });
    retryBtn.addEventListener('click', () => onRetry?.());
    root.addEventListener('mouseenter', () => { hovered = true; });
    root.addEventListener('mouseleave', () => { hovered = false; });
    root.addEventListener('animationend', (e) => { if (e.target === root) root.classList.remove('tvd-in'); });

    api.reset();
    return api;
  }

  T.ui = { icon, createInlineButton, createPackButton, createStoryButton, createCard, formatBytes };
})();
