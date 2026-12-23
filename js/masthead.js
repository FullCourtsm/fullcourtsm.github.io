// As you scroll, the big FULL COURT wordmark flies up into the header logo (computers only).
// The letters (not the drawing's box) land exactly on the header logo, so they line up with "Sports Management".
(() => {
  const word = document.querySelector(".x-poster .x-word");
  const wrap = document.querySelector(".pillnav-w");
  const logo = wrap && wrap.querySelector(".wm-logo");
  if (!word || !logo) return;
  const mqDesk = matchMedia("(min-width: 861px)"), mqCalm = matchMedia("(prefers-reduced-motion: reduce)");
  // Letter area inside the 1600 x 360 drawing: from x 10 to 1591, cap height from y 52 to 329.
  const LX = 10, LY = 52, LW = 1581, VB = 1600;
  let from = null, to = null, on = false, raf = 0, lastW = 0;
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => 1 - Math.pow(1 - t, 3);

  // Measures without scrolling the page or showing the header, so nothing can flash.
  function measure() {
    word.style.cssText = ""; word.classList.remove("fly", "high");
    const r = word.getBoundingClientRect();
    from = { x: r.left, y: r.top + scrollY, w: r.width };
    const k = r.width / VB;
    const w = wrap.getBoundingClientRect(), l = logo.getBoundingClientRect();
    const top = parseFloat(getComputedStyle(wrap).top) || 0;
    const ly = l.top - w.top + top;                  // where the logo sits once the header is shown
    const s = l.width / (LW * k);                    // letters as wide as the logo
    to = { s, x: l.left - LX * k * s, y: ly + (l.height - 277 * k * s) / 2 - LY * k * s };
  }
  function frame() {
    raf = 0;
    const dist = Math.max(260, from.y + 40);
    const t = ease(Math.min(1, Math.max(0, scrollY / dist)));
    const s = lerp(1, to.s, t);
    const x = lerp(from.x, to.x, t), y = lerp(from.y, to.y, t);
    word.style.top = `${from.y}px`; word.style.left = `${from.x}px`; word.style.width = `${from.w}px`;
    word.style.transform = `translate(${x - from.x}px, ${y - from.y}px) scale(${s})`;
    word.classList.toggle("high", t > .15);
  }
  const ask = () => { if (on && !raf) raf = requestAnimationFrame(frame); };
  function setup() {
    on = mqDesk.matches && !mqCalm.matches;
    document.documentElement.classList.toggle("fc-fly", on);
    if (!on) { word.style.cssText = ""; word.classList.remove("fly", "high"); return; }
    measure();
    word.classList.add("fly"); frame();
  }
  let rt = 0;
  addEventListener("scroll", ask, { passive: true });
  // Only a real change of size re-measures (not the small height changes some browsers send while scrolling).
  addEventListener("resize", () => {
    const w = innerWidth, h = innerHeight;
    if (Math.abs(w - lastW) < 2 && Math.abs(h - (setup.h || h)) < 80) return;
    clearTimeout(rt); rt = setTimeout(() => { lastW = w; setup.h = h; cancelAnimationFrame(raf); raf = 0; setup(); }, 120);
  });
  mqDesk.addEventListener("change", setup); mqCalm.addEventListener("change", setup);
  const start = () => { lastW = innerWidth; setup.h = innerHeight; setup(); };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(start); else start();
})();
