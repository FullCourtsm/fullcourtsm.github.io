// First screen ends exactly at the bottom of the numbers band (desktop), and a
// "Scroll to see more" bubble that fades away once the visitor starts scrolling.
(() => {
  const hero = document.querySelector(".x-hero"), band = document.querySelector(".x-band");
  const cue = document.querySelector(".x-scroll");
  if (!hero || !band) return;
  const title = hero.querySelector(".x-title");
  const fit = () => {
    hero.style.minHeight = "";
    if (title) title.style.fontSize = "";
    if (innerWidth < 861) return;
    const top = hero.getBoundingClientRect().top + scrollY;
    const room = Math.floor(innerHeight - top - band.offsetHeight);
    // Short screens: shrink the headline just enough for the band to fit.
    const over = hero.offsetHeight - room;
    if (over > 0 && title) {
      const fs = parseFloat(getComputedStyle(title).fontSize), th = title.offsetHeight;
      title.style.fontSize = Math.max(fs * 0.72, fs * (1 - (over + 2) / th)) + "px";
    }
    if (room > hero.offsetHeight) hero.style.minHeight = room + "px";
  };
  fit();
  addEventListener("resize", fit);
  addEventListener("load", fit);
  // Web fonts arrive after the first layout and change heights: measure again then.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  if ("ResizeObserver" in window) {
    let raf = 0;
    const ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(fit); });
    ro.observe(band); const copy = hero.querySelector(".x-copy"); if (copy) ro.observe(copy);
  }
  if (cue) {
    const onScroll = () => cue.classList.toggle("gone", scrollY > 40);
    addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }
})();
