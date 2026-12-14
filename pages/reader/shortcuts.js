import { shouldIgnoreShortcut } from '../../shared/utils.js';

export function createShortcuts({ settings, tocSidebar, settingsOverlay, imageLightbox,
  showToast, closeNotesDrawer, toggleTOC, toggleSettingsPanel }) {
  let isQuietMode = false;

  // ========== 安静模式 ==========
  function toggleQuietMode() {
    isQuietMode = !isQuietMode;
    document.body.classList.toggle('quiet-mode', isQuietMode);
    showToast(isQuietMode ? '安静模式已开启' : '安静模式已关闭');
  }

  // ========== 快捷键系统 ==========
  // 快捷键表：id 为设置项名，def 为默认键，run 为处理函数
  // 新增快捷键只需在此表加一行，无需改动分发逻辑
  const SHORTCUTS = [
    { id: 'quietModeKey', def: 'q', run: () => toggleQuietMode() },
    { id: 'openPreferencesKey', def: 's', run: () => toggleSettingsPanel() },
    { id: 'hideMenuListKey', def: 'c', run: () => toggleTOC() }
  ];

  function initKeyboardShortcuts() {
    document.addEventListener('keydown', handleKeydown);
  }

  // 读取设置中的按键并归一化（兼容历史数据里的大写值）
  function getShortcutKey(shortcut) {
    return String(settings[shortcut.id] || shortcut.def).toLowerCase();
  }

  function handleKeydown(e) {
    // 输入框/修饰键组合（Ctrl+C 复制等）/输入法组字/长按连发，一律不处理快捷键
    if (shouldIgnoreShortcut(e)) return;

    // 灯箱打开时按键交给灯箱处理，避免误触阅读页快捷键
    if (!imageLightbox.classList.contains('hidden')) return;

    const key = e.key.toLowerCase();

    // 设置面板是模态层：打开时只响应 Esc，避免面板内操作被快捷键打断
    if (!settingsOverlay.classList.contains('hidden') && key !== 'escape') return;

    if (key === 'escape') {
      closeAllPanels();
      return;
    }

    const matched = SHORTCUTS.find((shortcut) => getShortcutKey(shortcut) === key);
    if (matched) {
      matched.run();
    }
  }

  function closeAllPanels() {
    settingsOverlay.classList.add('hidden');
    tocSidebar.classList.add('hidden');
    closeNotesDrawer();
  }
  initKeyboardShortcuts();
}
