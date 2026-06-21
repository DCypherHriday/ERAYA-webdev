/* ═══════════════════════════════════════════════════════════════
   ERAYA — Hero Scroll Animation Engine
   Scroll-scrubbed 180-frame canvas experience
   ═══════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  /* ──────────────────────────────────────────────────────────────
     CONFIGURATION
  ────────────────────────────────────────────────────────────── */
  const CONFIG = {
    TOTAL_FRAMES:        180,
    PRIORITY_FRAMES:     20,   // Load these first before starting
    BACKGROUND_DELAY_MS: 400,  // Delay before background loading begins
    FRAME_STAGGER_MS:    8,    // Ms between each background frame request
    MIN_LOAD_DISPLAY_MS: 1400, // Min time loading screen shows (brand intro)
    MOBILE_BREAKPOINT:   768,
  };

  /* ──────────────────────────────────────────────────────────────
     FRAME PATH BUILDER
     Pattern analysis of ezgif filenames:
       index % 3 === 2  →  0.034s  (except frame 179)
       all others       →  0.033s
  ────────────────────────────────────────────────────────────── */
  function framePath(i) {
    const num   = String(i).padStart(3, '0');
    const delay = (i % 3 === 2 && i !== 179) ? '0.034s' : '0.033s';
    return `assets/frames/frame_${num}_delay-${delay}.png`;
  }

  /* ──────────────────────────────────────────────────────────────
     STATE
  ────────────────────────────────────────────────────────────── */
  const state = {
    frames:         new Array(CONFIG.TOTAL_FRAMES).fill(null),
    loadedCount:    0,
    isReady:        false,
    loadStartTime:  performance.now(),
    lastFrameIdx:   -1,
    rafPending:     false,
  };

  /* ──────────────────────────────────────────────────────────────
     DOM REFERENCES
  ────────────────────────────────────────────────────────────── */
  const els = {
    canvas:        document.getElementById('hero-canvas'),
    loadScreen:    document.getElementById('loading-screen'),
    loadBar:       document.getElementById('loading-bar'),
    loadLabel:     document.getElementById('loading-label'),
    atmosphere:    document.getElementById('atmosphere-overlay'),
    heroSection:   document.getElementById('hero-section'),
    scrollPrompt:  document.getElementById('scroll-prompt'),
    siteNav:       document.getElementById('site-nav'),
  };

  const ctx = els.canvas.getContext('2d', {
    alpha: false,        // Opaque canvas for better compositing performance
    desynchronized: true // Low-latency hint
  });

  /* ──────────────────────────────────────────────────────────────
     CANVAS SIZING
     Matches CSS pixel size. Uses devicePixelRatio for sharpness.
  ────────────────────────────────────────────────────────────── */
  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2); // cap at 2x for perf
    const w   = window.innerWidth;
    const h   = window.innerHeight;

    els.canvas.width        = Math.round(w * dpr);
    els.canvas.height       = Math.round(h * dpr);
    els.canvas.style.width  = w + 'px';
    els.canvas.style.height = h + 'px';

    // setTransform resets + scales in one call, preventing cumulative scale bug
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (state.isReady) drawFrame(state.lastFrameIdx >= 0 ? state.lastFrameIdx : 0);
  }

  /* ──────────────────────────────────────────────────────────────
     FRAME DRAWING
     Object-fit: cover — always fills canvas, crops symmetrically
  ────────────────────────────────────────────────────────────── */
  function drawFrame(idx) {
    const img = state.frames[idx];
    if (!img || !img.complete || !img.naturalWidth) return;

    const cw = window.innerWidth;
    const ch = window.innerHeight;
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;

    const cRatio = cw / ch;
    const iRatio = iw / ih;

    let sx, sy, sw, sh;

    if (cRatio > iRatio) {
      // Canvas wider than image: crop top & bottom
      sw = iw;
      sh = iw / cRatio;
      sx = 0;
      sy = (ih - sh) / 2;
    } else {
      // Canvas taller than image: crop left & right
      sh = ih;
      sw = ih * cRatio;
      sx = (iw - sw) / 2;
      sy = 0;
    }

    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
  }

  /* ──────────────────────────────────────────────────────────────
     NEAREST LOADED FRAME
     If target frame not yet loaded, walk backwards to find the
     most recent available one (avoids blank canvas flickers)
  ────────────────────────────────────────────────────────────── */
  function nearestLoadedFrame(targetIdx) {
    for (let i = targetIdx; i >= 0; i--) {
      const f = state.frames[i];
      if (f && f.complete && f.naturalWidth > 0) return i;
    }
    return -1;
  }

  /* ──────────────────────────────────────────────────────────────
     SCROLL PROGRESS
     Returns 0.0 → 1.0 across the sticky scroll section
  ────────────────────────────────────────────────────────────── */
  function scrollProgress() {
    const rect     = els.heroSection.getBoundingClientRect();
    const scrollH  = els.heroSection.offsetHeight - window.innerHeight;
    const scrolled = -rect.top;
    return Math.max(0, Math.min(1, scrolled / scrollH));
  }

  /* ──────────────────────────────────────────────────────────────
     EASING UTILITIES
  ────────────────────────────────────────────────────────────── */
  function lerp(a, b, t)   { return a + (b - a) * t; }
  function clamp(v, a, b) {
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    return Math.max(lo, Math.min(hi, v));
  }

  // Map a value from [inLo,inHi] → [outLo,outHi], clamped
  function mapRange(v, inLo, inHi, outLo, outHi) {
    return clamp(outLo + (outHi - outLo) * ((v - inLo) / (inHi - inLo)), outLo, outHi);
  }

  /* ──────────────────────────────────────────────────────────────
     PHASE DEFINITIONS
     Each phase: { start, peak, end } as scroll progress (0→1)

     Frame Story:
       0  –  60  : Serene product, white void
       60 – 120  : Cream liquid builds dramatically
       120 – 179 : Cream peaks then settles

     Atmosphere should fully arrive by ~55% scroll so the
     product text is readable over the dark background.
  ────────────────────────────────────────────────────────────── */
  const PHASES = {
    atmosphere: {
      start:      0.15,   // Begin darkening
      full:       0.60,   // Reach maximum darkness (0.72 opacity)
      maxOpacity: 0.72,
    },
    nav: {
      darkAt:     0.18,   // Nav turns dark
    },
    scrollPrompt: {
      hideAt:     0.03,
    },
  };

  /* ──────────────────────────────────────────────────────────────
     UPDATE LOOP
     Called on every scroll event via requestAnimationFrame
  ────────────────────────────────────────────────────────────── */
  function updateScene() {
    state.rafPending = false;
    if (!state.isReady) return;

    const p = scrollProgress();

    /* ── 1. Frame Selection ─────────────────────────────────── */
    const targetFrameIdx = Math.round(p * (CONFIG.TOTAL_FRAMES - 1));
    const drawIdx        = nearestLoadedFrame(targetFrameIdx);

    if (drawIdx >= 0 && drawIdx !== state.lastFrameIdx) {
      drawFrame(drawIdx);
      state.lastFrameIdx = drawIdx;
    }

    /* ── 2. Atmosphere ──────────────────────────────────────── */
    const atmoP       = mapRange(p, PHASES.atmosphere.start, PHASES.atmosphere.full, 0, 1);
    const atmoOpacity = atmoP * PHASES.atmosphere.maxOpacity;
    els.atmosphere.style.opacity = atmoOpacity.toFixed(4);

    /* ── 3. Nav dark mode ───────────────────────────────────── */
    if (p >= PHASES.nav.darkAt) {
      els.siteNav.classList.add('is-dark');
    } else {
      els.siteNav.classList.remove('is-dark');
    }

    /* ── 4. Scroll Prompt ───────────────────────────────────── */
    if (p > PHASES.scrollPrompt.hideAt) {
      els.scrollPrompt.classList.add('is-hidden');
    } else {
      els.scrollPrompt.classList.remove('is-hidden');
    }

  }

  /* ──────────────────────────────────────────────────────────────
     SCROLL HANDLER — rAF throttled
  ────────────────────────────────────────────────────────────── */
  function onScroll() {
    if (!state.rafPending) {
      state.rafPending = true;
      requestAnimationFrame(updateScene);
    }
  }

  /* ──────────────────────────────────────────────────────────────
     LOADING SCREEN DISMISS
  ────────────────────────────────────────────────────────────── */
  function dismissLoadingScreen() {
    els.loadScreen.classList.add('is-hidden');
    setTimeout(function () {
      if (els.loadScreen.parentNode) {
        els.loadScreen.parentNode.removeChild(els.loadScreen);
      }
    }, 1100);
  }

  /* ──────────────────────────────────────────────────────────────
     START EXPERIENCE
     Called once frame 0 is ready & minimum brand display time met
  ────────────────────────────────────────────────────────────── */
  function startExperience() {
    if (state.isReady) return; // Guard against double-call
    state.isReady = true;

    // Draw first frame
    drawFrame(0);
    state.lastFrameIdx = 0;

    // Dismiss loading screen
    dismissLoadingScreen();

    // Apply initial state (in case page was scrolled)
    requestAnimationFrame(updateScene);

    // Attach scroll listener
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', function () {
      resizeCanvas();
      requestAnimationFrame(updateScene);
    }, { passive: true });
  }

  /* ──────────────────────────────────────────────────────────────
     FRAME LOADER
  ────────────────────────────────────────────────────────────── */
  let frameZeroReady  = false;
  let priorityReady   = 0;

  function tryStart() {
    if (state.isReady) return;
    if (!frameZeroReady) return;

    const elapsed   = performance.now() - state.loadStartTime;
    const remaining = Math.max(0, CONFIG.MIN_LOAD_DISPLAY_MS - elapsed);

    setTimeout(startExperience, remaining);
  }

  function loadFrame(i, onLoaded) {
    const img = new Image();

    img.onload = function () {
      state.loadedCount++;
      // Update progress bar
      const pct = Math.round((state.loadedCount / CONFIG.TOTAL_FRAMES) * 100);
      if (els.loadBar)   els.loadBar.style.width  = pct + '%';
      if (els.loadLabel) els.loadLabel.textContent = pct < 98
        ? 'Loading ' + pct + '%'
        : 'Almost ready…';

      if (onLoaded) onLoaded(i);
    };

    img.onerror = function () {
      // Gracefully skip unloadable frames
      state.loadedCount++;
      if (onLoaded) onLoaded(i);
    };

    img.src = framePath(i);
    state.frames[i] = img;
  }

  function beginLoading() {
    // ── Priority batch: first N frames ───────────────────────
    for (let i = 0; i < CONFIG.PRIORITY_FRAMES; i++) {
      (function (idx) {
        loadFrame(idx, function (loadedIdx) {
          if (loadedIdx === 0) {
            frameZeroReady = true;
            tryStart();
          }
          priorityReady++;
          // Fallback: if frame 0 somehow errors but later frames load
          if (!frameZeroReady && priorityReady >= CONFIG.PRIORITY_FRAMES) {
            frameZeroReady = true;
            tryStart();
          }
        });
      })(i);
    }

    // ── Background batch: remaining frames ────────────────────
    setTimeout(function () {
      for (let i = CONFIG.PRIORITY_FRAMES; i < CONFIG.TOTAL_FRAMES; i++) {
        (function (idx) {
          setTimeout(function () {
            loadFrame(idx, null);
          }, (idx - CONFIG.PRIORITY_FRAMES) * CONFIG.FRAME_STAGGER_MS);
        })(i);
      }
    }, CONFIG.BACKGROUND_DELAY_MS);
  }

  /* ──────────────────────────────────────────────────────────────
     INIT
  ────────────────────────────────────────────────────────────── */
  resizeCanvas();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', beginLoading);
  } else {
    beginLoading();
  }

})();
