/*
 * Точка входа: следит за DOM web.telegram.org (версии /a/ и /k/) и добавляет
 *   • кнопку «Скачать» на фото и видео в чате;
 *   • кнопку «Скачать» в просмотрщике медиа (Web A);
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
  ].join(',');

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

  /* ---------- Окно набора стикеров / эмодзи ---------- */
  const PACK_MODAL = '.StickerSetModal, .popup-stickers';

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
