(() => {
  'use strict';

  /* -------------------------------------------------------------------------
   * Palettes
   * ------------------------------------------------------------------------- */
  const PALETTES = {
    boreal: {
      id: 'boreal',
      name: 'Boreal',
      sky: [
        [3, 7, 18],
        [7, 19, 38],
        [13, 36, 56],
      ],
      horizonTint: [46, 212, 184],
      curtainStops: [
        { offset: 0.0, r: 132, g: 88, b: 255, a: 0.0 },
        { offset: 0.24, r: 122, g: 98, b: 245, a: 0.14 },
        { offset: 0.56, r: 42, g: 214, b: 196, a: 0.34 },
        { offset: 0.80, r: 86, g: 255, b: 198, a: 0.58 },
        { offset: 0.90, r: 162, g: 255, b: 224, a: 0.42 },
        { offset: 1.0, r: 86, g: 255, b: 198, a: 0.0 },
      ],
      filamentColor: [168, 255, 228],
      chimeColor: [166, 255, 232],
      lineColor: [162, 238, 226],
    },
    solstice: {
      id: 'solstice',
      name: 'Solstice',
      sky: [
        [9, 5, 19],
        [23, 12, 38],
        [42, 20, 52],
      ],
      horizonTint: [255, 146, 184],
      curtainStops: [
        { offset: 0.0, r: 158, g: 92, b: 245, a: 0.0 },
        { offset: 0.26, r: 168, g: 94, b: 235, a: 0.16 },
        { offset: 0.58, r: 255, g: 132, b: 184, a: 0.36 },
        { offset: 0.80, r: 255, g: 190, b: 134, a: 0.56 },
        { offset: 0.90, r: 255, g: 226, b: 192, a: 0.40 },
        { offset: 1.0, r: 255, g: 150, b: 186, a: 0.0 },
      ],
      filamentColor: [255, 222, 200],
      chimeColor: [255, 204, 220],
      lineColor: [248, 198, 224],
    },
    astral: {
      id: 'astral',
      name: 'Astral',
      sky: [
        [3, 6, 20],
        [9, 17, 44],
        [18, 34, 72],
      ],
      horizonTint: [108, 198, 255],
      curtainStops: [
        { offset: 0.0, r: 176, g: 146, b: 255, a: 0.0 },
        { offset: 0.25, r: 154, g: 134, b: 255, a: 0.15 },
        { offset: 0.58, r: 84, g: 152, b: 255, a: 0.36 },
        { offset: 0.80, r: 112, g: 230, b: 255, a: 0.58 },
        { offset: 0.90, r: 204, g: 244, b: 255, a: 0.42 },
        { offset: 1.0, r: 108, g: 214, b: 255, a: 0.0 },
      ],
      filamentColor: [204, 244, 255],
      chimeColor: [188, 236, 255],
      lineColor: [178, 218, 255],
    },
    ember: {
      id: 'ember',
      name: 'Ember',
      sky: [
        [8, 7, 17],
        [22, 16, 35],
        [42, 26, 44],
      ],
      horizonTint: [246, 174, 114],
      curtainStops: [
        { offset: 0.0, r: 134, g: 96, b: 198, a: 0.0 },
        { offset: 0.26, r: 146, g: 94, b: 186, a: 0.15 },
        { offset: 0.58, r: 240, g: 118, b: 132, a: 0.35 },
        { offset: 0.80, r: 255, g: 198, b: 108, a: 0.56 },
        { offset: 0.90, r: 255, g: 232, b: 176, a: 0.40 },
        { offset: 1.0, r: 255, g: 178, b: 102, a: 0.0 },
      ],
      filamentColor: [255, 234, 186],
      chimeColor: [255, 220, 166],
      lineColor: [248, 208, 174],
    },
  };

  const PALETTE_ORDER = ['boreal', 'solstice', 'astral', 'ember'];

  /* -------------------------------------------------------------------------
   * DOM References
   * ------------------------------------------------------------------------- */
  const canvas = document.getElementById('sky-canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const introOverlay = document.getElementById('intro-overlay');
  const paletteNameEl = document.getElementById('palette-name');
  const clearBtn = document.getElementById('clear-btn');
  const srStatus = document.getElementById('sr-status');
  const themeColorMeta = document.querySelector('meta[name="theme-color"]');
  const swatchButtons = Array.from(document.querySelectorAll('.palette-swatch'));

  /* -------------------------------------------------------------------------
   * Utilities
   * ------------------------------------------------------------------------- */
  const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const easeOutQuad = (t) => 1 - (1 - clamp(t, 0, 1)) * (1 - clamp(t, 0, 1));
  const rgbStr = (c, a) =>
    a === undefined
      ? `rgb(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])})`
      : `rgba(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])}, ${a.toFixed(4)})`;

  function announce(message) {
    if (!srStatus) return;
    srStatus.textContent = '';
    window.setTimeout(() => {
      srStatus.textContent = message;
    }, 30);
  }

  /* -------------------------------------------------------------------------
   * Offscreen Sprite Builders (GPU-friendly aurora curtains & starlight glows)
   * ------------------------------------------------------------------------- */
  function buildCurtainSprite(stops) {
    const w = 36;
    const h = 256;
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const octx = off.getContext('2d');

    const vGrad = octx.createLinearGradient(0, 0, 0, h);
    for (const s of stops) {
      vGrad.addColorStop(s.offset, `rgba(${s.r}, ${s.g}, ${s.b}, ${s.a})`);
    }
    octx.fillStyle = vGrad;
    octx.fillRect(0, 0, w, h);

    // Horizontal Gaussian-like feather so overlapping slices blend seamlessly
    octx.globalCompositeOperation = 'destination-in';
    const hGrad = octx.createLinearGradient(0, 0, w, 0);
    hGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
    hGrad.addColorStop(0.22, 'rgba(255,255,255,0.42)');
    hGrad.addColorStop(0.5, 'rgba(255,255,255,1)');
    hGrad.addColorStop(0.78, 'rgba(255,255,255,0.42)');
    hGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
    octx.fillStyle = hGrad;
    octx.fillRect(0, 0, w, h);

    return off;
  }

  function buildGlowSprite(r, g, b) {
    const size = 64;
    const half = size / 2;
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const octx = off.getContext('2d');

    const grad = octx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0.0, `rgba(${r}, ${g}, ${b}, 1)`);
    grad.addColorStop(0.24, `rgba(${r}, ${g}, ${b}, 0.48)`);
    grad.addColorStop(0.58, `rgba(${r}, ${g}, ${b}, 0.11)`);
    grad.addColorStop(1.0, `rgba(${r}, ${g}, ${b}, 0)`);
    octx.fillStyle = grad;
    octx.fillRect(0, 0, size, size);

    return off;
  }

  function buildMilkyWaySprite() {
    const off = document.createElement('canvas');
    off.width = 256;
    off.height = 160;
    const octx = off.getContext('2d');

    const blobs = [
      { x: 46, y: 120, rx: 68, ry: 28, a: 0.055 },
      { x: 108, y: 92, rx: 84, ry: 34, a: 0.07 },
      { x: 168, y: 62, rx: 78, ry: 30, a: 0.065 },
      { x: 218, y: 36, rx: 58, ry: 24, a: 0.05 },
    ];

    for (const b of blobs) {
      octx.save();
      octx.translate(b.x, b.y);
      octx.rotate(-0.42);
      octx.scale(1, b.ry / b.rx);
      const g = octx.createRadialGradient(0, 0, 0, 0, 0, b.rx);
      g.addColorStop(0, `rgba(175, 205, 255, ${b.a})`);
      g.addColorStop(0.6, `rgba(135, 168, 240, ${b.a * 0.4})`);
      g.addColorStop(1, 'rgba(120, 150, 230, 0)');
      octx.fillStyle = g;
      octx.beginPath();
      octx.arc(0, 0, b.rx, 0, Math.PI * 2);
      octx.fill();
      octx.restore();
    }

    return off;
  }

  // Pre-build sprites per palette once
  const paletteSprites = {};
  for (const key of PALETTE_ORDER) {
    const p = PALETTES[key];
    paletteSprites[key] = {
      curtain: buildCurtainSprite(p.curtainStops),
      chimeGlow: buildGlowSprite(p.chimeColor[0], p.chimeColor[1], p.chimeColor[2]),
      filamentGlow: buildGlowSprite(p.filamentColor[0], p.filamentColor[1], p.filamentColor[2]),
    };
  }
  const starGlowWhite = buildGlowSprite(232, 244, 255);
  const starGlowWarm = buildGlowSprite(255, 236, 206);
  const milkyWaySprite = buildMilkyWaySprite();

  /* -------------------------------------------------------------------------
   * Application State
   * ------------------------------------------------------------------------- */
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = motionQuery.matches;

  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  let activePaletteId = 'boreal';
  const currentSky = PALETTES.boreal.sky.map((c) => [...c]);
  const currentHorizon = [...PALETTES.boreal.horizonTint];

  let stars = [];
  let mountainPoints = [];
  let ribbons = [];
  let constellations = [];
  let sparkleMotes = [];
  let shootingStar = null;
  let nextMeteorAt = 9 + Math.random() * 14;

  // Ambient veil gently hushes on clear and returns softly
  let ambientVeilStrength = 1;

  // Pointer & weave tracking
  const TAP_MAX_MOVE = 14;
  const activePointerRibbons = new Map();
  const pointerDownInfo = new Map();
  let hoverRibbon = null;
  let lastHoverTime = 0;
  let pointerGlow = { x: -999, y: -999, alpha: 0, visible: false };

  // Keyboard weaving & constellation reticle
  const kbCursor = {
    x: width * 0.5,
    y: height * 0.42,
    visible: false,
    movedManually: false,
    ribbon: null,
    lastWeaveTime: 0,
    seedIndex: 0,
  };

  // Intro overlay state
  let introReceded = false;
  let introTimerId = null;

  // Animation loop
  let rafId = null;
  let lastFrameTs = 0;
  let elapsed = 0;
  let isPageHidden = document.hidden;

  /* -------------------------------------------------------------------------
   * Intro Overlay Auto-Recede
   * ------------------------------------------------------------------------- */
  function recedeIntro() {
    if (introReceded) return;
    introReceded = true;
    if (introTimerId) {
      window.clearTimeout(introTimerId);
      introTimerId = null;
    }
    introOverlay.classList.add('is-receded');
  }

  function scheduleIntroRecede(delayMs) {
    if (introReceded) return;
    if (introTimerId) window.clearTimeout(introTimerId);
    introTimerId = window.setTimeout(recedeIntro, delayMs);
  }

  // Gently recede on its own after 5.6s so the night sky becomes the hero
  scheduleIntroRecede(5600);

  /* -------------------------------------------------------------------------
   * Sky Geometry: Stars & Distant Arctic Fells Horizon
   * ------------------------------------------------------------------------- */
  function generateStars() {
    const area = width * height;
    const count = clamp(Math.floor(area / 4600), 95, 250);
    const tints = [
      [235, 245, 255],
      [210, 232, 255],
      [255, 244, 224],
      [205, 250, 245],
      [226, 220, 255],
    ];

    stars = [];
    for (let i = 0; i < count; i++) {
      const brightRoll = Math.random();
      const isHero = brightRoll > 0.92;
      const radius = isHero
        ? 1.35 + Math.random() * 0.65
        : brightRoll > 0.68
          ? 0.9 + Math.random() * 0.45
          : 0.42 + Math.random() * 0.48;
      const tint = tints[Math.floor(Math.random() * tints.length)];

      stars.push({
        nx: Math.random(),
        ny: Math.pow(Math.random(), 0.92) * 0.91,
        radius,
        baseAlpha: isHero
          ? 0.72 + Math.random() * 0.25
          : 0.25 + Math.random() * 0.55,
        twinkleSpeed: 0.6 + Math.random() * 1.9,
        twinklePhase: Math.random() * Math.PI * 2,
        tint,
        warm: tint[0] > 245 && tint[2] < 235,
        hasGlint: isHero,
      });
    }
  }

  function generateHorizon() {
    const segments = 64;
    mountainPoints = [];
    const baseRatio = height < 560 ? 0.945 : 0.935;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const ridge =
        Math.sin(t * Math.PI * 2.2 + 0.4) * 0.016 +
        Math.sin(t * Math.PI * 5.4 + 1.7) * 0.009 +
        Math.sin(t * Math.PI * 11.2 + 0.2) * 0.004;
      // Gently dip lower near the center where the control dock floats
      const centerDip = Math.exp(-Math.pow((t - 0.5) / 0.26, 2)) * 0.014;
      mountainPoints.push({
        nx: t,
        ny: baseRatio - Math.max(-0.01, ridge) + centerDip,
      });
    }
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (stars.length === 0) {
      generateStars();
    }
    generateHorizon();

    kbCursor.x = clamp(kbCursor.x, 40, width - 40);
    kbCursor.y = clamp(kbCursor.y, 40, height * 0.8);
  }

  /* -------------------------------------------------------------------------
   * Aurora Ribbon Weaving
   * ------------------------------------------------------------------------- */
  function createRibbon(paletteId, energy = 1) {
    const ribbon = {
      paletteId,
      energy,
      nodes: [],
      closing: false,
      clearing: false,
      seed: Math.random() * 100,
    };
    ribbons.push(ribbon);
    // Keep memory and draw cost bounded gracefully
    if (ribbons.length > 26) {
      ribbons[0].clearing = true;
    }
    return ribbon;
  }

  function appendRibbonPoint(ribbon, x, y, energy = 1) {
    const nodes = ribbon.nodes;
    const minHeight = clamp(height * 0.17, 105, 195);
    const maxHeight = clamp(height * 0.30, 155, 290);

    if (nodes.length === 0) {
      nodes.push({
        x,
        y,
        vx: 0,
        vy: 0,
        age: 0,
        maxAge: reducedMotion ? 6.5 : 8.5 + Math.random() * 2.2,
        height: lerp(minHeight, maxHeight, 0.35 + Math.random() * 0.45) * energy,
        width: (32 + Math.random() * 14) * clamp(energy, 0.9, 1.3),
        phase: Math.random() * Math.PI * 2,
        energy,
      });
      return;
    }

    const prev = nodes[nodes.length - 1];
    const dx = x - prev.x;
    const dy = y - prev.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 7) return;

    const spacing = 14;
    const steps = clamp(Math.ceil(dist / spacing), 1, 14);
    const speedFactor = clamp(dist / 42, 0.65, 1.45);

    for (let s = 1; s <= steps; s++) {
      const f = s / steps;
      const nx = lerp(prev.x, x, f);
      const ny = lerp(prev.y, y, f);
      const waveHeight =
        lerp(minHeight, maxHeight, 0.25 + 0.5 * Math.sin(nodes.length * 0.28 + ribbon.seed) * 0.5 + 0.25) *
        energy *
        lerp(0.85, 1.15, speedFactor * 0.6);

      nodes.push({
        x: nx,
        y: ny,
        vx: (dx / dist) * clamp(dist * 0.12, 1, 9),
        vy: (dy / dist) * clamp(dist * 0.08, -6, 6) - (3 + Math.random() * 3),
        age: 0,
        maxAge: reducedMotion ? 6.5 : 8.4 + Math.random() * 2.4,
        height: waveHeight,
        width: (30 + Math.random() * 16) * clamp(energy, 0.9, 1.3),
        phase: prev.phase + 0.34,
        energy,
      });

      if (nodes.length > 95) {
        nodes.shift();
      }
    }
  }

  /* -------------------------------------------------------------------------
   * Constellations & Chime-Like Visual Pulse
   * ------------------------------------------------------------------------- */
  function seedConstellation(cx, cy, announceResult = false) {
    const marginX = clamp(width * 0.09, 36, 95);
    const marginTop = clamp(height * 0.10, 44, 90);
    const marginBottom = clamp(height * 0.18, 108, 155);

    const x0 = clamp(cx, marginX, width - marginX);
    const y0 = clamp(cy, marginTop, Math.max(marginTop + 20, height - marginBottom));

    const palette = PALETTES[activePaletteId];
    const starCount = 4 + Math.floor(Math.random() * 4); // 4 to 7 stars
    const spread = clamp(Math.min(width, height) * 0.12, 54, 112);
    const minSpacing = spread * 0.38;

    const pts = [];
    const baseAngle = Math.random() * Math.PI * 2;
    const goldenAngle = 2.399963229728653;

    // Anchor first star close to tap center so the tap feels immediate and tactile
    pts.push({
      x: x0 + (Math.random() - 0.5) * 14,
      y: y0 + (Math.random() - 0.5) * 14,
    });

    let attempts = 0;
    while (pts.length < starCount && attempts < 70) {
      attempts++;
      const idx = pts.length;
      const angle = baseAngle + idx * goldenAngle + (Math.random() - 0.5) * 0.65;
      const r = spread * (0.34 + 0.66 * Math.sqrt(idx / starCount)) * (0.8 + Math.random() * 0.35);
      const px = clamp(x0 + Math.cos(angle) * r, 24, width - 24);
      const py = clamp(y0 + Math.sin(angle) * r * 0.86, 26, height - 86);

      let tooClose = false;
      for (const p of pts) {
        if (Math.hypot(px - p.x, py - p.y) < minSpacing) {
          tooClose = true;
          break;
        }
      }
      if (!tooClose) {
        pts.push({ x: px, y: py });
      }
    }

    // Order stars outward from tap center for an arpeggiated chime illumination
    pts.sort((a, b) => Math.hypot(a.x - x0, a.y - y0) - Math.hypot(b.x - x0, b.y - y0));

    const cStars = pts.map((p, i) => ({
      nx: p.x / width,
      ny: p.y / height,
      radius: i === 0 ? 2.35 : 1.45 + Math.random() * 0.95,
      delay: reducedMotion ? 0 : i * 0.085,
      twinklePhase: Math.random() * Math.PI * 2,
      twinkleSpeed: 1.1 + Math.random() * 1.1,
    }));

    // Build minimum spanning tree (Prim's) for clean, natural constellation lines
    const edges = [];
    const visited = new Set([0]);
    while (visited.size < cStars.length) {
      let bestDist = Infinity;
      let bestA = 0;
      let bestB = 0;
      for (const a of visited) {
        for (let b = 0; b < cStars.length; b++) {
          if (visited.has(b)) continue;
          const d = Math.hypot(
            (cStars[a].nx - cStars[b].nx) * width,
            (cStars[a].ny - cStars[b].ny) * height
          );
          if (d < bestDist) {
            bestDist = d;
            bestA = a;
            bestB = b;
          }
        }
      }
      visited.add(bestB);
      edges.push({
        a: bestA,
        b: bestB,
        delay: reducedMotion ? 0.05 : Math.max(cStars[bestA].delay, cStars[bestB].delay) + 0.04,
      });
    }

    // Occasionally add one graceful short chord to form a classic triangle motif
    if (cStars.length >= 4 && Math.random() < 0.38) {
      let bestChord = null;
      let bestChordDist = spread * 0.95;
      for (let i = 0; i < cStars.length; i++) {
        for (let j = i + 1; j < cStars.length; j++) {
          const already = edges.some((e) => (e.a === i && e.b === j) || (e.a === j && e.b === i));
          if (already) continue;
          const d = Math.hypot(
            (cStars[i].nx - cStars[j].nx) * width,
            (cStars[i].ny - cStars[j].ny) * height
          );
          if (d < bestChordDist) {
            bestChordDist = d;
            bestChord = {
              a: i,
              b: j,
              delay: reducedMotion ? 0.08 : Math.max(cStars[i].delay, cStars[j].delay) + 0.14,
            };
          }
        }
      }
      if (bestChord) edges.push(bestChord);
    }

    const constellation = {
      nx: x0 / width,
      ny: y0 / height,
      paletteId: activePaletteId,
      chimeColor: [...palette.chimeColor],
      lineColor: [...palette.lineColor],
      stars: cStars,
      edges,
      age: 0,
      fading: false,
      fadeProgress: 0,
      maxRadius: spread * 1.15,
    };

    constellations.push(constellation);

    // Keep the sky serene by gracefully retiring the oldest beyond 14
    const living = constellations.filter((c) => !c.fading);
    if (living.length > 14) {
      living[0].fading = true;
    }

    // Gentle outward sparkle motes on seed (skipped in reduced motion)
    if (!reducedMotion) {
      const moteCount = 8;
      for (let i = 0; i < moteCount; i++) {
        const ang = (Math.PI * 2 * i) / moteCount + (Math.random() - 0.5) * 0.4;
        const speed = 16 + Math.random() * 34;
        sparkleMotes.push({
          x: x0,
          y: y0,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - 4,
          age: 0,
          maxAge: 1.0 + Math.random() * 0.65,
          size: 1.0 + Math.random() * 1.3,
          color: [...palette.chimeColor],
        });
      }
      if (sparkleMotes.length > 90) {
        sparkleMotes.splice(0, sparkleMotes.length - 90);
      }
    }

    if (announceResult) {
      announce(`Seeded a ${cStars.length}-star ${palette.name} constellation.`);
    }
  }

  /* -------------------------------------------------------------------------
   * Palette Switching & Clear Sky
   * ------------------------------------------------------------------------- */
  function setPalette(paletteId, announceChange = true) {
    if (!PALETTES[paletteId]) return;
    activePaletteId = paletteId;
    const palette = PALETTES[paletteId];

    document.body.setAttribute('data-palette', paletteId);
    if (themeColorMeta) {
      const [r, g, b] = palette.sky[0];
      themeColorMeta.setAttribute(
        'content',
        `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`
      );
    }
    if (paletteNameEl) {
      paletteNameEl.textContent = palette.name;
    }

    for (const btn of swatchButtons) {
      const isSelected = btn.dataset.palette === paletteId;
      btn.setAttribute('aria-checked', isSelected ? 'true' : 'false');
      btn.tabIndex = isSelected ? 0 : -1;
    }

    if (reducedMotion) {
      for (let i = 0; i < 3; i++) {
        currentSky[i] = [...palette.sky[i]];
      }
      currentHorizon[0] = palette.horizonTint[0];
      currentHorizon[1] = palette.horizonTint[1];
      currentHorizon[2] = palette.horizonTint[2];
    }

    if (announceChange) {
      announce(`Aurora palette set to ${palette.name}.`);
    }
  }

  function clearSky() {
    for (const r of ribbons) {
      r.clearing = true;
      r.closing = true;
    }
    activePointerRibbons.clear();
    hoverRibbon = null;
    kbCursor.ribbon = null;

    for (const c of constellations) {
      c.fading = true;
    }
    sparkleMotes = [];
    ambientVeilStrength = 0.22;

    announce('Night sky cleared.');
  }

  /* -------------------------------------------------------------------------
   * Pointer & Keyboard Event Handlers
   * ------------------------------------------------------------------------- */
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    recedeIntro();

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    kbCursor.visible = false;

    if (hoverRibbon) {
      hoverRibbon.closing = true;
      hoverRibbon = null;
    }

    pointerDownInfo.set(e.pointerId, {
      startX: x,
      startY: y,
      lastX: x,
      lastY: y,
      moved: 0,
      downAt: performance.now(),
      isDrag: false,
      pointerType: e.pointerType,
    });

    if (e.pointerType !== 'mouse') {
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch (_) {
        // Ignore if capture not supported
      }
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const now = performance.now();

    if (e.pointerType === 'mouse') {
      pointerGlow.x = x;
      pointerGlow.y = y;
      pointerGlow.visible = true;
    }

    const down = pointerDownInfo.get(e.pointerId);

    if (down) {
      const stepDist = Math.hypot(x - down.lastX, y - down.lastY);
      down.moved += stepDist;
      down.lastX = x;
      down.lastY = y;

      if (down.moved > TAP_MAX_MOVE) {
        down.isDrag = true;
        recedeIntro();

        let ribbon = activePointerRibbons.get(e.pointerId);
        if (!ribbon || ribbon.clearing) {
          ribbon = createRibbon(activePaletteId, 1.24);
          activePointerRibbons.set(e.pointerId, ribbon);
          appendRibbonPoint(ribbon, down.startX, down.startY, 1.2);
        }
        appendRibbonPoint(ribbon, x, y, 1.24);
      }
      return;
    }

    // Gentle hover weaving on desktop mouse
    if (e.pointerType === 'mouse') {
      if (!introReceded) {
        scheduleIntroRecede(850);
      }
      if (!hoverRibbon || hoverRibbon.clearing || now - lastHoverTime > 220) {
        if (hoverRibbon) hoverRibbon.closing = true;
        hoverRibbon = createRibbon(activePaletteId, 0.96);
      }
      lastHoverTime = now;
      appendRibbonPoint(hoverRibbon, x, y, 0.96);
    }
  });

  function handlePointerEnd(e, cancelled = false) {
    const down = pointerDownInfo.get(e.pointerId);
    pointerDownInfo.delete(e.pointerId);

    const ribbon = activePointerRibbons.get(e.pointerId);
    if (ribbon) {
      ribbon.closing = true;
      activePointerRibbons.delete(e.pointerId);
    }

    if (cancelled || !down) return;

    const elapsedMs = performance.now() - down.downAt;
    if (!down.isDrag && down.moved <= TAP_MAX_MOVE && elapsedMs < 520) {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      seedConstellation(x, y, false);
    }
  }

  canvas.addEventListener('pointerup', (e) => handlePointerEnd(e, false));
  canvas.addEventListener('pointercancel', (e) => handlePointerEnd(e, true));

  canvas.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse') {
      pointerGlow.visible = false;
      if (hoverRibbon) {
        hoverRibbon.closing = true;
        hoverRibbon = null;
      }
    }
  });

  // Keyboard interaction on the sky canvas
  canvas.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    const step = e.shiftKey ? 96 : 50;
    let dx = 0;
    let dy = 0;

    if (e.key === 'ArrowLeft') dx = -step;
    else if (e.key === 'ArrowRight') dx = step;
    else if (e.key === 'ArrowUp') dy = -step;
    else if (e.key === 'ArrowDown') dy = step;

    if (dx !== 0 || dy !== 0) {
      e.preventDefault();
      recedeIntro();
      const now = performance.now();
      const prevX = kbCursor.x;
      const prevY = kbCursor.y;
      kbCursor.x = clamp(kbCursor.x + dx, 36, width - 36);
      kbCursor.y = clamp(kbCursor.y + dy, 40, height - 110);
      kbCursor.visible = true;
      kbCursor.movedManually = true;

      if (!kbCursor.ribbon || kbCursor.ribbon.clearing || now - kbCursor.lastWeaveTime > 900) {
        if (kbCursor.ribbon) kbCursor.ribbon.closing = true;
        kbCursor.ribbon = createRibbon(activePaletteId, 1.15);
        appendRibbonPoint(kbCursor.ribbon, prevX, prevY, 1.15);
      }
      kbCursor.lastWeaveTime = now;
      appendRibbonPoint(kbCursor.ribbon, kbCursor.x, kbCursor.y, 1.15);
      return;
    }

    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      recedeIntro();
      if (!kbCursor.movedManually) {
        // Place successive keyboard constellations gracefully across the sky
        const golden = kbCursor.seedIndex * 2.3999632;
        const r = clamp(Math.min(width, height) * (0.14 + (kbCursor.seedIndex % 4) * 0.065), 60, 260);
        kbCursor.x = clamp(width * 0.5 + Math.cos(golden) * r * 1.25, 70, width - 70);
        kbCursor.y = clamp(height * 0.40 + Math.sin(golden) * r * 0.72, 65, height - 140);
        kbCursor.seedIndex++;
      }
      kbCursor.movedManually = false;
      kbCursor.visible = true;
      seedConstellation(kbCursor.x, kbCursor.y, true);
      return;
    }

    if (e.key >= '1' && e.key <= '4') {
      const idx = Number(e.key) - 1;
      setPalette(PALETTE_ORDER[idx], true);
      return;
    }

    if (e.key === 'c' || e.key === 'C' || e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault();
      clearSky();
    }
  });

  canvas.addEventListener('blur', () => {
    kbCursor.visible = false;
  });

  // Palette radio group controls & ARIA arrow-key navigation
  swatchButtons.forEach((btn, index) => {
    btn.tabIndex = btn.getAttribute('aria-checked') === 'true' ? 0 : -1;

    btn.addEventListener('click', () => {
      recedeIntro();
      setPalette(btn.dataset.palette, true);
    });

    btn.addEventListener('keydown', (e) => {
      let nextIdx = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        nextIdx = (index + 1) % swatchButtons.length;
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        nextIdx = (index - 1 + swatchButtons.length) % swatchButtons.length;
      } else if (e.key === 'Home') {
        nextIdx = 0;
      } else if (e.key === 'End') {
        nextIdx = swatchButtons.length - 1;
      }

      if (nextIdx !== null) {
        e.preventDefault();
        const target = swatchButtons[nextIdx];
        setPalette(target.dataset.palette, true);
        target.focus();
      }
    });
  });

  clearBtn.addEventListener('click', () => {
    recedeIntro();
    clearSky();
  });

  // Reduced motion live preference listener
  const onMotionChange = (e) => {
    reducedMotion = e.matches;
    if (reducedMotion) {
      shootingStar = null;
      sparkleMotes = [];
    }
  };
  if (typeof motionQuery.addEventListener === 'function') {
    motionQuery.addEventListener('change', onMotionChange);
  } else if (typeof motionQuery.addListener === 'function') {
    motionQuery.addListener(onMotionChange);
  }

  window.addEventListener('resize', resize, { passive: true });

  document.addEventListener('visibilitychange', () => {
    isPageHidden = document.hidden;
    if (!isPageHidden) {
      lastFrameTs = performance.now();
      if (!rafId) rafId = requestAnimationFrame(tick);
    } else if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  });

  /* -------------------------------------------------------------------------
   * Rendering Helpers
   * ------------------------------------------------------------------------- */
  function drawStarGlint(x, y, size, alpha, color) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.strokeStyle = rgbStr(color, alpha);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - size, y);
    ctx.lineTo(x + size, y);
    ctx.moveTo(x, y - size);
    ctx.lineTo(x, y + size);
    ctx.stroke();
    ctx.restore();
  }

  function drawSkyBackdrop(dt) {
    const target = PALETTES[activePaletteId];
    const blend = reducedMotion ? 1 : clamp(dt * 2.2, 0, 1);

    for (let i = 0; i < 3; i++) {
      currentSky[i][0] = lerp(currentSky[i][0], target.sky[i][0], blend);
      currentSky[i][1] = lerp(currentSky[i][1], target.sky[i][1], blend);
      currentSky[i][2] = lerp(currentSky[i][2], target.sky[i][2], blend);
    }
    currentHorizon[0] = lerp(currentHorizon[0], target.horizonTint[0], blend);
    currentHorizon[1] = lerp(currentHorizon[1], target.horizonTint[1], blend);
    currentHorizon[2] = lerp(currentHorizon[2], target.horizonTint[2], blend);

    const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
    skyGrad.addColorStop(0.0, rgbStr(currentSky[0]));
    skyGrad.addColorStop(0.56, rgbStr(currentSky[1]));
    skyGrad.addColorStop(1.0, rgbStr(currentSky[2]));
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    // Whisper-soft Milky Way band across the upper sky
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.drawImage(milkyWaySprite, -width * 0.05, -height * 0.04, width * 1.1, height * 0.72);
    ctx.restore();

    // Faint polar glow along the distant horizon
    const horizonGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 1.02,
      width * 0.05,
      width * 0.5,
      height * 0.96,
      Math.max(width * 0.65, height * 0.46)
    );
    horizonGrad.addColorStop(0, rgbStr(currentHorizon, 0.14));
    horizonGrad.addColorStop(0.55, rgbStr(currentHorizon, 0.04));
    horizonGrad.addColorStop(1, rgbStr(currentHorizon, 0));
    ctx.fillStyle = horizonGrad;
    ctx.fillRect(0, height * 0.45, width, height * 0.55);
  }

  function drawStars() {
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const sx = s.nx * width;
      const sy = s.ny * height;

      let alpha = s.baseAlpha;
      if (!reducedMotion) {
        const wave = 0.68 + 0.32 * Math.sin(elapsed * s.twinkleSpeed + s.twinklePhase);
        alpha *= wave;
      }

      if (s.hasGlint) {
        const glowSize = s.radius * 8.5;
        ctx.globalAlpha = alpha * 0.42;
        ctx.drawImage(
          s.warm ? starGlowWarm : starGlowWhite,
          sx - glowSize,
          sy - glowSize,
          glowSize * 2,
          glowSize * 2
        );
        ctx.globalAlpha = 1;
        drawStarGlint(sx, sy, s.radius * 3.1, alpha * 0.36, s.tint);
      }

      ctx.fillStyle = rgbStr(s.tint, alpha);
      ctx.beginPath();
      ctx.arc(sx, sy, s.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function updateAndDrawMeteor(dt) {
    if (reducedMotion) return;

    if (!shootingStar && elapsed >= nextMeteorAt) {
      const startX = width * (0.12 + Math.random() * 0.72);
      const startY = height * (0.06 + Math.random() * 0.25);
      const dir = startX > width * 0.5 ? -1 : 1;
      const angle = dir > 0 ? 0.42 + Math.random() * 0.28 : Math.PI - (0.42 + Math.random() * 0.28);
      const speed = 380 + Math.random() * 190;
      shootingStar = {
        x: startX,
        y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        age: 0,
        maxAge: 0.75 + Math.random() * 0.35,
      };
      nextMeteorAt = elapsed + 14 + Math.random() * 20;
    }

    if (!shootingStar) return;

    shootingStar.age += dt;
    shootingStar.x += shootingStar.vx * dt;
    shootingStar.y += shootingStar.vy * dt;

    const progress = shootingStar.age / shootingStar.maxAge;
    if (progress >= 1) {
      shootingStar = null;
      return;
    }

    const alpha = Math.sin(progress * Math.PI) * 0.62;
    const tailLen = 68;
    const mag = Math.hypot(shootingStar.vx, shootingStar.vy);
    const tx = shootingStar.x - (shootingStar.vx / mag) * tailLen;
    const ty = shootingStar.y - (shootingStar.vy / mag) * tailLen;

    const grad = ctx.createLinearGradient(shootingStar.x, shootingStar.y, tx, ty);
    grad.addColorStop(0, `rgba(240, 250, 255, ${alpha})`);
    grad.addColorStop(1, 'rgba(200, 230, 255, 0)');

    ctx.save();
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(shootingStar.x, shootingStar.y);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.restore();
  }

  function drawAmbientVeil(dt) {
    ambientVeilStrength = lerp(ambientVeilStrength, 1, clamp(dt * 0.32, 0, 1));
    const sprite = paletteSprites[activePaletteId].curtain;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    const slices = width < 520 ? 22 : 34;
    const sliceW = (width / slices) * 2.15;
    const timeFactor = reducedMotion ? 0 : elapsed;

    const bands = [
      {
        baseY: height * 0.29,
        veilHeight: clamp(height * 0.34, 150, 310),
        opacity: 0.145,
        phase: 0.5,
        speed: 0.17,
      },
      {
        baseY: height * 0.21,
        veilHeight: clamp(height * 0.25, 115, 230),
        opacity: 0.075,
        phase: 2.4,
        speed: -0.12,
      },
    ];

    for (const band of bands) {
      for (let i = 0; i <= slices; i++) {
        const u = i / slices;
        const sx = lerp(-width * 0.04, width * 1.04, u);
        const arch =
          Math.sin(u * Math.PI * 1.45 + timeFactor * band.speed + band.phase) * height * 0.055 +
          Math.sin(u * Math.PI * 3.1 - timeFactor * 0.11 + band.phase) * height * 0.022;
        const sy = band.baseY + arch;

        const endFade = Math.sin(u * Math.PI);
        const shimmer = reducedMotion
          ? 0.85
          : 0.65 + 0.35 * Math.sin(u * 12 + timeFactor * 0.55 + band.phase);
        const hMod = reducedMotion
          ? 1.0
          : 0.82 + 0.24 * Math.sin(u * 9 - timeFactor * 0.42 + band.phase);

        const alpha = band.opacity * endFade * shimmer * ambientVeilStrength;
        if (alpha <= 0.004) continue;

        const tilt = (u - 0.5) * 0.14;
        const curH = band.veilHeight * hMod;

        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(tilt);
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite, -sliceW * 0.5, -curH * 0.84, sliceW, curH);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  function updateAndDrawRibbons(dt) {
    if (ribbons.length === 0) return;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (let rIdx = ribbons.length - 1; rIdx >= 0; rIdx--) {
      const ribbon = ribbons[rIdx];
      const nodes = ribbon.nodes;
      const sprites = paletteSprites[ribbon.paletteId];
      const palette = PALETTES[ribbon.paletteId];

      // Update nodes
      const clearRate = reducedMotion ? 12 : 6.5;
      for (let i = nodes.length - 1; i >= 0; i--) {
        const n = nodes[i];
        n.age += dt * (ribbon.clearing ? clearRate : 1);

        if (!reducedMotion) {
          // Gentle high-altitude solar-wind drift
          const sway = Math.sin(n.y * 0.0045 + elapsed * 0.52 + n.phase * 0.35) * 7.5;
          n.x += (n.vx * 0.28 + sway) * dt;
          n.y += (n.vy * 0.28 - 2.6) * dt;
          n.vx *= Math.pow(0.42, dt);
          n.vy *= Math.pow(0.45, dt);
        }

        if (n.age >= n.maxAge) {
          nodes.splice(i, 1);
        }
      }

      if (nodes.length === 0) {
        if (ribbon.closing || ribbon.clearing || ribbon !== hoverRibbon) {
          ribbons.splice(rIdx, 1);
        }
        continue;
      }

      const len = nodes.length;

      // Single-node soft aurora bloom fallback
      if (len === 1) {
        const n = nodes[0];
        const lifeT = n.age / n.maxAge;
        const fadeIn = easeOutQuad(clamp(n.age / 0.2, 0, 1));
        const fadeOut = 1 - easeOutCubic(clamp((lifeT - 0.15) / 0.85, 0, 1));
        const alpha = fadeIn * fadeOut * 0.35;
        if (alpha > 0.005) {
          ctx.globalAlpha = alpha;
          ctx.drawImage(
            sprites.curtain,
            n.x - n.width * 0.7,
            n.y - n.height * 0.82,
            n.width * 1.4,
            n.height
          );
        }
        continue;
      }

      // Draw silken vertical curtain slices along the smoothed ribbon spine
      for (let i = 0; i < len - 1; i++) {
        const p0 = nodes[i];
        const p1 = nodes[i + 1];
        const segDist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
        const subSteps = clamp(Math.ceil(segDist / 13), 1, 8);
        const steepFactor = lerp(1.0, 0.72, Math.abs(p1.y - p0.y) / (segDist + 0.001));

        for (let s = 0; s < subSteps; s++) {
          const f = s / subSteps;
          const u = (i + f) / (len - 1);

          const sx = lerp(p0.x, p1.x, f);
          const sy = lerp(p0.y, p1.y, f);
          const age = lerp(p0.age, p1.age, f);
          const maxAge = lerp(p0.maxAge, p1.maxAge, f);
          const phase = lerp(p0.phase, p1.phase, f);
          const baseH = lerp(p0.height, p1.height, f);
          const baseW = lerp(p0.width, p1.width, f);

          const lifeT = clamp(age / maxAge, 0, 1);
          const fadeIn = easeOutQuad(clamp(age / 0.22, 0, 1));
          const fadeOut = Math.pow(1 - lifeT, 1.55);

          // Taper both tips of the ribbon gracefully
          const edgeTaper =
            Math.sin(clamp(u * 4.5, 0, 1) * (Math.PI * 0.5)) *
            Math.sin(clamp((1 - u) * 3.8, 0, 1) * (Math.PI * 0.5));

          const rayShimmer = reducedMotion
            ? 0.9
            : 0.72 +
              0.24 * Math.sin(phase * 1.9 + elapsed * 1.35) +
              0.12 * Math.sin(phase * 3.7 - elapsed * 2.1);

          const hWave = reducedMotion
            ? 1.0
            : 0.82 +
              0.24 * Math.sin(phase + elapsed * 1.05) +
              0.10 * Math.cos(phase * 2.1 - elapsed * 1.6);

          const alpha =
            fadeIn * fadeOut * edgeTaper * rayShimmer * steepFactor * 0.34 * ribbon.energy;
          if (alpha <= 0.004) continue;

          const curH = baseH * hWave * lerp(0.88, 1.18, lifeT);
          const curW = baseW * lerp(1.0, 1.42, lifeT);
          const tilt = ((sx / width) - 0.5) * 0.16;

          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(tilt);
          ctx.globalAlpha = clamp(alpha, 0, 0.72);
          ctx.drawImage(sprites.curtain, -curW * 0.5, -curH * 0.82, curW, curH);
          ctx.restore();
        }
      }

      // Draw a delicate luminous lower-rim filament along the ribbon path
      ctx.beginPath();
      let maxFilamentAlpha = 0;
      for (let i = 0; i < len; i++) {
        const n = nodes[i];
        const lifeT = clamp(n.age / n.maxAge, 0, 1);
        const a = Math.pow(1 - lifeT, 1.8) * easeOutQuad(clamp(n.age / 0.18, 0, 1));
        if (a > maxFilamentAlpha) maxFilamentAlpha = a;

        const wobble = reducedMotion ? 0 : Math.sin(n.phase + elapsed * 1.6) * 2.2;
        const px = n.x;
        const py = n.y + wobble;

        if (i === 0) {
          ctx.moveTo(px, py);
        } else {
          const prev = nodes[i - 1];
          const mx = (prev.x + px) * 0.5;
          const my = (prev.y + py) * 0.5;
          ctx.quadraticCurveTo(prev.x, prev.y, mx, my);
        }
      }

      if (maxFilamentAlpha > 0.01) {
        ctx.globalAlpha = maxFilamentAlpha * 0.32 * ribbon.energy;
        ctx.strokeStyle = rgbStr(palette.filamentColor, 1);
        ctx.lineWidth = 2.0;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  function updateAndDrawConstellations(dt) {
    for (let i = constellations.length - 1; i >= 0; i--) {
      const c = constellations[i];
      c.age += dt;
      if (c.fading) {
        c.fadeProgress += dt * (reducedMotion ? 2.4 : 1.35);
        if (c.fadeProgress >= 1) {
          constellations.splice(i, 1);
          continue;
        }
      }

      const masterFade = c.fading ? 1 - easeOutQuad(c.fadeProgress) : 1;
      const cx = c.nx * width;
      const cy = c.ny * height;
      const glowSprite = paletteSprites[c.paletteId].chimeGlow;

      // 1. Chime-like visual pulse rings (or calm static soft halo in reduced motion)
      if (reducedMotion) {
        if (c.age < 1.35) {
          const haloAlpha = Math.sin(clamp(c.age / 1.35, 0, 1) * Math.PI) * 0.24 * masterFade;
          const r = c.maxRadius * 0.62;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = haloAlpha;
          ctx.drawImage(glowSprite, cx - r, cy - r, r * 2, r * 2);
          ctx.restore();
        }
      } else {
        const ringDelays = [0, 0.14, 0.29];
        const ringDurations = [1.35, 1.5, 1.65];
        const ringScales = [0.85, 1.08, 1.32];

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // Soft initial chime bloom at tap center
        if (c.age < 0.95) {
          const bloomT = c.age / 0.95;
          const bloomAlpha = Math.pow(1 - bloomT, 1.8) * 0.42 * masterFade;
          const bloomR = lerp(16, c.maxRadius * 0.72, easeOutCubic(bloomT));
          ctx.globalAlpha = bloomAlpha;
          ctx.drawImage(glowSprite, cx - bloomR, cy - bloomR, bloomR * 2, bloomR * 2);
        }

        // Concentric harmonic chime ripples
        for (let r = 0; r < ringDelays.length; r++) {
          const rt = (c.age - ringDelays[r]) / ringDurations[r];
          if (rt <= 0 || rt >= 1) continue;

          const eased = easeOutCubic(rt);
          const radius = lerp(6, c.maxRadius * ringScales[r], eased);
          const alpha = Math.pow(1 - rt, 1.65) * (0.44 - r * 0.08) * masterFade;

          ctx.globalAlpha = 1;
          ctx.strokeStyle = rgbStr(c.chimeColor, alpha);
          ctx.lineWidth = lerp(1.8, 0.65, eased);
          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.restore();
      }

      // 2. Gossamer constellation lines drawing themselves between ignited stars
      ctx.save();
      ctx.lineCap = 'round';
      for (const edge of c.edges) {
        const lt = (c.age - edge.delay) / (reducedMotion ? 0.35 : 0.48);
        if (lt <= 0) continue;

        const progress = easeOutCubic(clamp(lt, 0, 1));
        const sa = c.stars[edge.a];
        const sb = c.stars[edge.b];
        const ax = sa.nx * width;
        const ay = sa.ny * height;
        const bx = lerp(ax, sb.nx * width, progress);
        const by = lerp(ay, sb.ny * height, progress);

        const breathe = reducedMotion
          ? 0.32
          : 0.25 + 0.09 * Math.sin(elapsed * 0.9 + edge.a * 1.1);
        const lineAlpha = breathe * masterFade * clamp(lt * 1.8, 0, 1);

        ctx.strokeStyle = rgbStr(c.lineColor, lineAlpha);
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }
      ctx.restore();

      // 3. Arpeggiated constellation stars
      for (const st of c.stars) {
        const stAge = c.age - st.delay;
        if (stAge <= 0) continue;

        const sx = st.nx * width;
        const sy = st.ny * height;
        const appear = easeOutCubic(clamp(stAge / 0.28, 0, 1));
        const flash = reducedMotion ? 0 : Math.pow(Math.max(0, 1 - stAge / 0.72), 2);
        const twinkle = reducedMotion
          ? 0.92
          : 0.8 + 0.2 * Math.sin(elapsed * st.twinkleSpeed + st.twinklePhase);

        // Micro chime ring per star when it ignites
        if (!reducedMotion && stAge < 0.65) {
          const mt = stAge / 0.65;
          const mRadius = lerp(3, 18, easeOutCubic(mt));
          const mAlpha = Math.pow(1 - mt, 1.8) * 0.45 * masterFade;
          ctx.strokeStyle = rgbStr(c.chimeColor, mAlpha);
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.arc(sx, sy, mRadius, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Starlight halo
        const haloR = (st.radius * 7.5 + flash * 12) * appear;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = (0.48 + flash * 0.42) * twinkle * masterFade * appear;
        ctx.drawImage(glowSprite, sx - haloR, sy - haloR, haloR * 2, haloR * 2);
        ctx.restore();

        // Crisp 4-point star glint
        drawStarGlint(
          sx,
          sy,
          (st.radius * 3.2 + flash * 6.5) * appear,
          (0.45 + flash * 0.5) * twinkle * masterFade * appear,
          c.chimeColor
        );

        // Bright star core
        ctx.fillStyle = `rgba(248, 253, 255, ${(0.96 * appear * masterFade).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, st.radius * (0.85 + flash * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function updateAndDrawMotes(dt) {
    if (reducedMotion || sparkleMotes.length === 0) return;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (let i = sparkleMotes.length - 1; i >= 0; i--) {
      const m = sparkleMotes[i];
      m.age += dt;
      if (m.age >= m.maxAge) {
        sparkleMotes.splice(i, 1);
        continue;
      }

      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.vx *= Math.pow(0.28, dt);
      m.vy *= Math.pow(0.28, dt);

      const t = m.age / m.maxAge;
      const alpha = Math.pow(1 - t, 1.5) * 0.72;
      ctx.fillStyle = rgbStr(m.color, alpha);
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.size * (1 - t * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawHorizonSilhouette() {
    if (mountainPoints.length < 2) return;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, height + 2);
    for (let i = 0; i < mountainPoints.length; i++) {
      const pt = mountainPoints[i];
      ctx.lineTo(pt.nx * width, pt.ny * height);
    }
    ctx.lineTo(width, height + 2);
    ctx.closePath();

    ctx.fillStyle = '#02050d';
    ctx.fill();

    // Whisper-thin polar rim highlight along the distant fells
    ctx.strokeStyle = rgbStr(currentHorizon, 0.16);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < mountainPoints.length; i++) {
      const pt = mountainPoints[i];
      if (i === 0) ctx.moveTo(pt.nx * width, pt.ny * height);
      else ctx.lineTo(pt.nx * width, pt.ny * height);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawPointerAndKeyboardWhisper(dt) {
    // Subtle luminous pointer whisper on desktop hover
    const targetAlpha = pointerGlow.visible ? 1 : 0;
    pointerGlow.alpha = lerp(pointerGlow.alpha, targetAlpha, clamp(dt * 8, 0, 1));

    if (pointerGlow.alpha > 0.02) {
      const glow = paletteSprites[activePaletteId].chimeGlow;
      const r = 16;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = pointerGlow.alpha * 0.28;
      ctx.drawImage(glow, pointerGlow.x - r, pointerGlow.y - r, r * 2, r * 2);
      ctx.restore();
    }

    // Gentle starlight reticle when navigating the sky via keyboard
    if (kbCursor.visible) {
      const palette = PALETTES[activePaletteId];
      const pulse = reducedMotion ? 1 : 0.88 + 0.12 * Math.sin(elapsed * 3.2);
      ctx.save();
      ctx.strokeStyle = rgbStr(palette.chimeColor, 0.72 * pulse);
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(kbCursor.x, kbCursor.y, 11 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      drawStarGlint(kbCursor.x, kbCursor.y, 7, 0.78, palette.chimeColor);
      ctx.restore();
    }
  }

  /* -------------------------------------------------------------------------
   * Main Animation Loop
   * ------------------------------------------------------------------------- */
  function tick(ts) {
    if (isPageHidden) {
      rafId = null;
      return;
    }

    const dt = lastFrameTs ? clamp((ts - lastFrameTs) / 1000, 0.001, 0.05) : 0.016;
    lastFrameTs = ts;
    elapsed += dt;

    drawSkyBackdrop(dt);
    drawStars();
    updateAndDrawMeteor(dt);
    drawAmbientVeil(dt);
    updateAndDrawRibbons(dt);
    updateAndDrawConstellations(dt);
    updateAndDrawMotes(dt);
    drawHorizonSilhouette();
    drawPointerAndKeyboardWhisper(dt);

    rafId = requestAnimationFrame(tick);
  }

  /* -------------------------------------------------------------------------
   * Initialization
   * ------------------------------------------------------------------------- */
  resize();
  setPalette(activePaletteId, false);
  lastFrameTs = performance.now();
  rafId = requestAnimationFrame(tick);
})();
