// Homepage motion: Lenis smooth scrolling and GSAP scroll animations.
// Tuned to Emil Kowalski's animation standards: strong ease-out, short durations,
// 40-60 ms staggers, small movements. Reduced motion keeps gentle fades only.
(() => {
  if (!window.gsap) return;
  const { gsap } = window;
  gsap.registerPlugin(ScrollTrigger, SplitText);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ease = "power4.out"; // close to cubic-bezier(0.23, 1, 0.32, 1)
  // With reduced motion nothing moves: elements only fade in.
  const mv = (o) => (reduce ? { opacity: 0, duration: .3 } : o);

  // Smooth scrolling (not with reduced motion), on the GSAP clock so ScrollTrigger stays in step.
  if (window.Lenis && !reduce) {
    const lenis = new Lenis({ lerp: .14, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener("click", (e) => {
      const id = a.getAttribute("href"); if (id.length < 2) return;
      const el = document.querySelector(id); if (!el) return;
      e.preventDefault(); lenis.scrollTo(el, { offset: -90, duration: .9 });
    }));
  }

  // The statement lights up word by word with the scroll (opacity only, so also with reduced motion).
  const stmt = document.querySelector(".statement");
  if (stmt) {
    const st = SplitText.create(stmt, { type: "words" });
    gsap.fromTo(st.words, { opacity: .2 }, { opacity: 1, stagger: .05, ease: "none",
      scrollTrigger: { trigger: stmt, start: "top 80%", end: "bottom 45%", scrub: true } });
  }

  // Footer: the big FULL COURT drawing drifts up as the page ends (scroll-linked, no motion when reduced).
  const court = document.querySelector(".hf-court");
  if (court && !reduce) gsap.from(court, { yPercent: 20, opacity: .35, ease: "none", scrollTrigger: { trigger: court, start: "top bottom", end: "bottom 80%", scrub: true } });

  addEventListener("load", () => ScrollTrigger.refresh());
})();
