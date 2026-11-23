/* Скачивание целого набора стикеров / кастомных эмодзи одним ZIP-файлом. */
(() => {
  const T = (self.__TVD = self.__TVD || {});

  /** Ячейка одного стикера в окне набора (Web A / Web K). */
  const CELL = '.StickerButton, .sticker-set-sticker, [data-sticker-id]';
  /** Элементы окна, из которых медиа не берём (шапка, подвал, кнопки). */
  const SKIP = '.modal-header, .popup-header, .modal-footer, .popup-footer, .Button, .btn-primary';

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const pad = (n, len) => String(n).padStart(len, '0');

  const shouldSkip = (node) => {
    const hit = node.closest(SKIP);
    return !!hit && !hit.matches(CELL) && !node.closest(CELL);
  };

  /** Определяем тип файла по сигнатуре — mime у blob: часто пустой. */
  function sniffExt(bytes) {
    const a = (...sig) => sig.every((b, i) => bytes[i] === b);
    if (a(0x52, 0x49, 0x46, 0x46) && bytes[8] === 0x57 && bytes[9] === 0x45) return 'webp';
    if (a(0x1a, 0x45, 0xdf, 0xa3)) return 'webm';
    if (a(0x89, 0x50, 0x4e, 0x47)) return 'png';
    if (a(0x47, 0x49, 0x46, 0x38)) return 'gif';
    if (a(0xff, 0xd8, 0xff)) return 'jpg';
    if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) return 'mp4';
    if (a(0x1f, 0x8b)) return 'tgs';
    return 'bin';
  }

  function findScroller(root) {
    let best = null;
    for (const el of root.querySelectorAll('*')) {
      if (el.scrollHeight > el.clientHeight + 8 && /(auto|scroll)/.test(getComputedStyle(el).overflowY)) {
        if (!best || el.scrollHeight > best.scrollHeight) best = el;
      }
    }
    return best;
  }

  function packTitle(modal) {
    const el = modal.querySelector('.modal-title, .popup-title');
    return (el?.innerText || '').split('\n')[0].trim() || 'sticker-pack';
  }

  /** Собирает ссылки на загруженные стикеры из DOM. Загрузка blob стартует сразу. */
  function collect(modal, state) {
    for (const node of modal.querySelectorAll('video, img, canvas')) {
      if (shouldSkip(node)) continue;
      const cell = node.closest(CELL) || node.parentElement;
      if (!cell || state.cells.has(cell)) continue;

      // Анимированные .tgs рисуются в canvas, исходного файла в DOM нет
      if (cell.querySelector('canvas')) {
        state.animated.add(cell);
        state.cells.add(cell);
        continue;
      }

      const src = node.currentSrc || node.src;
      // data: — это размытая заглушка, настоящий файл ещё не загружен
      if (!src || src.startsWith('data:')) continue;

      state.cells.add(cell);
      if (state.items.has(src)) continue;
      const job = fetch(src).then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.blob();
      });
      job.catch(() => {}); // ошибки разбираем позже
      state.items.set(src, job);
    }
  }

  const unresolved = (modal, state) =>
    [...modal.querySelectorAll(CELL)].filter((c) => !state.cells.has(c) && !shouldSkip(c)).length;

  /** Прокручивает список, чтобы «ленивые» стикеры подгрузились, и собирает их. */
  async function scan(modal, state, isCancelled, onFound) {
    const scroller = findScroller(modal);
    collect(modal, state);
    onFound(state.items.size);
    if (!scroller) return;

    for (let pass = 0; pass < 3; pass++) {
      const delay = 220 + pass * 220;
      scroller.scrollTop = 0;
      await sleep(delay);
      collect(modal, state);

      const step = Math.max(120, scroller.clientHeight * 0.7);
      for (let guard = 0; guard < 500 && !isCancelled(); guard++) {
        const before = scroller.scrollTop;
        scroller.scrollTop = before + step;
        await sleep(delay);
        collect(modal, state);
        onFound(state.items.size);
        if (Math.abs(scroller.scrollTop - before) < 2) break;
      }

      await sleep(300);
      collect(modal, state);
      onFound(state.items.size);
      if (isCancelled() || unresolved(modal, state) === 0) break;
    }
    scroller.scrollTop = 0;
  }

  async function downloadPack(modal) {
    const title = packTitle(modal);
    let cancelled = false;
    const card = T.ui.createCard({
      kind: 'pack',
      title,
      onCancel: () => { cancelled = true; },
      onRetry: () => downloadPack(modal),
    });

    try {
      card.step(null, T.t('scanning'));
      const state = { cells: new Set(), items: new Map(), animated: new Set() };
      await scan(modal, state, () => cancelled, (n) => card.step(null, `${T.t('scanning')} ${T.t('found', n)}`));
      if (cancelled) return card.cancelled();

      const entries = [...state.items.entries()];
      if (!entries.length) return card.fail(T.t('packEmpty'));

      // Ждём, пока все файлы дозагрузятся
      const files = [];
      let failed = 0;
      for (let i = 0; i < entries.length; i++) {
        if (cancelled) return card.cancelled();
        card.step(i / entries.length, T.t('loadingItems', i + 1, entries.length));
        try {
          const blob = await entries[i][1];
          files.push({ index: files.length + 1, data: new Uint8Array(await blob.arrayBuffer()) });
        } catch (_) {
          failed++;
        }
      }
      if (!files.length) return card.fail(T.t('packEmpty'));

      card.step(1, T.t('packing'));
      await sleep(30); // даём интерфейсу перерисоваться
      const digits = String(files.length).length;
      const zip = T.zip.createZip(
        files.map((f) => ({ name: `${pad(f.index, Math.max(digits, 2))}.${sniffExt(f.data)}`, data: f.data }))
      );
      T.dl.saveBlob(zip, `${T.dl.sanitize(title)}.zip`);

      const notes = [T.t('files', files.length), T.ui.formatBytes(zip.size)];
      if (state.animated.size) notes.push(T.t('animatedSkipped', state.animated.size));
      if (failed) notes.push(T.t('failedItems', failed));
      card.done(notes.join(' · '));
    } catch (err) {
      card.fail(err.message);
    }
  }

  T.pack = { downloadPack, sniffExt };
})();
