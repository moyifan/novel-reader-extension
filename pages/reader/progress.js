import { updateProgress } from '../../shared/storage.js';

export function readPercent({ scrollHeight, clientHeight, scrollTop }) {
  const height = scrollHeight - clientHeight;
  return height > 0 ? (scrollTop / height) * 100 : 0;
}

export function createProgress({ book, settings, state, readerMain, speech }) {
  let autoScrollTimer = null;
  let scrollSaveTimer = null;

  // 保存阅读进度
  function saveProgress() {
    const scrollPercent = readPercent(readerMain);
    updateProgress(book.id, state.chapter, scrollPercent);

    if (settings.autoScroll && settings.autoScrollSpeed) {
      startAutoScroll();
    } else {
      stopAutoScroll();
    }
  }

  // 自动滚动
  function startAutoScroll() {
    if (speech.isActive()) return; // 朗读时禁用自动滚动
    stopAutoScroll();
    const seconds = settings.autoScrollSpeed || 30;
    const pixelsPerSecond = readerMain.clientHeight / seconds;
    autoScrollTimer = setInterval(() => {
      readerMain.scrollBy(0, pixelsPerSecond);
      if (readerMain.scrollTop >= readerMain.scrollHeight - readerMain.clientHeight - 10) {
        stopAutoScroll();
      }
    }, 1000);
  }

  function stopAutoScroll() {
    if (autoScrollTimer) {
      clearInterval(autoScrollTimer);
      autoScrollTimer = null;
    }
  }

  // 页面可见性变化
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      saveProgress();
      if (speech.isActive()) {
        speech.stopSpeech();
      }
    }
  });
  function scheduleSave() {
    if (scrollSaveTimer) clearTimeout(scrollSaveTimer);
    scrollSaveTimer = setTimeout(saveProgress, 500);
  }

  return { saveProgress, scheduleSave, startAutoScroll, stopAutoScroll };
}
