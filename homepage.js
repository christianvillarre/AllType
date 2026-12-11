(() => {
  const script = document.createElement('script');
  script.src = '/navigation.js?v=20261116-short-labels';
  document.head.append(script);
})();

(() => {
  const video = document.querySelector('.hero-video');
  if (!video) return;
  video.muted = true;
  video.defaultMuted = true;
  video.autoplay = true;
  video.playsInline = true;
  let pendingPlay = false;
  const play = () => {
    if (pendingPlay || document.hidden || video.error) return;
    video.muted = true;
    video.hidden = false;
    pendingPlay = true;
    const attempt = video.play();
    if (attempt) attempt.catch(() => {}).finally(() => { pendingPlay = false; });
    else pendingPlay = false;
  };
  video.addEventListener('playing', () => video.classList.add('is-playing'));
  video.addEventListener('loadeddata', play);
  video.addEventListener('canplay', play);
  window.addEventListener('pageshow', play);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) play(); });
  const gesturePlay = () => { if (video.paused) play(); };
  document.addEventListener('pointerdown', gesturePlay, { passive: true });
  document.addEventListener('touchend', gesturePlay, { passive: true });
  document.addEventListener('keydown', gesturePlay);
  const fallback = () => { video.hidden = true; };
  video.addEventListener('error', fallback);
  video.querySelector('source').addEventListener('error', fallback);
  play();
})();

(() => {
  const header = document.querySelector('.site-header');
  if (!header) return;
  const updateHeader = () => header.classList.toggle('is-scrolled', window.scrollY > 12);
  window.addEventListener('scroll', updateHeader, { passive: true });
  window.addEventListener('pageshow', updateHeader);
  updateHeader();
})();

(() => {
  if (typeof window.Lenis !== 'function') return;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const desktop = window.matchMedia('(min-width: 1025px) and (hover: hover) and (pointer: fine)');
  const setup = () => {
    if (window.lenis) {
      window.lenis.destroy();
      window.lenis = null;
    }
    if (motion.matches || !desktop.matches) return;
    window.lenis = new window.Lenis({
      autoRaf: true,
      duration: 1.1,
      smoothWheel: true,
      syncTouch: false,
      anchors: {
        offset: -110,
        duration: 1.1
      }
    });
  };
  motion.addEventListener('change', setup);
  desktop.addEventListener('change', setup);
  setup();
})();

