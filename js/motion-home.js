// Homepage motion: Lenis smooth scrolling and GSAP scroll animations.
// Nothing moves for visitors who ask for reduced motion.
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || !window.gsap) { document.documentElement.classList.remove("mo"); return; }
  const { gsap } = window;
  gsap.registerPlugin(ScrollTrigger, SplitText);

  // Smooth scrolling, driven by the GSAP clock so ScrollTrigger stays in step.
  if (window.Lenis) {
    const lenis = new Lenis({ duration: 1.1, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener("click", (e) => {
      const id = a.getAttribute("href"); if (id.length < 2) return;
      const el = document.querySelector(id); if (!el) return;
      e.preventDefault(); lenis.scrollTo(el, { offset: -90 });
    }));
  }

  const ease = "power3.out";
  // Hero: the headline rises line by line, then the text, the three points, the buttons and the card.
  const intro = gsap.timeline({ defaults: { ease, duration: .9 } });
  intro.from(".x-fiba, .x-kick", { y: 16, opacity: 0, stagger: .08, duration: .6 })
    .from(".x-title > span", { yPercent: 60, opacity: 0, stagger: .09 }, "-=.3")
    .from(".x-lead", { y: 20, opacity: 0 }, "-=.55")
    .from(".x-why li", { y: 18, opacity: 0, stagger: .08, duration: .6 }, "-=.6")
    .from(".x-ctas > *", { y: 14, opacity: 0, stagger: .08, duration: .6 }, "-=.45")
    .from(".x-card", { scale: .96, opacity: 0, duration: 1.1 }, .15);

  // Numbers count up when the band comes into view.
  document.querySelectorAll(".x-nums b").forEach((b) => {
    const end = parseInt(b.textContent, 10); if (!end) return;
    const o = { v: 0 };
    gsap.to(o, { v: end, duration: 1.6, ease: "power2.out", scrollTrigger: { trigger: b, start: "top 92%", once: true },
      onUpdate: () => { b.textContent = Math.round(o.v); } });
  });

  // Section titles: each word slides up from behind a mask.
  document.querySelectorAll(".d-title").forEach((h) => {
    const st = SplitText.create(h, { type: "words", mask: "words" });
    gsap.from(st.words, { yPercent: 110, stagger: .05, duration: .9, ease, scrollTrigger: { trigger: h, start: "top 85%", once: true } });
  });

  // The statement lights up word by word as you scroll through it.
  const stmt = document.querySelector(".statement");
  if (stmt) {
    const st = SplitText.create(stmt, { type: "words" });
    gsap.fromTo(st.words, { opacity: .18 }, { opacity: 1, stagger: .05, ease: "none",
      scrollTrigger: { trigger: stmt, start: "top 80%", end: "bottom 45%", scrub: true } });
  }

  // Blocks that fade up as they arrive.
  const up = (sel, trig, opts = {}) => document.querySelectorAll(trig || sel).length && gsap.from(sel, { y: 40, opacity: 0, duration: .9, ease, stagger: .1,
    scrollTrigger: { trigger: trig || sel, start: "top 85%", once: true }, ...opts });
  up("#approach .ptabs, #approach .bento", "#approach .ptabs");
  up(".pick-row", ".pick", { x: -40, y: 0 });
  up("#markets .wrap > *:not(.sec-head)", "#markets");

  // Footer: the big FULL COURT drawing drifts up as the page ends.
  const court = document.querySelector(".hf-court");
  if (court) gsap.from(court, { yPercent: 25, opacity: .3, ease: "none", scrollTrigger: { trigger: court, start: "top bottom", end: "bottom 80%", scrub: true } });

  addEventListener("load", () => ScrollTrigger.refresh());
})();
