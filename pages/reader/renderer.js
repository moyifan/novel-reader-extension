import { escapeHtml } from '../../shared/utils.js';

const WINDOW_RADIUS = 2;

export function chapterWindow(centerIndex, total) {
  return {
    start: Math.max(0, centerIndex - WINDOW_RADIUS),
    end: Math.min(total - 1, centerIndex + WINDOW_RADIUS)
  };
}

export function createRenderer({ book, state, contentDiv, readerMain, tocSidebar, processContent, showToast,
  speech, scheduleSave, renderParagraphs, applyNoteBadges, ensureNotes, closeNotesDrawer }) {
  const bookTitle = document.getElementById('bookTitle');

  const tocList = document.getElementById('tocList');
  const tocMeta = document.getElementById('tocMeta');
  const tocMetaLine = document.getElementById('tocMetaLine');
  const tocIntro = document.getElementById('tocIntro');
  const tocIntroToggle = document.getElementById('tocIntroToggle');
  const tocIntroBody = document.getElementById('tocIntroBody');

  const closeTocBtn = document.getElementById('closeToc');

  // 滚动加载和目录联动逻辑（窗口化渲染）

  const MAX_RENDERED_CHAPTERS = 7;
  let isLoadingNextChapter = false; // 防止重复加载
  let windowStartChapterIndex = 0;
  let windowEndChapterIndex = 0;
  let scrollTicking = false;

  function renderChapterSection(index, append = true) {
    if (index < 0 || index >= book.totalChapters) return;
    if (contentDiv.querySelector(`[data-chapter-index="${index}"]`)) return;

    const chapter = book.chapters[index];
    if (!chapter) return;

    const processedContent = processContent(chapter.content);
    const processedTitle = processContent(chapter.title);
    const chapterHtml = `<div class="chapter-section" data-chapter-index="${index}">
      <h2 class="chapter-title">${escapeHtml(processedTitle)}</h2>
      ${renderParagraphs(processedContent, index)}
    </div>`;

    if (append) {
      contentDiv.insertAdjacentHTML('beforeend', chapterHtml);
    } else {
      contentDiv.insertAdjacentHTML('afterbegin', chapterHtml);
    }

    applyNoteBadges(index);
    ensureNotes(index);
  }

  function renderChapterWindow(centerIndex) {
    const { start, end } = chapterWindow(centerIndex, book.totalChapters);

    contentDiv.innerHTML = '';
    for (let i = start; i <= end; i++) {
      renderChapterSection(i, true);
    }

    windowStartChapterIndex = start;
    windowEndChapterIndex = end;
  }

  function trimWindowToLimit() {
    const chapters = contentDiv.querySelectorAll('.chapter-section');
    if (chapters.length <= MAX_RENDERED_CHAPTERS) return;

    const currentNode = contentDiv.querySelector(`[data-chapter-index="${state.chapter}"]`);
    const currentTopBefore = currentNode ? currentNode.getBoundingClientRect().top : 0;

    while (contentDiv.querySelectorAll('.chapter-section').length > MAX_RENDERED_CHAPTERS) {
      const first = contentDiv.querySelector('.chapter-section');
      const last = contentDiv.querySelector('.chapter-section:last-of-type');
      if (!first || !last) break;

      const firstIdx = parseInt(first.dataset.chapterIndex, 10);
      const lastIdx = parseInt(last.dataset.chapterIndex, 10);
      const firstDistance = Math.abs(firstIdx - state.chapter);
      const lastDistance = Math.abs(lastIdx - state.chapter);

      if (firstDistance >= lastDistance && firstIdx !== state.chapter) {
        first.remove();
        windowStartChapterIndex = Math.min(windowStartChapterIndex + 1, windowEndChapterIndex);
      } else if (lastIdx !== state.chapter) {
        last.remove();
        windowEndChapterIndex = Math.max(windowEndChapterIndex - 1, windowStartChapterIndex);
      } else {
        break;
      }
    }

    const currentNodeAfter = contentDiv.querySelector(`[data-chapter-index="${state.chapter}"]`);
    if (currentNode && currentNodeAfter) {
      const currentTopAfter = currentNodeAfter.getBoundingClientRect().top;
      readerMain.scrollTop += currentTopAfter - currentTopBefore;
    }
  }

  function handleScroll() {
    if (speech.isActive()) return;

    const scrollTop = readerMain.scrollTop;
    const scrollHeight = readerMain.scrollHeight;
    const clientHeight = readerMain.clientHeight;
    const distanceToBottom = scrollHeight - scrollTop - clientHeight;

    // 距离底部小于 400px 时加载下一章（原脚本的 remain_height 默认值）
    if (distanceToBottom < 400 && !isLoadingNextChapter) {
      loadNextChapter();
    }

    // 距离顶部较近时尝试向前补章节
    if (scrollTop < 300) {
      loadPrevChapter();
    }

    // 更新目录高亮
    updateTOCByScroll();
  }

  // 加载下一章内容（追加到当前内容底部）
  function loadNextChapter() {
    if (windowEndChapterIndex >= book.totalChapters - 1) return;

    isLoadingNextChapter = true;

    const nextIndex = windowEndChapterIndex + 1;
    renderChapterSection(nextIndex, true);
    windowEndChapterIndex = nextIndex;
    trimWindowToLimit();

    if (windowEndChapterIndex >= book.totalChapters - 1) {
      showToast('已到达最后一章');
    }

    isLoadingNextChapter = false;
  }

  function loadPrevChapter() {
    if (windowStartChapterIndex <= 0) return;

    const prevIndex = windowStartChapterIndex - 1;
    const firstChapterNode = contentDiv.querySelector('.chapter-section');
    const firstTopBefore = firstChapterNode ? firstChapterNode.getBoundingClientRect().top : 0;

    renderChapterSection(prevIndex, false);
    windowStartChapterIndex = prevIndex;

    const firstTopAfter = firstChapterNode ? firstChapterNode.getBoundingClientRect().top : firstTopBefore;
    readerMain.scrollTop += firstTopAfter - firstTopBefore;

    trimWindowToLimit();
  }

  // 根据滚动位置更新目录高亮
  function updateTOCByScroll() {
    const scrollTop = readerMain.scrollTop;
    const clientHeight = readerMain.clientHeight;
    const viewportMiddle = scrollTop + clientHeight / 2;

    // 获取所有章节区块
    const chapters = contentDiv.querySelectorAll('.chapter-section');
    if (!chapters.length) return;

    let activeIndex = 0;

    // 遍历找到视口中间所在的章节
    for (let i = 0; i < chapters.length; i++) {
      const rect = chapters[i].getBoundingClientRect();
      const chapterTop = rect.top + scrollTop - readerMain.offsetTop;
      const chapterBottom = chapterTop + rect.height;

      if (viewportMiddle >= chapterTop && viewportMiddle < chapterBottom) {
        activeIndex = i;
        break;
      }
      if (i === chapters.length - 1 && viewportMiddle >= chapterBottom) {
        activeIndex = i;
      }
    }

    // 更新 state.chapter
    const dataIdx = chapters[activeIndex].dataset.chapterIndex;
    const chapterIndex = dataIdx !== undefined ? parseInt(dataIdx, 10) : activeIndex;

    if (chapterIndex !== state.chapter) {
      state.chapter = chapterIndex;
      renderTOC();

      // 让活动目录项滚动到可视区域
      const activeItem = tocList.querySelector('li.active');
      if (activeItem) {
        activeItem.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }
  }

  // 跳转到指定章节（目录点击时调用）
  function scrollToChapter(index) {
    if (index < 0 || index >= book.totalChapters) return;

    closeNotesDrawer();
    state.chapter = index;
    renderChapterWindow(index);

    const targetChapter = contentDiv.querySelector(`[data-chapter-index="${index}"]`);
    if (targetChapter) readerMain.scrollTop = targetChapter.offsetTop - 20;

    // 更新目录高亮
    renderTOC();
  }

  // 渲染书籍
  function renderBook() {
    bookTitle.textContent = book.name;
    renderBookMeta();

    const chapter = book.chapters[state.chapter];
    if (!chapter) return;

    // 使用窗口化渲染，避免大章节跳转时重建过重
    renderChapterWindow(state.chapter);
    const currentChapterNode = contentDiv.querySelector(`[data-chapter-index="${state.chapter}"]`);
    if (currentChapterNode) {
      readerMain.scrollTop = currentChapterNode.offsetTop - 20;
    }

    // 更新目录高亮
    renderTOC();

    // 更新语音状态
    if (speech.isActive()) {
      speech.stopSpeech();
    }
  }

  // 渲染目录
  function renderTOC() {
    if (tocList.children.length !== book.chapters.length) {
      tocList.innerHTML = book.chapters.map((ch, index) => `
        <li role="button" tabindex="-1" data-index="${index}" aria-current="false">${escapeHtml(processContent(ch.title))}</li>
      `).join('');
    }

    // 只更新状态，避免每次切章重建 801 个节点
    for (let i = 0; i < tocList.children.length; i++) {
      const li = tocList.children[i];
      const active = i === state.chapter;
      li.classList.toggle('active', active);
      li.tabIndex = active ? 0 : -1;
      li.setAttribute('aria-current', active ? 'true' : 'false');
    }
  }

  // ========== 目录 ==========
  // 书名下的作者/字数/连载状态 + 可折叠简介（仅带元信息的格式显示）
  function renderBookMeta() {
    const lineText = [book.author, book.wordCount, book.bookStatus].filter(Boolean).join(' · ');
    const hasIntro = Boolean(book.intro);

    tocMeta.classList.toggle('hidden', !lineText && !hasIntro);
    tocMetaLine.textContent = lineText;
    tocMetaLine.classList.toggle('hidden', !lineText);

    tocIntro.classList.toggle('hidden', !hasIntro);
    if (hasIntro) {
      tocIntroBody.textContent = book.intro;
    }
    setIntroExpanded(false);
  }

  function setIntroExpanded(expanded) {
    tocIntroBody.classList.toggle('hidden', !expanded);
    tocIntroToggle.classList.toggle('expanded', expanded);
    tocIntroToggle.setAttribute('aria-expanded', String(expanded));
  }

  function toggleIntro() {
    setIntroExpanded(tocIntroBody.classList.contains('hidden'));
  }

  function toggleTOC(show) {
    if (show === undefined) {
      tocSidebar.classList.toggle('hidden');
    } else {
      tocSidebar.classList.toggle('hidden', !show);
    }
  }

  closeTocBtn.addEventListener('click', () => toggleTOC(false));
  tocIntroToggle.addEventListener('click', toggleIntro);
  // 目录点击 / 键盘导航
  tocList.addEventListener('click', (e) => {
    const li = e.target.closest('li');
    if (li) scrollToChapter(parseInt(li.dataset.index, 10));
  });

  tocList.addEventListener('keydown', (e) => {
    const li = e.target.closest('li');
    if (!li) return;

    const items = [...tocList.children];
    const index = items.indexOf(li);

    const focusAt = (nextIndex) => {
      const target = items[Math.max(0, Math.min(items.length - 1, nextIndex))];
      if (!target) return;
      items.forEach((item) => { item.tabIndex = item === target ? 0 : -1; });
      target.focus();
    };

    if (e.key === 'ArrowDown') { e.preventDefault(); focusAt(index + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); focusAt(index - 1); }
    else if (e.key === 'Home') { e.preventDefault(); focusAt(0); }
    else if (e.key === 'End') { e.preventDefault(); focusAt(items.length - 1); }
    else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      scrollToChapter(index);
      focusAt(index);
    }
  });

  // ========== 滚动事件 ==========
  readerMain.addEventListener('scroll', () => {
    scheduleSave();

    if (scrollTicking) return;
    scrollTicking = true;
    window.requestAnimationFrame(() => {
      handleScroll();
      scrollTicking = false;
    });
  });

  return { scrollToChapter, renderBook, toggleTOC, tocList };
}
