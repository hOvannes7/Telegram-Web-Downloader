/* Скачивание видео (по частям через Range) и изображений. */
(() => {
  const T = (self.__TVD = self.__TVD || {});

  /* ---------- Утилиты ---------- */
  const sanitize = (s) =>
    String(s || '')
      .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80) || 'telegram';

  const stripExt = (name) => name.replace(/\.[A-Za-z0-9]{1,5}$/, '');
  const rand = () => Math.random().toString(36).slice(2, 8);

  const hash = (str) => {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
  };

  const MIME_EXT = {
    'video/quicktime': 'mov',
    'video/x-matroska': 'mkv',
    'video/mpeg': 'mpg',
    'audio/mpeg': 'mp3',
    'image/jpeg': 'jpg',
    'image/svg+xml': 'svg',
  };
  const extFromMime = (mime, fallback) =>
    MIME_EXT[mime] || mime.split('/')[1]?.split('+')[0] || fallback;

  function saveBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.style.display = 'none';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  /** Читает тело ответа, сообщая о количестве принятых байт. */
  async function readBody(res, onBytes) {
    if (!res.body) return res.blob();
    const reader = res.body.getReader();
    const parts = [];
    let received = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
      received += value.length;
      onBytes(received);
    }
    return new Blob(parts);
  }

  /** Имя файла из JSON-части stream-URL Telegram (если есть). */
  function baseNameFromUrl(url, chat) {
    try {
      const seg = decodeURIComponent(url.split('/').pop());
      const meta = JSON.parse(seg);
      if (meta.fileName) return stripExt(sanitize(meta.fileName));
    } catch (_) { /* не stream-URL — берём имя чата */ }
    return `${sanitize(chat)}_${hash(url)}`;
  }

  /* ---------- Видео ---------- */
  async function fetchVideo(url, signal, onProgress) {
    const chunks = [];
    let start = 0;
    let total = null;
    let mime = 'video/mp4';

    for (;;) {
      const res = await fetch(url, { method: 'GET', headers: { Range: `bytes=${start}-` }, signal });
      if (res.status !== 200 && res.status !== 206) throw new Error(T.t('httpError', res.status));

      let type = (res.headers.get('Content-Type') || '').split(';')[0].trim();
      // У blob:-ссылок (например, истории) тип бывает пустым — считаем это mp4
      if (url.startsWith('blob:') && (!type || type === 'application/octet-stream')) type = 'video/mp4';
      if (!/^(video|audio)\//.test(type)) throw new Error(T.t('notMedia', type || '?'));
      mime = type;

      let from = 0;
      const range = res.headers.get('Content-Range');
      if (res.status === 206 && range) {
        const m = /^bytes (\d+)-(\d+)\/(\d+|\*)$/.exec(range);
        if (!m) throw new Error(T.t('gap'));
        from = parseInt(m[1], 10);
        if (m[3] !== '*') total = parseInt(m[3], 10);
      } else {
        // Сервер отдал файл целиком, без Range
        if (start !== 0) throw new Error(T.t('noRange'));
        total = parseInt(res.headers.get('Content-Length'), 10) || total;
      }
      if (from !== start) throw new Error(T.t('gap'));

      const base = start;
      const blob = await readBody(res, (n) => onProgress(base + n, total));
      if (!blob.size) throw new Error(T.t('gap'));
      chunks.push(blob);
      start += blob.size;
      onProgress(start, total);

      if (res.status === 200) break; // целиком
      if (total && start >= total) break;
    }
    return { blob: new Blob(chunks, { type: mime }), mime };
  }

  function downloadVideo(url, chat) {
    const base = baseNameFromUrl(url, chat);
    let controller = null;

    const card = T.ui.createCard({
      kind: 'video',
      title: `${base}.mp4`,
      onCancel: () => controller?.abort(),
      onRetry: () => run(),
    });

    async function run() {
      controller = new AbortController();
      card.reset();
      try {
        const { blob, mime } = await fetchVideo(url, controller.signal, (done, total) => card.transfer(done, total));
        const name = `${base}.${extFromMime(mime, 'mp4')}`;
        card.setTitle(name);
        saveBlob(blob, name);
        card.done(T.ui.formatBytes(blob.size));
      } catch (err) {
        if (err.name === 'AbortError') card.cancelled();
        else card.fail(err.message);
      }
    }

    run();
  }

  /* ---------- Изображения ---------- */
  function downloadImage(src, chat) {
    const base = `${sanitize(chat)}_${rand()}`;
    const card = T.ui.createCard({
      kind: 'image',
      title: `${base}.jpg`,
      onRetry: () => run(),
    });

    async function run() {
      card.reset();
      try {
        const res = await fetch(src);
        if (!res.ok) throw new Error(T.t('httpError', res.status));
        const blob = await readBody(res, (n) => card.transfer(n, null));
        const typed = blob.type || res.headers.get('Content-Type') || 'image/jpeg';
        const name = `${base}.${extFromMime(typed.split(';')[0], 'jpg')}`;
        card.setTitle(name);
        saveBlob(blob, name);
        card.done(T.ui.formatBytes(blob.size));
      } catch (err) {
        card.fail(err.message);
      }
    }

    run();
  }

  T.dl = { downloadVideo, downloadImage, saveBlob, sanitize };
})();
