// First screen ends exactly at the bottom of the numbers band (desktop), and a
// "Scroll to see more" bubble that fades away once the visitor starts scrolling.
(() => {
  const hero = document.querySelector(".x-hero"), band = document.querySelector(".x-band");
  const cue = document.querySelector(".x-scroll");
  if (!hero || !band) return;
  const fit = () => {
    hero.style.minHeight = "";
    if (innerWidth < 861) return;
    const top = hero.getBoundingClientRect().top + scrollY;
    const room = innerHeight - top - band.offsetHeight;
    if (room > hero.offsetHeight) hero.style.minHeight = room + "px";
  };
  fit();
  addEventListener("resize", fit);
  addEventListener("load", fit);
  if (cue) {
    const onScroll = () => cue.classList.toggle("gone", scrollY > 40);
    addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }
})();
