// Keep the same timeline when an inline player must switch between MP4 playback
// and silent frames from the same clip (for example, iPhone Low Power Mode).
window.createTekotoLoopPlayer = function (video, canvas) {
  const host = video.parentElement;
  const page = video.closest('[data-page]');
  const context = canvas.getContext('2d', { alpha: false });
  const duration = Number(video.dataset.duration);
  const fps = 10, columns = 4, framesPerSheet = 16;
  const frameCount = Math.round(duration * fps);
  const sheets = new Map();
  let loading = false, ready = false, native = false, visible = false, running = false, userPaused = false;
  let anchor = 0, started = 0, timer, frameCallback, blobUrl;
  let onUpdate = () => {};

  function clock() {
    return (anchor + (running ? (performance.now() - started) / 1000 : 0)) % duration;
  }

  function setClock(time) {
    anchor = time;
    started = performance.now();
  }

  function position() {
    return native ? video.currentTime : clock();
  }

  function sheet(index) {
    if (!sheets.has(index)) {
      const image = new Image();
      image.onload = paint;
      image.onerror = () => {
        if (video.error && !native) host.classList.add('has-error');
      };
      sheets.set(index, image);
      image.src = '/storefront/assets/loop-frames/' + video.dataset.clip + '-' + index + '.webp';
    }
    return sheets.get(index);
  }

  function drawSilentFrame() {
    const frame = Math.min(frameCount - 1, Math.floor(clock() * fps));
    const index = Math.floor(frame / framesPerSheet);
    const next = (index + 1) % Math.ceil(frameCount / framesPerSheet);
    for (const key of sheets.keys()) if (key !== index && key !== next) sheets.delete(key);
    const image = sheet(index);
    if (!image.naturalWidth) return false;
    const w = image.naturalWidth / columns, h = image.naturalHeight / columns;
    const cell = frame % framesPerSheet;
    context.drawImage(image, cell % columns * w, Math.floor(cell / columns) * h, w, h, 0, 0, canvas.width, canvas.height);
    if (running && cell >= framesPerSheet / 2) sheet(next);
    return true;
  }

  function paint() {
    clearTimeout(timer);
    if (frameCallback !== undefined) video.cancelVideoFrameCallback(frameCallback);
    frameCallback = undefined;
    if (!visible || document.hidden || page.hidden) return;
    let drawn = false;
    if (context && native && video.videoWidth && video.readyState >= 2) {
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      drawn = true;
    } else if (context && !native) {
      drawn = drawSilentFrame();
    }
    if (drawn) {
      canvas.hidden = false;
      host.classList.remove('is-loading', 'has-error');
    }
    onUpdate();
    if (!running) return;
    if (native && video.requestVideoFrameCallback) frameCallback = video.requestVideoFrameCallback(paint);
    else timer = setTimeout(paint, native ? 40 : 100);
  }

  function silent() {
    if (native) setClock(video.currentTime);
    native = false;
    paint();
  }

  function tryVideo() {
    if (!ready || !running) return;
    video.play().catch(() => {
      if (!video.paused) return;
      if (!video.muted) video.muted = true;
      silent();
    });
  }

  function sync() {
    const wanted = visible && !page.hidden && !document.hidden && !userPaused;
    if (wanted !== running) {
      const time = position();
      running = wanted;
      setClock(time);
    }
    if (running) {
      if (!loading) { loading = true; load(); }
      else tryVideo();
    } else video.pause();
    paint();
  }

  function seek(time) {
    const t = Math.max(0, Math.min(time, duration - .001));
    setClock(t);
    if (video.readyState >= 1) video.currentTime = t;
    paint();
  }

  video.addEventListener('playing', () => {
    if (!running) { video.pause(); return; }
    if (!native) {
      const t = clock();
      if (Math.abs(video.currentTime - t) > .2) video.currentTime = t;
      native = true;
      sheets.clear();
    }
    paint();
  });
  video.addEventListener('pause', silent);
  video.addEventListener('seeked', paint);
  video.addEventListener('waiting', silent);
  video.addEventListener('error', () => {
    silent();
    if (blobUrl) {
      URL.revokeObjectURL(blobUrl);
      blobUrl = undefined;
      video.src = video.dataset.src;
      tryVideo();
    }
  });

  // The production host can answer a range request with the entire MP4.
  // A single fetch creates a seekable local source on those browsers.
  async function load() {
    try {
      const response = await fetch(video.dataset.src);
      if (!response.ok) throw new Error('Video unavailable');
      blobUrl = URL.createObjectURL(await response.blob());
    } catch { /* The native URL and silent frames remain available. */ }
    ready = true;
    video.src = blobUrl || video.dataset.src;
    video.hidden = false;
    tryVideo();
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }, { threshold: 0.15 }).observe(host);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pageshow', sync);
  window.addEventListener('hashchange', sync);
  sync();

  return {
    get time() { return position(); },
    get duration() { return duration; },
    get playing() { return running; },
    set onUpdate(fn) { onUpdate = fn; onUpdate(); },
    toggle() { userPaused = !userPaused; sync(); },
    seek,
    toggleSound() {
      video.muted = !video.muted;
      if (!video.muted && running && ready) {
        video.play().catch(() => { video.muted = true; if (video.paused) silent(); });
      }
    }
  };
};
