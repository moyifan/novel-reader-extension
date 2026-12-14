export function createLightbox() {
  const imageLightbox = document.getElementById('imageLightbox');
  const lightboxStage = document.getElementById('lightboxStage');
  const lightboxImage = document.getElementById('lightboxImage');
  const lightboxMessage = document.getElementById('lightboxMessage');
  const lightboxCloseBtn = document.getElementById('lightboxClose');
  const lightboxPrevBtn = document.getElementById('lightboxPrev');
  const lightboxNextBtn = document.getElementById('lightboxNext');
  const lightboxCounter = document.getElementById('lightboxCounter');

  let lightboxSources = [];
  let lightboxIndex = 0;
  let lightboxTrigger = null;
  let lightboxScale = 1;
  let lightboxPanX = 0;
  let lightboxPanY = 0;
  let lightboxDragging = false;
  let lightboxDragStart = null;

  function applyLightboxTransform() {
    lightboxImage.style.transform = `translate(${lightboxPanX}px, ${lightboxPanY}px) scale(${lightboxScale})`;
  }

  function renderLightboxImage() {
    lightboxMessage.classList.add('hidden');
    lightboxImage.classList.remove('hidden');
    lightboxScale = 1;
    lightboxPanX = 0;
    lightboxPanY = 0;
    lightboxImage.src = lightboxSources[lightboxIndex] || '';
    applyLightboxTransform();
    lightboxCounter.textContent = `${lightboxIndex + 1}/${lightboxSources.length}`;
    const multiple = lightboxSources.length > 1;
    lightboxPrevBtn.classList.toggle('hidden', !multiple);
    lightboxNextBtn.classList.toggle('hidden', !multiple);
  }

  function openImageLightbox(sources, index) {
    const list = (sources || []).filter(Boolean);
    if (list.length === 0) return;

    lightboxSources = list;
    lightboxIndex = Math.max(0, Math.min(index, list.length - 1));
    lightboxTrigger = document.activeElement;
    imageLightbox.classList.remove('hidden');
    document.body.classList.add('lightbox-open');
    renderLightboxImage();
    lightboxCloseBtn.focus();
  }

  function closeImageLightbox() {
    if (imageLightbox.classList.contains('hidden')) return;

    imageLightbox.classList.add('hidden');
    document.body.classList.remove('lightbox-open');
    lightboxImage.removeAttribute('src');
    lightboxSources = [];
    if (lightboxTrigger && lightboxTrigger.isConnected) lightboxTrigger.focus();
    lightboxTrigger = null;
  }

  function setLightboxScale(next) {
    lightboxScale = Math.min(3, Math.max(1, Math.round(next * 100) / 100));
    if (lightboxScale === 1) {
      lightboxPanX = 0;
      lightboxPanY = 0;
    }
    applyLightboxTransform();
  }

  function stepLightbox(delta) {
    if (lightboxSources.length < 2) return;
    lightboxIndex = (lightboxIndex + delta + lightboxSources.length) % lightboxSources.length;
    renderLightboxImage();
  }

  lightboxCloseBtn.addEventListener('click', closeImageLightbox);
  lightboxPrevBtn.addEventListener('click', () => stepLightbox(-1));
  lightboxNextBtn.addEventListener('click', () => stepLightbox(1));

  lightboxStage.addEventListener('click', (event) => {
    if (event.target === lightboxStage || event.target === lightboxMessage) closeImageLightbox();
  });

  lightboxImage.addEventListener('load', () => {
    lightboxMessage.classList.add('hidden');
    lightboxImage.classList.remove('hidden');
  });

  lightboxImage.addEventListener('error', () => {
    lightboxImage.classList.add('hidden');
    lightboxMessage.classList.remove('hidden');
  });

  lightboxImage.addEventListener('dblclick', () => {
    lightboxScale = 1;
    lightboxPanX = 0;
    lightboxPanY = 0;
    applyLightboxTransform();
  });

  lightboxStage.addEventListener('wheel', (event) => {
    event.preventDefault();
    setLightboxScale(lightboxScale + (event.deltaY < 0 ? 0.2 : -0.2));
  }, { passive: false });

  lightboxImage.addEventListener('pointerdown', (event) => {
    if (lightboxScale <= 1) return;
    lightboxDragging = true;
    lightboxDragStart = { x: event.clientX - lightboxPanX, y: event.clientY - lightboxPanY };
    lightboxImage.setPointerCapture(event.pointerId);
    lightboxImage.classList.add('dragging');
  });

  lightboxImage.addEventListener('pointermove', (event) => {
    if (!lightboxDragging) return;
    lightboxPanX = event.clientX - lightboxDragStart.x;
    lightboxPanY = event.clientY - lightboxDragStart.y;
    applyLightboxTransform();
  });

  const stopLightboxDrag = () => {
    lightboxDragging = false;
    lightboxImage.classList.remove('dragging');
  };
  lightboxImage.addEventListener('pointerup', stopLightboxDrag);
  lightboxImage.addEventListener('pointercancel', stopLightboxDrag);

  imageLightbox.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeImageLightbox();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      event.stopPropagation();
      stepLightbox(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      event.stopPropagation();
      stepLightbox(1);
    }
  });

  // 抽屉内 Tab 焦点循环

  return { openImageLightbox, imageLightbox };
}
