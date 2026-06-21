/* ═══════════════════════════════════════════════════════════════
   ERAYA — Stitch Content Sections: scroll-reveal
   (The original export's light→dark theme-interpolation script
   was removed — the page is now permanently dark to match the
   hero, so that logic no longer applies. This keeps only the
   IntersectionObserver reveal behavior, scoped to #stitch-page.)
   ═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    const stitchPage = document.getElementById('stitch-page');
    if (!stitchPage) return;

    const observerOptions = {
      root: null,
      rootMargin: '0px',
      threshold: 0.1,
    };

    const observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('reveal-active');
        }
      });
    }, observerOptions);

    stitchPage.querySelectorAll('.scroll-reveal').forEach(function (el) {
      observer.observe(el);
    });
  });
})();

/* ═══════════════════════════════════════════════════════════════
   ERAYA — Cinematic background dimming (page-level, below hero only)

   White (Marquee/Products) → gradual dim starting as Feature Cards
   enter → charcoal (Feature Cards) → near-black (Contact) →
   deepest black (Footer). Purely additive: only touches #stitch-page
   CSS variables, scoped well away from the hero/nav.
   ═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  function hexToRgb(hex) {
    const v = hex.replace('#', '');
    return [parseInt(v.substr(0, 2), 16), parseInt(v.substr(2, 2), 16), parseInt(v.substr(4, 2), 16)];
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function lerpColor(c1, c2, t) {
    return [
      Math.round(lerp(c1[0], c2[0], t)),
      Math.round(lerp(c1[1], c2[1], t)),
      Math.round(lerp(c1[2], c2[2], t)),
    ];
  }
  function rgbStr(c) { return 'rgb(' + c[0] + ', ' + c[1] + ', ' + c[2] + ')'; }
  function clamp01(v) { return Math.max(0, Math.min(1, v)); }

  // 0 when `el` is just about to enter from the bottom of the viewport,
  // 1 once its top has reached the top of the viewport (i.e. "fully
  // visible" as it scrolls through) — relative to actual element
  // position, so it adapts to any viewport size automatically.
  function entryProgress(el, lead) {
    if (!el) return 0;
    lead = lead || 1; // multiple of viewport height used as the trigger window; >1 starts earlier
    const vh = window.innerHeight;
    const dist = vh * lead;
    const top = el.getBoundingClientRect().top;
    return clamp01((dist - top) / dist);
  }

  const COLORS = {
    bgLight:     hexToRgb('#FAFAF8'), // var(--c-white)  — Marquee / Our Products
    bgCharcoal:  hexToRgb('#181512'), // var(--c-charcoal) — Feature Cards
    bgNearBlack: hexToRgb('#0E0C0A'), //                  — Contact
    bgDeepest:   hexToRgb('#050403'), //                  — Footer

    textDark:  hexToRgb('#181512'),
    textLight: hexToRgb('#FAFAF8'),

    secDarkZone:  hexToRgb('#4A4440'), // var(--c-slate) — secondary text on the light zone
    secLightZone: hexToRgb('#C8BFB3'), // var(--c-mist)  — secondary text on the dark zones
  };

  document.addEventListener('DOMContentLoaded', function () {
    const stitchPage = document.getElementById('stitch-page');
    const featureSec = document.getElementById('feature-cards-section');
    const contactSec = document.getElementById('innovation-section');
    const footerEl   = document.getElementById('site-footer');
    if (!stitchPage) return;

    function applyTheme() {
      const pFeature = entryProgress(featureSec, 1.7);
      const pContact = entryProgress(contactSec);
      const pFooter  = entryProgress(footerEl);

      let bg = lerpColor(COLORS.bgLight, COLORS.bgCharcoal, pFeature);
      bg = lerpColor(bg, COLORS.bgNearBlack, pContact);
      bg = lerpColor(bg, COLORS.bgDeepest, pFooter);

      const text = lerpColor(COLORS.textDark, COLORS.textLight, pFeature);
      const secondary = lerpColor(COLORS.secDarkZone, COLORS.secLightZone, pFeature);

      stitchPage.style.setProperty('--bg-color', rgbStr(bg));
      stitchPage.style.setProperty('--text-color', rgbStr(text));
      stitchPage.style.setProperty('--text-secondary', rgbStr(secondary));
    }

    let ticking = false;
    function onScroll() {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(function () {
          applyTheme();
          ticking = false;
        });
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    applyTheme();
  });
})();
