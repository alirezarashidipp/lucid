(() => {
  'use strict';

  const slides = Array.from(document.querySelectorAll('section.slide[id]'));
  if (!slides.length) return;

  const previous = document.getElementById('prev');
  const next = document.getElementById('next');
  const counter = document.getElementById('counter');
  const progress = document.getElementById('progress');
  const headerLinks = document.querySelectorAll('header a[href^="#"]');
  const baseTitle = document.title;
  const pad = value => String(value).padStart(2, '0');
  const cover = document.getElementById('cover');
  const coverHome = document.getElementById('cover-home');
  const capabilities = document.getElementById('capabilities');
  const coverTitle = cover?.getAttribute('aria-labelledby');
  let current = -1;
  let activeHash = '';

  function indexForHash(hash) {
    if (hash === '#capabilities' && capabilities) return slides.indexOf(cover);
    return slides.findIndex(slide => '#' + slide.id === hash);
  }

  function render(index, hash, focus) {
    const activeSlide = slides[index];
    const showMap = hash === '#capabilities';
    const focusedElement = document.activeElement;
    const focusedControl = focusedElement?.closest('a, button, input, select, textarea');
    const keepFocus = focusedControl && !focusedControl.closest('.slide');
    const last = index === slides.length - 1;

    slides.forEach((slide, position) => {
      const active = position === index;
      slide.hidden = !active;
      slide.classList.toggle('is-active', active);
      slide.dataset.active = String(active);
    });
    if (coverHome && capabilities) {
      coverHome.hidden = showMap;
      capabilities.hidden = !showMap;
      const mapHeading = capabilities.querySelector('h1, h2');
      if (showMap && mapHeading) {
        if (!mapHeading.id) mapHeading.id = 'capabilities-heading';
        cover.setAttribute('aria-labelledby', mapHeading.id);
      } else if (coverTitle) {
        cover.setAttribute('aria-labelledby', coverTitle);
      }
    }
    headerLinks.forEach(link => {
      if (link.hash === '#' + activeSlide.id) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    if (previous) {
      previous.disabled = index === 0 && !showMap;
      previous.setAttribute('aria-label', showMap ? 'Return to the cover' : 'Previous slide');
    }
    if (next) {
      const label = last ? 'Return to the cover' : 'Next slide';
      next.setAttribute('aria-label', label);
      next.title = label;
    }
    if (counter) counter.textContent = pad(index + 1) + ' / ' + pad(slides.length);
    if (progress) progress.style.width = ((index + 1) / slides.length * 100) + '%';
    const title = showMap ? 'Capabilities' : activeSlide.dataset.title;
    document.title = title ? title + ' · ' + baseTitle : baseTitle;
    current = index;
    activeHash = hash;
    if (focus && (!keepFocus || focusedControl.disabled)) {
      const view = showMap ? capabilities : (activeSlide === cover ? coverHome || cover : activeSlide);
      const heading = view.querySelector('h1, h2') || view;
      if (!heading.hasAttribute('tabindex')) heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
    if (focus) window.scrollTo(0, 0);
  }

  function syncLocation() {
    let index = indexForHash(window.location.hash);
    if (index < 0) {
      index = 0;
      if (window.location.hash) {
        try {
          window.history.replaceState(window.history.state, '', '#' + slides[0].id);
        } catch {
          window.location.replace('#' + slides[0].id);
        }
      }
    }
    const hash = window.location.hash === '#capabilities' && capabilities ? '#capabilities' : '#' + slides[index].id;
    if (activeHash !== hash) render(index, hash, current >= 0);
  }

  function navigate(hash) {
    const index = indexForHash(hash);
    if (index < 0 || hash === activeHash) return;
    // Render before updating the fragment so the browser can target the visible view.
    render(index, hash, true);
    try {
      window.history.pushState(null, '', hash);
    } catch {
      window.location.hash = hash;
    }
  }

  function go(index) {
    if (slides[index]) navigate('#' + slides[index].id);
  }

  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href^="#"]');
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    const index = indexForHash(link.hash);
    if (index < 0) return;
    event.preventDefault();
    navigate(link.hash);
  });

  previous?.addEventListener('click', () => go(Math.max(0, current - 1)));
  next?.addEventListener('click', () => go((current + 1) % slides.length));
  window.addEventListener('hashchange', syncLocation);
  window.addEventListener('popstate', syncLocation);

  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]:not([hidden])')) return;
    if (event.target.isContentEditable || event.target.closest('input, textarea, select, [role="textbox"], [role="slider"]')) return;
    let index;
    switch (event.key) {
      case 'ArrowRight': index = Math.min(current + 1, slides.length - 1); break;
      case 'ArrowLeft': index = Math.max(current - 1, 0); break;
      case 'Home': index = 0; break;
      case 'End': index = slides.length - 1; break;
      default: return;
    }
    event.preventDefault();
    go(index);
  });

  const findingParts = document.querySelectorAll('.cap-node[data-part]');
  for (const part of findingParts) {
    part.addEventListener('click', () => {
      for (const button of findingParts) {
        const selected = button === part;
        button.setAttribute('aria-pressed', String(selected));
        const row = document.getElementById(button.getAttribute('aria-controls'));
        row.classList.toggle('is-selected', selected);
      }
      if (!cover.classList.contains('motion-paused')) {
        const signal = part.closest('.cap-wheel').querySelector('.cap-signal');
        for (const pulse of signal.getAnimations({subtree: true})) pulse.currentTime = 0;
      }
    });
  }

  const motionButtons = document.querySelectorAll('.motion-switch');
  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  let manuallyPaused = false;
  function updateMotion() {
    const paused = motionPreference.matches || manuallyPaused;
    const label = motionPreference.matches ? 'Animation paused by system preference' : (paused ? 'Resume animation' : 'Pause animation');
    for (const button of motionButtons) {
      button.closest('.slide').classList.toggle('motion-paused', paused);
      button.disabled = motionPreference.matches;
      button.setAttribute('aria-pressed', String(paused));
      button.setAttribute('aria-label', label);
      button.title = label;
    }
  }
  for (const button of motionButtons) {
    button.addEventListener('click', () => {
      manuallyPaused = !manuallyPaused;
      updateMotion();
    });
  }
  motionPreference.addEventListener('change', updateMotion);
  updateMotion();

  const fullscreen = document.getElementById('fullscreen');
  if (fullscreen) {
    const available = Boolean(document.fullscreenEnabled && document.documentElement.requestFullscreen);
    function updateFullscreen() {
      const active = Boolean(document.fullscreenElement);
      const label = available ? (active ? 'Exit full screen' : 'Enter full screen') : 'Use the browser full-screen command (F11)';
      fullscreen.setAttribute('aria-pressed', String(active));
      fullscreen.setAttribute('aria-label', label);
      fullscreen.title = label;
      fullscreen.disabled = !available;
      const textLabel = fullscreen.querySelector('[data-fullscreen-label]');
      if (textLabel) textLabel.textContent = active ? 'Exit full screen' : 'Full screen';
    }
    fullscreen.addEventListener('click', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch {
        const hint = 'Use your browser’s full-screen command (F11 on Windows).';
        fullscreen.title = hint;
        fullscreen.setAttribute('aria-label', hint);
        window.alert(hint);
      }
    });
    document.addEventListener('fullscreenchange', updateFullscreen);
    updateFullscreen();
  }

  syncLocation();
})();
