(() => {
  const section = document.querySelector('.roof-restoration');
  if (!section) return;
  const stage = section.querySelector('.roof-restoration-stage');
  const canvas = section.querySelector('canvas');
  const context = canvas.getContext('2d');
  if (!context) return;
  const label = section.querySelector('.roof-restoration-material');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const image = new Image();
  const membrane = new Image();
  const coating = document.createElement('canvas');
  const storefront = document.createElement('canvas');
  let frame = 0;
  let previous = '';

  // Coordinates follow the flashing and equipment curbs in the registered render.
  const roof = [[52,598],[85,546],[97,546],[216,337],[423,337],[436,296],
    [518,296],[510,338],[839,338],[831,270],[1198,270],[1232,340],
    [1334,340],[1458,557],[1467,557],[1487,598]];
  const equipment = [
    [[452,340],[495,337],[497,378],[493,384],[451,384]],
    [[652,350],[700,349],[702,400],[650,404]],
    [[297,465],[304,450],[352,448],[344,492],[296,493]],
    [[437,449],[483,447],[486,494],[434,496]],
  ];

  function prepareStorefront() {
    // Reproject only the shopfront below the sign band in the original view.
    const width = image.naturalWidth;
    const fascia = 651;
    const pavement = 748;
    const projectedHeight = 63;
    const inset = 14;
    storefront.width = width;
    storefront.height = image.naturalHeight;
    const base = storefront.getContext('2d');
    base.fillStyle = '#fff';
    base.fillRect(0, 0, width, storefront.height);
    base.drawImage(image, 0, 0, width, fascia, 0, 0, width, fascia);
    const sampleHeight = (pavement - fascia) / projectedHeight;
    for (let row = 0; row < projectedHeight; row++) {
      const margin = inset * row / projectedHeight;
      base.drawImage(image, 0, fascia + row * sampleHeight, width, sampleHeight,
        margin, fascia + row, width - 2 * margin, 1);
    }
    const remaining = storefront.height - pavement;
    base.drawImage(image, 0, pavement, width, remaining,
      inset, fascia + projectedHeight, width - 2 * inset, remaining);

    // Project the glass openings through the same taper as the shopfront.
    const glassBays = [[94, 198], [237, 435], [472, 667], [707, 924],
      [961, 1184], [1223, 1447]];
    function glassPoint(x, y) {
      const depth = (y - fascia) / (pavement - fascia);
      const side = inset * depth;
      return [side + x * (1 - 2 * side / width), fascia + depth * projectedHeight];
    }
    function glassRect(left, top, right, bottom, color) {
      base.fillStyle = color;
      base.beginPath();
      base.moveTo(...glassPoint(left, top));
      base.lineTo(...glassPoint(right, top));
      base.lineTo(...glassPoint(right, bottom));
      base.lineTo(...glassPoint(left, bottom));
      base.closePath();
      base.fill();
    }

    const frameColor = '#55534f';
    for (const [left, right] of glassBays) {
      glassRect(left, 664, right, 741, '#191d20');
      glassRect(left, 683, right, 684.4, frameColor);
      glassRect(left, 726, right, 727.4, frameColor);
    }
    for (const x of [129,166,272,308,356,398,511,549,590,629,743,786,833,879,
      999,1043,1092,1138,1265,1309,1355,1400]) {
      glassRect(x, 664, x + 1.45, 741, frameColor);
    }
    for (const x of [308, 786, 1043]) {
      glassRect(x, 684, x + 48, 741, '#67635d');
      glassRect(x + 2, 687, x + 23, 738, '#191d20');
      glassRect(x + 25, 687, x + 46, 738, '#191d20');
      glassRect(x + 20, 710, x + 21, 717, '#aaa59d');
      glassRect(x + 27, 710, x + 28, 717, '#aaa59d');
    }

    previous = '';
    schedule();
  }

  function prepareCoating() {
    coating.width = membrane.naturalWidth;
    coating.height = membrane.naturalHeight;
    const surface = coating.getContext('2d');
    surface.beginPath();
    for (const outline of [roof, ...equipment]) {
      surface.moveTo(...outline[0]);
      for (const point of outline.slice(1)) surface.lineTo(...point);
      surface.closePath();
    }
    surface.clip('evenodd');
    surface.drawImage(membrane, 0, 0);
    previous = '';
    schedule();
  }

  function paint() {
    frame = 0;
    if (!image.complete || !image.naturalWidth) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const travel = Math.max(1, section.offsetHeight - stage.offsetHeight);
    const offset = stage.getBoundingClientRect().top - section.getBoundingClientRect().top;
    const progress = Math.min(1, Math.max(0, offset / travel));
    const amount = membrane.naturalWidth ? (motion.matches ? Math.round(progress) : progress) : 0;
    const density = Math.min(devicePixelRatio || 1, 3);
    const key = [width, height, density, amount.toFixed(3)].join('|');
    if (key === previous || !width || !height) return;
    previous = key;
    if (canvas.width !== Math.round(width * density)) canvas.width = Math.round(width * density);
    if (canvas.height !== Math.round(height * density)) canvas.height = Math.round(height * density);
    context.setTransform(density, 0, 0, density, 0, 0);
    context.clearRect(0, 0, width, height);
    const scale = Math.min(width / 1536, height / 630);
    context.translate((width - 1536 * scale) / 2, height / 2 - 520 * scale);
    context.scale(scale, scale);
    context.drawImage(storefront, 0, 0);
    const coatedWidth = amount * coating.width;
    if (coatedWidth > 0) {
      context.drawImage(coating, 0, 0, coatedWidth, coating.height,
        0, 0, coatedWidth, coating.height);
    }
    const finish = amount < .5 ? 'before' : 'after';
    if (label.dataset.finish !== finish) {
      label.dataset.finish = finish;
      for (const state of label.children) {
        state.setAttribute('aria-current', state.dataset.state === finish ? 'step' : 'false');
      }
    }
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(paint);
  }

  image.addEventListener('load', prepareStorefront, { once: true });
  membrane.addEventListener('load', prepareCoating, { once: true });
  membrane.src = '/images/optimized/brick-storefront-tpo-faint-seams.webp';
  image.src = '/images/optimized/brick-storefront-render.webp';
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  motion.addEventListener('change', schedule);
  new ResizeObserver(schedule).observe(canvas);
})();
