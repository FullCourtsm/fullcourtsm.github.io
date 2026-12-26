// Small site-wide helpers: campaign source, mobile menu, back to top.
(() => {
  // 1. Campaign source. A link like ?utm_source=instagram&utm_medium=dm is remembered for this visit,
  //    so the player or coach form can say where the sign-up came from.
  try {
    const q = new URLSearchParams(location.search);
    const src = q.get("utm_source");
    if (src) {
      const clean = (v) => (v || "").toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, 40);
      const parts = [clean(src), clean(q.get("utm_medium")), clean(q.get("utm_campaign"))].filter(Boolean);
      sessionStorage.setItem("fc-src", parts.join(" / "));
    }
  } catch {}

  // 2. Mobile menu on the homepage pill bar.
  const btn = document.querySelector(".pn-burger"), panel = document.getElementById("pnMenu");
  if (btn && panel) {
    const set = (open) => {
      btn.setAttribute("aria-expanded", String(open));
      btn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      panel.hidden = !open;
    };
    btn.addEventListener("click", () => set(panel.hidden));
    panel.addEventListener("click", (e) => { if (e.target.closest("a")) set(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) { set(false); btn.focus(); } });
    document.addEventListener("click", (e) => { if (!panel.hidden && !e.target.closest(".pillnav")) set(false); });
    matchMedia("(min-width: 861px)").addEventListener("change", (m) => { if (m.matches) set(false); });
  }

  // 3. Back to top, on pages that ask for it with <body data-backtop>.
  if (document.body.hasAttribute("data-backtop")) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "backtop"; b.setAttribute("aria-label", "Back to top"); b.hidden = true;
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';
    b.addEventListener("click", () => scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
    document.body.append(b);
    const tick = () => { b.hidden = scrollY < 700; };
    addEventListener("scroll", tick, { passive: true }); tick();
  }
})();
