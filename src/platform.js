(() => {
  'use strict';

  const ns = (globalThis.__IG_VIEWER__ = globalThis.__IG_VIEWER__ || {});

  const IS_INSTAGRAM = /(^|\.)instagram\.com$/i.test(location.hostname);
  const IS_FACEBOOK = /(^|\.)facebook\.com$/i.test(location.hostname);
  const IS_MESSENGER = /(^|\.)messenger\.com$/i.test(location.hostname);
  const IS_THREADS = /(^|\.)threads\.(com|net)$/i.test(location.hostname);
  const IS_X = /(^|\.)(x|twitter)\.com$/i.test(location.hostname);
  const IS_SOCIAL =
    IS_INSTAGRAM || IS_FACEBOOK || IS_MESSENGER || IS_THREADS || IS_X;
  const MIN_IMAGE_WIDTH = IS_SOCIAL
    ? IS_FACEBOOK || IS_MESSENGER || IS_X
      ? 100
      : 200
    : 64;

  const NEXT_LABELS = [
    'next',
    'weiter',
    'suivant',
    'siguiente',
    'seguinte',
    'próximo',
    'proximo',
    'avanti',
    'volgende',
    '下一張',
    '下一张',
    '下一幅',
    '下一步',
    '下一',
    '次へ',
    '다음',
    'далее',
    'ileri',
  ];

  const PREV_LABELS = [
    'previous',
    'prev',
    'back',
    'zurück',
    'précédent',
    'precedent',
    'anterior',
    'voltar',
    'indietro',
    'vorige',
    '上一張',
    '上一张',
    '上一幅',
    '上一步',
    '上一',
    '前へ',
    '이전',
    'назад',
    'geri',
  ];

  const videoIds = new WeakMap();
  let nextVideoId = 1;

  function getVideoId(video) {
    let id = videoIds.get(video);
    if (!id) {
      id = nextVideoId++;
      videoIds.set(video, id);
    }
    return id;
  }

  function isCandidateImage(img, isViewerNode, allowSmallDirect) {
    if (!img || img.tagName !== 'IMG') return false;
    if (isViewerNode && isViewerNode(img)) return false;

    const width = img.clientWidth > 0 ? img.clientWidth : img.naturalWidth || 0;
    const height =
      img.clientHeight > 0 ? img.clientHeight : img.naturalHeight || 0;

    if (!IS_SOCIAL && allowSmallDirect) {
      return width >= 16 || height >= 16;
    }

    if (img.closest('header, nav, [role="navigation"], [role="banner"]')) {
      return false;
    }
    if (IS_X && img.closest('[data-testid="Tweet-User-Avatar"]')) return false;

    return width >= MIN_IMAGE_WIDTH;
  }

  function isCandidateVideo(video, isViewerNode) {
    if (!video || video.tagName !== 'VIDEO') return false;
    if (isViewerNode && isViewerNode(video)) return false;
    if (video.closest('header, nav, [role="navigation"], [role="banner"]')) {
      return false;
    }

    const width =
      video.clientWidth > 0 ? video.clientWidth : video.videoWidth || 0;
    // Portrait Reels can be narrower than the image cutoff in a small window.
    const isPortraitReel = IS_INSTAGRAM && width >= 64 && video.clientHeight >= MIN_IMAGE_WIDTH;
    if (width < MIN_IMAGE_WIDTH && !isPortraitReel) return false;

    const hasSource = !!(
      video.currentSrc ||
      video.src ||
      video.srcObject ||
      video.readyState > 0 ||
      video.querySelector('source[src]')
    );
    return hasSource;
  }

  function areaOf(el) {
    return (el.clientWidth || 0) * (el.clientHeight || 0);
  }

  function rectsOverlapClosely(a, b, requireSimilarSize = false) {
    if (!a || !b || a.width <= 0 || a.height <= 0 || b.width <= 0 || b.height <= 0) {
      return false;
    }
    const interW = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
    const interH = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    const interArea = interW * interH;
    const area = (requireSimilarSize ? Math.max : Math.min)(
      a.width * a.height, b.width * b.height
    );
    return interArea / area >= 0.7;
  }

  function pointInside(img, x, y) {
    const r = img.getBoundingClientRect();
    return (
      r.width > 0 &&
      r.height > 0 &&
      x >= r.left &&
      x <= r.right &&
      y >= r.top &&
      y <= r.bottom
    );
  }

  function resolvePostContext(target) {
    if (IS_MESSENGER) return document.body;
    if (IS_FACEBOOK && /^\/messages(\/|$)/i.test(location.pathname)) {
      return document.body;
    }

    const dialog = target.closest('[role="dialog"]');
    if (dialog) return dialog;

    const article = target.closest('article, [role="article"]');
    if (article) return article;

    if (IS_THREADS) {
      const post = target.closest('[data-pressable-container]');
      if (post) return post;
    }

    if (!IS_SOCIAL) {
      const main = target.closest('main, [role="main"], figure');
      if (main) return main;
    }

    return document.body;
  }

  function extractBackgroundImageUrl(el) {
    if (!(el instanceof Element)) return '';
    try {
      const bg = getComputedStyle(el).backgroundImage;
      if (!bg || bg === 'none') return '';
      const match = bg.match(/url\(\s*(['"]?)(.*?)\1\s*\)/i);
      const url = match && match[2] ? match[2].trim() : '';
      if (!url || /^data:image\/svg\+xml/i.test(url)) return '';
      return new URL(url, location.href).toString();
    } catch (_) {
      return '';
    }
  }

  function resolveBackgroundMedia(target, isViewerNode) {
    let cur = target;
    let depth = 0;
    while (cur && cur instanceof Element && cur !== document.body && depth < 5) {
      if (isViewerNode && isViewerNode(cur)) return null;
      const rect = cur.getBoundingClientRect();
      if (rect.width >= 32 && rect.height >= 32) {
        const bgUrl = extractBackgroundImageUrl(cur);
        if (bgUrl) return cur;
      }
      cur = cur.parentElement;
      depth++;
    }
    return null;
  }

  function resolveMedia(target, x, y, context, isViewerNode) {
    if (!(target instanceof Element)) return null;
    if (!context) return null;

    const directVideo = target.closest('video');
    if (
      directVideo &&
      context.contains(directVideo) &&
      isCandidateVideo(directVideo, isViewerNode)
    ) {
      return directVideo;
    }

    const videos = Array.from(context.querySelectorAll('video')).filter((v) =>
      isCandidateVideo(v, isViewerNode)
    );
    const videosUnder = videos.filter((v) => pointInside(v, x, y));

    const directImg = target.closest('img');
    if (
      directImg &&
      context.contains(directImg) &&
      isCandidateImage(directImg, isViewerNode, true)
    ) {
      if (videosUnder.length) {
        const imgRect = directImg.getBoundingClientRect();
        const matchingVideo = videosUnder.find((v) =>
          rectsOverlapClosely(imgRect, v.getBoundingClientRect())
        );
        if (matchingVideo) return matchingVideo;
      }
      return directImg;
    }

    if (videosUnder.length) {
      videosUnder.sort((a, b) => areaOf(b) - areaOf(a));
      return videosUnder[0];
    }

    const imgs = Array.from(context.querySelectorAll('img')).filter((img) =>
      isCandidateImage(img, isViewerNode)
    );
    const imgsUnder = imgs.filter((img) => pointInside(img, x, y));
    if (imgsUnder.length) {
      imgsUnder.sort((a, b) => areaOf(b) - areaOf(a));
      return imgsUnder[0];
    }

    if (!IS_SOCIAL) {
      return resolveBackgroundMedia(target, isViewerNode);
    }

    return null;
  }

  const CONTEXT_CONTROL_SELECTOR =
    'a[href], button, input, textarea, select, [role="button"], [role="link"], [contenteditable]:not([contenteditable="false"])';

  function isVisibleContextMedia(el, x, y) {
    return pointInside(el, x, y) &&
      (!el.checkVisibility || el.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
  }

  function resolveInstagramVideo(target, x, y, isViewerNode, control, stack) {
    const matches = (el) =>
      isCandidateVideo(el, isViewerNode) && isVisibleContextMedia(el, x, y);

    const direct = target.closest('video');
    if (direct && matches(direct)) return direct;

    const surfaces = [];
    // Stay near the clicked player and never search beyond its post or dialog.
    for (let el = target; el && surfaces.length < 6; el = el.parentElement) {
      if (el.matches('body, html, main, [role="main"]')) break;
      surfaces.push(el);
      if (el.matches('article, [role="article"], [role="dialog"]')) break;
    }
    if (!surfaces.length) return null;
    const scope = surfaces[surfaces.length - 1];
    const controlRect = control?.matches('button, [role="button"]')
      ? control.getBoundingClientRect()
      : null;
    const surfaceRects = surfaces.map((el) => el.getBoundingClientRect());
    const isImage = !!target.closest('img');
    const hasText = !!target.textContent.trim();
    const matchesSurface = (video) => {
      if (!matches(video)) return false;
      const rect = video.getBoundingClientRect();
      if (control && !control.contains(video) && !rectsOverlapClosely(rect, controlRect, true)) {
        return false;
      }
      if ((isImage || (hasText && !target.contains(video))) &&
          !rectsOverlapClosely(rect, surfaceRects[0], true)) {
        return false;
      }
      return true;
    };

    const stacked = stack.find((el) => scope.contains(el) && matchesSurface(el));
    if (stacked) return stacked;

    // Pointer-transparent videos are omitted from elementsFromPoint(). Match
    // the player surface, not just any video whose box happens to be nearby.
    return Array.from(scope.querySelectorAll('video')).find((video) =>
      matchesSurface(video) && surfaceRects.some((rect) =>
        rectsOverlapClosely(rect, video.getBoundingClientRect(), true)
      )
    ) || null;
  }

  function resolveInstagramContextMedia(target, x, y, isViewerNode) {
    if (!IS_INSTAGRAM || !target) return null;
    const control = target.closest(CONTEXT_CONTROL_SELECTOR);
    const stack = document.elementsFromPoint(x, y);
    const video = resolveInstagramVideo(target, x, y, isViewerNode, control, stack);
    if (video) return video;

    if (target.closest('img, video')) return null;
    if (target.textContent.trim()) return null;

    const matches = (el) =>
      (!control || control.contains(el)) &&
      isCandidateImage(el, isViewerNode) && isVisibleContextMedia(el, x, y);

    const wrapper = target.parentElement;
    if (!wrapper || wrapper === document.body) return null;
    const stacked = stack.find((el) => wrapper.contains(el) && matches(el));
    if (stacked) return stacked;

    // Instagram can disable pointer events on the image itself. In that case
    // only consider media that fills the wrapper or its positioned overlay.
    const scope = getComputedStyle(target).position === 'absolute' ? wrapper : target;
    const rect = target.getBoundingClientRect();
    return Array.from(scope.querySelectorAll('img')).find((el) => {
      if (!matches(el)) return false;
      const mediaRect = el.getBoundingClientRect();
      return ['top', 'right', 'bottom', 'left'].every(
        (edge) => Math.abs(rect[edge] - mediaRect[edge]) <= 4
      );
    }) || null;
  }

  function upgradeImageUrl(url) {
    if (!url) return url;
    try {
      const parsed = new URL(url, location.href);
      if (
        /(^|\.)pbs\.twimg\.com$/i.test(parsed.hostname) &&
        parsed.pathname.startsWith('/media/')
      ) {
        if (parsed.searchParams.has('name')) {
          parsed.searchParams.set('name', 'orig');
          return parsed.toString();
        }
        if (/:[a-z0-9]+$/i.test(parsed.pathname)) {
          parsed.pathname = parsed.pathname.replace(/:[a-z0-9]+$/i, ':orig');
          return parsed.toString();
        }
        parsed.searchParams.set('name', 'orig');
        return parsed.toString();
      }
    } catch (_) {
      /* ignore */
    }
    return url;
  }

  function parseSrcsetCandidates(srcset) {
    if (!srcset) return [];
    return srcset
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const segments = part.split(/\s+/);
        let url = segments[0];
        try {
          url = new URL(url, location.href).toString();
        } catch (_) {
          /* ignore */
        }
        const descriptor = segments[1] || '';
        let width = 0;
        if (descriptor.endsWith('w')) {
          width = parseFloat(descriptor) || 0;
        } else if (descriptor.endsWith('x')) {
          width = (parseFloat(descriptor) || 0) * 1000;
        }
        return { url, width };
      })
      .filter((c) => c.url);
  }

  function pickBestImageItem(img) {
    const rawFallback = img.currentSrc || img.src || '';
    let bestRaw = rawFallback;

    const candidates = parseSrcsetCandidates(img.getAttribute('srcset'));
    if (img.parentElement && img.parentElement.tagName === 'PICTURE') {
      for (const source of img.parentElement.querySelectorAll('source[srcset]')) {
        const media = source.getAttribute('media');
        if (media && !window.matchMedia(media).matches) continue;
        candidates.push(...parseSrcsetCandidates(source.getAttribute('srcset')));
      }
    }

    if (candidates.length) {
      candidates.sort((a, b) => b.width - a.width);
      if (candidates[0].url) {
        bestRaw = candidates[0].url;
      }
    }

    if (!bestRaw) return null;
    const upgraded = upgradeImageUrl(bestRaw);
    const fallbackUrl =
      rawFallback && rawFallback !== upgraded
        ? rawFallback
        : bestRaw !== upgraded
          ? bestRaw
          : '';
    return { type: 'image', url: upgraded, fallbackUrl };
  }

  function isDirectHttpUrl(url) {
    return typeof url === 'string' && /^https?:\/\//i.test(url);
  }

  function pickBestVideoItem(video) {
    if (!video || video.tagName !== 'VIDEO') return null;

    const candidates = [video.currentSrc, video.src];
    for (const source of video.querySelectorAll('source[src]')) {
      candidates.push(source.src);
    }

    const directUrl = candidates.find((u) => isDirectHttpUrl(u)) || '';
    const rawSrc = video.currentSrc || video.src || '';
    const isBlob = !directUrl;
    const url = directUrl || rawSrc || 'video-el:' + getVideoId(video);

    return {
      type: 'video',
      url,
      fallbackUrl: '',
      isBlob,
      videoEl: video,
      poster: video.poster || '',
    };
  }

  function pickBestMediaItem(el) {
    if (!el) return null;
    if (el.tagName === 'VIDEO') return pickBestVideoItem(el);
    if (el.tagName === 'IMG') return pickBestImageItem(el);
    if (!IS_SOCIAL) {
      const bgUrl = extractBackgroundImageUrl(el);
      if (bgUrl) {
        const upgraded = upgradeImageUrl(bgUrl);
        return {
          type: 'image',
          url: upgraded,
          fallbackUrl: upgraded !== bgUrl ? bgUrl : '',
        };
      }
    }
    return null;
  }

  function urlKey(url) {
    if (!url) return '';
    if (
      url.startsWith('data:') ||
      url.startsWith('blob:') ||
      url.startsWith('video-el:')
    ) {
      return url;
    }
    try {
      const parsed = new URL(url, location.href);
      return parsed.origin + parsed.pathname;
    } catch (_) {
      return url.split('?')[0].split('#')[0];
    }
  }

  function findCarouselList(el) {
    const slide = el.closest('li');
    const list = slide && slide.parentElement;
    return list && list.tagName === 'UL' ? list : null;
  }

  function collectItemList(elements, isViewerNode) {
    const arr = Array.from(elements);
    const validVideos = arr.filter((el) =>
      el.tagName === 'VIDEO' && isCandidateVideo(el, isViewerNode)
    );
    const videoSlideSet = new Set();
    const videoRects = [];
    for (const v of validVideos) {
      const li = v.closest('li');
      if (li) videoSlideSet.add(li);
      const r = v.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) videoRects.push(r);
    }

    const items = [];
    const seen = new Set();
    for (const el of arr) {
      let item = null;
      if (el.tagName === 'VIDEO') {
        if (!isCandidateVideo(el, isViewerNode)) continue;
        item = pickBestVideoItem(el);
      } else if (el.tagName === 'IMG') {
        if (isViewerNode && isViewerNode(el)) continue;
        const li = el.closest('li');
        if (li && videoSlideSet.has(li)) continue;
        if (videoRects.length) {
          const imgRect = el.getBoundingClientRect();
          if (videoRects.some((vr) => rectsOverlapClosely(imgRect, vr))) {
            continue;
          }
        }
        item = pickBestImageItem(el);
      }
      if (!item || !item.url) continue;
      const key = urlKey(item.url);
      if (seen.has(key)) continue;
      seen.add(key);
      items.push(item);
    }
    return items;
  }

  function collectMediaItems(context, clickedEl, clickedItem, isViewerNode) {
    if (
      !IS_SOCIAL &&
      clickedEl &&
      ((clickedEl.tagName !== 'IMG' && clickedEl.tagName !== 'VIDEO') ||
        clickedEl.closest('header, nav, [role="navigation"], [role="banner"]'))
    ) {
      return {
        items: clickedItem && clickedItem.url ? [clickedItem] : [],
        list: null,
      };
    }

    const list = findCarouselList(clickedEl);
    if (list) {
      const items = collectItemList(
        list.querySelectorAll('img, video'),
        isViewerNode
      );
      if (
        clickedItem &&
        clickedItem.url &&
        !items.some((it) => urlKey(it.url) === urlKey(clickedItem.url))
      ) {
        items.unshift(clickedItem);
      }
      if (items.length) return { items, list };
    }

    let items = [];
    if (context && context !== document.body) {
      const clickedArticle = IS_FACEBOOK
        ? clickedEl.closest('[role="article"]')
        : null;
      const clickedComplementary = IS_FACEBOOK
        ? clickedEl.closest('[role="complementary"]')
        : null;
      const mediaEls = Array.from(context.querySelectorAll('img, video')).filter(
        (el) => {
          if (el.tagName === 'VIDEO') {
            if (!isCandidateVideo(el, isViewerNode)) return false;
          } else if (!isCandidateImage(el, isViewerNode)) {
            return false;
          }
          if (IS_FACEBOOK) {
            if (el.closest('[role="article"]') !== clickedArticle) return false;
            if (!clickedComplementary && el.closest('[role="complementary"]')) {
              return false;
            }
          }
          return true;
        }
      );
      items = collectItemList(mediaEls, isViewerNode);
    }

    if (
      clickedItem &&
      clickedItem.url &&
      !items.some((it) => urlKey(it.url) === urlKey(clickedItem.url))
    ) {
      items.unshift(clickedItem);
    }

    return {
      items: items.length
        ? items
        : clickedItem && clickedItem.url
          ? [clickedItem]
          : [],
      list: null,
    };
  }

  function controlIsUsable(el) {
    return !el.disabled && el.getAttribute('aria-disabled') !== 'true';
  }

  function findByLabel(root, labels) {
    for (const el of root.querySelectorAll(
      'button[aria-label], [role="button"][aria-label]'
    )) {
      const label = (el.getAttribute('aria-label') || '').toLowerCase();
      if (label && labels.some((item) => label.includes(item))) {
        if (controlIsUsable(el)) return el;
      }
    }
    return null;
  }

  function findByGeometry(root, mediaRect, direction) {
    if (!mediaRect || !mediaRect.width) return null;

    const midY = mediaRect.top + mediaRect.height / 2;
    const tolY = Math.min(80, mediaRect.height * 0.25);
    const edge = direction > 0 ? mediaRect.right : mediaRect.left;
    let best = null;
    let bestDist = Infinity;

    for (const el of root.querySelectorAll('button, [role="button"]')) {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (rect.width > 90 || rect.height > 90) continue;
      if (!controlIsUsable(el)) continue;

      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      if (Math.abs(cy - midY) > tolY) continue;
      if (direction > 0) {
        if (cx < mediaRect.left + mediaRect.width * 0.5) continue;
      } else if (cx > mediaRect.left + mediaRect.width * 0.5) {
        continue;
      }

      const dist = Math.abs(cx - edge);
      if (dist > 90) continue;
      if (dist < bestDist) {
        bestDist = dist;
        best = el;
      }
    }

    return best;
  }

  function findCarouselButton(context, mediaRect, direction) {
    const labels = direction > 0 ? NEXT_LABELS : PREV_LABELS;

    if (context && context.querySelectorAll) {
      const byLabel = findByLabel(context, labels);
      if (byLabel) return byLabel;

      const byGeometry = findByGeometry(context, mediaRect, direction);
      if (byGeometry) return byGeometry;
    }

    if (document.body && document.body !== context) {
      const byGeometry = findByGeometry(document.body, mediaRect, direction);
      if (byGeometry) return byGeometry;

      const byLabel = findByLabel(document.body, labels);
      if (byLabel) return byLabel;
    }

    return null;
  }

  function findThreadsNext(context) {
    if (!context || context === document.body) return null;
    if (!context.querySelectorAll) return null;
    return findByLabel(context, NEXT_LABELS);
  }

  function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function clickAndWaitForNewSlide(list, button) {
    const before = list.querySelectorAll('img, video').length;

    return new Promise((resolve) => {
      let settled = false;
      const observer = new MutationObserver(() => {
        if (list.querySelectorAll('img, video').length > before) finish(true);
      });
      const timer = setTimeout(() => finish(false), 900);

      function finish(result) {
        if (settled) return;
        settled = true;
        observer.disconnect();
        clearTimeout(timer);
        resolve(result);
      }

      observer.observe(list, { childList: true, subtree: true });
      button.click();
    });
  }

  async function restoreCarousel(context, mediaRect, steps, isActive) {
    let remaining = steps;
    let guard = 0;

    while (remaining > 0 && guard++ < 40) {
      if (!isActive()) return;
      const prev = findCarouselButton(context, mediaRect, -1);
      if (!prev) return;
      prev.click();
      remaining--;
      await delay(120);
    }
  }

  async function expandGallery({
    context,
    list,
    mediaRect,
    originalUrl,
    isActive,
    initialNext,
    onImages,
    isViewerNode,
  }) {
    const fallbackKey = urlKey(originalUrl);
    let guard = 0;
    let noGrowth = 0;
    let moves = 0;
    let next = initialNext && initialNext.isConnected ? initialNext : null;

    while (guard++ < 40) {
      if (!isActive()) return;
      if (!next || !next.isConnected) {
        next = findCarouselButton(context, mediaRect, 1);
      }
      if (!next) break;

      const grew = await clickAndWaitForNewSlide(list, next);
      moves++;
      if (!isActive()) return;
      if (!next.isConnected) next = null;

      if (grew) {
        noGrowth = 0;
        onImages(
          collectItemList(list.querySelectorAll('img, video'), isViewerNode),
          fallbackKey
        );
        await delay(150);
        if (!isActive()) return;
      } else {
        noGrowth++;
        if (noGrowth >= 3) break;
      }
    }

    if (!isActive()) return;

    onImages(
      collectItemList(list.querySelectorAll('img, video'), isViewerNode),
      fallbackKey
    );

    if (moves > 0) {
      await restoreCarousel(context, mediaRect, moves, isActive);
    }
  }

  async function expandThreadsGallery({
    context,
    mediaRect,
    originalUrl,
    isActive,
    initialNext,
    onImages,
    getImageCount,
    isViewerNode,
  }) {
    const fallbackKey = urlKey(originalUrl);
    let next =
      initialNext && initialNext.isConnected
        ? initialNext
        : findThreadsNext(context);
    if (!next) return;

    let guard = 0;
    let noGrowth = 0;
    let moves = 0;

    while (guard++ < 40) {
      if (!isActive()) return;
      if (!next || !next.isConnected) next = findThreadsNext(context);
      if (!next) break;

      const before = getImageCount();
      next.click();
      moves++;
      await delay(220);
      if (!isActive()) return;
      if (!next.isConnected) next = null;

      onImages(
        collectItemList(
          Array.from(context.querySelectorAll('img, video')).filter((el) =>
            el.tagName === 'VIDEO'
              ? isCandidateVideo(el, isViewerNode)
              : isCandidateImage(el, isViewerNode)
          ),
          isViewerNode
        ),
        fallbackKey
      );

      if (getImageCount() > before) {
        noGrowth = 0;
      } else {
        noGrowth++;
        if (noGrowth >= 3) break;
      }
    }

    if (moves > 0 && isActive()) {
      await restoreCarousel(context, mediaRect, moves, isActive);
    }
  }

  ns.platform = {
    IS_INSTAGRAM,
    IS_FACEBOOK,
    IS_MESSENGER,
    IS_THREADS,
    IS_X,
    IS_SOCIAL,
    urlKey,
    upgradeImageUrl,
    pickBestImageItem,
    pickBestVideoItem,
    pickBestMediaItem,
    resolvePostContext,
    resolveImage: resolveMedia,
    resolveMedia,
    resolveInstagramContextMedia,
    collectImageItems: collectMediaItems,
    collectMediaItems,
    findCarouselButton,
    expandGallery,
    expandThreadsGallery,
  };
})();
