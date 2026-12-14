export function createSpeech({ book, settings, state, processContent, scrollToChapter, stopAutoScroll }) {
  let speechSynthesis = window.speechSynthesis;
  let currentUtterance = null;
  let speechState = 'stopped'; // stopped, playing, paused

  const speechStartBtn = document.getElementById('speechStart');
  const speechPauseBtn = document.getElementById('speechPause');
  const speechStopBtn = document.getElementById('speechStop');
  const speechStatus = document.getElementById('speechStatus');
  const speechRateSlider = document.getElementById('speechRate');
  const speechRateValue = document.getElementById('speechRateValue');
  const speechPitchSlider = document.getElementById('speechPitch');
  const speechPitchValue = document.getElementById('speechPitchValue');
  const speechVoiceSelect = document.getElementById('speechVoice');

  function syncSpeechSettings() {
    if (speechRateSlider) speechRateSlider.value = settings.speechRate || 1;
    if (speechRateValue) speechRateValue.textContent = settings.speechRate || 1;
    if (speechPitchSlider) speechPitchSlider.value = settings.speechPitch || 1;
    if (speechPitchValue) speechPitchValue.textContent = settings.speechPitch || 1;
  }

  function initSpeech() {
    loadVoices();
    speechSynthesis.onvoiceschanged = loadVoices;
  }

  function loadVoices() {
    const voices = speechSynthesis.getVoices();
    speechVoiceSelect.innerHTML = '<option value="">默认语音</option>';
    voices.forEach((voice, index) => {
      const option = document.createElement('option');
      option.value = index;
      option.textContent = `${voice.name} (${voice.lang})`;
      speechVoiceSelect.appendChild(option);
    });
    if (settings.speechVoiceIndex && voices[settings.speechVoiceIndex]) {
      speechVoiceSelect.value = settings.speechVoiceIndex;
    }
  }

  function getChapterText() {
    return book.chapters[state.chapter]?.content || '';
  }

  function startSpeech() {
    if (speechState === 'playing') return;

    const text = processContent(getChapterText());
    if (!text) return;

    currentUtterance = new SpeechSynthesisUtterance(text);
    currentUtterance.rate = settings.speechRate || 1;
    currentUtterance.pitch = settings.speechPitch || 1;

    const voices = speechSynthesis.getVoices();
    if (speechVoiceSelect.value && voices[speechVoiceSelect.value]) {
      currentUtterance.voice = voices[speechVoiceSelect.value];
    }

    currentUtterance.onend = () => {
      speechState = 'stopped';
      updateSpeechUI();
      // 自动下一章
      if (state.chapter < book.totalChapters - 1) {
        scrollToChapter(state.chapter + 1);
        setTimeout(startSpeech, 500);
      }
    };

    currentUtterance.onerror = () => {
      speechState = 'stopped';
      updateSpeechUI();
    };

    speechSynthesis.speak(currentUtterance);
    speechState = 'playing';
    stopAutoScroll();
    updateSpeechUI();
  }

  function pauseSpeech() {
    speechSynthesis.pause();
    speechState = 'paused';
    updateSpeechUI();
  }

  function resumeSpeech() {
    speechSynthesis.resume();
    speechState = 'playing';
    updateSpeechUI();
  }

  function stopSpeech() {
    speechSynthesis.cancel();
    speechState = 'stopped';
    updateSpeechUI();
  }

  function updateSpeechUI() {
    switch (speechState) {
      case 'playing':
        speechStartBtn.style.display = 'none';
        speechPauseBtn.style.display = 'inline-block';
        speechStopBtn.style.display = 'inline-block';
        speechStatus.textContent = '朗读中...';
        break;
      case 'paused':
        speechStartBtn.style.display = 'inline-block';
        speechStartBtn.textContent = '继续';
        speechPauseBtn.style.display = 'none';
        speechStopBtn.style.display = 'inline-block';
        speechStatus.textContent = '已暂停';
        break;
      default:
        speechStartBtn.style.display = 'inline-block';
        speechStartBtn.textContent = '开始朗读';
        speechPauseBtn.style.display = 'none';
        speechStopBtn.style.display = 'none';
        speechStatus.textContent = '就绪';
    }
  }

  // 语音事件绑定
  speechStartBtn.addEventListener('click', () => {
    if (speechState === 'paused') {
      resumeSpeech();
    } else {
      startSpeech();
    }
  });

  speechPauseBtn.addEventListener('click', pauseSpeech);
  speechStopBtn.addEventListener('click', stopSpeech);

  speechRateSlider.addEventListener('input', () => {
    speechRateValue.textContent = speechRateSlider.value;
    settings.speechRate = parseFloat(speechRateSlider.value);
  });

  speechPitchSlider.addEventListener('input', () => {
    speechPitchValue.textContent = speechPitchSlider.value;
    settings.speechPitch = parseFloat(speechPitchSlider.value);
  });

  speechVoiceSelect.addEventListener('change', () => {
    settings.speechVoiceIndex = parseInt(speechVoiceSelect.value) || 0;
  });

  return { initSpeech, syncSpeechSettings, stopSpeech, isActive: () => speechState !== 'stopped' };
}
