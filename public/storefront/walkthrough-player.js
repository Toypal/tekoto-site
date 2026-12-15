(() => {
  'use strict';
  const player = document.getElementById('walkthrough-player');
  const video = player.querySelector('video');
  const toggle = player.querySelector('.walkthrough-toggle');
  const controls = player.querySelector('.walkthrough-controls');
  const timeline = controls.querySelector('input');
  const clock = controls.querySelector('.walkthrough-clock');
  const sound = controls.querySelector('[data-control="sound"]');
  const picture = player.querySelector('.walkthrough-picture');
  const openVideo = player.querySelector('.walkthrough-open');
  const fullscreen = controls.querySelector('[data-control="fullscreen"]');
  const loop = createTekotoLoopPlayer(video, picture);
  let scrubbing = false;

  function inFullscreen() {
    return document.fullscreenElement === document.documentElement || player.classList.contains('is-expanded');
  }

  function showPlayState() {
    player.classList.toggle('is-playing', loop.playing);
    const label = loop.playing ? 'Pause walkthrough' : 'Play walkthrough';
    if (toggle.title !== label) {
      toggle.setAttribute('aria-label', label);
      toggle.title = label;
    }
    openVideo.hidden = !player.classList.contains('has-error');
  }

  function timeLabel(seconds) {
    const time = Math.floor(seconds);
    return Math.floor(time / 60) + ':' + String(time % 60).padStart(2, '0');
  }

  function showTime() {
    if (!Number.isFinite(loop.duration) || !loop.duration) return;
    timeline.disabled = false;
    timeline.max = String(loop.duration);
    if (!scrubbing) timeline.value = String(loop.time);
    const elapsed = timeLabel(Number(timeline.value)), total = timeLabel(loop.duration);
    timeline.setAttribute('aria-valuetext', elapsed + ' of ' + total);
    clock.textContent = elapsed + ' / ' + total;
  }

  function seek() {
    if (!Number.isFinite(loop.duration)) return;
    loop.seek(Number(timeline.value));
    showTime();
  }

  function showFullscreenState() {
    const label = inFullscreen() ? 'Exit fullscreen' : 'Enter fullscreen';
    fullscreen.setAttribute('aria-label', label);
    fullscreen.title = label;
    document.dispatchEvent(new Event('tekoto:walkthrough-fullscreen'));
  }

  async function toggleFullscreen() {
    if (player.classList.contains('is-expanded')) {
      player.classList.remove('is-expanded');
    } else if (document.fullscreenElement === document.documentElement) {
      await document.exitFullscreen();
    } else {
      try {
        // Keep the page's Help & FAQs available in fullscreen, including on iPhone.
        if (document.fullscreenEnabled && document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
        else player.classList.add('is-expanded');
      } catch { player.classList.add('is-expanded'); }
    }
    showFullscreenState();
  }

  toggle.addEventListener('click', () => loop.toggle());
  video.addEventListener('click', () => loop.toggle());
  loop.onUpdate = () => { showPlayState(); showTime(); };
  timeline.addEventListener('pointerdown', () => { scrubbing = true; });
  const finishScrub = () => { scrubbing = false; showTime(); };
  timeline.addEventListener('pointerup', finishScrub);
  timeline.addEventListener('pointercancel', finishScrub);
  timeline.addEventListener('blur', finishScrub);
  timeline.addEventListener('input', seek);
  timeline.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    timeline.value = String(loop.time + (event.key === 'ArrowRight' ? 5 : -5));
    seek();
  });
  sound.addEventListener('click', () => loop.toggleSound());
  video.addEventListener('volumechange', () => {
    sound.setAttribute('aria-pressed', String(!video.muted));
    sound.title = video.muted ? 'Turn sound on' : 'Mute sound';
  });
  fullscreen.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', showFullscreenState);
  window.addEventListener('hashchange', () => {
    if (inFullscreen() && player.closest('[data-page]').hidden) toggleFullscreen();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.defaultPrevented && player.classList.contains('is-expanded')) toggleFullscreen();
  });
  video.controls = false;
  toggle.hidden = false;
  controls.hidden = false;
})();
