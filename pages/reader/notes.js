import { escapeHtml } from '../../shared/utils.js';
import { getBookNotes } from '../../shared/storage.js';
import { renderEmoteText } from '../../shared/emotes.js';

export function createNotes({ book, settings, state, contentDiv, showToast, openImageLightbox }) {
  const notesBtn = document.getElementById('notesBtn');
  const notesDrawer = document.getElementById('notesDrawer');
  const notesDrawerTitle = document.getElementById('notesDrawerTitle');
  const notesDrawerSub = document.getElementById('notesDrawerSub');
  const notesDrawerBody = document.getElementById('notesDrawerBody');
  const closeNotesBtn = document.getElementById('closeNotes');

  // ========== 段落渲染 ==========
  // 段评按章懒加载，避免打开书籍时传输整本段评
  const notesCache = new Map();       // chapterIndex -> notes|null
  const notesPending = new Map();     // chapterIndex -> Promise
  const noteQuoteCache = new Map();   // chapterIndex -> 段落纯文本数组

  function renderParagraphs(content, chapterIndex) {
    const lines = content.split('\n');
    const texts = [];
    const html = [];
    let paraIndex = 0;

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      texts.push(trimmed);
      html.push(`<p data-para="${paraIndex}">${escapeHtml(trimmed)}</p>`);
      paraIndex++;
    }

    noteQuoteCache.set(chapterIndex, texts);
    return html.join('\n');
  }

  // ========== 段评角标 ==========
  function notesVisible() {
    return !!(settings && settings.notesEnabled !== false && book && book.hasNotes);
  }

  function notePillHtml(chapterIndex, para, count) {
    return `<button class="note-pill" data-chapter="${chapterIndex}" data-para="${para}" title="${count} 条段评" aria-label="${count} 条段评">💬 ${count}</button>`;
  }

  // 把段落末尾几个字和气泡包在一起，避免气泡单独掉到下一行
  function wrapParagraphTail(paragraph) {
    const last = paragraph.lastChild;
    if (!last || last.nodeType !== Node.TEXT_NODE) return null;

    const text = last.textContent;
    if (!text) return null;

    const take = Math.min(4, text.length);
    const tail = document.createElement('span');
    tail.className = 'note-tail';
    tail.textContent = text.slice(-take);
    last.textContent = text.slice(0, -take);
    paragraph.appendChild(tail);
    return tail;
  }

  function applyNoteBadges(chapterIndex) {
    const section = contentDiv.querySelector(`[data-chapter-index="${chapterIndex}"]`);
    if (!section) return;

    // 先清掉旧角标/整段可点标记，再按当前数据重建（避免重复注入）
    section.querySelectorAll('p.has-notes').forEach(el => el.classList.remove('has-notes'));
    section.querySelectorAll('.note-pill, .chapter-end-notes').forEach(el => el.remove());
    section.querySelectorAll('.note-tail').forEach((el) => {
      el.replaceWith(document.createTextNode(el.textContent));
    });
    if (!notesVisible()) return;

    const notes = notesCache.get(chapterIndex);
    if (!notes) return;

    for (const span of notes.spans || []) {
      const paragraph = section.querySelector(`p[data-para="${span.para}"]`);
      if (!paragraph) continue;
      paragraph.classList.add('has-notes');
      const tail = wrapParagraphTail(paragraph);
      (tail || paragraph).insertAdjacentHTML('beforeend', notePillHtml(chapterIndex, span.para, span.comments.length));
    }

    if (notes.orphans && notes.orphans.length > 0) {
      const total = notes.orphans.reduce((sum, item) => sum + item.comments.length, 0);
      section.insertAdjacentHTML('beforeend',
        `<div class="chapter-end-notes"><button class="note-pill" data-chapter="${chapterIndex}" data-orphan="1" title="无法定位到具体段落的段评">💬 章末段评 ${total}</button></div>`);
    }
  }

  async function ensureNotes(chapterIndex) {
    if (!notesVisible()) return null;

    if (notesCache.has(chapterIndex)) {
      applyNoteBadges(chapterIndex);
      return notesCache.get(chapterIndex);
    }

    let pending = notesPending.get(chapterIndex);
    if (!pending) {
      pending = getBookNotes(book.id, [chapterIndex])
        .then(result => {
          const notes = (result && result[chapterIndex]) || null;
          notesCache.set(chapterIndex, notes);
          notesPending.delete(chapterIndex);
          applyNoteBadges(chapterIndex);
          return notes;
        })
        .catch(error => {
          console.error('loadBookNotes error:', error);
          notesCache.set(chapterIndex, null);
          notesPending.delete(chapterIndex);
          return null;
        });
      notesPending.set(chapterIndex, pending);
    }

    return pending;
  }

  // ========== 段评抽屉 ==========
  function noteItemElement(comment) {
    const item = document.createElement('div');
    item.className = 'note-item';

    const avatar = document.createElement('div');
    avatar.className = 'note-avatar';
    avatar.textContent = (comment.user || '?').trim().charAt(0) || '?';

    const main = document.createElement('div');
    main.className = 'note-main';

    const head = document.createElement('div');
    head.className = 'note-head';

    const user = document.createElement('span');
    user.className = 'note-user';
    user.textContent = comment.user || '匿名读者';

    if (comment.cross) {
      const tag = document.createElement('span');
      tag.className = 'note-tag';
      tag.textContent = '跨段';
      head.appendChild(tag);
    }

    const likes = document.createElement('span');
    likes.className = 'note-likes';
    likes.textContent = `♥ ${comment.likes || 0}`;

    head.appendChild(user);
    head.appendChild(likes);
    main.appendChild(head);

    if (comment.text) {
      const text = document.createElement('div');
      text.className = 'note-text';
      renderEmoteText(text, comment.text);
      main.appendChild(text);
    }

    if (comment.images && comment.images.length > 0) {
      const gallery = document.createElement('div');
      gallery.className = 'note-images';
      for (const url of comment.images) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'note-image-btn';
        button.setAttribute('aria-label', '查看图片');

        const img = document.createElement('img');
        img.className = 'note-image';
        img.loading = 'lazy';
        img.decoding = 'async';
        img.width = 160;
        img.height = 160;
        img.alt = '段评图片';
        img.src = url;
        // 外链签名会过期，加载失败直接移除，避免破图
        img.addEventListener('error', () => button.remove());

        button.addEventListener('click', (event) => {
          event.stopPropagation();
          const item = button.closest('.note-item');
          const images = item ? [...item.querySelectorAll('img.note-image')] : [img];
          openImageLightbox(images.map((el) => el.src), images.indexOf(img));
        });

        button.appendChild(img);
        gallery.appendChild(button);
      }
      main.appendChild(gallery);
    }

    item.appendChild(avatar);
    item.appendChild(main);
    return item;
  }

  function noteQuoteElement(text) {
    const quote = document.createElement('div');
    quote.className = 'note-quote';
    renderEmoteText(quote, text || '');
    return quote;
  }

  // 抽屉配色跟随正文区域（body 或 .reader-main 的实际底色）
  function syncDrawerPalette() {
    const main = document.querySelector('.reader-main');
    if (!main) return;

    const mainStyle = window.getComputedStyle(main);
    const bodyStyle = window.getComputedStyle(document.body);

    const mainBg = mainStyle.backgroundColor;
    const transparent = !mainBg || mainBg === 'transparent' || mainBg === 'rgba(0, 0, 0, 0)';

    notesDrawer.style.backgroundColor = transparent ? bodyStyle.backgroundColor : mainBg;
    notesDrawer.style.color = mainStyle.color || bodyStyle.color;
  }

  // 抽屉当前展示的内容，用于「再次点击同一入口关闭」
  // kind: 'span'（单段） / 'orphans'（章末段评） / 'chapter'（本章段评列表）
  let notesDrawerContext = null;
  let lastFocusedBeforeNotes = null;

  function isNotesDrawerOpen(kind, chapterIndex, para = null) {
    if (!notesDrawerContext || notesDrawer.classList.contains('hidden')) return false;
    if (notesDrawerContext.kind !== kind) return false;
    if (notesDrawerContext.chapterIndex !== chapterIndex) return false;
    return kind !== 'span' || notesDrawerContext.para === para;
  }

  function openNotesDrawer() {
    const wasHidden = notesDrawer.classList.contains('hidden');
    if (wasHidden) lastFocusedBeforeNotes = document.activeElement;

    notesDrawer.classList.remove('hidden');
    document.body.classList.add('notes-open');
    syncDrawerPalette();

    // 抽屉正文每次都是整块重建，滚动位置不应沿用上一条段评的位置
    notesDrawerBody.scrollTop = 0;

    if (wasHidden) closeNotesBtn.focus();
  }

  function closeNotesDrawer() {
    const focusInside = notesDrawer.contains(document.activeElement);
    notesDrawer.classList.add('hidden');
    document.body.classList.remove('notes-open');
    notesDrawerContext = null;
    clearActiveParagraph();

    if (focusInside && lastFocusedBeforeNotes && lastFocusedBeforeNotes.isConnected) {
      lastFocusedBeforeNotes.focus();
    }
  }

  function clearActiveParagraph() {
    contentDiv.querySelectorAll('p.note-active').forEach(el => el.classList.remove('note-active'));
  }

  function markActiveParagraph(chapterIndex, para) {
    clearActiveParagraph();
    const section = contentDiv.querySelector(`[data-chapter-index="${chapterIndex}"]`);
    const paragraph = section && section.querySelector(`p[data-para="${para}"]`);
    if (paragraph) paragraph.classList.add('note-active');
  }

  function renderNotesDrawerTitle(title, sub) {
    notesDrawerTitle.textContent = sub ? `${title} · ${sub}` : title;
    notesDrawerSub.textContent = '';
    notesDrawerSub.classList.add('hidden');
  }

  function renderSingleSpanDrawer(chapterIndex, para) {
    const notes = notesCache.get(chapterIndex);
    if (!notes) return;
    const span = (notes.spans || []).find(item => item.para === para);
    if (!span) return;

    renderNotesDrawerTitle('段评', `第 ${chapterIndex + 1} 章 · ${span.comments.length} 条`);
    notesDrawerBody.innerHTML = '';
    notesDrawerBody.appendChild(noteQuoteElement((noteQuoteCache.get(chapterIndex) || [])[para]));

    const list = document.createElement('div');
    list.className = 'note-list';
    for (const comment of span.comments) {
      list.appendChild(noteItemElement(comment));
    }
    notesDrawerBody.appendChild(list);
    markActiveParagraph(chapterIndex, para);
    notesDrawerContext = { kind: 'span', chapterIndex, para };
    openNotesDrawer();
  }

  function renderOrphansDrawer(chapterIndex) {
    const notes = notesCache.get(chapterIndex);
    if (!notes) return;
    const total = (notes.orphans || []).reduce((sum, item) => sum + item.comments.length, 0);
    renderNotesDrawerTitle('章末段评', `第 ${chapterIndex + 1} 章 · ${total} 条（无法定位到具体段落）`);

    notesDrawerBody.innerHTML = '';
    for (const orphan of notes.orphans || []) {
      const heading = document.createElement('div');
      heading.className = 'note-orphan-title';
      heading.textContent = orphan.rawIndex ? `原始段索引 ${orphan.rawIndex}` : '未定位段评';
      notesDrawerBody.appendChild(heading);
      for (const comment of orphan.comments) {
        notesDrawerBody.appendChild(noteItemElement(comment));
      }
    }
    notesDrawerContext = { kind: 'orphans', chapterIndex };
    clearActiveParagraph();
    openNotesDrawer();
  }

  function renderChapterNotesDrawer(chapterIndex) {
    const notes = notesCache.get(chapterIndex);
    if (!notes) return;

    const spanCount = (notes.spans || []).length;
    renderNotesDrawerTitle('本章段评', `第 ${chapterIndex + 1} 章 · ${notes.total} 条 / ${spanCount} 段`);
    notesDrawerBody.innerHTML = '';

    const tip = document.createElement('div');
    tip.className = 'note-drawer-tip';
    tip.textContent = '数据为导出选摘：每章最多前 30 个有评段落，每段仅热门前 5 条。';
    notesDrawerBody.appendChild(tip);

    const quoteTexts = noteQuoteCache.get(chapterIndex) || [];
    for (const span of notes.spans || []) {
      const block = document.createElement('div');
      block.className = 'note-span-block';

      const quote = noteQuoteElement(quoteTexts[span.para]);
      quote.title = '跳转到该段落';
      quote.addEventListener('click', () => jumpToParagraph(chapterIndex, span.para));
      block.appendChild(quote);

      for (const comment of span.comments) {
        block.appendChild(noteItemElement(comment));
      }
      notesDrawerBody.appendChild(block);
    }

    if (notes.orphans && notes.orphans.length > 0) {
      const heading = document.createElement('div');
      heading.className = 'note-orphan-title';
      heading.textContent = '章末段评';
      notesDrawerBody.appendChild(heading);
      for (const orphan of notes.orphans) {
        for (const comment of orphan.comments) {
          notesDrawerBody.appendChild(noteItemElement(comment));
        }
      }
    }

    notesDrawerContext = { kind: 'chapter', chapterIndex };
    clearActiveParagraph();
    openNotesDrawer();
  }

  function jumpToParagraph(chapterIndex, para) {
    const section = contentDiv.querySelector(`[data-chapter-index="${chapterIndex}"]`);
    const paragraph = section && section.querySelector(`p[data-para="${para}"]`);
    if (!paragraph) return;

    paragraph.scrollIntoView({ block: 'center', behavior: 'smooth' });
    paragraph.classList.add('note-target');
    setTimeout(() => paragraph.classList.remove('note-target'), 1600);
    closeNotesDrawer();
  }

  async function openNoteForPill(button) {
    const chapterIndex = Number(button.dataset.chapter);
    if (!Number.isFinite(chapterIndex)) return;

    const isOrphan = button.dataset.orphan === '1';
    const para = isOrphan ? null : Number(button.dataset.para);

    // 同一入口再次点击 → 关闭
    if (isNotesDrawerOpen(isOrphan ? 'orphans' : 'span', chapterIndex, para)) {
      closeNotesDrawer();
      return;
    }

    const notes = await ensureNotes(chapterIndex);
    if (!notes) return;

    if (isOrphan) {
      renderOrphansDrawer(chapterIndex);
    } else {
      renderSingleSpanDrawer(chapterIndex, para);
    }
  }

  async function openParagraphNotes(chapterIndex, para) {
    // 同一段再次点击 → 关闭
    if (isNotesDrawerOpen('span', chapterIndex, para)) {
      closeNotesDrawer();
      return;
    }

    const notes = await ensureNotes(chapterIndex);
    if (!notes) return;
    renderSingleSpanDrawer(chapterIndex, para);
  }

  async function openChapterNotesDrawer() {
    // 「本章段评」再次点击 → 关闭
    if (isNotesDrawerOpen('chapter', state.chapter)) {
      closeNotesDrawer();
      return;
    }

    const notes = await ensureNotes(state.chapter);
    if (!notes) {
      showToast('本章暂无段评');
      return;
    }
    renderChapterNotesDrawer(state.chapter);
  }

  // 设置变化后刷新角标显示
  function refreshRenderedNotes() {
    contentDiv.querySelectorAll('.chapter-section').forEach(section => {
      const index = Number(section.dataset.chapterIndex);
      if (Number.isFinite(index)) ensureNotes(index);
    });
  }

  function updateNotesButtonVisibility() {
    if (!notesBtn) return;
    const visible = !!(book && book.hasNotes) && settings.notesEnabled !== false;
    notesBtn.classList.toggle('hidden', !visible);
    if (!visible) {
      contentDiv.querySelectorAll('p.has-notes').forEach(el => el.classList.remove('has-notes'));
      contentDiv.querySelectorAll('.note-pill, .chapter-end-notes').forEach(el => el.remove());
      closeNotesDrawer();
    }
  }

  notesBtn.addEventListener('click', openChapterNotesDrawer);
  closeNotesBtn.addEventListener('click', closeNotesDrawer);

  notesDrawer.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    const focusables = [...notesDrawer.querySelectorAll('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
      .filter((el) => el.offsetParent !== null);
    if (focusables.length === 0) return;

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  // 段尾角标 / 有段评的段落点击（事件委托，章节区块滚动重建后依然有效）
  contentDiv.addEventListener('click', (event) => {
    if (!notesVisible()) return;

    const pill = event.target.closest('.note-pill');
    if (pill) {
      event.preventDefault();
      openNoteForPill(pill);
      return;
    }

    // 整段可点；正在选中文字（复制）时不触发
    const paragraph = event.target.closest('p[data-para]');
    if (!paragraph) return;

    const selection = window.getSelection();
    if (selection && !selection.isCollapsed) return;

    const section = paragraph.closest('.chapter-section');
    if (!section) return;

    const chapterIndex = Number(section.dataset.chapterIndex);
    const para = Number(paragraph.dataset.para);
    if (!Number.isFinite(chapterIndex) || !Number.isFinite(para)) return;

    const notes = notesCache.get(chapterIndex);
    const hasSpan = notes && (notes.spans || []).some(span => span.para === para);
    if (!hasSpan) return;

    openParagraphNotes(chapterIndex, para);
  });

  // 窗口尺寸变化时重新贴右
  window.addEventListener('resize', () => {
    syncDrawerPalette();
  });

  return { renderParagraphs, applyNoteBadges, ensureNotes, closeNotesDrawer,
    syncDrawerPalette, refreshRenderedNotes, updateNotesButtonVisibility };
}
