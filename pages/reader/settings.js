import { saveSettings } from '../../shared/storage.js';

export function createSettings({ settings, tocSidebar, showToast, syncSpeechSettings,
  syncDrawerPalette, refreshRenderedNotes, updateNotesButtonVisibility,
  saveProgress, startAutoScroll, stopAutoScroll }) {
  const settingsBtn = document.getElementById('settingsBtn');

  const settingsOverlay = document.getElementById('settingsOverlay');
  const closeSettingsBtn = document.getElementById('closeSettings');
  const fontDecreaseBtn = document.getElementById('fontDecrease');
  const fontIncreaseBtn = document.getElementById('fontIncrease');
  const fontSizeValue = document.getElementById('fontSizeValue');
  const fontFamilyInput = document.getElementById('fontFamily');
  const extraCssInput = document.getElementById('extraCss');
  const lineHeightValue = document.getElementById('lineHeightValue');
  const lineHeightSlider = document.getElementById('lineHeightSlider');
  const autoReadRadios = document.querySelectorAll('input[name="autoRead"]');
  const saveSettingsBtn = document.getElementById('saveSettings');

  // 应用额外自定义样式
  function applyExtraCss(extraCss) {
    let extraStyle = document.getElementById('extra-style');
    if (!extraStyle) {
      extraStyle = document.createElement('style');
      extraStyle.id = 'extra-style';
      document.head.appendChild(extraStyle);
    }
    extraStyle.textContent = extraCss || '';
  }

  // 应用设置到页面
  function applySettings() {
    // 应用字体和排版
    document.documentElement.style.setProperty('--font-size', settings.fontSize + 'px');
    document.documentElement.style.setProperty('--line-height', settings.lineHeight);
    document.documentElement.style.setProperty('--content-width', settings.contentWidth || '800px');
    document.documentElement.style.setProperty('--paragraph-height', settings.paragraphHeight || '1em');

    // 应用字体（支持用户手动输入的字体如 XHei Intel）
    if (settings.fontFamily) {
      document.documentElement.style.setProperty('--font-family', settings.fontFamily);
      document.body.style.fontFamily = settings.fontFamily;
    }

    // 应用额外自定义样式
    applyExtraCss(settings.extraCss);

    // 更新UI
    if (fontSizeValue) fontSizeValue.textContent = settings.fontSize + 'px';
    if (lineHeightValue) lineHeightValue.textContent = settings.lineHeight;
    if (lineHeightSlider) lineHeightSlider.value = settings.lineHeight;

    // 自动滚动设置
    autoReadRadios.forEach(radio => {
      const value = settings.autoScroll ? String(settings.autoScrollSpeed || '30') : 'off';
      radio.checked = radio.value === value;
    });

  // 目录默认隐藏
    if (settings.menuListHidden) {
      tocSidebar.classList.add('hidden');
    }

    // 段评角标开关
    updateNotesButtonVisibility();
    refreshRenderedNotes();
    syncDrawerPalette();
  }

  // 初始化设置面板的输入框
  function initSettingInputs() {
    // 字体输入框
    if (fontFamilyInput) {
      fontFamilyInput.value = settings.fontFamily || '';
    }
    // 自定义样式输入框
    if (extraCssInput) {
      extraCssInput.value = settings.extraCss || '';
    }
  }

  function toggleSettingsPanel(show) {
    if (show === undefined) {
      settingsOverlay.classList.toggle('hidden');
    } else {
      settingsOverlay.classList.toggle('hidden', !show);
    }
  }

  // ========== 设置面板 ==========
  settingsBtn.addEventListener('click', () => {
    toggleSettingsPanel(true);
  });

  closeSettingsBtn.addEventListener('click', () => toggleSettingsPanel(false));
  // 点击遮罩关闭设置面板
  settingsOverlay.addEventListener('click', (e) => {
    if (e.target === settingsOverlay) {
      toggleSettingsPanel(false);
    }
  });

  fontDecreaseBtn.addEventListener('click', () => {
    if (settings.fontSize > 14) {
      settings.fontSize -= 2;
      applySettings();
    }
  });

  fontIncreaseBtn.addEventListener('click', () => {
    if (settings.fontSize < 28) {
      settings.fontSize += 2;
      applySettings();
    }
  });

  lineHeightSlider.addEventListener('input', () => {
    settings.lineHeight = parseFloat(lineHeightSlider.value);
    lineHeightValue.textContent = settings.lineHeight;
  });

  // 字体输入框实时更新
  fontFamilyInput.addEventListener('input', () => {
    settings.fontFamily = fontFamilyInput.value;
    applySettings();
  });

  // 自定义样式实时更新
  extraCssInput.addEventListener('input', () => {
    settings.extraCss = extraCssInput.value;
    applySettings();
  });

  autoReadRadios.forEach(radio => {
    radio.addEventListener('change', () => {
      if (radio.value === 'off') {
        settings.autoScroll = false;
        settings.autoScrollSpeed = null;
        stopAutoScroll();
      } else {
        settings.autoScroll = true;
        settings.autoScrollSpeed = parseInt(radio.value);
        startAutoScroll();
      }
      saveProgress();
    });
  });

  saveSettingsBtn.addEventListener('click', async () => {
    // 保存字体和自定义样式
    settings.fontFamily = fontFamilyInput.value;
    settings.extraCss = extraCssInput.value;

    await saveSettings(settings);
    settingsOverlay.classList.add('hidden');
    showToast('设置已保存');
  });

  return { settingsOverlay, toggleSettingsPanel, applySettings, initSettingInputs };
}
