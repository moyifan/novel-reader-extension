import { convertChinese, applyReplaceRules } from '../shared/constants.js';
import { decodeHtmlEntities } from '../shared/utils.js';
import { getBook as fetchBook, getSettings } from '../shared/storage.js';
import { createLightbox } from './reader/lightbox.js';
import { createNotes } from './reader/notes.js';
import { createSpeech } from './reader/speech.js';
import { createProgress } from './reader/progress.js';
import { createSettings } from './reader/settings.js';
import { createShortcuts } from './reader/shortcuts.js';
import { createRenderer } from './reader/renderer.js';

const contentDiv = document.getElementById('content');
const readerMain = document.getElementById('readerMain');
const tocSidebar = document.getElementById('tocSidebar');
const toast = document.getElementById('toast');

function showToast(message) {
  toast.textContent = message;
  toast.classList.remove('hidden');
  setTimeout(() => toast.classList.add('hidden'), 2000);
}

function processContent(text, settings) {
  let result = text;

  // 解码 HTML 实体（如 &emsp; &nbsp; 等），确保显示正确
  result = decodeHtmlEntities(result);

  // 应用自定义替换规则
  if (settings.customReplaceRules) {
    result = applyReplaceRules(result, settings.customReplaceRules);
  }

  // 繁简转换
  if (settings.chineseConversion === 'to-tw' || settings.chineseConversion === 'to-cn') {
    result = convertChinese(result, settings.chineseConversion);
  }

  return result;
}

async function init() {
  const urlParams = new URLSearchParams(window.location.search);
  const bookId = urlParams.get('bookId');

  if (!bookId) {
    showToast('未指定书籍');
    return;
  }

  const book = await fetchBook(bookId);
  if (!book) {
    showToast('书籍不存在');
    return;
  }

  const settings = await getSettings();
  const state = { chapter: book.lastChapterIndex || 0 };
  const format = text => processContent(text, settings);
  const { openImageLightbox, imageLightbox } = createLightbox();
  const notes = createNotes({ book, settings, state, contentDiv, showToast, openImageLightbox });

  // 回调由用户操作触发，保持朗读、滚动和渲染模块之间无循环导入。
  const speech = createSpeech({
    book, settings, state, processContent: format,
    scrollToChapter: index => renderer.scrollToChapter(index),
    stopAutoScroll: () => progress.stopAutoScroll()
  });
  const progress = createProgress({ book, settings, state, readerMain, speech });
  const renderer = createRenderer({
    book, state, contentDiv, readerMain, tocSidebar, showToast, processContent: format,
    speech, scheduleSave: progress.scheduleSave, ...notes
  });
  const panel = createSettings({
    settings, tocSidebar, showToast, syncSpeechSettings: speech.syncSpeechSettings,
    ...notes, ...progress
  });
  panel.applySettings();
  renderer.renderBook();
  speech.initSpeech();
  createShortcuts({
    settings, tocSidebar, imageLightbox, showToast, toggleTOC: renderer.toggleTOC,
    closeNotesDrawer: notes.closeNotesDrawer, ...panel
  });
  panel.initSettingInputs();

  // 恢复滚动位置并让目录同步
  setTimeout(() => {
    if (book.lastScrollPercent) {
      const scrollHeight = readerMain.scrollHeight - readerMain.clientHeight;
      readerMain.scrollTop = (scrollHeight * book.lastScrollPercent) / 100;
    }
    // 让目录的当前高亮项滚动到可视区域
    const activeItem = renderer.tocList.querySelector('li.active');
    if (activeItem) {
      activeItem.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, 100);
}

init();
