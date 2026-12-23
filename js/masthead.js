// As you scroll, the big FULL COURT wordmark flies up into the header logo (computers only).
(() => {
  const word = document.querySelector(".x-poster .x-word");
  const wrap = document.querySelector(".pillnav-w");
  const logo = wrap && wrap.querySelector(".wm-logo");
  if (!word || !logo) return;
  const mqDesk = matchMedia("(min-width: 861px)"), mqCalm = matchMedia("(prefers-reduced-motion: reduce)");
  let from = null, to = null, on = false, raf = 0;
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => 1 - Math.pow(1 - t, 3);

  function measure() {
    word.style.cssText = ""; word.classList.remove("fly", "docked");
    const r = word.getBoundingClientRect();
    from = { x: r.left, y: r.top + scrollY, w: r.width };
    const had = wrap.classList.contains("solid");
    wrap.style.transition = "none"; wrap.classList.add("solid");
    const l = logo.getBoundingClientRect();
    to = { x: l.left, y: l.top, w: l.width };
    if (!had) wrap.classList.remove("solid");
    void wrap.offsetWidth; wrap.style.transition = "";
  }
  function frame() {
    raf = 0;
    const dist = Math.max(260, from.y + 40);
    const t = ease(Math.min(1, Math.max(0, scrollY / dist)));
    const s = lerp(1, to.w / from.w, t);
    const x = lerp(from.x, to.x, t), y = lerp(from.y, to.y, t);
    word.style.top = `${from.y}px`; word.style.left = `${from.x}px`; word.style.width = `${from.w}px`;
    word.style.transform = `translate(${x - from.x}px, ${y - from.y}px) scale(${s})`;
    word.classList.toggle("docked", t > .92 && wrap.classList.contains("solid"));
    word.classList.toggle("high", t > .15);
  }
  const ask = () => { if (on && !raf) raf = requestAnimationFrame(frame); };
  function setup() {
    on = mqDesk.matches && !mqCalm.matches;
    document.documentElement.classList.toggle("fc-fly", on);
    if (!on) { word.style.cssText = ""; word.classList.remove("fly", "docked", "high"); return; }
    const sy = scrollY; scrollTo(0, 0); measure(); scrollTo(0, sy);
    word.classList.add("fly"); frame();
  }
  addEventListener("scroll", ask, { passive: true });
  addEventListener("resize", () => { cancelAnimationFrame(raf); raf = 0; setup(); });
  mqDesk.addEventListener("change", setup); mqCalm.addEventListener("change", setup);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(setup); else setup();
})();
