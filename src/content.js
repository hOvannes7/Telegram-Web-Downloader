/*
 * Точка входа: следит за DOM web.telegram.org (версии /a/ и /k/) и добавляет
 *   • кнопку «Скачать» на фото и видео в чате;
 *   • кнопку «Скачать» в просмотрщике медиа (Web A);
 *   • кнопку «Скачать историю» в просмотрщике историй;
 *   • кнопку «Скачать весь пак» в окне набора стикеров / эмодзи.
 * Отдельных кнопок на стикерах и эмодзи нет — они качаются только целым паком.
 */
(() => {
  const T = (self.__TVD = self.__TVD || {});
  if (T.started) return;
  T.started = true;

  const { ui, dl } = T;

  /* ---------- Что за версия Telegram Web ---------- */
  const version = () =>
    location.pathname.startsWith('/a/') ? 'a' : location.pathname.startsWith('/k/') ? 'k' : null;

  function chatName() {
    try {
      if (version() === 'a') return document.querySelector('.ChatInfo').children[1].innerText.split('\n')[0];
      return document.querySelectorAll('.top')[0].children[0].innerText;
    } catch (_) {
      return 'telegram';
    }
  }

  /* ---------- Что НЕ считается медиа ---------- */
  // Эмодзи, стикеры, реакции, аватарки: для них одиночных кнопок нет.
  const NOT_MEDIA = [
    '.CustomEmoji', '.custom-emoji', 'custom-emoji-element', '.emoji', '.Emoji', '.emoji-status',
    '.EmojiButton', '.EmojiPicker', '.StickerPicker', '.StickerButton', '.Sticker', '.AnimatedSticker',
    '.sticker', '.sticker-media', '.media-sticker', '.media-sticker-wrapper', '.sticker-set-sticker',
    '.StickerSetModal', '.popup-stickers', '.reaction-block', '.Reactions', '.ReactionStaticEmoji',
    '.Avatar', '.avatar', '.avatar-photo', '.MediaViewerContent',
    // Просмотрщик историй: для него своя кнопка (см. syncStoryButton)
    '#StoryViewer', '.StoryViewer', '[class*="StoryViewer"]', '.stories-viewer', '[class*="stories-viewer"]',
  ].join(',');

  const PACK_MODAL = '.StickerSetModal, .popup-stickers';
  // Полноэкранные слои, которые точно НЕ истории: просмотрщик медиа, модальные окна, наши карточки
  const NOT_STORY_OVERLAY = '#MediaViewer, .media-viewer-whole, .Modal, .modal, .popup, .tvd-stack, ' + PACK_MODAL;
  const STORY_ROOT = '#StoryViewer, .StoryViewer, [class*="StoryViewer"], .stories-viewer, [class*="stories-viewer"]';

  // Классы родителей-контейнеров, в которых картинки качать не нужно (как в оригинале).
  const IMAGE_HOST_SKIP = [
    'tvd-added', 'animated-super', 'dialog-subtitle-span', 'reply-content', 'reaction-block', 'peer-title',
    'row-clickable', 'Avatar', 'bubbles-group-avatar-container', 'MenuItem', 'title', 'last-message',
    'translatable-message',
  ];

  const MIN_SIZE = 100; // меньше — это эмодзи/иконка, а не фото

  const seen = new WeakSet();

  function hostFor(el) {
    if (version() === 'a') {
      const parent = el.offsetParent;
      const outer = parent && parent.offsetParent;
      if (!outer) return null;
      return outer.classList.contains('messages-layout') || outer.classList.contains('Transition')
        ? el.parentElement
        : outer;
    }
    return el.offsetParent;
  }

  function attachButton(host, el, kind) {
    const rect = el.getBoundingClientRect();
    const compact = rect.width < 260 || host.classList.contains('RoundVideo');
    let busy = false;

    const btn = ui.createInlineButton({
      compact,
      onClick: () => {
        if (busy) return;
        busy = true;
        setTimeout(() => { busy = false; }, 800); // защита от двойного клика
        const src = el.currentSrc || el.src;
        if (!src) return;
        if (kind === 'video') dl.downloadVideo(src, chatName());
        else dl.downloadImage(src, chatName());
      },
    });

    host.prepend(btn);
    host.classList.add('tvd-added', 'tvd-host');
  }

  /* ---------- Видео и фото в чате ---------- */
  function processVideo(el) {
    if (seen.has(el)) return;
    if (el.closest(NOT_MEDIA)) { seen.add(el); return; }
    if (storyRoot && storyRoot.contains(el)) return;

    const rect = el.getBoundingClientRect();
    if (!rect.width || !(el.currentSrc || el.src)) return; // ещё не готов — проверим позже
    if (Math.max(rect.width, rect.height) < MIN_SIZE) { seen.add(el); return; }

    const host = hostFor(el);
    if (!host) return;
    if (host.classList.contains('tvd-added')) { seen.add(el); return; }

    attachButton(host, el, 'video');
    seen.add(el);
  }

  function processImage(el) {
    if (seen.has(el)) return;
    if (el.closest(NOT_MEDIA)) { seen.add(el); return; }
    if (storyRoot && storyRoot.contains(el)) return;

    const rect = el.getBoundingClientRect();
    if (!rect.width || !el.src) return;
    if (Math.max(rect.width, rect.height) < MIN_SIZE) { seen.add(el); return; }

    const host = el.parentElement && el.parentElement.parentElement;
    if (!host) return;
    if (IMAGE_HOST_SKIP.some((c) => host.classList.contains(c))) { seen.add(el); return; }
    if (version() === 'k' && el.parentElement.childElementCount !== 1) { seen.add(el); return; }

    attachButton(host, el, 'image');
    seen.add(el);
  }

  /* ---------- Просмотрщик медиа (Web A) ---------- */
  function syncViewerButton() {
    const slide = document.querySelector('#MediaViewer .MediaViewerSlide--active');
    const actions = document.querySelector('#MediaViewer .MediaViewerActions');
    if (!slide || !actions) return;

    const ours = actions.querySelector('button.tvd-viewer-btn');
    const native = [...actions.querySelectorAll('button')].some(
      (b) => b !== ours && /download|скачать/i.test(b.title || b.getAttribute('aria-label') || '')
    );
    if (native) { ours?.remove(); return; } // у Telegram уже есть своя кнопка
    if (ours) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'Button smaller translucent-white round tvd-viewer-btn';
    btn.title = T.t('download');
    btn.setAttribute('aria-label', T.t('download'));
    btn.append(ui.icon('download', 20, 2.4));
    // Источник читаем в момент клика — слайд к тому времени может смениться
    btn.addEventListener('click', () => {
      const active = document.querySelector('#MediaViewer .MediaViewerSlide--active');
      const video = active?.querySelector('.MediaViewerContent > .VideoPlayer video');
      const image = active?.querySelector('.MediaViewerContent > div > img');
      if (video && (video.currentSrc || video.src)) dl.downloadVideo(video.currentSrc || video.src, chatName());
      else if (image?.src) dl.downloadImage(image.src, chatName());
    });
    actions.prepend(btn);
  }

  /* ---------- Истории ---------- */
  /**
   * Находит медиа текущей истории. В просмотрщике одновременно лежат соседние
   * истории (сбоку, уменьшенные), аватарки и значки — выбираем самый «главный» элемент:
   * крупный, видимый, ближе всего к центру экрана; видео важнее картинки-заглушки.
   */
  function findStoryMedia(root) {
    const vw = window.innerWidth, vh = window.innerHeight;
    const cx = vw / 2, cy = vh / 2;
    let best = null;
    let bestScore = 0;

    for (const el of root.querySelectorAll('video, img')) {
      const src = el.currentSrc || el.src;
      if (!src) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 200 || r.height < 200) continue; // аватарки, реакции, иконки
      if (r.right <= 0 || r.left >= vw || r.bottom <= 0 || r.top >= vh) continue;
      const st = getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) === 0) continue;

      const visibleW = Math.min(r.right, vw) - Math.max(r.left, 0);
      const visibleH = Math.min(r.bottom, vh) - Math.max(r.top, 0);
      const centered = r.left <= cx && r.right >= cx && r.top <= cy && r.bottom >= cy;
      let score = visibleW * visibleH * (centered ? 4 : 1);
      if (el.tagName === 'VIDEO') score *= 1.5;
      if (src.startsWith('data:')) score *= 0.1; // размытая заглушка
      if (score > bestScore) { best = el; bestScore = score; }
    }
    return best;
  }

  /**
   * Ищем просмотрщик историй не по названию классов (в Web A они хешированные),
   * а по признакам: полноэкранный слой position:fixed, внутри которого лежит крупное медиа.
   * Обычный просмотрщик медиа (#MediaViewer) в расчёт не берём — у него своя кнопка.
   */
  function fixedOverlayOf(el) {
    let node = el.parentElement;
    for (let i = 0; node && node !== document.body && i < 30; i++, node = node.parentElement) {
      if (getComputedStyle(node).position !== 'fixed') continue;
      const r = node.getBoundingClientRect();
      if (r.width >= window.innerWidth * 0.8 && r.height >= window.innerHeight * 0.8) return node;
    }
    return null;
  }

  function findStoryRoot() {
    // 1) По известным названиям (если Telegram их не прячет)
    for (const named of document.querySelectorAll(STORY_ROOT)) {
      if (findStoryMedia(named)) return named;
    }
    // 2) По признакам: крупное медиа внутри полноэкранного fixed-слоя
    for (const el of document.querySelectorAll('video, img')) {
      if (el.offsetWidth < 200 || el.offsetHeight < 200) continue;
      const overlay = fixedOverlayOf(el);
      if (!overlay || overlay.matches(NOT_STORY_OVERLAY) || overlay.closest(NOT_STORY_OVERLAY)) continue;
      if (overlay.querySelector('.tvd-stack')) continue;
      if (findStoryMedia(overlay)) return overlay;
    }
    return null;
  }

  let storyRoot = null;
  let storyTimer = null;

  /**
   * Кнопка лежит прямо на истории (правый верхний угол, ниже шапки с именем и кнопками плеера),
   * поэтому её видно без поиска по экрану. Позицию пересчитываем: история может смениться,
   * окно — изменить размер, а соседние слайды анимируются.
   */
  function positionStoryButton(btn) {
    const root = storyRoot;
    const media = root && findStoryMedia(root);
    if (!media) return;
    const r = media.getBoundingClientRect();
    const size = btn.offsetWidth || 40;
    const margin = 14;
    const headerOffset = 92; // имя автора, время, play / звук / меню
    const left = Math.min(Math.max(r.right - size - margin, 8), window.innerWidth - size - 8);
    const top = Math.min(Math.max(r.top + headerOffset, 8), window.innerHeight - size - 8);
    btn.style.left = `${Math.round(left)}px`;
    btn.style.top = `${Math.round(top)}px`;
    btn.style.right = 'auto';
    btn.classList.add('tvd-placed');
  }

  function removeStoryButton() {
    clearInterval(storyTimer);
    storyTimer = null;
    document.querySelector('.tvd-story-btn')?.remove();
  }

  function syncStoryButton() {
    storyRoot = findStoryRoot();
    const existing = document.querySelector('.tvd-story-btn');
    if (!storyRoot) { if (existing) removeStoryButton(); return; }
    if (existing) { positionStoryButton(existing); return; }

    const btn = ui.createStoryButton({
      onClick: () => {
        // Корень и медиа определяем заново в момент клика: слайд мог смениться
        const root = findStoryRoot() || storyRoot;
        const media = root && findStoryMedia(root);
        if (!media) {
          const card = ui.createCard({ kind: 'image', title: T.t('downloadStory') });
          card.fail(T.t('storyNotFound'));
          return;
        }
        const src = media.currentSrc || media.src;
        if (media.tagName === 'VIDEO') dl.downloadVideo(src, 'telegram-story');
        else dl.downloadImage(src, 'telegram-story');
      },
    });
    document.body.append(btn);
    positionStoryButton(btn);
    storyTimer = setInterval(() => {
      const el = document.querySelector('.tvd-story-btn');
      if (el) positionStoryButton(el); else { clearInterval(storyTimer); storyTimer = null; }
    }, 250);
  }

  /** Для отладки: в консоли страницы выполните __TVD.debug() и пришлите результат. */
  T.debug = () => {
    const describe = (n) =>
      `${n.tagName.toLowerCase()}${n.id ? '#' + n.id : ''}${n.className && typeof n.className === 'string' ? '.' + n.className.trim().split(/\s+/).join('.') : ''}`;
    const overlays = [...document.querySelectorAll('body *')]
      .filter((n) => {
        if (getComputedStyle(n).position !== 'fixed') return false;
        const r = n.getBoundingClientRect();
        return r.width >= window.innerWidth * 0.8 && r.height >= window.innerHeight * 0.8;
      })
      .map((n) => ({
        element: describe(n),
        media: [...n.querySelectorAll('video, img')]
          .filter((m) => m.offsetWidth >= 100)
          .map((m) => `${describe(m)} ${m.offsetWidth}x${m.offsetHeight} ${(m.currentSrc || m.src || '').slice(0, 40)}`),
      }));
    const root = findStoryRoot();
    const out = {
      version: version(),
      storyRoot: root ? describe(root) : null,
      storyMedia: root && findStoryMedia(root) ? describe(findStoryMedia(root)) : null,
      fullscreenOverlays: overlays,
    };
    console.log(JSON.stringify(out, null, 2));
    return out;
  };

  /* ---------- Окно набора стикеров / эмодзи ---------- */
  function syncPackModals() {
    for (const modal of document.querySelectorAll(PACK_MODAL)) {
      if (modal.dataset.tvdPack) continue;
      modal.dataset.tvdPack = '1';

      const btn = ui.createPackButton({ onClick: () => T.pack.downloadPack(modal) });
      const header = modal.querySelector('.modal-header, .popup-header');
      if (header) {
        header.append(btn);
      } else {
        btn.classList.add('tvd-floating');
        (modal.querySelector('.modal-dialog, .popup-container') || modal).append(btn);
      }
    }
  }

  /* ---------- Основной цикл ---------- */
  function scan() {
    if (!version()) return;
    syncStoryButton(); // первым: определяет storyRoot, который учитывают обычные кнопки
    document.querySelectorAll('video').forEach(processVideo);
    document.querySelectorAll('img').forEach(processImage);
    syncViewerButton();
    syncPackModals();
  }

  let timer = null;
  const schedule = () => {
    if (timer) return;
    timer = setTimeout(() => { timer = null; scan(); }, 250);
  };

  new MutationObserver(schedule).observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['src'],
  });
  scan();
})();
