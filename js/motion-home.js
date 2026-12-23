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

  // Hero, seen once per visit: headline lines, then text, points and buttons; the card with them.
  const intro = gsap.timeline({ defaults: { ease, duration: .7 } });
  intro.from(".x-fiba, .x-kick", mv({ y: 10, opacity: 0, stagger: .05, duration: .5 }))
    .from(".x-title > span", mv({ yPercent: 35, opacity: 0, stagger: .06 }), "-=.3")
    .from(".x-lead", mv({ y: 12, opacity: 0 }), "-=.5")
    .from(".x-why li", mv({ y: 10, opacity: 0, stagger: .05, duration: .5 }), "-=.5")
    .from(".x-ctas > *", mv({ y: 10, opacity: 0, stagger: .05, duration: .5 }), "-=.4")
    .from(".x-card", mv({ scale: .97, opacity: 0, duration: .8 }), .1);

  // Numbers count up once, when the band comes into view.
  if (!reduce) document.querySelectorAll(".x-nums b").forEach((b) => {
    const end = parseInt(b.textContent, 10); if (!end) return;
    const o = { v: 0 };
    gsap.to(o, { v: end, duration: 1.2, ease: "power3.out", scrollTrigger: { trigger: b, start: "top 92%", once: true },
      onUpdate: () => { b.textContent = Math.round(o.v); } });
  });

  // Section titles: words slide up from behind a mask.
  document.querySelectorAll(".d-title").forEach((h) => {
    if (reduce) return gsap.from(h, { opacity: 0, duration: .3, scrollTrigger: { trigger: h, start: "top 85%", once: true } });
    const st = SplitText.create(h, { type: "words", mask: "words" });
    gsap.from(st.words, { yPercent: 100, stagger: .04, duration: .7, ease, scrollTrigger: { trigger: h, start: "top 85%", once: true } });
  });

  // The statement lights up word by word with the scroll (opacity only, so also with reduced motion).
  const stmt = document.querySelector(".statement");
  if (stmt) {
    const st = SplitText.create(stmt, { type: "words" });
    gsap.fromTo(st.words, { opacity: .2 }, { opacity: 1, stagger: .05, ease: "none",
      scrollTrigger: { trigger: stmt, start: "top 80%", end: "bottom 45%", scrub: true } });
  }

  // Blocks that fade up as they arrive.
  const up = (sel, trig, o = {}) => document.querySelector(trig) && gsap.from(sel, { ...mv({ y: 24, opacity: 0, duration: .7, stagger: .06, ...o }), ease,
    scrollTrigger: { trigger: trig, start: "top 85%", once: true } });
  up("#approach .ptabs, #approach .bento", "#approach .ptabs");
  up(".pick-row", ".pick", { x: -24, y: 0 });
  up("#markets .wrap > *:not(.sec-head)", "#markets");

  // Footer: the big FULL COURT drawing drifts up as the page ends (scroll-linked, no motion when reduced).
  const court = document.querySelector(".hf-court");
  if (court && !reduce) gsap.from(court, { yPercent: 20, opacity: .35, ease: "none", scrollTrigger: { trigger: court, start: "top bottom", end: "bottom 80%", scrub: true } });

  addEventListener("load", () => ScrollTrigger.refresh());
})();
