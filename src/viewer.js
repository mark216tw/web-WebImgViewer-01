(() => {
  'use strict';

  const ns = (globalThis.__IG_VIEWER__ = globalThis.__IG_VIEWER__ || {});
  const { urlKey } = ns.platform;

  const HOST_ID = 'ig-image-viewer-host';
  const MIN_SCALE = 1;
  const MAX_SCALE = 8;
  const WHEEL_FACTOR = 1.15;
  const DBLCLICK_SCALE = 2;
  const FULLSCREEN_IDLE_MS = 2500;

  const OVERLAY_CSS = `
    * { box-sizing: border-box; }
    :host(.is-fullscreen) {
      width: 100vw;
      height: 100vh;
      background: #000;
    }
    :host(.is-fullscreen) .backdrop {
      background: #000;
    }
    :host(.is-fullscreen) .viewer-img,
    :host(.is-fullscreen) .viewer-video {
      max-width: 100vw;
      max-height: 100vh;
      box-shadow: none;
    }
    :host(.is-fullscreen.ui-idle) .backdrop,
    :host(.is-fullscreen.ui-idle) .viewer-img,
    :host(.is-fullscreen.ui-idle) .viewer-video {
      cursor: none !important;
    }
    :host(.is-fullscreen.ui-idle) .toolbar,
    :host(.is-fullscreen.ui-idle) .nav,
    :host(.is-fullscreen.ui-idle) .status-pill,
    :host(.is-fullscreen.ui-idle) .video-controls {
      opacity: 0;
      pointer-events: none;
    }
    .backdrop {
      position: fixed; inset: 0; display: flex; align-items: center;
      justify-content: center; background: rgba(0, 0, 0, 0.92);
      overflow: hidden; cursor: zoom-out;
    }
    .viewer-img,
    .viewer-video {
      flex-shrink: 0;
      max-width: 92vw; max-height: 88vh; transform-origin: center center;
      user-select: none; -webkit-user-drag: none;
      box-shadow: 0 8px 40px rgba(0, 0, 0, 0.6); cursor: default;
      will-change: transform;
      transition: opacity 0.12s ease;
    }
    .viewer-video {
      background: #000;
      object-fit: contain;
    }
    .viewer-img[hidden],
    .viewer-video[hidden] {
      display: none;
    }
    .viewer-img.loading,
    .viewer-video.loading {
      opacity: 0;
    }
    .spinner {
      position: fixed; top: 50%; left: 50%;
      width: 36px; height: 36px; margin: -18px 0 0 -18px;
      border: 3px solid rgba(255, 255, 255, 0.22);
      border-top-color: #fff; border-radius: 50%;
      animation: igv-spin 0.75s linear infinite;
      pointer-events: none; z-index: 2;
    }
    .spinner[hidden] { display: none; }
    @keyframes igv-spin {
      to { transform: rotate(360deg); }
    }
    .toolbar {
      position: fixed; top: 16px; right: 16px; display: flex;
      gap: 10px; z-index: 3;
      transition: opacity 0.25s ease;
    }
    .btn {
      display: flex; align-items: center; justify-content: center;
      width: 32px; height: 32px; padding: 0; border: 1px solid rgba(139, 139, 149, 0.65); border-radius: 50%;
      background: rgba(52, 52, 58, 0.55); color: #fff; cursor: pointer;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
      transition: background 0.15s ease, transform 0.15s ease;
    }
    .btn svg { filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.7)); }
    .btn:hover:not(:disabled), .btn.menu-open { background: rgba(76, 76, 84, 0.65); }
    .btn:active:not(:disabled) { transform: scale(0.94); }
    .btn:focus-visible { outline: 2px solid #fff; outline-offset: -4px; }
    .btn:disabled { color: #a9a9b2; cursor: wait; }
    .btn.success, .btn.success:hover:not(:disabled) { background: rgba(33, 110, 57, 0.65); }
    .download-wrap {
      position: relative;
      display: flex;
    }
    .download-menu {
      position: absolute;
      top: calc(100% + 8px);
      right: 0;
      min-width: 152px;
      padding: 6px;
      border-radius: 12px;
      background: rgba(24, 24, 28, 0.94);
      backdrop-filter: blur(12px);
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.55);
      border: 1px solid rgba(255, 255, 255, 0.12);
      display: flex;
      flex-direction: column;
      gap: 2px;
      z-index: 5;
    }
    .download-menu[hidden] { display: none; }
    .download-menu-title {
      padding: 4px 10px 6px;
      color: rgba(255, 255, 255, 0.55);
      font: 600 11px/1.2 system-ui, -apple-system, sans-serif;
      letter-spacing: 0.04em;
      user-select: none;
    }
    .download-option {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      width: 100%;
      padding: 8px 10px;
      border: none;
      border-radius: 8px;
      background: transparent;
      color: #fff;
      font: 13px/1.3 system-ui, -apple-system, sans-serif;
      text-align: left;
      cursor: pointer;
      transition: background 0.12s ease;
    }
    .download-option:hover,
    .download-option:focus-visible {
      background: rgba(255, 255, 255, 0.16);
      outline: none;
    }
    .download-option-ext {
      font-size: 11px;
      color: rgba(255, 255, 255, 0.55);
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    .download-divider {
      height: 1px;
      margin: 4px 6px;
      background: rgba(255, 255, 255, 0.12);
    }
    .download-divider[hidden],
    .download-option[hidden] { display: none; }
    .nav {
      position: fixed; top: 50%; margin-top: -19px;
      width: 38px; height: 38px; z-index: 3;
    }
    .nav-prev { left: 16px; }
    .nav-next { right: 16px; }
    .nav[hidden], .status-pill[hidden] { display: none; }
    .status-pill {
      position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%);
      padding: 5px 14px; border-radius: 999px; background: rgba(0, 0, 0, 0.6);
      color: #fff; font: 13px/1.4 system-ui, -apple-system, sans-serif;
      z-index: 3; pointer-events: none; letter-spacing: 0.02em;
      transition: opacity 0.25s ease;
    }
    .status-pill.above-controls {
      bottom: 74px;
    }
    .video-controls {
      position: fixed; bottom: 18px; left: 50%; transform: translateX(-50%);
      display: flex; align-items: center; gap: 10px;
      width: min(520px, calc(100vw - 32px));
      padding: 8px 14px; border-radius: 999px;
      background: rgba(36, 36, 40, 0.5);
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.45);
      color: #fff; font: 12px/1 system-ui, -apple-system, sans-serif;
      z-index: 3;
      transition: opacity 0.25s ease;
    }
    .video-controls[hidden] { display: none; }
    .vc-btn {
      display: flex; align-items: center; justify-content: center;
      width: 26px; height: 26px; padding: 0; border: none; border-radius: 50%;
      background: transparent; color: #fff; cursor: pointer; flex-shrink: 0;
      transition: background 0.15s ease;
    }
    .vc-btn:hover { background: rgba(255, 255, 255, 0.18); }
    .vc-btn:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
    .vc-time {
      flex-shrink: 0; font-variant-numeric: tabular-nums;
      color: rgba(255, 255, 255, 0.9); min-width: 78px; text-align: center;
    }
    .vc-seek {
      flex: 1; min-width: 60px; height: 4px; margin: 0;
      accent-color: #fff; cursor: pointer;
    }
    .toast {
      position: fixed; top: 70px; right: 16px;
      padding: 8px 14px; border-radius: 8px;
      background: rgba(24, 24, 28, 0.9); color: #fff;
      font: 13px/1.4 system-ui, -apple-system, sans-serif;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
      z-index: 4; pointer-events: none;
      opacity: 0; transform: translateY(-6px);
      transition: opacity 0.18s ease, transform 0.18s ease;
    }
    .toast.visible { opacity: 1; transform: translateY(0); }
    .toast.error { background: rgba(185, 28, 28, 0.92); }
  `;

  const ICONS = {
    rotate:
      '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>',
    copy:
      '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    download:
      '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>',
    check:
      '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
    close:
      '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>',
    prev:
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
    next:
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>',
    play:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>',
    pause:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>',
    volumeOn:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
    volumeOff:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>',
    fullscreenEnter:
      '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>',
    fullscreenExit:
      '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v3a2 2 0 0 1-2 2H3"/><path d="M21 8h-3a2 2 0 0 1-2-2V3"/><path d="M3 16h3a2 2 0 0 1 2 2v3"/><path d="M16 21v-3a2 2 0 0 1 2-2h3"/></svg>',
    vcFullscreenEnter:
      '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>',
    vcFullscreenExit:
      '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v3a2 2 0 0 1-2 2H3"/><path d="M21 8h-3a2 2 0 0 1-2-2V3"/><path d="M3 16h3a2 2 0 0 1 2 2v3"/><path d="M16 21v-3a2 2 0 0 1 2-2h3"/></svg>',
  };

  let host = null;
  let els = null;
  let galleryToken = 0;
  let toastTimer = null;
  let fullscreenIdleTimer = null;
  let pointerOverControls = false;
  let cachedBase = null;
  let detachVideoControlListeners = null;
  const preloadedUrls = new Set();

  const state = {
    open: false,
    mediaType: 'image',
    videoMode: '',
    sourceVideo: null,
    seeking: false,
    url: '',
    scale: MIN_SCALE,
    rotation: 0,
    x: 0,
    y: 0,
    dragging: false,
    dragStartX: 0,
    dragStartY: 0,
    pointerId: null,
    items: [],
    index: 0,
    usedFallback: false,
    downloading: false,
    downloadMenuOpen: false,
    copying: false,
  };

  function activeMediaEl() {
    if (!els) return null;
    return state.mediaType === 'video' ? els.video : els.img;
  }

  function controlVideoEl() {
    if (!els) return null;
    if (state.videoMode === 'mirror' && state.sourceVideo) {
      return state.sourceVideo;
    }
    return els.video;
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const total = Math.floor(sec);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const ss = s < 10 ? '0' + s : '' + s;
    if (h > 0) {
      const mm = m < 10 ? '0' + m : '' + m;
      return h + ':' + mm + ':' + ss;
    }
    return m + ':' + ss;
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function isViewerNode(node) {
    return !!(host && node && node.getRootNode() === host.shadowRoot);
  }

  function showToast(message, isError) {
    if (!els) return;
    clearTimeout(toastTimer);
    els.toast.textContent = message;
    els.toast.classList.toggle('error', !!isError);
    els.toast.classList.add('visible');
    toastTimer = setTimeout(() => {
      if (els) els.toast.classList.remove('visible');
    }, 2000);
  }

  function flashButtonSuccess(btn, originalIcon) {
    btn.classList.add('success');
    btn.innerHTML = ICONS.check;
    setTimeout(() => {
      if (!btn.isConnected) return;
      btn.classList.remove('success');
      btn.innerHTML = originalIcon;
    }, 1200);
  }

  function buildOverlay() {
    host = document.createElement('div');
    host.id = HOST_ID;
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:none;';

    const shadow = host.attachShadow({ mode: 'open' });

    const sheet = new CSSStyleSheet();
    sheet.replaceSync(OVERLAY_CSS);
    shadow.adoptedStyleSheets = [sheet];

    const backdrop = document.createElement('div');
    backdrop.className = 'backdrop';

    const img = document.createElement('img');
    img.className = 'viewer-img';
    img.alt = '';
    img.draggable = false;

    const video = document.createElement('video');
    video.className = 'viewer-video';
    video.playsInline = true;
    video.hidden = true;
    video.draggable = false;

    const spinner = document.createElement('div');
    spinner.className = 'spinner';
    spinner.hidden = true;

    const toolbar = document.createElement('div');
    toolbar.className = 'toolbar';

    const rotateBtn = document.createElement('button');
    rotateBtn.className = 'btn';
    rotateBtn.type = 'button';
    rotateBtn.title = '旋轉 90° (R)';
    rotateBtn.setAttribute('aria-label', '旋轉 90°');
    rotateBtn.innerHTML = ICONS.rotate;

    const copyBtn = document.createElement('button');
    copyBtn.className = 'btn';
    copyBtn.type = 'button';
    copyBtn.title = '複製圖片 (C)';
    copyBtn.setAttribute('aria-label', '複製圖片');
    copyBtn.innerHTML = ICONS.copy;

    const downloadWrap = document.createElement('div');
    downloadWrap.className = 'download-wrap';

    const downloadBtn = document.createElement('button');
    downloadBtn.className = 'btn';
    downloadBtn.type = 'button';
    downloadBtn.title = '下載圖片 (D)';
    downloadBtn.setAttribute('aria-label', '下載圖片');
    downloadBtn.setAttribute('aria-haspopup', 'menu');
    downloadBtn.setAttribute('aria-expanded', 'false');
    downloadBtn.innerHTML = ICONS.download;

    const downloadMenu = document.createElement('div');
    downloadMenu.className = 'download-menu';
    downloadMenu.setAttribute('role', 'menu');
    downloadMenu.hidden = true;

    const downloadMenuTitle = document.createElement('div');
    downloadMenuTitle.className = 'download-menu-title';
    downloadMenuTitle.textContent = '選擇下載格式';
    downloadMenu.appendChild(downloadMenuTitle);

    const downloadFormats = [
      { format: 'jpg', label: 'JPG', ext: '.jpg' },
      { format: 'png', label: 'PNG', ext: '.png' },
      { format: 'webp', label: 'WebP', ext: '.webp' },
      { format: 'pdf', label: 'PDF', ext: '.pdf' },
    ];
    for (const item of downloadFormats) {
      const opt = document.createElement('button');
      opt.className = 'download-option';
      opt.type = 'button';
      opt.setAttribute('role', 'menuitem');
      opt.dataset.format = item.format;
      opt.innerHTML =
        '<span>' +
        item.label +
        '</span><span class="download-option-ext">' +
        item.ext +
        '</span>';
      downloadMenu.appendChild(opt);
    }

    const downloadOriginalDivider = document.createElement('div');
    downloadOriginalDivider.className = 'download-divider';
    downloadMenu.appendChild(downloadOriginalDivider);

    const downloadOriginalOpt = document.createElement('button');
    downloadOriginalOpt.className = 'download-option';
    downloadOriginalOpt.type = 'button';
    downloadOriginalOpt.setAttribute('role', 'menuitem');
    downloadOriginalOpt.dataset.format = 'original';
    downloadOriginalOpt.innerHTML =
      '<span>原始格式</span><span class="download-option-ext">ORIG</span>';
    downloadMenu.appendChild(downloadOriginalOpt);

    downloadWrap.append(downloadBtn, downloadMenu);

    const fullscreenBtn = document.createElement('button');
    fullscreenBtn.className = 'btn';
    fullscreenBtn.type = 'button';
    fullscreenBtn.title = '全螢幕 (F)';
    fullscreenBtn.setAttribute('aria-label', '全螢幕');
    fullscreenBtn.innerHTML = ICONS.fullscreenEnter;

    const closeBtn = document.createElement('button');
    closeBtn.className = 'btn';
    closeBtn.type = 'button';
    closeBtn.title = '關閉 (Esc)';
    closeBtn.setAttribute('aria-label', '關閉');
    closeBtn.innerHTML = ICONS.close;

    const prevBtn = document.createElement('button');
    prevBtn.className = 'btn nav nav-prev';
    prevBtn.type = 'button';
    prevBtn.title = '上一張 (←)';
    prevBtn.setAttribute('aria-label', '上一張');
    prevBtn.hidden = true;
    prevBtn.innerHTML = ICONS.prev;

    const nextBtn = document.createElement('button');
    nextBtn.className = 'btn nav nav-next';
    nextBtn.type = 'button';
    nextBtn.title = '下一張 (→)';
    nextBtn.setAttribute('aria-label', '下一張');
    nextBtn.hidden = true;
    nextBtn.innerHTML = ICONS.next;

    const statusPill = document.createElement('div');
    statusPill.className = 'status-pill';
    statusPill.hidden = true;

    const videoControls = document.createElement('div');
    videoControls.className = 'video-controls';
    videoControls.hidden = true;

    const playBtn = document.createElement('button');
    playBtn.className = 'vc-btn';
    playBtn.type = 'button';
    playBtn.title = '播放／暫停 (Space)';
    playBtn.setAttribute('aria-label', '播放／暫停');
    playBtn.innerHTML = ICONS.play;

    const timeLabel = document.createElement('span');
    timeLabel.className = 'vc-time';
    timeLabel.textContent = '0:00 / 0:00';

    const seekBar = document.createElement('input');
    seekBar.className = 'vc-seek';
    seekBar.type = 'range';
    seekBar.min = '0';
    seekBar.max = '1000';
    seekBar.value = '0';
    seekBar.setAttribute('aria-label', '影片進度');

    const muteBtn = document.createElement('button');
    muteBtn.className = 'vc-btn';
    muteBtn.type = 'button';
    muteBtn.title = '靜音／取消靜音 (M)';
    muteBtn.setAttribute('aria-label', '靜音／取消靜音');
    muteBtn.innerHTML = ICONS.volumeOn;

    const vcFullscreenBtn = document.createElement('button');
    vcFullscreenBtn.className = 'vc-btn';
    vcFullscreenBtn.type = 'button';
    vcFullscreenBtn.title = '全螢幕 (F)';
    vcFullscreenBtn.setAttribute('aria-label', '全螢幕');
    vcFullscreenBtn.innerHTML = ICONS.vcFullscreenEnter;

    videoControls.append(playBtn, timeLabel, seekBar, muteBtn, vcFullscreenBtn);

    const toast = document.createElement('div');
    toast.className = 'toast';

    toolbar.append(rotateBtn, copyBtn, downloadWrap, fullscreenBtn, closeBtn);
    backdrop.append(img, video);
    shadow.append(
      backdrop,
      spinner,
      toolbar,
      prevBtn,
      nextBtn,
      statusPill,
      videoControls,
      toast
    );

    els = {
      shadow,
      backdrop,
      img,
      video,
      spinner,
      toolbar,
      rotateBtn,
      copyBtn,
      downloadWrap,
      downloadBtn,
      downloadMenu,
      downloadOriginalDivider,
      downloadOriginalOpt,
      fullscreenBtn,
      closeBtn,
      prevBtn,
      nextBtn,
      statusPill,
      videoControls,
      playBtn,
      timeLabel,
      seekBar,
      muteBtn,
      vcFullscreenBtn,
      toast,
    };

    backdrop.addEventListener('click', (e) => {
      if (state.downloadMenuOpen) {
        closeDownloadMenu();
        return;
      }
      if (e.target === backdrop) close();
    });
    rotateBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeDownloadMenu();
      rotate();
    });
    copyBtn.addEventListener('click', (e) => {
      closeDownloadMenu();
      copyMedia(e);
    });
    downloadBtn.addEventListener('click', onDownloadButtonClick);
    downloadMenu.addEventListener('click', (e) => {
      e.stopPropagation();
      const option =
        e.target instanceof Element
          ? e.target.closest('.download-option')
          : null;
      if (!option) return;
      const format = option.dataset.format;
      closeDownloadMenu();
      if (format) download(null, format);
    });
    downloadMenu.addEventListener('pointerdown', (e) => e.stopPropagation());
    fullscreenBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeDownloadMenu();
      toggleFullscreen();
    });
    closeBtn.addEventListener('click', close);
    prevBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeDownloadMenu();
      step(-1);
    });
    nextBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeDownloadMenu();
      step(1);
    });

    videoControls.addEventListener('click', (e) => e.stopPropagation());
    videoControls.addEventListener('dblclick', (e) => e.stopPropagation());
    videoControls.addEventListener('pointerdown', (e) => e.stopPropagation());
    playBtn.addEventListener('click', togglePlayPause);
    muteBtn.addEventListener('click', toggleMute);
    vcFullscreenBtn.addEventListener('click', toggleFullscreen);

    const hoverTargets = [toolbar, videoControls, prevBtn, nextBtn];
    for (const el of hoverTargets) {
      el.addEventListener('pointerenter', () => {
        pointerOverControls = true;
        wakeFullscreenUi();
      });
      el.addEventListener('pointerleave', () => {
        pointerOverControls = false;
        scheduleFullscreenIdle();
      });
    }
    seekBar.addEventListener('pointerdown', () => {
      state.seeking = true;
    });
    seekBar.addEventListener('input', onSeekInput);
    seekBar.addEventListener('change', () => {
      onSeekInput();
      state.seeking = false;
      scheduleFullscreenIdle();
    });

    img.addEventListener('dblclick', onDoubleClick);
    img.addEventListener('load', onImageLoad);
    img.addEventListener('error', onImageError);

    img.addEventListener('pointerdown', onPointerDown);
    img.addEventListener('pointermove', onPointerMove);
    img.addEventListener('pointerup', onPointerUp);
    img.addEventListener('pointercancel', onPointerUp);

    video.addEventListener('dblclick', onDoubleClick);
    video.addEventListener('loadedmetadata', onVideoReady);
    video.addEventListener('loadeddata', onVideoReady);
    video.addEventListener('resize', onVideoReady);
    video.addEventListener('error', onVideoError);

    video.addEventListener('pointerdown', onPointerDown);
    video.addEventListener('pointermove', onPointerMove);
    video.addEventListener('pointerup', onPointerUp);
    video.addEventListener('pointercancel', onPointerUp);

    host.addEventListener('wheel', onWheel, { passive: false });
    host.addEventListener('pointermove', wakeFullscreenUi);
    host.addEventListener('pointerdown', wakeFullscreenUi);

    (document.body || document.documentElement).appendChild(host);
  }

  function getFullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }

  function isFullscreen() {
    return !!(host && getFullscreenElement() === host);
  }

  function clearFullscreenIdle() {
    clearTimeout(fullscreenIdleTimer);
    fullscreenIdleTimer = null;
    if (host) host.classList.remove('ui-idle');
  }

  function scheduleFullscreenIdle() {
    clearTimeout(fullscreenIdleTimer);
    fullscreenIdleTimer = null;
    if (
      !isFullscreen() ||
      pointerOverControls ||
      state.dragging ||
      state.seeking ||
      state.downloadMenuOpen
    ) {
      return;
    }
    fullscreenIdleTimer = setTimeout(() => {
      if (
        host &&
        isFullscreen() &&
        !pointerOverControls &&
        !state.dragging &&
        !state.seeking &&
        !state.downloadMenuOpen
      ) {
        host.classList.add('ui-idle');
      }
    }, FULLSCREEN_IDLE_MS);
  }

  function wakeFullscreenUi() {
    if (!isFullscreen()) return;
    if (host) host.classList.remove('ui-idle');
    scheduleFullscreenIdle();
  }

  function syncFullscreenState() {
    if (!host || !els) return;
    const fs = isFullscreen();
    host.classList.toggle('is-fullscreen', fs);

    els.fullscreenBtn.innerHTML = fs
      ? ICONS.fullscreenExit
      : ICONS.fullscreenEnter;
    els.fullscreenBtn.title = fs ? '退出全螢幕 (F)' : '全螢幕 (F)';
    els.fullscreenBtn.setAttribute('aria-label', fs ? '退出全螢幕' : '全螢幕');

    els.vcFullscreenBtn.innerHTML = fs
      ? ICONS.vcFullscreenExit
      : ICONS.vcFullscreenEnter;
    els.vcFullscreenBtn.title = fs ? '退出全螢幕 (F)' : '全螢幕 (F)';
    els.vcFullscreenBtn.setAttribute(
      'aria-label',
      fs ? '退出全螢幕' : '全螢幕'
    );

    if (fs) {
      wakeFullscreenUi();
    } else {
      pointerOverControls = false;
      clearFullscreenIdle();
    }

    if (state.open) {
      refreshCachedBase();
      clampPan();
      applyLayoutAndTransform();
    }
  }

  function exitFullscreen() {
    if (!isFullscreen()) return;
    const exitFn = document.exitFullscreen || document.webkitExitFullscreen;
    if (typeof exitFn !== 'function') return;
    try {
      const res = exitFn.call(document);
      if (res && typeof res.catch === 'function') {
        res.catch(() => {});
      }
    } catch (_) {
      /* ignore */
    }
  }

  function enterFullscreen() {
    if (!host || !state.open || isFullscreen()) return;
    const reqFn = host.requestFullscreen || host.webkitRequestFullscreen;
    if (typeof reqFn !== 'function') {
      showToast('瀏覽器不支援全螢幕', true);
      return;
    }
    try {
      const res = reqFn.call(host);
      if (res && typeof res.catch === 'function') {
        res.catch(() => {
          showToast('無法進入全螢幕', true);
        });
      }
    } catch (_) {
      showToast('無法進入全螢幕', true);
    }
  }

  function toggleFullscreen() {
    if (!state.open) return;
    if (isFullscreen()) {
      exitFullscreen();
    } else {
      enterFullscreen();
    }
  }

  function computeBaseSize() {
    let nw = 0;
    let nh = 0;
    if (state.mediaType === 'video') {
      nw =
        els.video.videoWidth ||
        (state.sourceVideo ? state.sourceVideo.videoWidth : 0);
      nh =
        els.video.videoHeight ||
        (state.sourceVideo ? state.sourceVideo.videoHeight : 0);
    } else {
      nw = els.img.naturalWidth;
      nh = els.img.naturalHeight;
    }
    if (!nw || !nh) return null;
    const swapped = state.rotation % 180 !== 0;
    const visualNw = swapped ? nh : nw;
    const visualNh = swapped ? nw : nh;
    const fs = isFullscreen();
    const maxW = fs ? window.innerWidth : window.innerWidth * 0.92;
    const maxH = fs ? window.innerHeight : window.innerHeight * 0.88;
    const fit = fs
      ? Math.min(maxW / visualNw, maxH / visualNh)
      : Math.min(1, maxW / visualNw, maxH / visualNh);
    return {
      width: nw * fit,
      height: nh * fit,
      visualWidth: visualNw * fit,
      visualHeight: visualNh * fit,
    };
  }

  function refreshCachedBase() {
    cachedBase = computeBaseSize();
    return cachedBase;
  }

  function buildTransformString() {
    const parts = [];
    if (state.x !== 0 || state.y !== 0 || state.scale > MIN_SCALE) {
      parts.push(
        'translate3d(' + Math.round(state.x) + 'px, ' + Math.round(state.y) + 'px, 0)'
      );
    }
    if (state.rotation !== 0) {
      parts.push('rotate(' + state.rotation + 'deg)');
    }
    if (!cachedBase && state.scale > MIN_SCALE) {
      parts.push('scale(' + state.scale + ')');
    }
    return parts.join(' ');
  }

  function applyPanTransform() {
    const media = activeMediaEl();
    if (!media) return;
    media.style.transform = buildTransformString();
  }

  function applyLayoutAndTransform() {
    const media = activeMediaEl();
    if (!media) return;
    const fs = isFullscreen();
    const base = refreshCachedBase();
    if (state.scale <= MIN_SCALE && state.rotation === 0 && !fs) {
      media.style.maxWidth = '92vw';
      media.style.maxHeight = '88vh';
      media.style.width = '';
      media.style.height = '';
      media.style.transform = '';
    } else if (base) {
      media.style.maxWidth = 'none';
      media.style.maxHeight = 'none';
      media.style.width = Math.round(base.width * state.scale) + 'px';
      media.style.height = Math.round(base.height * state.scale) + 'px';
      media.style.transform = buildTransformString();
    } else {
      media.style.maxWidth = fs ? '100vw' : '92vw';
      media.style.maxHeight = fs ? '100vh' : '88vh';
      media.style.width = '';
      media.style.height = '';
      media.style.transform = buildTransformString();
    }

    updateCursor();
    updateStatusPill();
  }

  function updateCursor() {
    const media = activeMediaEl();
    if (!media) return;
    media.style.cursor =
      state.scale > MIN_SCALE
        ? state.dragging
          ? 'grabbing'
          : 'grab'
        : 'zoom-in';
  }

  function clampPan() {
    const media = activeMediaEl();
    if (!media) return;
    const base = cachedBase || refreshCachedBase();
    const renderedWidth = base
      ? base.visualWidth * state.scale
      : media.offsetWidth * state.scale;
    const renderedHeight = base
      ? base.visualHeight * state.scale
      : media.offsetHeight * state.scale;
    const maxX = Math.max(0, (renderedWidth - window.innerWidth) / 2);
    const maxY = Math.max(0, (renderedHeight - window.innerHeight) / 2);
    state.x = clamp(state.x, -maxX, maxX);
    state.y = clamp(state.y, -maxY, maxY);
  }

  function zoomTo(targetScale, clientX, clientY) {
    const s0 = state.scale;
    const s1 = clamp(targetScale, MIN_SCALE, MAX_SCALE);
    if (s1 === s0) return;

    const k = s1 / s0;
    const cx = typeof clientX === 'number' ? clientX : window.innerWidth / 2;
    const cy = typeof clientY === 'number' ? clientY : window.innerHeight / 2;
    const dx = cx - window.innerWidth / 2;
    const dy = cy - window.innerHeight / 2;
    state.x = k * state.x + (1 - k) * dx;
    state.y = k * state.y + (1 - k) * dy;
    state.scale = s1;

    if (state.scale === MIN_SCALE) {
      state.x = 0;
      state.y = 0;
    }

    refreshCachedBase();
    clampPan();
    applyLayoutAndTransform();
  }

  function onWheel(e) {
    if (!state.open) return;
    e.preventDefault();
    e.stopPropagation();
    wakeFullscreenUi();

    const factor = e.deltaY < 0 ? WHEEL_FACTOR : 1 / WHEEL_FACTOR;
    zoomTo(state.scale * factor, e.clientX, e.clientY);
  }

  function onDoubleClick(e) {
    if (!state.open) return;
    e.preventDefault();
    if (state.scale <= MIN_SCALE) {
      zoomTo(DBLCLICK_SCALE, e.clientX, e.clientY);
    } else {
      resetZoom();
    }
  }

  function onPointerDown(e) {
    if (e.button !== 0) return;
    if (state.scale <= MIN_SCALE) return;
    const media = activeMediaEl();
    if (!media) return;
    e.preventDefault();
    state.dragging = true;
    state.pointerId = e.pointerId;
    state.dragStartX = e.clientX - state.x;
    state.dragStartY = e.clientY - state.y;
    media.setPointerCapture(e.pointerId);
    updateCursor();
  }

  function onPointerMove(e) {
    if (!state.dragging || e.pointerId !== state.pointerId) return;
    e.preventDefault();
    state.x = e.clientX - state.dragStartX;
    state.y = e.clientY - state.dragStartY;
    clampPan();
    applyPanTransform();
  }

  function onPointerUp(e) {
    if (!state.dragging || e.pointerId !== state.pointerId) return;
    state.dragging = false;
    state.pointerId = null;
    const media = activeMediaEl();
    if (media) {
      try {
        media.releasePointerCapture(e.pointerId);
      } catch (_) {
        /* ignore */
      }
    }
    updateCursor();
    scheduleFullscreenIdle();
  }

  function onImageLoad() {
    if (!state.open || state.mediaType !== 'image') return;
    els.spinner.hidden = true;
    els.img.classList.remove('loading');
    refreshCachedBase();
    clampPan();
    applyLayoutAndTransform();
  }

  function onImageError() {
    if (!state.open || state.mediaType !== 'image') return;
    const currentItem = state.items[state.index];
    if (
      currentItem &&
      currentItem.fallbackUrl &&
      !state.usedFallback &&
      currentItem.fallbackUrl !== state.url
    ) {
      state.usedFallback = true;
      state.url = currentItem.fallbackUrl;
      currentItem.url = currentItem.fallbackUrl;
      els.img.src = state.url;
      return;
    }
    els.spinner.hidden = true;
    els.img.classList.remove('loading');
    showToast('圖片載入失敗', true);
  }

  function syncVideoControls() {
    if (!els || state.mediaType !== 'video') return;
    const ctrl = controlVideoEl();
    if (!ctrl) return;

    const paused = ctrl.paused;
    els.playBtn.innerHTML = paused ? ICONS.play : ICONS.pause;
    els.playBtn.title = paused ? '播放 (Space)' : '暫停 (Space)';

    const muted = ctrl.muted || ctrl.volume === 0;
    els.muteBtn.innerHTML = muted ? ICONS.volumeOff : ICONS.volumeOn;
    els.muteBtn.title = muted ? '取消靜音 (M)' : '靜音 (M)';

    const duration = ctrl.duration;
    const current = ctrl.currentTime || 0;
    if (Number.isFinite(duration) && duration > 0) {
      els.timeLabel.textContent = formatTime(current) + ' / ' + formatTime(duration);
      if (!state.seeking) {
        els.seekBar.value = String(Math.round((current / duration) * 1000));
      }
      els.seekBar.disabled = false;
    } else {
      els.timeLabel.textContent = formatTime(current);
      els.seekBar.value = '0';
      els.seekBar.disabled = true;
    }
  }

  function attachVideoControlListeners(ctrl) {
    if (detachVideoControlListeners) {
      detachVideoControlListeners();
      detachVideoControlListeners = null;
    }
    if (!ctrl) return;

    const events = [
      'timeupdate',
      'play',
      'pause',
      'ended',
      'volumechange',
      'loadedmetadata',
      'durationchange',
    ];
    for (const evt of events) {
      ctrl.addEventListener(evt, syncVideoControls);
    }
    detachVideoControlListeners = () => {
      for (const evt of events) {
        ctrl.removeEventListener(evt, syncVideoControls);
      }
    };
    syncVideoControls();
  }

  function togglePlayPause() {
    if (!state.open || state.mediaType !== 'video') return;
    const ctrl = controlVideoEl();
    if (!ctrl) return;
    if (ctrl.paused) {
      ctrl.play().catch(() => {});
      if (state.videoMode === 'mirror' && els.video.paused) {
        els.video.play().catch(() => {});
      }
    } else {
      ctrl.pause();
    }
    syncVideoControls();
  }

  function toggleMute() {
    if (!state.open || state.mediaType !== 'video') return;
    const ctrl = controlVideoEl();
    if (!ctrl) return;
    ctrl.muted = !ctrl.muted;
    if (!ctrl.muted && ctrl.volume === 0) {
      ctrl.volume = 1;
    }
    syncVideoControls();
  }

  function seekBy(seconds) {
    if (!state.open || state.mediaType !== 'video') return;
    const ctrl = controlVideoEl();
    if (!ctrl || !Number.isFinite(ctrl.duration) || ctrl.duration <= 0) return;
    ctrl.currentTime = clamp(ctrl.currentTime + seconds, 0, ctrl.duration);
    syncVideoControls();
  }

  function onSeekInput() {
    if (!state.open || state.mediaType !== 'video') return;
    const ctrl = controlVideoEl();
    if (!ctrl || !Number.isFinite(ctrl.duration) || ctrl.duration <= 0) return;
    const ratio = Number(els.seekBar.value) / 1000;
    ctrl.currentTime = clamp(ratio * ctrl.duration, 0, ctrl.duration);
    els.timeLabel.textContent =
      formatTime(ctrl.currentTime) + ' / ' + formatTime(ctrl.duration);
  }

  function captureSnapshotDataUrl(videoEl) {
    if (!videoEl || !videoEl.videoWidth || !videoEl.videoHeight) return '';
    try {
      const canvas = document.createElement('canvas');
      canvas.width = videoEl.videoWidth;
      canvas.height = videoEl.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return '';
      ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/png');
    } catch (_) {
      return '';
    }
  }

  function captureVideoFrameBlob() {
    return new Promise((resolve, reject) => {
      const targetVideo =
        state.videoMode === 'mirror' &&
        state.sourceVideo &&
        state.sourceVideo.readyState >= 2
          ? state.sourceVideo
          : els.video;
      if (
        !targetVideo ||
        !targetVideo.videoWidth ||
        !targetVideo.videoHeight
      ) {
        reject(new Error('影片尚未載入完成'));
        return;
      }
      try {
        const canvas = document.createElement('canvas');
        canvas.width = targetVideo.videoWidth;
        canvas.height = targetVideo.videoHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('無法建立畫布'));
          return;
        }
        ctx.drawImage(targetVideo, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error('畫面擷取失敗'));
        }, 'image/png');
      } catch (err) {
        reject(new Error('此影片受跨來源限制，無法擷取畫面'));
      }
    });
  }

  function onVideoReady() {
    if (!state.open || state.mediaType !== 'video') return;
    els.spinner.hidden = true;
    els.video.classList.remove('loading');
    refreshCachedBase();
    clampPan();
    applyLayoutAndTransform();
    syncVideoControls();
  }

  function onVideoError() {
    if (!state.open || state.mediaType !== 'video' || !state.videoMode) return;
    const currentItem = state.items[state.index];
    if (
      state.videoMode === 'direct' &&
      currentItem &&
      currentItem.videoEl &&
      currentItem.videoEl.isConnected
    ) {
      startMirrorVideo(currentItem);
      return;
    }
    els.spinner.hidden = true;
    els.video.classList.remove('loading');
    showToast('影片載入失敗', true);
  }

  function cleanupVideo() {
    if (detachVideoControlListeners) {
      detachVideoControlListeners();
      detachVideoControlListeners = null;
    }
    if (els && els.video) {
      els.video.pause();
      els.video.srcObject = null;
      els.video.removeAttribute('src');
      els.video.removeAttribute('poster');
      els.video.load();
      els.video.hidden = true;
      els.video.classList.remove('loading');
      els.video.style.width = '';
      els.video.style.height = '';
      els.video.style.transform = '';
      els.video.style.maxWidth = '';
      els.video.style.maxHeight = '';
    }
    if (els) {
      els.videoControls.hidden = true;
      els.statusPill.classList.remove('above-controls');
    }
    state.videoMode = '';
    state.sourceVideo = null;
    state.seeking = false;
  }

  function startMirrorVideo(item) {
    const srcVideo = item.videoEl;
    if (!srcVideo || !srcVideo.isConnected) {
      els.spinner.hidden = true;
      els.video.classList.remove('loading');
      if (item.poster) {
        els.video.poster = item.poster;
        showToast('原影片已被頁面卸載，僅顯示封面', true);
      } else {
        showToast('無法讀取影片串流', true);
      }
      return;
    }

    const captureFn = srcVideo.captureStream || srcVideo.mozCaptureStream;
    if (typeof captureFn !== 'function') {
      els.spinner.hidden = true;
      els.video.classList.remove('loading');
      showToast('瀏覽器不支援鏡像此影片', true);
      return;
    }

    let stream = null;
    try {
      stream = captureFn.call(srcVideo);
    } catch (_) {
      els.spinner.hidden = true;
      els.video.classList.remove('loading');
      showToast('此影片受跨來源限制，無法放大檢視', true);
      return;
    }

    state.videoMode = 'mirror';
    state.sourceVideo = srcVideo;

    const snapshot = captureSnapshotDataUrl(srcVideo) || item.poster || '';
    if (snapshot) {
      els.video.poster = snapshot;
    }

    els.video.removeAttribute('src');
    els.video.muted = true;
    els.video.srcObject = stream;
    els.video.play().catch(() => {});

    attachVideoControlListeners(srcVideo);

    if (srcVideo.videoWidth > 0 && srcVideo.videoHeight > 0) {
      onVideoReady();
    } else {
      applyLayoutAndTransform();
    }
  }

  function updateToolbarLabels(item) {
    if (!els) return;
    if (state.mediaType === 'video') {
      els.copyBtn.title = '複製目前畫面 (C)';
      els.copyBtn.setAttribute('aria-label', '複製目前畫面');
      const isBlob = !!(item && item.isBlob);
      els.downloadBtn.title = isBlob
        ? '下載目前畫面（選擇格式） (D)'
        : '下載影片 (D)';
      els.downloadBtn.setAttribute(
        'aria-label',
        isBlob ? '下載目前畫面' : '下載影片'
      );
      els.downloadBtn.setAttribute('aria-haspopup', isBlob ? 'menu' : 'false');
    } else {
      els.copyBtn.title = '複製圖片 (C)';
      els.copyBtn.setAttribute('aria-label', '複製圖片');
      els.downloadBtn.title = '下載圖片（選擇格式） (D)';
      els.downloadBtn.setAttribute('aria-label', '下載圖片');
      els.downloadBtn.setAttribute('aria-haspopup', 'menu');
    }
  }

  function resetZoom() {
    state.scale = MIN_SCALE;
    state.x = 0;
    state.y = 0;
    refreshCachedBase();
    clampPan();
    applyLayoutAndTransform();
  }

  function resetView() {
    state.scale = MIN_SCALE;
    state.rotation = 0;
    state.x = 0;
    state.y = 0;
    refreshCachedBase();
    clampPan();
    applyLayoutAndTransform();
  }

  function rotate() {
    if (!state.open) return;
    state.rotation = (state.rotation + 90) % 360;
    state.x = 0;
    state.y = 0;
    refreshCachedBase();
    clampPan();
    applyLayoutAndTransform();
  }

  function updateStatusPill() {
    if (!els) return;
    const total = state.items.length;
    const parts = [];
    if (total > 1) {
      parts.push(state.index + 1 + ' / ' + total);
    }
    if (state.scale > MIN_SCALE) {
      parts.push(Math.round(state.scale * 100) + '%');
    }
    if (state.rotation !== 0) {
      parts.push(state.rotation + '°');
    }
    els.statusPill.hidden = parts.length === 0;
    els.statusPill.textContent = parts.join(' · ');
  }

  function updateNav() {
    if (!els) return;
    const multi = state.items.length > 1;
    els.prevBtn.hidden = !multi;
    els.nextBtn.hidden = !multi;
    updateStatusPill();
  }

  function preloadAdjacent() {
    const total = state.items.length;
    if (total < 2) return;
    const indices = [
      (state.index + 1) % total,
      (state.index - 1 + total) % total,
    ];
    for (const idx of indices) {
      const item = state.items[idx];
      if (!item || !item.url || item.type === 'video' || preloadedUrls.has(item.url)) {
        continue;
      }
      preloadedUrls.add(item.url);
      const preloader = new Image();
      preloader.src = item.url;
    }
  }

  function showMedia(index) {
    const total = state.items.length;
    if (!total) return;

    closeDownloadMenu();
    cleanupVideo();

    state.index = ((index % total) + total) % total;
    const item = state.items[state.index];
    state.mediaType = item.type === 'video' ? 'video' : 'image';
    state.url = item.url;
    state.usedFallback = false;
    state.scale = MIN_SCALE;
    state.rotation = 0;
    state.x = 0;
    state.y = 0;
    state.dragging = false;
    state.pointerId = null;
    cachedBase = null;

    updateToolbarLabels(item);

    if (state.mediaType === 'video') {
      els.img.hidden = true;
      els.img.classList.remove('loading');
      els.img.removeAttribute('src');

      els.video.hidden = false;
      els.video.classList.add('loading');
      els.spinner.hidden = false;
      els.videoControls.hidden = false;
      els.statusPill.classList.add('above-controls');

      const canUseDirect = !item.isBlob && /^https?:\/\//i.test(item.url);
      if (canUseDirect) {
        const srcVideo = item.videoEl;
        let initialTime = 0;
        let initialMuted = false;
        let initialLoop = true;
        if (srcVideo) {
          initialTime = srcVideo.currentTime || 0;
          initialMuted = srcVideo.muted;
          initialLoop = srcVideo.loop !== false;
          if (!srcVideo.paused) srcVideo.pause();
        }
        state.videoMode = 'direct';
        state.sourceVideo = srcVideo || null;

        if (item.poster) {
          els.video.poster = item.poster;
        }
        els.video.muted = initialMuted;
        els.video.loop = initialLoop;
        els.video.srcObject = null;
        els.video.src = item.url;
        attachVideoControlListeners(els.video);

        const onInitMeta = () => {
          if (initialTime > 0 && Number.isFinite(els.video.duration)) {
            els.video.currentTime = clamp(initialTime, 0, els.video.duration);
          }
          els.video.play().catch(() => {});
        };
        els.video.addEventListener('loadedmetadata', onInitMeta, { once: true });
        applyLayoutAndTransform();
      } else {
        startMirrorVideo(item);
      }
    } else {
      els.img.hidden = false;
      els.img.classList.add('loading');
      els.spinner.hidden = false;
      els.img.src = state.url;

      if (els.img.complete && els.img.naturalWidth > 0) {
        onImageLoad();
      } else {
        applyLayoutAndTransform();
      }
    }

    updateNav();
    preloadAdjacent();
  }

  function step(delta) {
    if (state.items.length < 2) return;
    showMedia(state.index + delta);
  }

  function applyItems(items, fallbackKey) {
    if (!items || !items.length) return;

    const merged = [];
    const seen = new Set();
    for (const item of state.items.concat(items)) {
      if (!item || !item.url) continue;
      const key = urlKey(item.url);
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(item);
    }
    if (merged.length === state.items.length) return;

    const currentKey = state.url ? urlKey(state.url) : '';
    state.items = merged;
    let index = state.items.findIndex((it) => urlKey(it.url) === currentKey);
    if (index < 0 && fallbackKey) {
      index = state.items.findIndex((it) => urlKey(it.url) === fallbackKey);
    }
    state.index = index >= 0 ? index : 0;
    updateNav();
    preloadAdjacent();
  }

  function openGallery(items, index) {
    if (!host) buildOverlay();
    galleryToken++;
    state.items = (items || []).filter((it) => it && it.url);
    if (!state.items.length) return 0;

    state.open = true;
    host.style.display = 'block';
    showMedia(clamp(index, 0, state.items.length - 1));
    return galleryToken;
  }

  function close() {
    if (!host) return;
    closeDownloadMenu();
    exitFullscreen();
    clearFullscreenIdle();
    pointerOverControls = false;
    host.classList.remove('is-fullscreen');
    galleryToken++;
    cleanupVideo();
    host.style.display = 'none';
    state.open = false;
    state.mediaType = 'image';
    state.dragging = false;
    state.pointerId = null;
    state.scale = MIN_SCALE;
    state.rotation = 0;
    state.x = 0;
    state.y = 0;
    state.items = [];
    state.index = 0;
    state.usedFallback = false;
    cachedBase = null;
    els.spinner.hidden = true;
    els.img.hidden = false;
    els.img.classList.remove('loading');
    els.img.removeAttribute('src');
    updateNav();
  }

  function isDirectVideoItem() {
    if (state.mediaType !== 'video') return false;
    const currentItem = state.items[state.index];
    return !!(currentItem && !currentItem.isBlob);
  }

  function closeDownloadMenu() {
    if (!state.downloadMenuOpen) return;
    state.downloadMenuOpen = false;
    if (els) {
      els.downloadMenu.hidden = true;
      els.downloadBtn.classList.remove('menu-open');
      els.downloadBtn.setAttribute('aria-expanded', 'false');
    }
    scheduleFullscreenIdle();
  }

  function openDownloadMenu() {
    if (!els || !state.open || state.downloading) return;
    const isImage = state.mediaType === 'image';
    els.downloadOriginalDivider.hidden = !isImage;
    els.downloadOriginalOpt.hidden = !isImage;
    state.downloadMenuOpen = true;
    els.downloadMenu.hidden = false;
    els.downloadBtn.classList.add('menu-open');
    els.downloadBtn.setAttribute('aria-expanded', 'true');
    wakeFullscreenUi();
  }

  function toggleDownloadMenu() {
    if (state.downloadMenuOpen) {
      closeDownloadMenu();
    } else {
      openDownloadMenu();
    }
  }

  function onDownloadButtonClick(e) {
    if (e && e.stopPropagation) e.stopPropagation();
    if (!state.url || state.downloading) return;
    if (isDirectVideoItem()) {
      closeDownloadMenu();
      download(null, 'original');
      return;
    }
    toggleDownloadMenu();
  }

  function extractBaseFilename(url, fallbackBase) {
    try {
      const parsed = new URL(url, location.href);
      let name = decodeURIComponent(
        parsed.pathname.substring(parsed.pathname.lastIndexOf('/') + 1)
      );
      name = name.replace(/:[a-z0-9]+$/i, '');
      name = name.replace(/[\\/:*?"<>|]+/g, '_');
      name = name.replace(/\.[a-z0-9]{1,8}$/i, '');
      if (name) return name;
    } catch (_) {
      /* ignore */
    }
    return fallbackBase || 'photo';
  }

  function uint8ToBase64(bytes) {
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  function base64ToUint8(base64) {
    const binary = atob(base64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  function buildSingleImagePdfDataUrl(jpegDataUrl, pixelWidth, pixelHeight) {
    const commaIdx = jpegDataUrl.indexOf(',');
    if (commaIdx < 0) throw new Error('JPEG 資料格式錯誤');
    const jpegBytes = base64ToUint8(jpegDataUrl.slice(commaIdx + 1));

    const ptW = Math.max(1, +(pixelWidth * 0.75).toFixed(2));
    const ptH = Math.max(1, +(pixelHeight * 0.75).toFixed(2));

    const encoder = new TextEncoder();
    const parts = [];
    let totalLen = 0;
    const pushBytes = (arr) => {
      parts.push(arr);
      totalLen += arr.length;
    };
    const pushText = (str) => pushBytes(encoder.encode(str));

    pushText('%PDF-1.4\n');
    pushBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

    const offsets = [0];

    offsets.push(totalLen);
    pushText('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

    offsets.push(totalLen);
    pushText('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

    offsets.push(totalLen);
    pushText(
      '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' +
        ptW +
        ' ' +
        ptH +
        '] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n'
    );

    offsets.push(totalLen);
    pushText(
      '4 0 obj\n<< /Type /XObject /Subtype /Image /Width ' +
        pixelWidth +
        ' /Height ' +
        pixelHeight +
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' +
        jpegBytes.length +
        ' >>\nstream\n'
    );
    pushBytes(jpegBytes);
    pushText('\nendstream\nendobj\n');

    const contentStream = 'q ' + ptW + ' 0 0 ' + ptH + ' 0 0 cm /Im0 Do Q\n';
    const contentBytes = encoder.encode(contentStream);
    offsets.push(totalLen);
    pushText(
      '5 0 obj\n<< /Length ' + contentBytes.length + ' >>\nstream\n'
    );
    pushBytes(contentBytes);
    pushText('endstream\nendobj\n');

    const xrefOffset = totalLen;
    pushText('xref\n0 6\n0000000000 65535 f \n');
    for (let i = 1; i <= 5; i++) {
      pushText(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
    }
    pushText(
      'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' +
        xrefOffset +
        '\n%%EOF\n'
    );

    const pdfBytes = new Uint8Array(totalLen);
    let pos = 0;
    for (const part of parts) {
      pdfBytes.set(part, pos);
      pos += part.length;
    }
    return 'data:application/pdf;base64,' + uint8ToBase64(pdfBytes);
  }

  function renderSourceToFormatDataUrl(sourceEl, width, height, format) {
    if (!width || !height) {
      throw new Error('圖片尺寸無效');
    }
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('無法建立畫布');

    if (format === 'jpg' || format === 'pdf') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(sourceEl, 0, 0, width, height);

    if (format === 'jpg') {
      return canvas.toDataURL('image/jpeg', 0.92);
    }
    if (format === 'png') {
      return canvas.toDataURL('image/png');
    }
    if (format === 'webp') {
      return canvas.toDataURL('image/webp', 0.92);
    }
    if (format === 'pdf') {
      const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.92);
      return buildSingleImagePdfDataUrl(jpegDataUrl, width, height);
    }
    throw new Error('不支援的格式：' + format);
  }

  function fetchSourceImageDataUrl(url) {
    if (url.startsWith('data:')) return Promise.resolve(url);
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage(
        { type: 'IG_VIEWER_FETCH_DATA_URL', url },
        (response) => {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message));
            return;
          }
          if (!response || !response.ok || !response.dataUrl) {
            reject(
              new Error(
                response && response.error ? response.error : '無法讀取圖片'
              )
            );
            return;
          }
          resolve(response.dataUrl);
        }
      );
    });
  }

  function loadImageElement(src) {
    return new Promise((resolve, reject) => {
      const temp = new Image();
      temp.onload = () => resolve(temp);
      temp.onerror = () => reject(new Error('圖片解碼失敗'));
      temp.src = src;
    });
  }

  function download(e, format) {
    if (e && e.stopPropagation) e.stopPropagation();
    if (!state.url || state.downloading) return;

    const targetFormat = format || 'original';
    const currentItem = state.items[state.index];
    const isBlobVideo =
      state.mediaType === 'video' && (!currentItem || currentItem.isBlob);

    state.downloading = true;
    els.downloadBtn.disabled = true;

    const finish = (ok, errText, successMsg) => {
      state.downloading = false;
      if (els) els.downloadBtn.disabled = false;
      if (ok) {
        flashButtonSuccess(els.downloadBtn, ICONS.download);
        showToast(successMsg || '已開始下載');
      } else {
        showToast('下載失敗：' + (errText || '請重新整理頁面後再試'), true);
      }
    };

    const sendDownload = (payload, successMsg) => {
      try {
        chrome.runtime.sendMessage(payload, (response) => {
          if (chrome.runtime.lastError) {
            finish(false, chrome.runtime.lastError.message);
            return;
          }
          if (!response || !response.ok) {
            finish(
              false,
              response && response.error ? response.error : '未知錯誤'
            );
            return;
          }
          finish(true, '', successMsg);
        });
      } catch (err) {
        finish(false, err && err.message ? err.message : String(err));
      }
    };

    if (isBlobVideo) {
      const videoFormat = targetFormat === 'original' ? 'png' : targetFormat;
      const targetVideo =
        state.videoMode === 'mirror' &&
        state.sourceVideo &&
        state.sourceVideo.readyState >= 2
          ? state.sourceVideo
          : els.video;
      try {
        const dataUrl = renderSourceToFormatDataUrl(
          targetVideo,
          targetVideo ? targetVideo.videoWidth : 0,
          targetVideo ? targetVideo.videoHeight : 0,
          videoFormat
        );
        sendDownload(
          {
            type: 'IG_VIEWER_DOWNLOAD',
            url: dataUrl,
            mediaType: 'image',
            filename: 'video-frame-' + Date.now() + '.' + videoFormat,
          },
          '已下載目前影片畫面 (' + videoFormat.toUpperCase() + ')'
        );
      } catch (err) {
        finish(
          false,
          err && err.message ? err.message : '無法擷取目前影片畫面'
        );
      }
      return;
    }

    if (state.mediaType === 'video' || targetFormat === 'original') {
      sendDownload(
        {
          type: 'IG_VIEWER_DOWNLOAD',
          url: state.url,
          mediaType: state.mediaType,
        },
        '已開始下載'
      );
      return;
    }

    const baseName = extractBaseFilename(state.url, 'photo');
    fetchSourceImageDataUrl(state.url)
      .then((dataUrl) => loadImageElement(dataUrl))
      .then((imgEl) =>
        renderSourceToFormatDataUrl(
          imgEl,
          imgEl.naturalWidth,
          imgEl.naturalHeight,
          targetFormat
        )
      )
      .then((convertedDataUrl) => {
        sendDownload(
          {
            type: 'IG_VIEWER_DOWNLOAD',
            url: convertedDataUrl,
            mediaType: 'image',
            filename: baseName + '.' + targetFormat,
          },
          '已開始下載 ' + targetFormat.toUpperCase()
        );
      })
      .catch((err) => {
        finish(false, err && err.message ? err.message : String(err));
      });
  }

  function dataUrlToPngBlob(dataUrl) {
    return new Promise((resolve, reject) => {
      const temp = new Image();
      temp.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = temp.naturalWidth;
        canvas.height = temp.naturalHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('無法建立畫布'));
          return;
        }
        ctx.drawImage(temp, 0, 0);
        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error('圖片轉檔失敗'));
        }, 'image/png');
      };
      temp.onerror = () => reject(new Error('圖片解碼失敗'));
      temp.src = dataUrl;
    });
  }

  function copyMedia(e) {
    if (e && e.stopPropagation) e.stopPropagation();
    if (!state.url || state.copying) return;

    if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
      showToast('瀏覽器不支援複製圖片', true);
      return;
    }

    state.copying = true;
    els.copyBtn.disabled = true;

    const finish = (ok, errText, successMsg) => {
      state.copying = false;
      if (els) els.copyBtn.disabled = false;
      if (ok) {
        flashButtonSuccess(els.copyBtn, ICONS.copy);
        showToast(successMsg || '已複製圖片到剪貼簿');
      } else {
        showToast('複製失敗：' + (errText || '未知錯誤'), true);
      }
    };

    if (state.mediaType === 'video') {
      captureVideoFrameBlob()
        .then((pngBlob) =>
          navigator.clipboard.write([
            new ClipboardItem({ 'image/png': pngBlob }),
          ])
        )
        .then(() => finish(true, '', '已複製目前畫面到剪貼簿'))
        .catch((err) =>
          finish(false, err && err.message ? err.message : String(err))
        );
      return;
    }

    try {
      chrome.runtime.sendMessage(
        { type: 'IG_VIEWER_FETCH_DATA_URL', url: state.url },
        (response) => {
          if (chrome.runtime.lastError) {
            finish(false, chrome.runtime.lastError.message);
            return;
          }
          if (!response || !response.ok || !response.dataUrl) {
            finish(false, response && response.error ? response.error : '無法讀取圖片');
            return;
          }

          dataUrlToPngBlob(response.dataUrl)
            .then((pngBlob) =>
              navigator.clipboard.write([
                new ClipboardItem({ 'image/png': pngBlob }),
              ])
            )
            .then(() => finish(true))
            .catch((err) =>
              finish(false, err && err.message ? err.message : String(err))
            );
        }
      );
    } catch (err) {
      finish(false, err && err.message ? err.message : String(err));
    }
  }

  const SCROLL_KEYS = new Set([
    ' ',
    'PageUp',
    'PageDown',
    'Home',
    'End',
    'ArrowUp',
    'ArrowDown',
  ]);

  function onKeyDown(e) {
    if (!state.open) return;

    wakeFullscreenUi();

    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (state.downloadMenuOpen) {
        closeDownloadMenu();
      } else if (isFullscreen()) {
        exitFullscreen();
      } else {
        close();
      }
      return;
    }

    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      e.stopPropagation();
      if (state.items.length > 1) {
        step(-1);
      } else if (state.mediaType === 'video') {
        seekBy(-5);
      }
      return;
    }

    if (e.key === 'ArrowRight') {
      e.preventDefault();
      e.stopPropagation();
      if (state.items.length > 1) {
        step(1);
      } else if (state.mediaType === 'video') {
        seekBy(5);
      }
      return;
    }

    if (e.key === ' ' && state.mediaType === 'video') {
      e.preventDefault();
      e.stopPropagation();
      togglePlayPause();
      return;
    }

    if (SCROLL_KEYS.has(e.key)) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }

    if (e.altKey) return;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
      e.preventDefault();
      e.stopPropagation();
      copyMedia();
      return;
    }

    if (e.ctrlKey || e.metaKey) return;

    if ((e.key === 'm' || e.key === 'M') && state.mediaType === 'video') {
      e.preventDefault();
      e.stopPropagation();
      toggleMute();
      return;
    }

    if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      e.stopPropagation();
      zoomTo(state.scale * WHEEL_FACTOR);
      return;
    }

    if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      e.stopPropagation();
      zoomTo(state.scale / WHEEL_FACTOR);
      return;
    }

    if (e.key === '0') {
      e.preventDefault();
      e.stopPropagation();
      resetView();
      return;
    }

    if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      e.stopPropagation();
      rotate();
      return;
    }

    if (e.key === 'd' || e.key === 'D') {
      e.preventDefault();
      e.stopPropagation();
      onDownloadButtonClick();
      return;
    }

    if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      e.stopPropagation();
      toggleFullscreen();
      return;
    }

    if (e.key === 'c' || e.key === 'C') {
      e.preventDefault();
      e.stopPropagation();
      copyMedia();
    }
  }

  window.addEventListener('keydown', onKeyDown, true);
  document.addEventListener('fullscreenchange', syncFullscreenState);
  document.addEventListener('webkitfullscreenchange', syncFullscreenState);
  window.addEventListener('resize', () => {
    if (!state.open) return;
    refreshCachedBase();
    clampPan();
    applyLayoutAndTransform();
  });

  ns.viewer = {
    isOpen: () => state.open,
    isViewerNode,
    getCurrentToken: () => galleryToken,
    getImageCount: () => state.items.length,
    openGallery,
    applyItems,
    close,
  };
})();
