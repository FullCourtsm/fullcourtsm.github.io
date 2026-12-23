// Where we work: the countries light up one after another as the map scrolls into view.
(() => {
  const box = document.getElementById("mpMap");
  if (!box) return;
  const order = ["pt", "es", "ie", "de", "ua"];
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const set = (n) => order.forEach((c, i) => box.classList.toggle("on-" + c, i < n));
  if (calm) { set(order.length); return; }
  let raf = 0;
  const frame = () => {
    raf = 0;
    const r = box.getBoundingClientRect(), vh = innerHeight;
    // 0 when the map's top reaches 85% of the screen, 1 when its middle reaches 40%
    const t = (vh * .85 - r.top) / (vh * .85 - (vh * .4 - r.height / 2));
    set(Math.max(0, Math.min(order.length, Math.floor(t * order.length + .001) + (t > 0 ? 1 : 0))));
  };
  const ask = () => { if (!raf) raf = requestAnimationFrame(frame); };
  addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask); frame();
})();