(() => {
  const carousel = document.querySelector('.service-carousel');
  if (!carousel) return;

  const title = carousel.querySelector('h2');
  const controls = carousel.querySelector('.service-carousel-controls');
  const track = carousel.querySelector('.service-carousel-track');
  const slides = Array.from(track.children);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const position = (index) => `translateX(${-100 * (index + 2)}%)`;
  let current = 0;
  let imageAnimation;
  let captionAnimation;

  const cloneSlide = (slide) => {
    const clone = slide.cloneNode(true);
    clone.inert = true;
    return clone;
  };

  track.prepend(...slides.slice(-2).map(cloneSlide));
  track.append(...slides.slice(0, 2).map(cloneSlide));
  track.style.setProperty('--carousel-position', position(current));
  const updateLinks = () => slides.forEach((slide, index) => {
    slide.querySelector('figcaption a').tabIndex = index === current ? 0 : -1;
  });
  updateLinks();
  controls.hidden = false;

  function moveSlide(step, from = position(current)) {
    const next = current + step;
    current = (next + slides.length) % slides.length;
    track.style.setProperty('--carousel-position', position(current));
    title.textContent = slides[current].dataset.title;
    updateLinks();

    imageAnimation?.cancel();
    captionAnimation?.cancel();
    if (reducedMotion.matches) return;

    imageAnimation = track.animate(
      [{ transform: from }, { transform: position(next) }],
      { duration: 300, easing: 'ease-out' }
    );
    const caption = track.children[next + 2].querySelector('figcaption');
    captionAnimation = caption.animate(
      [{ opacity: 0 }, { opacity: 1 }],
      { duration: 300, easing: 'ease-out' }
    );
  }

  const nativeScroll = matchMedia('(max-width: 800px), (pointer: coarse)');

  const firstOriginal = 2;
  const cardWidth = () => slides[0].getBoundingClientRect().width;
  const visibleSlot = () => Math.round(track.scrollLeft / cardWidth());
  const originalIndex = slot => (slot - firstOriginal + slides.length) % slides.length;
  let touchStart;
  let settleTimer;

  function settleLoop() {
    if (!nativeScroll.matches || touchStart) return;
    const slot = visibleSlot();
    if (slot >= firstOriginal && slot < firstOriginal + slides.length) return;
    track.scrollTo({ left: (firstOriginal + originalIndex(slot)) * cardWidth(), behavior: 'instant' });
  }

  function queueLoop() {
    clearTimeout(settleTimer);
    settleTimer = setTimeout(settleLoop, 160);
  }

  track.addEventListener('scrollend', settleLoop);

  function syncLayout() {
    imageAnimation?.cancel();
    captionAnimation?.cancel();
    track.style.removeProperty('transform');
    track.scrollLeft = nativeScroll.matches ? (firstOriginal + current) * cardWidth() : 0;
    track.style.setProperty('--carousel-position', position(current));
  }
  nativeScroll.addEventListener('change', syncLayout);
  syncLayout();

  track.addEventListener('scroll', () => {
    if (!nativeScroll.matches) return;
    queueLoop();
    const index = originalIndex(visibleSlot());
    if (index === current) return;
    current = index;
    title.textContent = slides[current].dataset.title;
    updateLinks();
    if (!reducedMotion.matches) {
      captionAnimation?.cancel();
      captionAnimation = slides[current].querySelector('figcaption').animate(
        [{ opacity: .4 }, { opacity: 1 }], { duration: 220 }
      );
    }
  }, { passive: true });

  controls.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    const step = Number(button.dataset.step);
    if (nativeScroll.matches) {
      const slot = Math.min(track.children.length - 1, Math.max(0, visibleSlot() + step));
      track.scrollTo({ left: slot * cardWidth(),
        behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    } else {
      moveSlide(step);
    }
  });

  // A short, deliberate swipe can end before native snapping crosses the midpoint.
  track.addEventListener('touchstart', event => {
    touchStart = null;
    if (!nativeScroll.matches || event.touches.length !== 1) return;
    const touch = event.touches[0];
    touchStart = { x: touch.clientX, y: touch.clientY, slot: visibleSlot() };
  }, { passive: true });

  track.addEventListener('touchcancel', () => { touchStart = null; queueLoop(); }, { passive: true });
  track.addEventListener('touchend', event => {
    if (!touchStart) return;
    const start = touchStart;
    touchStart = null;
    queueLoop();
    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.x;
    if (Math.abs(dx) < 12 || Math.abs(dx) < 1.2 * Math.abs(touch.clientY - start.y)) return;
    if (Math.abs(dx) >= cardWidth() / 2) return;
    const slot = Math.max(0, Math.min(track.children.length - 1, start.slot - Math.sign(dx)));
    requestAnimationFrame(() => track.scrollTo({
      left: slot * cardWidth(), behavior: reducedMotion.matches ? 'instant' : 'smooth'
    }));
  }, { passive: true });

  let gesture;
  let suppressClick = false;

  track.addEventListener('dragstart', event => event.preventDefault());
  carousel.addEventListener('pointerdown', event => {
    if (nativeScroll.matches || !event.isPrimary || event.button !== 0 || controls.contains(event.target)) return;
    suppressClick = false;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, startTime: event.timeStamp, offset: 0 };
    event.target.setPointerCapture(event.pointerId);
  });

  carousel.addEventListener('pointermove', event => {
    if (!gesture || event.pointerId !== gesture.id) return;
    const dx = event.clientX - gesture.x;
    if (!carousel.classList.contains('is-dragging')) {
      if (Math.abs(dx) < 4) return;
      if (Math.abs(event.clientY - gesture.y) > Math.abs(dx) * 1.3) {
        gesture = null;
        return;
      }
      imageAnimation?.cancel();
      carousel.classList.add('is-dragging');
    }
    const width = track.offsetWidth;
    gesture.offset = Math.max(-width, Math.min(width, dx));
    track.style.transform = `translateX(calc(${-100 * (current + 2)}% + ${gesture.offset}px))`;
  });

  function endGesture(event) {
    if (!gesture || event.pointerId !== gesture.id) return;
    const released = event.type === 'pointerup';
    const offset = released ? event.clientX - gesture.x : gesture.offset;
    const touch = event.pointerType === 'touch';
    const fastSwipe = touch && Math.abs(offset) >= 12 && event.timeStamp - gesture.startTime < 280;
    const threshold = touch ? Math.min(28, track.offsetWidth * .075) : Math.min(72, track.offsetWidth * .15);
    const horizontal = Math.abs(offset) >= Math.abs(event.clientY - gesture.y);
    const advance = released && horizontal && (Math.abs(offset) >= threshold || fastSwipe);
    const dragged = carousel.classList.contains('is-dragging');
    gesture = null;
    if (!dragged && !advance) return;
    suppressClick = true;
    carousel.classList.remove('is-dragging');
    const from = track.style.transform || position(current);
    track.style.removeProperty('transform');
    moveSlide(advance ? -Math.sign(offset) : 0, from);
  }

  carousel.addEventListener('pointerup', endGesture);
  carousel.addEventListener('pointercancel', endGesture);
  carousel.addEventListener('lostpointercapture', endGesture);
  carousel.addEventListener('click', event => {
    if (suppressClick && event.detail) {
      event.preventDefault();
      suppressClick = false;
    }
  }, true);
})();

(() => {
  const stats = document.querySelector('.experience-stats');
  if (!stats || !('IntersectionObserver' in window)) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const counters = Array.from(stats.querySelectorAll('dd'), node => {
    const final = node.textContent.trim();
    return { node, final, target: Number(final.replace(/\D/g, '')) };
  });
  const format = new Intl.NumberFormat('en-US');

  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    if (motion.matches) return;
    let start;

    function count(now) {
      start ??= now;
      const progress = motion.matches ? 1 : Math.min((now - start) / 1050, 1);
      const eased = 1 - (1 - progress) ** 3;
      for (const { node, final, target } of counters) {
        node.textContent = progress === 1 ? final : format.format(Math.floor(target * eased)) + '+';
      }
      if (progress < 1) requestAnimationFrame(count);
    }

    requestAnimationFrame(count);
  }, { threshold: .18 });
  observer.observe(stats);
})();
