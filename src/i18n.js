/* Строки интерфейса (ru / en). Язык берётся из настроек браузера. */
(() => {
  const T = (self.__TVD = self.__TVD || {});

  const dict = {
    en: {
      download: 'Download',
      downloadPack: 'Download pack',
      downloadStory: 'Download story',
      storyNotFound: 'Could not find the story media. Wait until it loads and try again.',
      cancel: 'Cancel',
      close: 'Close',
      retry: 'Retry',
      preparing: 'Preparing…',
      saved: 'Saved',
      cancelled: 'Cancelled',
      failed: 'Download failed',
      scanning: 'Scanning pack…',
      found: (n) => `Found ${n}`,
      loadingItems: (a, b) => `Loading ${a} of ${b}`,
      packing: 'Creating ZIP…',
      files: (n) => (n === 1 ? '1 file' : `${n} files`),
      animatedSkipped: (n) => `${n} animated (.tgs) skipped`,
      failedItems: (n) => `${n} failed`,
      packEmpty: 'No stickers found in this pack. Scroll the list once and try again.',
      notMedia: (type) => `Telegram returned “${type}” instead of media`,
      httpError: (code) => `Server responded with ${code}`,
      noRange: 'Server ignored the range request',
      gap: 'Data gap detected while downloading',
      of: 'of',
      left: 'left',
      sec: 's',
      min: 'min',
      hour: 'h',
    },
    ru: {
      download: 'Скачать',
      downloadPack: 'Скачать весь пак',
      downloadStory: 'Скачать историю',
      storyNotFound: 'Не удалось найти медиа истории. Дождитесь загрузки и повторите.',
      cancel: 'Отменить',
      close: 'Закрыть',
      retry: 'Повторить',
      preparing: 'Подготовка…',
      saved: 'Сохранено',
      cancelled: 'Отменено',
      failed: 'Не удалось скачать',
      scanning: 'Сканирую пак…',
      found: (n) => `Найдено: ${n}`,
      loadingItems: (a, b) => `Загрузка ${a} из ${b}`,
      packing: 'Собираю ZIP…',
      files: (n) => {
        const m10 = n % 10, m100 = n % 100;
        const w = m10 === 1 && m100 !== 11 ? 'файл' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'файла' : 'файлов';
        return `${n} ${w}`;
      },
      animatedSkipped: (n) => `анимированных (.tgs) пропущено: ${n}`,
      failedItems: (n) => `ошибок: ${n}`,
      packEmpty: 'В паке не найдено стикеров. Прокрутите список один раз и повторите.',
      notMedia: (type) => `Telegram вернул «${type}» вместо медиа`,
      httpError: (code) => `Сервер ответил ${code}`,
      noRange: 'Сервер не поддержал частичную загрузку',
      gap: 'Обнаружен разрыв данных при загрузке',
      of: 'из',
      left: 'осталось',
      sec: 'с',
      min: 'мин',
      hour: 'ч',
    },
  };

  const lang = (navigator.language || 'en').toLowerCase().startsWith('ru') ? 'ru' : 'en';

  /** t('key', ...args) — строка или результат функции-шаблона */
  T.t = (key, ...args) => {
    const v = dict[lang][key] ?? dict.en[key] ?? key;
    return typeof v === 'function' ? v(...args) : v;
  };
})();
