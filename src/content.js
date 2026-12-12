(() => {
  'use strict';

  const ns = globalThis.__IG_VIEWER__;
  if (!ns || !ns.platform || !ns.viewer) return;

  const { platform, viewer } = ns;
  let lastContextClick = null;
  let closeContextMenu = null;

  function onContextMenu(e) {
    closeContextMenu?.();
    lastContextClick = null;
    if (viewer.isOpen()) return;
    const target =
      e.target instanceof Element
        ? e.target
        : e.target && e.target.parentElement
          ? e.target.parentElement
          : null;

    if (e.button === 2 && e.cancelable && platform.IS_INSTAGRAM) {
      const mediaEl = platform.resolveInstagramContextMedia(
        target, e.clientX, e.clientY, viewer.isViewerNode
      );
      if (mediaEl && platform.pickBestMediaItem(mediaEl)?.url) {
        e.preventDefault();
        showContextMenu(e.clientX, e.clientY, mediaEl);
        return;
      }
    }

    lastContextClick = {
      target,
      clientX: e.clientX,
      clientY: e.clientY,
    };
  }

  function showContextMenu(x, y, mediaEl) {
    const host = document.createElement('div');
    host.style.cssText = 'all: initial; position: fixed; inset: 0 auto auto 0; margin: 0; padding: 0; border: 0; background: transparent; z-index: 2147483647;';
    const shadow = host.attachShadow({ mode: 'closed' });
    const style = document.createElement('style');
    style.textContent = `
      button {
        display: block; max-width: calc(100vw - 16px); padding: 9px 14px;
        border: 1px solid #666; border-radius: 8px;
        background: #242428; color: #fff; cursor: pointer;
        font: 14px/1.4 system-ui, sans-serif;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
      }
      button:hover { background: #3c3c42; }
      button:focus-visible { outline: 2px solid #fff; outline-offset: -4px; }
    `;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = '放大檢視圖片／影片';
    shadow.append(style, button);
    if (host.showPopover) host.popover = 'manual';
    document.documentElement.append(host);
    if (host.showPopover) host.showPopover();

    const rect = host.getBoundingClientRect();
    host.style.left = `${Math.max(8, Math.min(x, window.innerWidth - rect.width - 8))}px`;
    host.style.top = `${Math.max(8, Math.min(y, window.innerHeight - rect.height - 8))}px`;

    const controller = new AbortController();
    const options = { capture: true, signal: controller.signal };
    const close = () => {
      controller.abort();
      host.remove();
      closeContextMenu = null;
    };
    closeContextMenu = close;
    window.addEventListener('pointerdown', (event) => {
      if (!event.composedPath().includes(host)) close();
    }, options);
    window.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      close();
    }, options);
    window.addEventListener('scroll', close, options);
    for (const type of ['resize', 'blur']) {
      window.addEventListener(type, close, { signal: controller.signal });
    }
    button.addEventListener('blur', close, { signal: controller.signal });
    button.addEventListener('click', () => {
      close();
      if (mediaEl.isConnected) openFromContext('', '', mediaEl);
    }, { signal: controller.signal });
    button.focus({ preventScroll: true });
  }

  function openFromContext(fallbackSrcUrl, fallbackMediaType, contextMedia = null) {
    if (viewer.isOpen()) return;

    const click = lastContextClick;
    lastContextClick = null;

    let mediaEl = contextMedia;
    let context = mediaEl ? platform.resolvePostContext(mediaEl) : null;

    if (!mediaEl && click) {
      const target =
        click.target && click.target.isConnected
          ? click.target
          : document.elementFromPoint(click.clientX, click.clientY);
      if (target instanceof Element) {
        context = platform.resolvePostContext(target);
        if (context) {
          mediaEl = platform.resolveMedia(
            target,
            click.clientX,
            click.clientY,
            context,
            viewer.isViewerNode
          );
        }
      }
    }

    if (!mediaEl && fallbackSrcUrl) {
      const fallbackKey = platform.urlKey(fallbackSrcUrl);
      if (fallbackMediaType === 'video') {
        const allVideos = Array.from(document.querySelectorAll('video')).filter(
          (el) => !viewer.isViewerNode(el)
        );
        mediaEl =
          allVideos.find((el) => {
            const best = platform.pickBestVideoItem(el);
            return (
              (best && best.url && platform.urlKey(best.url) === fallbackKey) ||
              (el.currentSrc && platform.urlKey(el.currentSrc) === fallbackKey) ||
              (el.src && platform.urlKey(el.src) === fallbackKey)
            );
          }) || null;
      }

      if (!mediaEl) {
        const allImgs = Array.from(document.querySelectorAll('img')).filter(
          (el) => !viewer.isViewerNode(el)
        );
        mediaEl =
          allImgs.find((el) => {
            const best = platform.pickBestImageItem(el);
            return (
              (best && best.url && platform.urlKey(best.url) === fallbackKey) ||
              (el.currentSrc && platform.urlKey(el.currentSrc) === fallbackKey) ||
              (el.src && platform.urlKey(el.src) === fallbackKey)
            );
          }) || null;
      }

      if (mediaEl) {
        context = platform.resolvePostContext(mediaEl);
      }
    }

    if (!mediaEl) {
      if (fallbackSrcUrl) {
        if (fallbackMediaType === 'video') {
          viewer.openGallery(
            [
              {
                type: 'video',
                url: fallbackSrcUrl,
                isBlob: !/^https?:\/\//i.test(fallbackSrcUrl),
                fallbackUrl: '',
              },
            ],
            0
          );
        } else {
          const upgraded = platform.upgradeImageUrl(fallbackSrcUrl);
          viewer.openGallery(
            [
              {
                type: 'image',
                url: upgraded,
                fallbackUrl: upgraded !== fallbackSrcUrl ? fallbackSrcUrl : '',
              },
            ],
            0
          );
        }
      }
      return;
    }

    const picked = platform.pickBestMediaItem(mediaEl);
    const fallbackUpgraded =
      fallbackSrcUrl && fallbackMediaType !== 'video'
        ? platform.upgradeImageUrl(fallbackSrcUrl)
        : fallbackSrcUrl || '';
    const primaryItem =
      picked && picked.url
        ? picked
        : fallbackUpgraded
          ? fallbackMediaType === 'video'
            ? {
                type: 'video',
                url: fallbackUpgraded,
                isBlob: !/^https?:\/\//i.test(fallbackUpgraded),
                fallbackUrl: '',
              }
            : {
                type: 'image',
                url: fallbackUpgraded,
                fallbackUrl:
                  fallbackUpgraded !== fallbackSrcUrl ? fallbackSrcUrl : '',
              }
          : null;
    if (!primaryItem) return;

    const mediaRect = mediaEl.getBoundingClientRect();
    const collected = platform.collectMediaItems(
      context,
      mediaEl,
      primaryItem,
      viewer.isViewerNode
    );
    const index = collected.items.findIndex(
      (item) => platform.urlKey(item.url) === platform.urlKey(primaryItem.url)
    );
    const initialNext = collected.list
      ? platform.findCarouselButton(context, mediaRect, 1)
      : null;

    const token = viewer.openGallery(collected.items, index);
    if (!token) return;

    const isActive = () => viewer.getCurrentToken() === token;
    const onExpandError = (err) => {
      console.warn(
        '[放大檢視圖片] 讀取輪播媒體失敗：',
        err && err.message ? err.message : err
      );
    };

    if (
      platform.IS_SOCIAL &&
      collected.list &&
      (collected.items.length >= 2 || initialNext)
    ) {
      const list = collected.list;
      setTimeout(() => {
        platform
          .expandGallery({
            context,
            list,
            mediaRect,
            originalUrl: primaryItem.url,
            isActive,
            initialNext,
            onImages: viewer.applyItems,
            isViewerNode: viewer.isViewerNode,
          })
          .catch(onExpandError);
      }, 0);
    } else if (platform.IS_THREADS) {
      setTimeout(() => {
        platform
          .expandThreadsGallery({
            context,
            mediaRect,
            originalUrl: primaryItem.url,
            isActive,
            initialNext,
            onImages: viewer.applyItems,
            getImageCount: viewer.getImageCount,
            isViewerNode: viewer.isViewerNode,
          })
          .catch(onExpandError);
      }, 0);
    }
  }

  window.addEventListener('contextmenu', onContextMenu, true);

  chrome.runtime.onMessage.addListener((message) => {
    if (!message || message.type !== 'IG_VIEWER_OPEN_CONTEXT') return;
    openFromContext(message.srcUrl || '', message.mediaType || '');
  });
})();
